import type { App } from './app';
import { type Action, type GameState, newCampaign, reduce } from './sim/game';
import { loadPocha } from './stage/pocha';
import { createStage } from './stage/stage';
import { createStore, KEYS, probe } from './store';
import { createHud } from './ui/screens';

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

const store = createStore(
  probe(() => window.localStorage),
  `${Date.now()}-${Math.random()}`,
);
store.claim();

const titleScreen = (): App => {
  const loaded = store.load();
  return {
    screen: 'title',
    save: !loaded ? 'none' : loaded.kind === 'lost' ? 'lost' : 'ready',
    endings: store.endings(),
    saves: store.saves(),
  };
};

let app = titleScreen();
const hud = createHud(hudRoot, {
  dispatch,
  saves: store.saves,
  onNew: () => openPaused(newCampaign(Date.now())),
  onContinue: resumeSaved,
  onReclaim: () => {
    store.claim();
    resumeSaved();
  },
  onRecord: store.seeEnding,
  onRepayShown: () => stage.lightDecor(),
  onMoment: (index) => stage.playMoment(index),
  onLeave: () => {
    if (store.clear()) show(titleScreen());
    else stepAside();
  },
});
const stage = createStage(canvas, pocha, {
  onTime: (ms) => dispatch({ kind: 'tick', ms }),
  onDraw: hud.place,
  coveredByPanel: hud.coveredByPanel,
});

function show(next: App) {
  app = next;
  stage.render(app);
  hud.render(app);
}

function stepAside() {
  show({ screen: 'takenOver' });
}

function openPaused(opened: GameState) {
  const state = reduce(opened, { kind: 'pause' });
  if (store.save(state)) show({ screen: 'game', state });
  else stepAside();
}

function resumeSaved() {
  const loaded = store.load();
  if (loaded && loaded.kind !== 'lost') openPaused(loaded.state);
  else show(titleScreen());
}

function dispatch(action: Action) {
  if (app.screen !== 'game') return;
  const state = reduce(app.state, action);
  if (state === app.state) return;
  const keep = action.kind !== 'tick' || state.phase !== app.state.phase;
  if (keep && !store.save(state)) stepAside();
  else show({ screen: 'game', state });
}

function checkOwner() {
  if (app.screen !== 'takenOver' && !store.owns()) stepAside();
}

function pauseAndSave() {
  dispatch({ kind: 'pause' });
  if (app.screen === 'game' && !store.save(app.state)) stepAside();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseAndSave();
  else checkOwner();
});
window.addEventListener('pagehide', pauseAndSave);
window.addEventListener('pageshow', checkOwner);
window.addEventListener('blur', () => dispatch({ kind: 'pause' }));
window.addEventListener('storage', ({ key }) => {
  if (key === null || key === KEYS.owner) checkOwner();
});

show(app);
