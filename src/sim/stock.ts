import {
  BUNDLES,
  guestsPerNight,
  type Ingredient,
  POT_SERVINGS,
  SOY_RAMEN,
  type Stock,
} from './rules';

export type Order = Readonly<Record<Ingredient, number>>;

const INGREDIENTS = Object.keys(BUNDLES) as Ingredient[];
const RECIPE = Object.entries(SOY_RAMEN) as [keyof Stock, number][];

export const EMPTY_STOCK: Stock = {
  noodle: 0,
  negi: 0,
  egg: 0,
  bone: 0,
  cutNegi: 0,
  cutEgg: 0,
  broth: 0,
};

export const NO_ORDER: Order = { noodle: 0, negi: 0, egg: 0, bone: 0 };

export const sellable = (stock: Stock) =>
  Math.min(...RECIPE.map(([item, amount]) => Math.floor(stock[item] / amount)));

export const useBowl = (stock: Stock): Stock => {
  const left = { ...stock };
  for (const [item, amount] of RECIPE) left[item] -= amount;
  return left;
};

export const orderCost = (order: Order) =>
  INGREDIENTS.reduce((sum, item) => sum + order[item] * BUNDLES[item].price, 0);

const servings: Readonly<Record<Ingredient, (stock: Stock) => number>> = {
  noodle: (stock) => stock.noodle,
  negi: (stock) => stock.negi + stock.cutNegi,
  egg: (stock) => stock.egg + stock.cutEgg,
  bone: (stock) => stock.broth + stock.bone * POT_SERVINGS,
};

const servingsPerBundle = (item: Ingredient) =>
  BUNDLES[item].amount * (item === 'bone' ? POT_SERVINGS : 1);

export function suggestOrder({
  day,
  money,
  stock,
}: {
  readonly day: number;
  readonly money: number;
  readonly stock: Stock;
}): { readonly order: Order; readonly short: boolean } {
  const guests = guestsPerNight(day);
  const order = { ...NO_ORDER };
  const ready = (item: Ingredient) =>
    servings[item](stock) + order[item] * servingsPerBundle(item);
  for (;;) {
    const [least] = INGREDIENTS.filter((item) => ready(item) < guests).sort(
      (a, b) => ready(a) - ready(b),
    );
    if (!least) return { order, short: false };
    if (orderCost(order) + BUNDLES[least].price > money)
      return { order, short: true };
    order[least] += 1;
  }
}
