import type { Ending } from '../sim/debt';
import {
  type Action,
  type GameState,
  type Phase,
  reduce,
  type Seat,
  type SeatIndex,
  stationOf,
} from '../sim/game';
import type { Grade, Reason } from '../sim/grade';
import { type Request, tipSum } from '../sim/guests';
import { type Bowl, servingsLeft, wrongBroth } from '../sim/kitchen';
import {
  GAME_HOUR_MS,
  GUESTS,
  type GuestType,
  LINE_LENGTH,
  nightMs,
  OPENING_HOUR,
  PREP_SLOTS,
} from '../sim/rules';
import { sellable } from '../sim/stock';
import { type Gesture, gestureOf } from '../stage/gesture';
import type { Placement } from '../stage/stage';
import { createClosing } from './closing';
import { createConfirm } from './confirm';
import { createCooking } from './cooking';
import { createCuttingBoard } from './cutting';
import { button, element, setText, tapButton, won } from './dom';
import { createEnding } from './ending';
import { createLedger, createNote } from './ledger';
import { MENU_NAME, TOPPING_NAME } from './names';
import { createPrepPanel } from './prep';
import { createSoundSwitches, type SoundControl } from './sound';

export type Session = SoundControl & {
  readonly signal: AbortSignal;
  saves(): boolean;
  onRecord(ending: Ending): void;
  onLeave(): void;
  onRepayShown(): void;
  onMoment(index: number): void;
};

const REDO = '오늘을 처음부터';

const PHASE_LABEL: Record<Phase, string> = {
  prep: '낮 준비',
  service: '밤 영업',
  closing: '마감 정산',
  ending: '엔딩',
};

const GRADE_WORD: Readonly<Record<Grade, string>> = {
  poor: '아쉬움',
  good: '좋음',
  best: '최고',
};
const SPOKEN: Readonly<Partial<Record<Gesture, string>>> = {
  poor: '음… 아쉽네요',
  good: '맛있어요',
  best: '최고예요!',
};
const ANGRY = '그냥 갈래요!';
const REASON_WORD: Readonly<Record<Reason, string>> = {
  noodleUnder: '면이 덜 익었어요',
  noodleOver: '면이 불었어요',
  waterUnder: '국물이 싱거워요',
  waterOver: '면이 식었어요',
  brothUnder: '국물이 적어요',
  brothOver: '국물이 넘쳐요',
  topping: '토핑이 달라요',
};

const requestText = (request: Request) =>
  request
    ? `${TOPPING_NAME[request.topping]} ${request.kind === 'extra' ? '추가' : '빼고'}`
    : '';

const NEWCOMER: Readonly<Record<GuestType, string>> = {
  normal: '',
  hurry:
    '급한 손님(긴 귀, 노란 옷)이 와요\n빠른 팁이 두 배예요\n토핑 요청도 생겨요',
  gourmet: '미식가(뾰족한 귀, 흰 냅킨)가 와요\n최고 팁이 두 배예요',
};
const NEWCOMER_MS = 12_000;

