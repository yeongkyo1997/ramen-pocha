import type { Ending } from './sim/debt';
import type { GameState } from './sim/game';

export type App =
  | {
      readonly screen: 'title';
      readonly save: 'none' | 'ready' | 'lost';
      readonly endings: readonly Ending[];
      readonly saves: boolean;
    }
  | { readonly screen: 'game'; readonly state: GameState }
  | { readonly screen: 'takenOver' };
