import { Color } from 'three';
import type { Body } from './source';

/**
 * 게임에서 따로 움직이거나 누를 수 있는 노드. 여기에 없는 몸체는 모두 `cart`로 합쳐진다.
 * `x`는 한 몸체에 여러 개가 함께 그려져 있을 때 삼각형을 나누는 범위(mm)다.
 */
type Rule = {
  readonly node: string;
  readonly bodies: RegExp;
  readonly x?: readonly [min: number, max: number];
};

export const STATIC_NODE = 'cart';

const POT = /^(pots|broth|pots_scallion|pots_oil)$/;
const BASKET = /^(baskets|basket_handles|baskets_noodles)$/;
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

export function nodeOf(body: Body, x: number): string {
  if (BASKET.test(body.name)) return x < 470 ? 'basket_left' : 'basket_right';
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
