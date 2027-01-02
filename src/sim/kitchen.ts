import type { SeatIndex } from './game';
import { toppingsOf } from './menu';
import { brothAhead, ladle, type Pot, potQuality } from './pot';
import {
  BROTH_GOOD_MS,
  BROTH_MAX_MS,
  CUT,
  DRAIN_COOK_RATE,
  DRAIN_MIN_MS,
  MENUS,
  type MenuId,
  NOODLE_GOOD_MS,
  REBOIL_MS,
  type Stock,
  type Topping,
  WATER_GOOD_MS,
} from './rules';

export type BasketIndex = 0 | 1;
export const BASKET_INDEXES: readonly BasketIndex[] = [0, 1];

export type Noodle = { readonly boiledMs: number; readonly drainMs: number };
export type Bowl = {
  readonly noodle: Noodle | null;
  readonly brothMs: number;
  /** 처음 부을 때의 육수 품질 */
  readonly brothQuality: number;
  readonly toppings: Readonly<Record<Topping, number>>;
  readonly undo: Topping | null;
};
export type ReadyBowl = Bowl & { readonly noodle: Noodle };
export type Basket = { readonly droppedAt: number } | null;

export type Hold =
  | {
      readonly kind: 'drain';
      readonly basket: BasketIndex;
      readonly seat: SeatIndex;
      readonly since: number;
    }
  | { readonly kind: 'pour'; readonly seat: SeatIndex; readonly since: number }
  | null;

export type Said = {
  readonly part: 'noodle' | 'broth';
  readonly seat: SeatIndex;
  readonly at: number;
} | null;

export type Kitchen = {
  readonly bowls: readonly [Bowl, Bowl, Bowl];
  readonly baskets: readonly [Basket, Basket];
  readonly hold: Hold;
  readonly selected: SeatIndex | null;
  readonly said: Said;
};

export type Reboil = { readonly readyAt: number } | null;

export type Station = {
  readonly kitchen: Kitchen;
  readonly stock: Stock;
  readonly pot: Pot;
  readonly reboil: Reboil;
};

const EMPTY_BOWL: Bowl = {
  noodle: null,
  brothMs: 0,
  brothQuality: 0,
  toppings: { negi: 0, egg: 0, chashu: 0 },
  undo: null,
};

export const EMPTY_KITCHEN: Kitchen = {
  bowls: [EMPTY_BOWL, EMPTY_BOWL, EMPTY_BOWL],
  baskets: [null, null],
  hold: null,
  selected: null,
  said: null,
};

export type Verdict = 'under' | 'good' | 'over';

const judge = (
  value: number,
  [least, most]: readonly [number, number],
): Verdict => (value < least ? 'under' : value > most ? 'over' : 'good');

export const cookedMs = ({ boiledMs, drainMs }: Noodle) =>
  boiledMs + drainMs * DRAIN_COOK_RATE;
export const noodleVerdict = (noodle: Noodle) =>
  judge(cookedMs(noodle), NOODLE_GOOD_MS);
export const waterVerdict = (noodle: Noodle) =>
  judge(noodle.drainMs, WATER_GOOD_MS);
export const brothVerdict = (brothMs: number) => judge(brothMs, BROTH_GOOD_MS);

export function brothIncludingPour(
  kitchen: Kitchen,
  seat: SeatIndex,
  now: number,
) {
  const { hold, bowls } = kitchen;
  const pouring =
    hold?.kind === 'pour' && hold.seat === seat ? now - hold.since : 0;
  return Math.min(bowls[seat].brothMs + pouring, BROTH_MAX_MS);
}

export const bowlReady = (bowl: Bowl): bowl is ReadyBowl =>
  bowl.noodle !== null && bowl.brothMs > 0;

