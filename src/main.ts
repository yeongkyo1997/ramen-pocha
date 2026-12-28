import { type Action, initialState, reduce } from './sim/game';
import { createStage } from './stage/stage';
import { createHud } from './ui/hud';

const canvas = document.querySelector<HTMLCanvasElement>('#stage');
const hudRoot = document.querySelector<HTMLElement>('#hud');
if (!canvas || !hudRoot)
  throw new Error('index.html에 #stage와 #hud가 필요합니다.');

let state = initialState;
const stage = createStage(canvas);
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
