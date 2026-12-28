import type { Action, GameState, Phase } from '../sim/game';

const phaseView: Record<
  Phase,
  { label: string; button: string; action: Action }
> = {
  prep: { label: '낮 준비', button: '장사 시작', action: { kind: 'openShop' } },
  service: {
    label: '밤 영업',
    button: '영업 마감',
    action: { kind: 'closeShop' },
  },
  closing: {
    label: '마감 정산',
    button: '다음 날로',
    action: { kind: 'startNextDay' },
  },
};

export function createHud(
  root: HTMLElement,
  dispatch: (action: Action) => void,
) {
  const status = document.createElement('p');
  const button = document.createElement('button');
  button.type = 'button';
  root.append(status, button);

  return {
    render(state: GameState) {
      const view = phaseView[state.phase];
      status.textContent = `${state.day}일차 · ${view.label} · ${state.money.toLocaleString('ko-KR')}원`;
      button.textContent = view.button;
      button.onclick = () => dispatch(view.action);
    },
  };
}
