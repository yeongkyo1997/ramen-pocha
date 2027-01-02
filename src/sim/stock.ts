import type { Calendar } from './calendar';
import { toppingsOf } from './menu';
import { brothAhead, type Pots } from './pot';
import { guestsPerNight } from './reputation';
import { withoutFloatError } from './round';
import {
  BROTHS,
  type BrothId,
  BUNDLES,
  CREDIT_SERVINGS,
  CUT,
  type Ingredient,
  MENUS,
  type MenuId,
  SALE_PRICE_TIMES,
  type ShopId,
  type Stock,
  SUPPLIERS,
  type SupplierId,
  type Topping,
} from './rules';
import { type Gear, gearOf } from './shop';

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

export const cutCount = (
  {
    stock,
    owned,
  }: { readonly stock: Stock; readonly owned: readonly ShopId[] },
  item: Topping,
) => Math.min(stock[item], BUNDLES[item].amount * gearOf(owned).cutBundles);

export const sellable = ({
  stock,
  pots,
  menus,
  owned,
}: {
  readonly stock: Stock;
  readonly pots: Pots;
  readonly menus: readonly MenuId[];
  readonly owned: readonly ShopId[];
}) =>
  Math.max(
    ...menus.map((menu) =>
      Math.min(
        brothAhead(stock, pots[MENUS[menu].broth], gearOf(owned)),
        stock.noodle,
        ...toppingsOf([menu]).map((topping) =>
          Math.floor(stock[CUT[topping]] / MENUS[menu].toppings[topping]),
        ),
      ),
    ),
  );

function perBowl(menus: readonly MenuId[]) {
  const average = (topping: Topping) =>
    menus.reduce((sum, menu) => sum + MENUS[menu].toppings[topping], 0) /
    menus.length;
  return {
    noodle: 1,
    negi: average('negi'),
    egg: average('egg'),
    chashu: average('chashu'),
  };
}

export const bundlePrice = (
  item: Ingredient,
  from: SupplierId,
  sale: Topping | null,
) =>
  BUNDLES[item].price *
  SUPPLIERS[from].priceTimes *
  (item === sale ? SALE_PRICE_TIMES : 1);

export const orderCost = (
  order: Order,
  from: SupplierId,
  sale: Topping | null,
) =>
  INGREDIENTS.reduce(
    (sum, item) => sum + order[item] * bundlePrice(item, from, sale),
    0,
  );

const servings: Readonly<
  Record<Exclude<Ingredient, 'bone'>, (stock: Stock) => number>
> = {
  noodle: (stock) => stock.noodle,
  negi: (stock) => stock.negi + stock.cutNegi,
  egg: (stock) => stock.egg + stock.cutEgg,
  chashu: (stock) => stock.chashu + stock.cutChashu,
};

/** 손님 한 명 가운데 이 육수를 고르는 몫. */
const brothShares = (
  menus: readonly MenuId[],
): Readonly<Record<BrothId, number>> => {
  const share = (broth: BrothId) =>
    menus.filter((menu) => MENUS[menu].broth === broth).length / menus.length;
  return { soy: share('soy'), pork: share('pork') };
};

/** 뼈를 가장 모자란 솥부터 나눠 끓일 때, 어느 솥도 모자라지 않게 받는 손님 수. */
function guestsCovered(
  pots: Pots,
  bones: number,
  share: Readonly<Record<BrothId, number>>,
  { potBones, potServings }: Gear,
) {
  const used = BROTHS.filter((broth) => share[broth] > 0);
  const held = {
    soy: pots.soy?.servings ?? 0,
    pork: pots.pork?.servings ?? 0,
  };
  const covered = (broth: BrothId) =>
    withoutFloatError(held[broth] / share[broth]);
  const lowest = () => used.reduce((a, b) => (covered(b) < covered(a) ? b : a));
  for (let bone = potBones; bone <= bones; bone += potBones)
    held[lowest()] += potServings;
  return covered(lowest());
}

export function suggestOrder(
  {
    day,
    reputation,
    repaid,
    money,
    stock,
    pots,
    menus,
    owned,
    calendar,
    sale,
  }: {
    readonly day: number;
    readonly reputation: number;
    readonly repaid: number;
    readonly calendar: Calendar;
    readonly sale: Topping | null;
    readonly money: number;
    readonly stock: Stock;
    readonly pots: Pots;
    readonly menus: readonly MenuId[];
    readonly owned: readonly ShopId[];
  },
  from: SupplierId,
): { readonly order: Order; readonly short: boolean } {
  const guests = guestsPerNight({ day, reputation, repaid, calendar });
  const gear = gearOf(owned);
  return fill(stock, pots, menus, gear, guests, from, sale, money);
}

export function creditOrder({
  money,
  stock,
  pots,
  owned,
  sale,
}: {
  readonly money: number;
  readonly stock: Stock;
  readonly pots: Pots;
  readonly owned: readonly ShopId[];
  readonly sale: Topping | null;
}): Order | null {
  const { order } = fill(
    stock,
    pots,
    ['soy'],
    gearOf(owned),
    CREDIT_SERVINGS,
    'wholesale',
    sale,
    Number.POSITIVE_INFINITY,
  );
  return orderCost(order, 'wholesale', sale) > money ? order : null;
}

function fill(
  stock: Stock,
  pots: Pots,
  menus: readonly MenuId[],
  gear: Gear,
  target: number,
  from: SupplierId,
  sale: Topping | null,
  money: number,
): { readonly order: Order; readonly short: boolean } {
  const need = perBowl(menus);
  const share = brothShares(menus);
  const order = { ...NO_ORDER };
  const ready = (item: Ingredient) =>
    item === 'bone'
      ? guestsCovered(pots, stock.bone + order.bone, share, gear)
      : (servings[item](stock) + order[item] * BUNDLES[item].amount) /
        need[item];
  const bonesToNextPot = () =>
    gear.potBones - ((stock.bone + order.bone) % gear.potBones);
  const used = INGREDIENTS.filter((item) => item === 'bone' || need[item] > 0);
  for (;;) {
    const [least] = used
      .filter((item) => ready(item) < target)
      .sort((a, b) => ready(a) - ready(b));
    if (!least) return { order, short: false };
    const more = least === 'bone' ? bonesToNextPot() : 1;
    const price = bundlePrice(least, from, sale) * more;
    if (orderCost(order, from, sale) + price > money)
      return { order, short: true };
    order[least] += more;
  }
}
