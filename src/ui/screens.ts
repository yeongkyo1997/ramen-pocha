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
      const taken = away.hidden && app.screen === 'takenOver';
      away.hidden = app.screen !== 'takenOver';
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
