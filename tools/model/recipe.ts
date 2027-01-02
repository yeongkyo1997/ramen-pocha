import { Color } from 'three';
import type { Body } from './source';

/**
 * 게임에서 따로 움직이거나 누를 수 있는 노드. 여기와 아래 `partOf`에 없는 몸체는 `cart`로 합쳐진다.
 * `x`는 한 몸체에 여러 개가 함께 그려져 있을 때 삼각형을 나누는 범위(mm)다.
 */
type Rule = {
  readonly node: string;
  readonly bodies: RegExp;
  readonly x?: readonly [min: number, max: number];
};

export const STATIC_NODE = 'cart';

const POT = /^(pots|broth|pots_scallion|pots_oil)$/;
const BASKET = /^(baskets|basket_handles)$/;
const TUB = /^(tubs|scallion|chashu|eggs|toppings_.*)$/;

const rules: readonly Rule[] = [
  ...['fl', 'fr', 'rl', 'rr'].map((at) => ({
    node: `lantern_${at}`,
    bodies: new RegExp(`_lantern_${at}$`),
  })),
  ...['a', 'b', 'c', 'd', 'e'].map((id) => ({
    node: `stool_${id}`,
    bodies: new RegExp(`(^|_)stool_${id}$`),
  })),
  { node: 'pot_left', bodies: POT, x: [-Infinity, -386] },
  { node: 'pot_right', bodies: POT, x: [-386, Infinity] },
  { node: 'tub_eggs', bodies: TUB, x: [-Infinity, -200] },
  { node: 'tub_chashu', bodies: TUB, x: [-200, -34] },
  { node: 'tub_scallion', bodies: TUB, x: [-34, Infinity] },
];

export const FRAME = 'frame';

const FRAME_MEMBERS: readonly (readonly [node: string, feature: RegExp])[] = [
  ['roof', /^(ridge|barge|rafter|ties|king|knee|side_rails|hang_rail)/],
  ['shelf', /^(jar_shelf|shelf_back)/],
  ['tools', /^tool_/],
];

export const memberOf = (feature: string): string =>
  FRAME_MEMBERS.find(([, pattern]) => pattern.test(feature))?.[0] ??
  STATIC_NODE;

const WHOLE: readonly (readonly [node: string, bodies: RegExp])[] = [
  ['roof', /^(canvas_|noren|frame_endgrain)/],
  ['signs', /^(signs|sign_ink|menus)/],
  ['tools', /^(tools|tool_handles)$/],
];

type Bounds = {
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
};

const ON_SHELF = /^(jar_|lid_|jars_|bowls|bowl_bands)/;
const ROOF_PEG_BOTTOM = 1760;
const SHELF_ITEM_BOTTOM = 1400;
const COOK_COUNTER_TOP = 754;

const isBowlOnBoardSpot = (body: Body, { min, max }: Bounds) =>
  body.name === 'bowls' && min[1] > 400 && max[2] < 820;

export function partOf(body: Body, bounds: Bounds) {
  const whole = WHOLE.find(([, pattern]) => pattern.test(body.name));
  if (whole) return whole[0];
  const bottom = bounds.min[2];
  if (body.name === 'frame_peg' && bottom >= ROOF_PEG_BOTTOM) return 'roof';
  if (ON_SHELF.test(body.name) && bottom > SHELF_ITEM_BOTTOM) return 'shelf';
  if (isBowlOnBoardSpot(body, bounds)) return null;
  return undefined;
}

export const board: Body = box(
  'board',
  '#e8c48a',
  [-340, 395, COOK_COUNTER_TOP],
  [160, 625, COOK_COUNTER_TOP + 22],
);

function box(
  name: string,
  color: string,
  min: Bounds['min'],
  max: Bounds['max'],
): Body {
  const corners = Array.from({ length: 8 }, (_, i) =>
    [0, 1, 2].map((k) => ((i >> k) & 1 ? max : min)[k] ?? 0),
  );
  const faces = [
    [0, 2, 3, 1],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 6, 7, 3],
    [0, 4, 6, 2],
    [1, 3, 7, 5],
  ];
  const indices = faces.flatMap(([a = 0, b = 0, c = 0, d = 0]) => [
    a,
    b,
    c,
    a,
    c,
    d,
  ]);
  return {
    name,
    color,
    origin: [0, 0, 0],
    positions: new Float32Array(corners.flat()),
    indices: new Uint32Array(indices),
    features: [],
  };
}

export function nodeOf(body: Body, x: number): string {
  if (body.name === 'board') return 'board';
  const side = x < 470 ? 'left' : 'right';
  // 건지개가 비면 숨길 수 있게 면은 따로 둔다.
  if (body.name === 'baskets_noodles') return `noodles_${side}`;
  if (BASKET.test(body.name)) return `basket_${side}`;
  const rule = rules.find(
    (r) => r.bodies.test(body.name) && (!r.x || (x >= r.x[0] && x < r.x[1])),
  );
  return rule?.node ?? STATIC_NODE;
}

/** 스스로 빛나는 종이. 조명을 받지 않는 재질로 내보내고 게임이 밝기를 정한다. */
export const isGlowing = (body: Body) =>
  /^(core|mid|ends|hot|warm)_lantern_/.test(body.name);

/** 초롱 가운데에서 위아래로 떨어진 거리(mm)와 그 높이의 색. */
const GLOW: readonly (readonly [number, string])[] = [
  [0, '#ffc455'],
  [45, '#ffa23c'],
  [95, '#f0641f'],
  [140, '#dc3f1a'],
  [175, '#c22f18'],
];

export function glowAt(height: number): Color {
  const z = Math.abs(height);
  const next = GLOW.findIndex(([at]) => at >= z);
  const [z1, to] = GLOW.at(next) ?? [0, '#fff'];
  const [z0, from] = GLOW[Math.max(0, next - 1)] ?? [0, '#fff'];
  const t = next <= 0 || z1 === z0 ? 1 : (z - z0) / (z1 - z0);
  return new Color(from).lerp(new Color(to), t);
}

/** 이만큼(mm)까지 원본에서 벗어나도 된다. */
export function tolerance(body: Body): number {
  if (/_lantern_/.test(body.name)) return 1.6;
  if (/grain|ink|label|stitch|signs|menus|bowl/.test(body.name)) return 0.8;
  return 2;
}