function seatText(seat: NonNullable<Seat>, bowl: Bowl, elapsed: number) {
  if (seat.kind === 'waiting')
    return [
      MENU_NAME[seat.guest.menu],
      requestText(seat.guest.request),
      wrongBroth(bowl, seat.guest.menu)
        ? '육수가 달라요\n그릇을 비워요'
        : '내기',
    ]
      .filter(Boolean)
      .join('\n');
  const { grade, reason } = seat;
  const tip = tipSum(seat.tip);
  return [
    SPOKEN[gestureOf(seat, elapsed)],
    GRADE_WORD[grade],
    reason && grade !== 'best' ? REASON_WORD[reason] : '',
    tip ? `팁 ${won(tip)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function createSeat(root: HTMLElement, onTap: () => void) {
  const node = tapButton('', onTap, root, 'seat');
  const label = element('span', '', node);
  const patience = element('span', 'patience', node);
  const fill = element('span', 'patience-fill', patience);
  element('span', 'half', patience);
  return { node, label, patience, fill };
}

const NOON = 12;

function clockText(minutes: number) {
  const hour = Math.floor(minutes / 60);
  const name = hour < 18 ? '낮' : hour < 21 ? '저녁' : '밤';
  return `${name} ${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')}`;
}

const timeOfDay = (state: GameState) => {
  if (state.phase === 'prep')
    return clockText((NOON + PREP_SLOTS - state.slots) * 60);
  if (state.phase !== 'service') return '';
  const passed = Math.floor((state.night.elapsed / GAME_HOUR_MS) * 6) * 10;
  return clockText(OPENING_HOUR * 60 + passed);
};

function notice(state: Extract<GameState, { phase: 'service' }>) {
  const { day, night, menus } = state;
  const out = menus.filter(
    (menu) => servingsLeft(stationOf(state, night), menu) === 0,
  );
  const named = (list: typeof menus) =>
    list.map((menu) => MENU_NAME[menu]).join(', ');
  if (night.soldOut)
    return `${menus.length > 1 ? '모든 메뉴' : named(menus)} 품절 · 마지막 주문`;
  if (night.lastCall) return '마지막 주문 · 새 손님을 받지 않아요';
  const newcomer = Object.entries(GUESTS).find(
    ([, guest]) => guest.firstDay === day,
  )?.[0] as GuestType | undefined;
  if (newcomer && night.elapsed < NEWCOMER_MS && NEWCOMER[newcomer])
    return NEWCOMER[newcomer];
  if (out.length) return `${named(out)} 품절`;
  return night.elapsed >= nightMs(day) - GAME_HOUR_MS
    ? '마감 1시간 전이에요'
    : '';
}

function openQuestion(state: GameState) {
  if (state.phase !== 'prep') return null;
  return sellable(state) === 0
    ? '팔 수 있는 라멘이 없어요.\n지금 열면 바로 마감해요.'
    : `아직 칸이 ${state.slots}개 남았어요.\n가게를 열까요?`;
}

export function createGameHud(
  root: HTMLElement,
  dispatch: (action: Action) => void,
  session: Session,
) {
  let current: GameState;
  let shown: 'ledger' | 'check' | 'redo' | undefined;
  const toggle = (next: typeof shown) => {
    shown = shown === next ? undefined : next;
    paint();
  };
  const send = (label: string, action: Action, parent: HTMLElement) =>
    button(label, () => dispatch(action), parent);

  const bar = element('div', 'bar', root);
  const who = element('div', '', bar);
  const queue = element('span', 'badge queue', who);
  const status = element('p', 'status', who);
  const askRedo = () => toggle('redo');
  const redo = button(REDO, askRedo, who, 'ghost redo');
  const actions = element('div', 'actions', bar);
  const book = button('장부', () => toggle('ledger'), actions, 'ghost');
  book.dataset.sound = 'page';
  const open = button(
    '장사 시작',
    () => {
      if (current.phase !== 'prep') return;
      if (current.slots > 0 || sellable(current) === 0) toggle('check');
      else dispatch({ kind: 'openShop' });
    },
    actions,
  );
  const stop = send('그만 받기', { kind: 'stopSeating' }, actions);
  const pause = send('멈춤', { kind: 'pause' }, actions);
  const warning = element('p', 'notice', root);
  warning.setAttribute('role', 'status');

  const cooking = createCooking(root, dispatch);
  const seats = ([0, 1, 2] as const satisfies readonly SeatIndex[]).map(
    (seat) => createSeat(root, () => dispatch({ kind: 'serve', seat })),
  );

  const shouts = [0, 1, 2].map(() => {
    const node = element('p', 'say', root, ANGRY);
    node.hidden = true;
    return node;
  });

  const closing = createClosing(root, dispatch, askRedo, session);
  const ending = createEnding(root, session);
  const prep = createPrepPanel(root, dispatch);
  const board = createCuttingBoard(root, dispatch);
  const note = createNote(root);
  const ledger = createLedger(root, dispatch, () => toggle(undefined));
  const check = createConfirm(root, {
    name: '가게 열기 확인',
    back: '더 준비하기',
    accept: '가게 열기',
    onBack: () => toggle(undefined),
    onAccept: () => dispatch({ kind: 'openShop' }),
  });

  const cover = element('div', 'cover', root);
  cover.hidden = true;
  element('p', '', cover, '잠시 멈췄어요');
  const resume = send('이어하기', { kind: 'resume' }, cover);
  button(REDO, askRedo, cover, 'ghost');
  const switches = createSoundSwitches(cover, session);
  const redoCheck = createConfirm(root, {
    name: '오늘을 처음부터 확인',
    back: '그만두기',
    accept: REDO,
    onBack: () => toggle(undefined),
    onAccept: () => {
      toggle(undefined);
      dispatch({ kind: 'redoDay' });
    },
  });

  function paint() {
    const state = current;
    const night = state.phase === 'service' ? state.night : undefined;
    const time = timeOfDay(state);
    const money = time ? `${won(state.money)} · ${time}` : won(state.money);
    setText(status, `${state.day}일차 · ${PHASE_LABEL[state.phase]}\n${money}`);

    status.hidden = state.phase === 'ending';
    actions.hidden = state.phase === 'ending';

    const cutting = state.phase === 'prep' && Boolean(state.cutting);
    book.hidden = state.phase === 'closing' || cutting;
    book.setAttribute('aria-expanded', String(shown === 'ledger'));
    prep.render(state);
    board.render(state);
    note.render(state, Boolean(night) && shown === 'ledger');
    ledger.render(state, state.phase === 'prep' && shown === 'ledger');
    check.render(shown === 'check' ? openQuestion(state) : null);

    open.hidden = state.phase !== 'prep' || cutting;
    redo.hidden = state.phase !== 'prep' || cutting;
    redoCheck.render(
      shown === 'redo'
        ? '오늘 아침으로 돌아갈까요?\n돈, 재료, 손질이 모두 그때로 돌아가요.'
        : null,
    );
    stop.hidden = !night || night.lastCall;
    pause.hidden = !night;

    setText(warning, state.phase === 'service' ? notice(state) : '');
    warning.hidden = !warning.textContent;

    queue.hidden = !night?.line.length;
    if (night) setText(queue, `줄 ${night.line.length}/${LINE_LENGTH}명`);

    seats.forEach(({ node, label, patience, fill }, index) => {
      const seat = night?.seats[index];
      node.hidden = !seat;
      node.disabled =
        reduce(state, { kind: 'serve', seat: index as SeatIndex }) === state;
      node.classList.toggle('eating', seat?.kind === 'eating');
      if (!night || !seat) return;
      const bowl = night.kitchen.bowls[index as SeatIndex];
      setText(label, seatText(seat, bowl, night.elapsed));
      patience.hidden = seat.kind !== 'waiting';
      if (seat.kind !== 'waiting') return;
      const left = (seat.leavesAt - night.elapsed) / seat.patience;
      fill.style.width = `${left * 100}%`;
      fill.classList.toggle('late', left <= 0.5);
    });

    cooking.render(state);

    closing.render(state);
    ending.render(state);

    const opening = cover.hidden && Boolean(night?.paused);
    cover.hidden = !night?.paused;
    switches.render();
    if (opening) resume.focus();
  }

  return {
    coveredByLedger: closing.coveredByLedger,
    render(state: GameState) {
      if (state.phase !== current?.phase) shown = undefined;
      current = state;
      paint();
    },
    place(placement: Placement) {
      cooking.place(placement);
      shouts.forEach((node, index) => {
        const point = placement.shouts[index];
        node.hidden = !point;
        if (!point) return;
        const half = node.offsetWidth / 2;
        const x = Math.min(Math.max(point.x, half), root.clientWidth - half);
        node.style.translate = `${x}px ${point.y}px`;
      });
      seats.forEach(({ node }, index) => {
        const point = placement.seats[index];
        if (point) node.style.translate = `${point.x}px ${point.y}px`;
      });
    },
  };
}
