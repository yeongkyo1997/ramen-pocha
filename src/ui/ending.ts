import { type Ending, endingOf, owed } from '../sim/debt';
import type { GameState } from '../sim/game';
import { stageOf } from '../sim/reputation';
import { MOMENT_MS } from '../stage/ending';
import { STAGE_NAME } from './closing';
import { button, element, setText, won } from './dom';
import type { Session } from './hud';

type Ended = Extract<GameState, { phase: 'ending' }>;

export const ENDINGS: Readonly<
  Record<Ending, { readonly name: string; readonly lines: readonly string[] }>
> = {
  unpaid: {
    name: '못 갚음',
    lines: [
      '빚을 다 갚지 못했다.',
      '포차의 불이 꺼졌다.',
      '골목에는 빈자리만 남았다.',
    ],
  },
  paid: {
    name: '다 갚음',
    lines: [
      '마지막 빚을 갚았다.',
      '이제 이 포차는 내 것이다.',
      '오늘도 불을 켠다.',
    ],
  },
  shop: {
    name: '가게 마련',
    lines: [
      '마지막 빚을 갚았다.',
      '모은 돈으로 골목에 작은 가게를 얻었다.',
      '새 가게에 첫 불을 켠다.',
    ],
  },
};

export function createEnding(
  root: HTMLElement,
  { signal, onRecord, onMoment, onLeave }: Session,
) {
  let advance = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let playing: Ended | undefined;
  signal.addEventListener('abort', () => clearTimeout(timer));

  const scene = button('', () => advance(), root, 'ending-scene');
  scene.dataset.sound = 'none';
  const sentence = element('span', '', scene);
  sentence.setAttribute('aria-live', 'polite');

  const record = element('section', 'record', root);
  record.setAttribute('aria-label', '캠페인 기록');
  const title = element('p', 'earned', record);
  const row = (label: string) => {
    const node = element('p', 'line', record);
    const name = element('span', '', node, label);
    return { name, value: element('span', '', node) };
  };
  const bowls = row('판 그릇');
  const best = row('최고 등급');
  const left = row('남은 돈');
  const reputation = row('평판');
  const leave = button('처음 화면으로', onLeave, record);

  function showRecord(state: Ended) {
    const ending = endingOf(state);
    onRecord(ending);
    scene.hidden = true;
    record.hidden = false;
    setText(title, ENDINGS[ending].name);
    setText(bowls.value, `${state.record.bowls}그릇`);
    setText(best.value, `${state.record.best}번`);
    setText(left.name, ending === 'unpaid' ? '남은 빚' : '남은 돈');
    setText(
      left.value,
      won(ending === 'unpaid' ? owed(state.repaid) : state.money),
    );
    setText(reputation.value, STAGE_NAME[stageOf(state.reputation)] ?? '');
    leave.focus();
  }

  function play(state: Ended, index: number) {
    clearTimeout(timer);
    onMoment(index);
    const text = ENDINGS[endingOf(state)].lines[index];
    if (text === undefined) return showRecord(state);
    setText(sentence, text);
    advance = () => play(state, index + 1);
    timer = setTimeout(advance, MOMENT_MS);
  }

  function restartOnReturn() {
    if (!playing || scene.hidden) return;
    if (document.hidden) clearTimeout(timer);
    else play(playing, 0);
  }
  document.addEventListener('visibilitychange', restartOnReturn, { signal });

  return {
    render(state: GameState) {
      if (state.phase !== 'ending') {
        clearTimeout(timer);
        playing = undefined;
        scene.hidden = true;
        record.hidden = true;
        return;
      }
      if (playing) return;
      playing = state;
      record.hidden = true;
      scene.hidden = false;
      play(state, 0);
      scene.focus();
    },
  };
}
