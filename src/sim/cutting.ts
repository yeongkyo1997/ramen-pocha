import {
  EGG_TAPS,
  EGGS_PER_CUT,
  NEGI_SLICE_WIDTH,
  NEGI_SLICES,
  THICKNESS_LOSS,
  THICKNESS_SLACK,
  TORN_LOSS,
  TORN_MS,
  TORN_SIDE,
  type Topping,
} from './rules';

/** 400x400 도마 위의 좌표. */
export type Point = { readonly x: number; readonly y: number };

export type Piece = 'on' | 'peeled' | 'torn';

export type Cutting = { readonly count: number } & (
  | { readonly ingredient: 'negi'; readonly widths: readonly number[] }
  | {
      readonly ingredient: 'egg';
      readonly done: number;
      readonly taps: number;
      readonly shell: readonly Piece[];
      readonly torn: number;
    }
);
export type NegiCutting = Extract<Cutting, { ingredient: 'negi' }>;
export type EggCutting = Extract<Cutting, { ingredient: 'egg' }>;

export type CutWord = 'perfect' | 'thick' | 'thin' | 'tap' | 'peeled' | 'torn';

export type Stroke = {
  readonly cutting: Cutting;
  readonly word: CutWord;
  /** 손질이 끝났을 때만 점수가 있다. */
  readonly score: number | null;
};

export const NEGI_LINE_Y = 200;
export const NEGI_RIGHT = 350;
const NEGI_LEAST_X = 30;
const NEGI_STUB_X = 60;
const NEGI_LEAST_WIDTH = 3;
const PERFECT_SLICE = 90;

export const EGG_CENTER: Point = { x: 200, y: 200 };
export const EGG_RADIUS: Point = { x: 90, y: 115 };
export const SHELL_ANGLES: readonly number[] = [0, 1, 2, 3].map(
  (piece) => (piece * Math.PI) / 2 + Math.PI / 4,
);
const GRIP: Point = { x: 45, y: 60 };
const GRIP_REACH = 55;
const PEEL_DISTANCE = 60;

const WHOLE_SHELL: readonly Piece[] = SHELL_ANGLES.map(() => 'on');

export const newCutting = (ingredient: Topping, count: number): Cutting =>
  ingredient === 'negi'
    ? { ingredient, count, widths: [] }
    : { ingredient, count, done: 0, taps: 0, shell: WHOLE_SHELL, torn: 0 };

const clampScore = (score: number) => Math.min(Math.max(score, 0), 100);

export const sliceScore = (width: number) =>
  clampScore(
    100 -
      Math.max(
        0,
        Math.abs(width - NEGI_SLICE_WIDTH) / NEGI_SLICE_WIDTH - THICKNESS_SLACK,
      ) *
        THICKNESS_LOSS,
  );

export const negiEdge = ({ widths }: NegiCutting) =>
  widths.reduce((edge, width) => edge - width, NEGI_RIGHT);

export function slice(
  cutting: NegiCutting,
  from: Point,
  to: Point,
): Stroke | null {
  if (!(from.y < NEGI_LINE_Y && to.y >= NEGI_LINE_Y)) return null;
  const x =
    from.x + ((to.x - from.x) * (NEGI_LINE_Y - from.y)) / (to.y - from.y);
  const width = negiEdge(cutting) - x;
  if (!(width >= NEGI_LEAST_WIDTH && x >= NEGI_LEAST_X)) return null;
  const next = { ...cutting, widths: [...cutting.widths, width] };
  const score = sliceScore(width);
  const finished = next.widths.length >= NEGI_SLICES || x < NEGI_STUB_X;
  return {
    cutting: next,
    word:
      score >= PERFECT_SLICE
        ? 'perfect'
        : width > NEGI_SLICE_WIDTH
          ? 'thick'
          : 'thin',
    score: finished
      ? Math.round(
          next.widths.reduce((sum, each) => sum + sliceScore(each), 0) /
            next.widths.length,
        )
      : null,
  };
}

export function tapEgg(cutting: EggCutting, at: Point): Stroke | null {
  const inside =
    Math.hypot(
      (at.x - EGG_CENTER.x) / EGG_RADIUS.x,
      (at.y - EGG_CENTER.y) / EGG_RADIUS.y,
    ) < 1;
  return cutting.taps < EGG_TAPS && inside
    ? {
        cutting: { ...cutting, taps: cutting.taps + 1 },
        word: 'tap',
        score: null,
      }
    : null;
}

export const gripPoint = (angle: number): Point => ({
  x: EGG_CENTER.x + Math.cos(angle) * GRIP.x,
  y: EGG_CENTER.y + Math.sin(angle) * GRIP.y,
});

export function gripped({ taps, shell }: EggCutting, from: Point) {
  if (taps < EGG_TAPS) return null;
  const found = SHELL_ANGLES.findIndex((angle, piece) => {
    const grip = gripPoint(angle);
    return (
      shell[piece] === 'on' &&
      Math.hypot(from.x - grip.x, from.y - grip.y) < GRIP_REACH
    );
  });
  return found === -1 ? null : found;
}

/** 조각이 바깥으로 밀려난 거리. */
export function pushedOut(piece: number, from: Point, to: Point) {
  const angle = SHELL_ANGLES[piece] ?? 0;
  return Math.max(
    0,
    (to.x - from.x) * Math.cos(angle) + (to.y - from.y) * Math.sin(angle),
  );
}

export function peelEgg(
  cutting: EggCutting,
  from: Point,
  to: Point,
  ms: number,
): Stroke | null {
  const found = gripped(cutting, from);
  if (found === null || !(pushedOut(found, from, to) > PEEL_DISTANCE))
    return null;
  const angle = SHELL_ANGLES[found] ?? 0;
  const sideways = Math.abs(
    (to.y - from.y) * Math.cos(angle) - (to.x - from.x) * Math.sin(angle),
  );
  const tore = sideways > TORN_SIDE || ms < TORN_MS;
  const word = tore ? 'torn' : 'peeled';
  const torn = cutting.torn + (tore ? 1 : 0);
  const shell = cutting.shell.map((piece, index) =>
    index === found ? word : piece,
  );
  if (shell.includes('on'))
    return { cutting: { ...cutting, shell, torn }, word, score: null };
  const done = cutting.done + 1;
  return done < EGGS_PER_CUT
    ? {
        cutting: { ...cutting, done, taps: 0, shell: WHOLE_SHELL, torn },
        word,
        score: null,
      }
    : {
        cutting: { ...cutting, done, shell, torn },
        word,
        score: clampScore(100 - torn * TORN_LOSS),
      };
}
