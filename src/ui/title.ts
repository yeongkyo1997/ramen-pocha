import type { App } from '../app';
import type { Ending } from '../sim/debt';
import { createConfirm } from './confirm';
import { button, coveredBy, element, setText } from './dom';
import { ENDINGS } from './ending';
import { createSoundSwitches, type SoundControl } from './sound';

type Title = Extract<App, { screen: 'title' }>;

const ENDING_ORDER = Object.keys(ENDINGS) as Ending[];

export function createTitle(
  root: HTMLElement,
  events: SoundControl & { onContinue(): void; onNew(): void },
) {
  const { onContinue, onNew } = events;
  const panel = element('section', 'title', root);
  panel.setAttribute('aria-label', '시작 화면');
  const head = element('div', 'title-head', panel);
  element('h1', '', head, '라멘 포차');
  element('span', 'badge', head, '만드는 중');
  const seen = element('ul', 'endings', panel);
  seen.setAttribute('aria-label', '본 엔딩');
  const slots = ENDING_ORDER.map((ending) => ({
    ending,
    slot: element('li', '', seen),
  }));
  const lost = element(
    'p',
    'title-note',
    panel,
    '저장한 캠페인을 읽을 수 없어요. 새로 시작해 주세요.',
  );
  const unsaved = element(
    'p',
    'title-note',
    panel,
    '이 브라우저에서는 저장이 안 돼요. 게임은 그대로 할 수 있어요.',
  );
  const actions = element('div', 'title-actions', panel);
  const resume = button('이어하기', onContinue, actions);
  let save: Title['save'] = 'none';
  const start = button(
    '새로 시작',
    () => {
      if (save !== 'ready') return onNew();
      ask(true);
    },
    actions,
  );
  const switches = createSoundSwitches(panel, events);
  element(
    'p',
    'credits',
    panel,
    '만든 것들 · 효과음 Stable Audio 3 Small SFX (Stability AI) · 음악 ACE Music V1 Flash',
  );
  const confirm = createConfirm(root, {
    name: '새로 시작 확인',
    back: '그만두기',
    accept: '새로 시작',
    onBack: () => ask(false),
    onAccept: () => {
      ask(false);
      onNew();
    },
  });
  function ask(asking: boolean) {
    confirm.render(asking ? '하던 캠페인이 지워져요.\n새로 시작할까요?' : null);
  }

  return {
    render(title: Title | null) {
      panel.hidden = !title;
      if (!title) return ask(false);
      save = title.save;
      switches.render();
      seen.hidden = title.endings.length === 0;
      for (const { ending, slot } of slots) {
        const known = title.endings.includes(ending);
        setText(slot, known ? ENDINGS[ending].name : '?');
        slot.classList.toggle('unseen', !known);
      }
      lost.hidden = save !== 'lost';
      unsaved.hidden = title.saves;
      resume.hidden = save !== 'ready';
      start.classList.toggle('ghost', save === 'ready');
    },
    covered: () => coveredBy(panel),
  };
}
