import type { InLine, Seat } from '../sim/game';
import type { Grade } from '../sim/grade';

export const FIDGET_MS = 10_000;
export const PEEK_MS = 5_000;
export const REACT_MS = 2_000;

export type Gesture = 'wait' | 'fidget' | 'peek' | 'eat' | Grade;

export function gestureOf(
  entry: NonNullable<Seat> | InLine,
  elapsed: number,
): Gesture {
  const left = entry.leavesAt - elapsed;
  if (!('kind' in entry)) return left <= PEEK_MS ? 'peek' : 'wait';
  if (entry.kind === 'waiting') return left <= FIDGET_MS ? 'fidget' : 'wait';
  return left <= REACT_MS ? entry.grade : 'eat';
}
