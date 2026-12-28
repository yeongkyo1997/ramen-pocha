import { type Action, initialState, reduce } from './sim/game';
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

let state = initialState;
const stage = createStage(canvas, pocha);
const hud = createHud(hudRoot, dispatch);

function dispatch(action: Action) {
  state = reduce(state, action);
  render();
}

function render() {
  stage.render(state);
  hud.render(state);
}

render();
