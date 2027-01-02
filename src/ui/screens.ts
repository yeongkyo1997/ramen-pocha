import type { App } from '../app';
import type { Action } from '../sim/game';
import type { Placement } from '../stage/stage';
import { button, element } from './dom';
import { createGameHud, type Session } from './hud';
import { createTitle } from './title';

type Events = Omit<Session, 'signal'> & {
  dispatch(action: Action): void;
  onContinue(): void;
  onNew(): void;
  onReclaim(): void;
};

/**
 * 시작 화면, 게임 화면, 다른 탭 화면 가운데 하나를 보여준다. 게임 화면은 캠페인을
 * 열 때마다 새로 만들어서, 펼친 장부나 엔딩 문장 같은 기억이 남지 않는다.
 */
export function createHud(root: HTMLElement, events: Events) {
  const title = createTitle(root, events);
  const away = element('div', 'cover', root);
  away.setAttribute('role', 'alertdialog');
  element('p', '', away, '다른 탭에서 열렸어요');
  const reclaim = button('여기서 이어하기', events.onReclaim, away);

  let game: ReturnType<typeof open> | undefined;

  function open() {
    const node = element('div', 'session', root);
    const abort = new AbortController();
    const hud = createGameHud(node, events.dispatch, {
      ...events,
      signal: abort.signal,
    });
    return {
      hud,
      close() {
        abort.abort();
        node.remove();
      },
    };
  }

  return {
    render(app: App) {
      title.render(app.screen === 'title' ? app : null);
      const taken = away.hidden && app.screen === 'away';
      away.hidden = app.screen !== 'away';
      if (taken) reclaim.focus();
      if (app.screen === 'game') {
        game ??= open();
        game.hud.render(app.state);
      } else {
        game?.close();
        game = undefined;
      }
    },
    place: (placement: Placement) => game?.hud.place(placement),
    coveredByPanel: () => game?.hud.coveredByLedger() ?? title.covered(),
  };
}
