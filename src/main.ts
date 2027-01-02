import { type Action, newCampaign, reduce } from './sim/game';
import { loadPocha } from './stage/pocha';
import { createStage } from './stage/stage';
import { createHud } from './ui/hud';

const canvas = document.querySelector<HTMLCanvasElement>('#stage');
const hudRoot = document.querySelector<HTMLElement>('#hud');
if (!canvas || !hudRoot)
  throw new Error('index.html에 #stage와 #hud가 필요합니다.');

hudRoot.textContent = '포차를 준비하는 중…';
const pocha = await loadPocha().catch((error: unknown) => {
  hudRoot.textContent = '포차 모델을 불러오지 못했습니다. 새로고침해 주세요.';
  throw error;
});
hudRoot.textContent = '';

let state = newCampaign(Date.now());
const hud = createHud(hudRoot, dispatch);
const stage = createStage(canvas, pocha, {
  onTime: (ms) => dispatch({ kind: 'tick', ms }),
  onDraw: hud.place,
  coveredByLedger: hud.coveredByLedger,
});

function dispatch(action: Action) {
  const next = reduce(state, action);
  if (next === state) return;
  state = next;
  render();
}

function render() {
  stage.render(state);
  hud.render(state);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) dispatch({ kind: 'pause' });
});
window.addEventListener('blur', () => dispatch({ kind: 'pause' }));

render();