export function canStillFill(station: Station, seat: SeatIndex) {
  const { kitchen, stock, pot, reboil } = station;
  const { noodle, brothMs } = kitchen.bowls[seat];
  const noodleLeft =
    noodle !== null || stock.noodle > 0 || kitchen.baskets.some(Boolean);
  return noodleLeft && (brothMs > 0 || brothAhead(stock, pot, reboil) > 0);
}

export const canPour = ({ kitchen, pot }: Station, seat: SeatIndex) => {
  const { brothMs } = kitchen.bowls[seat];
  return brothMs < BROTH_MAX_MS && (brothMs > 0 || pot !== null);
};

export function servingsLeft(
  { kitchen, stock, pot, reboil }: Station,
  menu: MenuId,
) {
  const { bowls, baskets } = kitchen;
  const broth = brothAhead(stock, pot, reboil);
  const full = bowls.filter(bowlReady).length;
  const needBroth = bowls.filter((b) => b.noodle && b.brothMs === 0).length;
  const needNoodle = bowls.filter((b) => !b.noodle && b.brothMs > 0).length;
  const noodle = stock.noodle + baskets.filter(Boolean).length;
  const finishNoodle = Math.min(needNoodle, noodle);
  const finishBroth = Math.min(needBroth, broth);
  const fresh = Math.min(noodle - finishNoodle, broth - finishBroth);
  const topped = toppingsOf([menu]).map((topping) => {
    const need = MENUS[menu].toppings[topping];
    const inBowls = bowls.reduce(
      (sum, bowl) => sum + Math.min(bowl.toppings[topping], need),
      0,
    );
    return Math.floor((stock[CUT[topping]] + inBowls) / need);
  });
  return Math.min(...topped, full + finishNoodle + finishBroth + fresh);
}

const withBowl = (
  { bowls: [a, b, c] }: Kitchen,
  seat: SeatIndex,
  bowl: Bowl,
): Kitchen['bowls'] => [
  seat === 0 ? bowl : a,
  seat === 1 ? bowl : b,
  seat === 2 ? bowl : c,
];

const withBasket = (
  { baskets: [left, right] }: Kitchen,
  index: BasketIndex,
  basket: Basket,
): Kitchen['baskets'] => [
  index === 0 ? basket : left,
  index === 1 ? basket : right,
];

export function pressBasket(
  station: Station,
  index: BasketIndex,
  now: number,
): Station {
  const { kitchen, stock } = station;
  const basket = kitchen.baskets[index];
  if (!basket) {
    if (stock.noodle === 0) return station;
    return {
      ...station,
      stock: { ...stock, noodle: stock.noodle - 1 },
      kitchen: {
        ...kitchen,
        baskets: withBasket(kitchen, index, { droppedAt: now }),
      },
    };
  }
  const seat = kitchen.selected;
  if (kitchen.hold || seat === null || kitchen.bowls[seat].noodle)
    return station;
  return {
    ...station,
    kitchen: {
      ...kitchen,
      hold: { kind: 'drain', basket: index, seat, since: now },
    },
  };
}

export function releaseBasket(
  station: Station,
  index: BasketIndex,
  now: number,
): Station {
  const { kitchen } = station;
  const { hold } = kitchen;
  const basket = kitchen.baskets[index];
  if (hold?.kind !== 'drain' || hold.basket !== index || !basket)
    return station;
  const drainMs = now - hold.since;
  if (drainMs < DRAIN_MIN_MS)
    return { ...station, kitchen: { ...kitchen, hold: null } };
  const noodle = { boiledMs: hold.since - basket.droppedAt, drainMs };
  return {
    ...station,
    kitchen: {
      ...kitchen,
      hold: null,
      baskets: withBasket(kitchen, index, null),
      bowls: withBowl(kitchen, hold.seat, {
        ...kitchen.bowls[hold.seat],
        noodle,
      }),
      said: { part: 'noodle', seat: hold.seat, at: now },
    },
  };
}

