export type Phase = 'prep' | 'service' | 'closing';

export type GameState = {
  readonly day: number;
  readonly money: number;
  readonly phase: Phase;
};

export type Action =
  | { readonly kind: 'openShop' }
  | { readonly kind: 'closeShop' }
  | { readonly kind: 'startNextDay' };

export const initialState: GameState = {
  day: 1,
  money: 100_000,
  phase: 'prep',
};

/** 현재 단계에서 할 수 없는 행동이면 같은 state 객체를 그대로 돌려준다. */
export function reduce(state: GameState, action: Action): GameState {
  switch (action.kind) {
    case 'openShop':
      return state.phase === 'prep' ? { ...state, phase: 'service' } : state;
    case 'closeShop':
      return state.phase === 'service' ? { ...state, phase: 'closing' } : state;
    case 'startNextDay':
      return state.phase === 'closing'
        ? { ...state, day: state.day + 1, phase: 'prep' }
        : state;
    default: {
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}
