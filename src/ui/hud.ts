import type { Action, GameState, Night, Phase, SeatIndex } from '../sim/game';
import { HOUR_MS, nightMs, OPENING_HOUR } from '../sim/rules';

const PHASE_LABEL: Record<Phase, string> = {
  prep: '낮 준비',
  service: '밤 영업',
  closing: '마감 정산',
};

const won = (amount: number) => `${amount.toLocaleString('ko-KR')}원`;

/** 10분 단위의 게임 속 시각. */
function clockText(elapsed: number) {
  const minutes = OPENING_HOUR * 60 + Math.floor((elapsed / HOUR_MS) * 6) * 10;
  const hour = Math.floor(minutes / 60);
  const name = hour < 21 ? '저녁' : '밤';
  return `${name} ${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')}`;
}

function notice(day: number, night: Night) {
  if (night.lastCall) return '마지막 주문 · 새 손님을 받지 않아요';
  return night.elapsed >= nightMs(day) - HOUR_MS ? '마감 1시간 전이에요' : '';
}

/** 화면은 밤 영업 중에 프레임마다 그리므로 요소를 한 번만 만들고 내용만 바꾼다. */
export function createHud(
  root: HTMLElement,
  dispatch: (action: Action) => void,
) {
  function element<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string,
    parent: HTMLElement,
    text = '',
  ) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    parent.append(node);
    return node;
  }

  function button(
    label: string,
    action: Action,
    parent: HTMLElement,
    className = '',
  ) {
    const node = element('button', className, parent, label);
    node.type = 'button';
    node.onclick = () => dispatch(action);
    return node;
  }

  const bar = element('div', 'bar', root);
  const status = element('p', 'status', bar);
  const actions = element('div', 'actions', bar);
  const open = button('장사 시작', { kind: 'openShop' }, actions);
  const stop = button('그만 받기', { kind: 'stopSeating' }, actions);
  const pause = button('멈춤', { kind: 'pause' }, actions);
  const warning = element('p', 'notice', root);
  warning.setAttribute('role', 'status');

  const seats = ([0, 1, 2] as const satisfies readonly SeatIndex[]).map(
    (seat) => button('', { kind: 'serve', seat }, root, 'seat'),
  );

  const summary = element('div', 'summary', root);
  const earned = element('p', 'earned', summary);
  const total = element('p', '', summary);
  button('다음 날로', { kind: 'startNextDay' }, summary);

  const cover = element('div', 'cover', root);
  element('p', '', cover, '잠시 멈췄어요');
  const resume = button('이어하기', { kind: 'resume' }, cover);

  const setText = (node: HTMLElement, text: string) => {
    if (node.textContent !== text) node.textContent = text;
  };

  return {
    render(state: GameState) {
      const night = state.phase === 'service' ? state.night : undefined;
      const head = `${state.day}일차 · ${PHASE_LABEL[state.phase]} · ${won(state.money)}`;
      setText(status, night ? `${head}\n${clockText(night.elapsed)}` : head);

      open.hidden = state.phase !== 'prep';
      stop.hidden = !night || night.lastCall;
      pause.hidden = !night;

      setText(warning, night ? notice(state.day, night) : '');
      warning.hidden = !warning.textContent;

      seats.forEach((node, index) => {
        const seat = night?.seats[index];
        node.hidden = !seat;
        node.disabled = seat?.kind !== 'waiting';
        if (seat)
          setText(node, seat.kind === 'waiting' ? '라멘 내기' : '먹는 중');
      });

      summary.hidden = state.phase !== 'closing';
      if (state.phase === 'closing') {
        setText(earned, `오늘 번 돈 ${won(state.earned)}`);
        setText(total, `가진 돈 ${won(state.money)}`);
      }

      const opening = cover.hidden && Boolean(night?.paused);
      cover.hidden = !night?.paused;
      if (opening) resume.focus();
    },
    place(points: readonly { readonly x: number; readonly y: number }[]) {
      seats.forEach((node, index) => {
        const point = points[index];
        if (point) node.style.translate = `${point.x}px ${point.y}px`;
      });
    },
  };
}