function reboilPot(station: Station, now: number): Station {
  const { stock, reboil } = station;
  if (reboil || stock.bone === 0) return station;
  return {
    ...station,
    stock: { ...stock, bone: stock.bone - 1 },
    reboil: { readyAt: now + REBOIL_MS },
  };
}

export function pressPot(station: Station, now: number): Station {
  const { kitchen, pot } = station;
  const seat = kitchen.selected;
  const { brothMs } = seat === null ? EMPTY_BOWL : kitchen.bowls[seat];
  const toppingUp = brothMs > 0 && brothVerdict(brothMs) === 'under';
  if (!pot && !toppingUp) return reboilPot(station, now);
  if (kitchen.hold || seat === null || !canPour(station, seat)) return station;
  return {
    ...station,
    kitchen: { ...kitchen, hold: { kind: 'pour', seat, since: now } },
  };
}

export function releasePot(station: Station, now: number): Station {
  const { kitchen, pot } = station;
  const { hold } = kitchen;
  if (hold?.kind !== 'pour') return station;
  const bowl = kitchen.bowls[hold.seat];
  const brothMs = brothIncludingPour(kitchen, hold.seat, now);
  if (brothMs === bowl.brothMs)
    return { ...station, kitchen: { ...kitchen, hold: null } };
  const first = bowl.brothMs === 0 && pot;
  return {
    ...station,
    pot: first ? ladle(pot) : pot,
    kitchen: {
      ...kitchen,
      hold: null,
      bowls: withBowl(kitchen, hold.seat, {
        ...bowl,
        brothMs,
        brothQuality: first ? potQuality(first) : bowl.brothQuality,
      }),
      said: { part: 'broth', seat: hold.seat, at: now },
    },
  };
}

export function addTopping(station: Station, topping: Topping): Station {
  const { kitchen, stock } = station;
  const seat = kitchen.selected;
  const cut = CUT[topping];
  if (seat === null || stock[cut] === 0) return station;
  const bowl = kitchen.bowls[seat];
  if (!bowl.noodle) return station;
  return {
    ...station,
    stock: { ...stock, [cut]: stock[cut] - 1 },
    kitchen: {
      ...kitchen,
      bowls: withBowl(kitchen, seat, {
        ...bowl,
        toppings: { ...bowl.toppings, [topping]: bowl.toppings[topping] + 1 },
        undo: topping,
      }),
    },
  };
}

export function removeTopping(station: Station): Station {
  const { kitchen } = station;
  const seat = kitchen.selected;
  if (seat === null) return station;
  const bowl = kitchen.bowls[seat];
  const { undo, toppings } = bowl;
  if (!undo) return station;
  return {
    ...station,
    kitchen: {
      ...kitchen,
      bowls: withBowl(kitchen, seat, {
        ...bowl,
        toppings: { ...toppings, [undo]: toppings[undo] - 1 },
        undo: null,
      }),
    },
  };
}

export function selectBowl(station: Station, seat: SeatIndex): Station {
  const { kitchen } = station;
  return kitchen.selected === seat
    ? station
    : { ...station, kitchen: { ...kitchen, selected: seat } };
}

export function emptyBowl(station: Station, seat: SeatIndex): Station {
  const { kitchen } = station;
  const { noodle, brothMs } = kitchen.bowls[seat];
  const held = kitchen.hold?.seat === seat;
  if (!noodle && brothMs === 0 && !held) return station;
  return {
    ...station,
    kitchen: {
      ...kitchen,
      bowls: withBowl(kitchen, seat, EMPTY_BOWL),
      hold: held ? null : kitchen.hold,
      said: kitchen.said?.seat === seat ? null : kitchen.said,
    },
  };
}

export function releaseOnPause(station: Station, now: number): Station {
  const { kitchen } = station;
  if (kitchen.hold?.kind === 'drain')
    return { ...station, kitchen: { ...kitchen, hold: null } };
  return releasePot(station, now);
}
