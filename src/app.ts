import type { Ending } from './sim/debt';
import type { GameState } from './sim/game';

/** 앱이 보여주는 것. 3D 화면과 DOM 화면이 모두 이 값 하나를 그린다. */
export type App =
  | {
      readonly screen: 'title';
      readonly save: 'none' | 'ready' | 'lost';
      readonly endings: readonly Ending[];
      readonly saves: boolean;
    }
  | { readonly screen: 'game'; readonly state: GameState }
  /** 다른 탭이 캠페인을 가져갔다. */
  | { readonly screen: 'away' };
