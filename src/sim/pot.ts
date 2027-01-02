import { withoutFloatError } from './round';
import { type BrothId, SIMMER, type Stock } from './rules';
import type { Gear } from './shop';

/** null이면 빈 솥이다. lit이면 낮에 칸을 쓸 때마다 함께 끓는다. */
export type Pot = {
  readonly servings: number;
  readonly boneQuality: number;
  readonly simmered: number;
  readonly lostOvernight: number;
  readonly lit: boolean;
} | null;

export type Pots = Readonly<Record<BrothId, Pot>>;

export const NO_POTS: Pots = { soy: null, pork: null };

export const mapPots = (
  { soy, pork }: Pots,
  change: (pot: Pot, broth: BrothId) => Pot,
): Pots => ({ soy: change(soy, 'soy'), pork: change(pork, 'pork') });

export const newPot = (
  lit: boolean,
  boneQuality: number,
  { potServings }: Gear,
): Pot => ({
  servings: potServings,
  boneQuality,
  simmered: 1,
  lostOvernight: 0,
  lit,
});

export const simmer = (pot: Pot, slots: number): Pot =>
  pot?.lit
    ? { ...pot, simmered: Math.min(pot.simmered + slots, SIMMER.length) }
    : pot;

export const simmerPots = (pots: Pots, slots: number) =>
  mapPots(pots, (pot) => simmer(pot, slots));

export const strength = (simmered: number) => SIMMER[simmered - 1] ?? 1;

export const potQuality = (pot: NonNullable<Pot>) =>
  withoutFloatError(
    pot.boneQuality * strength(pot.simmered) - pot.lostOvernight,
  );

export const ladle = (pot: Pot): Pot =>
  pot && pot.servings > 1 ? { ...pot, servings: pot.servings - 1 } : null;

/** 솥에 남은 것, 끓는 중인 것, 뼈로 더 끓일 수 있는 것을 모두 센다. */
export const brothAhead = (
  { bone }: Stock,
  pot: Pot,
  { potBones, potServings }: Gear,
  reboil: object | null = null,
) =>
  (pot?.servings ?? 0) +
  (Math.floor(bone / potBones) + (reboil ? 1 : 0)) * potServings;
