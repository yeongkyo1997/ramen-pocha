import {
  type Action,
  type GameState,
  type Night,
  type Phase,
  ramenTotal,
  reduce,
  type Seat,
  type SeatIndex,
  tipTotal,
} from '../sim/game';
import type { Grade, Reason } from '../sim/grade';
import type { Request } from '../sim/guests';
import {
  GAME_HOUR_MS,
  GUESTS,
  type GuestType,
  LINE_LENGTH,
  nightMs,
  OPENING_HOUR,
  PREP_SLOTS,
  type Topping,
} from '../sim/rules';
import { sellable } from '../sim/stock';
import type { Placement } from '../stage/stage';
import { createCooking } from './cooking';
import { createCuttingBoard } from './cutting';
import { button, element, setText, tapButton, won } from './dom';
import { createLedger, createNote } from './ledger';
import { createOpenCheck, createPrepPanel } from './prep';

const PHASE_LABEL: Record<Phase, string> = {
  prep: '낮 준비',
  service: '밤 영업',
  closing: '마감 정산',
};

const GRADE_WORD: Readonly<Record<Grade, string>> = {
  poor: '아쉬움',
  good: '좋음',
  best: '최고',
};
const REASON_WORD: Readonly<Record<Reason, string>> = {
  noodleUnder: '면이 덜 익었어요',
  noodleOver: '면이 불었어요',
  waterUnder: '국물이 싱거워요',
  waterOver: '면이 식었어요',
  brothUnder: '국물이 적어요',
  brothOver: '국물이 넘쳐요',
  topping: '토핑이 달라요',
};

const TOPPING_NAME: Readonly<Record<Topping, string>> = {
  negi: '파',
  egg: '달걀',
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

function seatText(seat: NonNullable<Seat>) {
  if (seat.kind === 'waiting')
    return ['라멘 내기', requestText(seat.guest.request)]
      .filter(Boolean)
      .join('\n');
  const { grade, reason } = seat;
  const tip = seat.tip.best + seat.tip.fast;
  return [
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
  if (state.phase === 'closing') return '';
  const passed = Math.floor((state.night.elapsed / GAME_HOUR_MS) * 6) * 10;
  return clockText(OPENING_HOUR * 60 + passed);
};

function notice(day: number, night: Night) {
  if (night.soldOut) return '간장 라멘 품절 · 마지막 주문';
  if (night.lastCall) return '마지막 주문 · 새 손님을 받지 않아요';
  const newcomer = Object.entries(GUESTS).find(
    ([, guest]) => guest.firstDay === day,
  )?.[0] as GuestType | undefined;
  if (newcomer && night.elapsed < NEWCOMER_MS && NEWCOMER[newcomer])
    return NEWCOMER[newcomer];
  return night.elapsed >= nightMs(day) - GAME_HOUR_MS
    ? '마감 1시간 전이에요'
    : '';
}

export function createHud(
  root: HTMLElement,
  dispatch: (action: Action) => void,
) {
  let current: GameState;
  let shown: 'ledger' | 'check' | undefined;
  const toggle = (next: typeof shown) => {
    shown = shown === next ? undefined : next;
    paint();
  };
  const send = (label: string, action: Action, parent: HTMLElement) =>
    button(label, () => dispatch(action), parent);

  const bar = element('div', 'bar', root);
  const who = element('div', '', bar);
  element('span', 'badge', who, '만드는 중');
  const queue = element('span', 'badge queue', who);
  const status = element('p', 'status', who);
  const actions = element('div', 'actions', bar);
  const book = button('장부', () => toggle('ledger'), actions, 'ghost');
  const open = button(
    '장사 시작',
    () => {
      if (current.phase !== 'prep') return;
      if (current.slots > 0 || sellable(current.stock, current.pot) === 0)
        toggle('check');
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

  const summary = element('div', 'summary', root);
  const earned = element('p', 'earned', summary);
  const ramen = element('p', '', summary);
  const tips = element('p', '', summary);
  const total = element('p', '', summary);
  const ranOut = element('p', '', summary, '간장 라멘이 품절이었어요');
  send('다음 날로', { kind: 'startNextDay' }, summary);

  const prep = createPrepPanel(root, dispatch);
  const board = createCuttingBoard(root, dispatch);
  const note = createNote(root);
  const ledger = createLedger(root, dispatch, () => toggle(undefined));
  const check = createOpenCheck(
    root,
    () => dispatch({ kind: 'openShop' }),
    () => toggle(undefined),
  );

  const cover = element('div', 'cover', root);
  element('p', '', cover, '잠시 멈췄어요');
  const resume = send('이어하기', { kind: 'resume' }, cover);

  function paint() {
    const state = current;
    const night = state.phase === 'service' ? state.night : undefined;
    const time = timeOfDay(state);
    const money = time ? `${won(state.money)} · ${time}` : won(state.money);
    setText(status, `${state.day}일차 · ${PHASE_LABEL[state.phase]}\n${money}`);

    const cutting = state.phase === 'prep' && Boolean(state.cutting);
    book.hidden = state.phase === 'closing' || cutting;
    book.setAttribute('aria-expanded', String(shown === 'ledger'));
    prep.render(state);
    board.render(state);
    note.render(state, Boolean(night) && shown === 'ledger');
    ledger.render(state, state.phase === 'prep' && shown === 'ledger');
    check.render(state, shown === 'check');

    open.hidden = state.phase !== 'prep' || cutting;
    stop.hidden = !night || night.lastCall;
    pause.hidden = !night;

    setText(warning, night ? notice(state.day, night) : '');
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
      setText(label, seatText(seat));
      patience.hidden = seat.kind !== 'waiting';
      if (seat.kind !== 'waiting') return;
      const left = (seat.leavesAt - night.elapsed) / seat.patience;
      fill.style.width = `${left * 100}%`;
      fill.classList.toggle('late', left <= 0.5);
    });

    cooking.render(state);

    summary.hidden = state.phase !== 'closing';
    if (state.phase === 'closing') {
      const ramenSum = ramenTotal(state.sales);
      const tipSum = tipTotal(state.sales);
      setText(earned, `오늘 번 돈 ${won(ramenSum + tipSum)}`);
      setText(ramen, `라멘 ${won(ramenSum)}`);
      setText(tips, `팁 ${won(tipSum)}`);
      setText(total, `가진 돈 ${won(state.money)}`);
      ranOut.hidden = !state.soldOut;
    }

    const opening = cover.hidden && Boolean(night?.paused);
    cover.hidden = !night?.paused;
    if (opening) resume.focus();
  }

  return {
    render(state: GameState) {
      if (state.phase !== current?.phase) shown = undefined;
      current = state;
      paint();
    },
    place(placement: Placement) {
      cooking.place(placement);
      seats.forEach(({ node }, index) => {
        const point = placement.seats[index];
        if (point) node.style.translate = `${point.x}px ${point.y}px`;
      });
    },
  };
}
