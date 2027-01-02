import { mapPots, type Pots, potQuality } from './pot';
import { withoutFloatError } from './round';
import {
  type BrothId,
  DISCARD_BELOW,
  FRESHNESS_LEAST,
  NIGHT_LOSS,
  type Perishable,
  type Quality,
  type Stock,
} from './rules';

export type Freshness = 'fresh' | 'okay' | 'wilted';

type Solid = Exclude<Perishable, 'broth'>;

export type Discarded = { readonly amount: number } & (
  | { [Item in Solid]: { readonly item: Item } }[Solid]
  | { readonly item: 'broth'; readonly broth: BrothId }
);

type Lot = { readonly amount: number; readonly quality: number };

export const mixedQuality = (held: Lot, added: Lot) =>
  added.amount === 0
    ? held.quality
    : withoutFloatError(
        (held.quality * held.amount + added.quality * added.amount) /
          (held.amount + added.amount),
      );

export const freshnessOf = (quality: number): Freshness =>
  quality >= FRESHNESS_LEAST.fresh
    ? 'fresh'
    : quality >= FRESHNESS_LEAST.okay
      ? 'okay'
      : 'wilted';

const nightLoss = (item: Perishable, solidTimes: number) =>
  NIGHT_LOSS[item] * (item === 'broth' ? 1 : solidTimes);

const afterNight = (quality: number, item: Perishable, solidTimes: number) =>
  withoutFloatError(quality - nightLoss(item, solidTimes));

export const isLastNight = (
  quality: number,
  item: Perishable,
  solidTimes = 1,
) => afterNight(quality, item, solidTimes) < DISCARD_BELOW;

const AGING_STOCK = ['noodle', 'cutNegi', 'cutEgg', 'cutChashu'] as const;

export function passNight(
  stock: Stock,
  quality: Quality,
  pots: Pots,
  solidTimes: number,
) {
  const left = { ...stock };
  const aged = { ...quality };
  const discarded: Discarded[] = [];
  for (const item of AGING_STOCK) {
    if (stock[item] === 0) continue;
    aged[item] = afterNight(quality[item], item, solidTimes);
    if (aged[item] >= DISCARD_BELOW) continue;
    discarded.push({ item, amount: stock[item] });
    left[item] = 0;
  }
  const soups = mapPots(pots, (pot, broth) => {
    const soup = pot && {
      ...pot,
      lostOvernight: pot.lostOvernight + NIGHT_LOSS.broth,
    };
    if (!soup || potQuality(soup) >= DISCARD_BELOW) return soup;
    discarded.push({ item: 'broth', broth, amount: soup.servings });
    return null;
  });
  return { stock: left, quality: aged, pots: soups, discarded };
}
