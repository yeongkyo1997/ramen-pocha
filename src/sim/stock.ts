import { toppingsOf } from './menu';
import { brothAhead, type Pot } from './pot';
import { guestsPerNight } from './reputation';
import {
  BUNDLES,
  CREDIT_SERVINGS,
  CUT,
  type Ingredient,
  MENUS,
  type MenuId,
  POT_SERVINGS,
  type Stock,
  SUPPLIERS,
  type SupplierId,
  type Topping,
} from './rules';

export type Order = Readonly<Record<Ingredient, number>>;

export const INGREDIENTS = Object.keys(BUNDLES) as Ingredient[];

export const EMPTY_STOCK: Stock = {
  noodle: 0,
  negi: 0,
  egg: 0,
  chashu: 0,
  bone: 0,
  cutNegi: 0,
  cutEgg: 0,
  cutChashu: 0,
};

export const NO_ORDER: Order = {
  noodle: 0,
  negi: 0,
  egg: 0,
  chashu: 0,
  bone: 0,
};

export const sellable = (stock: Stock, pot: Pot, menus: readonly MenuId[]) =>
  Math.max(
    ...menus.map((menu) =>
      Math.min(
        brothAhead(stock, pot),
        stock.noodle,
        ...toppingsOf([menu]).map((topping) =>
          Math.floor(stock[CUT[topping]] / MENUS[menu].toppings[topping]),
        ),
      ),
    ),
  );

function perBowl(menus: readonly MenuId[]): Order {
  const average = (topping: Topping) =>
    menus.reduce((sum, menu) => sum + MENUS[menu].toppings[topping], 0) /
    menus.length;
  return {
    noodle: 1,
    negi: average('negi'),
    egg: average('egg'),
    chashu: average('chashu'),
    bone: 1,
  };
}

export const bundlePrice = (item: Ingredient, from: SupplierId) =>
  BUNDLES[item].price * SUPPLIERS[from].priceTimes;

export const orderCost = (order: Order, from: SupplierId) =>
  INGREDIENTS.reduce(
    (sum, item) => sum + order[item] * bundlePrice(item, from),
    0,
  );

const servings: Readonly<
  Record<Ingredient, (stock: Stock, pot: Pot) => number>
> = {
  noodle: (stock) => stock.noodle,
  negi: (stock) => stock.negi + stock.cutNegi,
  egg: (stock) => stock.egg + stock.cutEgg,
  chashu: (stock) => stock.chashu + stock.cutChashu,
  bone: brothAhead,
};

const servingsPerBundle = (item: Ingredient) =>
  BUNDLES[item].amount * (item === 'bone' ? POT_SERVINGS : 1);

export function suggestOrder(
  {
    day,
    reputation,
    repaid,
    money,
    stock,
    pot,
    menus,
  }: {
    readonly day: number;
    readonly reputation: number;
    readonly repaid: number;
    readonly money: number;
    readonly stock: Stock;
    readonly pot: Pot;
    readonly menus: readonly MenuId[];
  },
  from: SupplierId,
): { readonly order: Order; readonly short: boolean } {
  const guests = guestsPerNight({ day, reputation, repaid });
  return fill(stock, pot, perBowl(menus), guests, from, money);
}

export function creditOrder({
  money,
  stock,
  pot,
}: {
  readonly money: number;
  readonly stock: Stock;
  readonly pot: Pot;
}): Order | null {
  const { order } = fill(
    stock,
    pot,
    perBowl(['soy']),
    CREDIT_SERVINGS,
    'wholesale',
    Number.POSITIVE_INFINITY,
  );
  return orderCost(order, 'wholesale') > money ? order : null;
}

function fill(
  stock: Stock,
  pot: Pot,
  need: Order,
  target: number,
  from: SupplierId,
  money: number,
): { readonly order: Order; readonly short: boolean } {
  const order = { ...NO_ORDER };
  const ready = (item: Ingredient) =>
    (servings[item](stock, pot) + order[item] * servingsPerBundle(item)) /
    need[item];
  const used = INGREDIENTS.filter((item) => need[item] > 0);
  for (;;) {
    const [least] = used
      .filter((item) => ready(item) < target)
      .sort((a, b) => ready(a) - ready(b));
    if (!least) return { order, short: false };
    if (orderCost(order, from) + bundlePrice(least, from) > money)
      return { order, short: true };
    order[least] += 1;
  }
}
