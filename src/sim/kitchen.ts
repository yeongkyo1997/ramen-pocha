import type { SeatIndex } from './game';
import {
  BROTH_GOOD_MS,
  BROTH_MAX_MS,
  CUT,
  DRAIN_COOK_RATE,
  DRAIN_MIN_MS,
  NOODLE_GOOD_MS,
  SOY_RAMEN,
  type Stock,
  TOPPINGS,
  type Topping,
  WATER_GOOD_MS,
} from './rules';

export type BasketIndex = 0 | 1;
export const BASKET_INDEXES: readonly BasketIndex[] = [0, 1];

export type Noodle = { readonly boiledMs: number; readonly drainMs: number };
export type Bowl = {
  readonly noodle: Noodle | null;
  readonly brothMs: number;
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

export type Station = { readonly kitchen: Kitchen; readonly stock: Stock };

const EMPTY_BOWL: Bowl = {
  noodle: null,
  brothMs: 0,
  toppings: { negi: 0, egg: 0 },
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

export function canStillFill({ kitchen, stock }: Station, seat: SeatIndex) {
  const { noodle, brothMs } = kitchen.bowls[seat];
  const noodleLeft =
    noodle !== null || stock.noodle > 0 || kitchen.baskets.some(Boolean);
  return noodleLeft && (brothMs > 0 || stock.broth > 0);
}

export const canPour = ({ kitchen, stock }: Station, seat: SeatIndex) => {
  const { brothMs } = kitchen.bowls[seat];
  return brothMs < BROTH_MAX_MS && (brothMs > 0 || stock.broth > 0);
};

export function servingsLeft({ kitchen, stock }: Station) {
  const { bowls, baskets } = kitchen;
  const full = bowls.filter(bowlReady).length;
  const needBroth = bowls.filter((b) => b.noodle && b.brothMs === 0).length;
  const needNoodle = bowls.filter((b) => !b.noodle && b.brothMs > 0).length;
  const noodle = stock.noodle + baskets.filter(Boolean).length;
  const finishNoodle = Math.min(needNoodle, noodle);
  const finishBroth = Math.min(needBroth, stock.broth);
  const fresh = Math.min(noodle - finishNoodle, stock.broth - finishBroth);
  const topped = TOPPINGS.map((topping) => {
    const need = SOY_RAMEN[CUT[topping]] ?? 0;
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
    stock,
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
  const { kitchen, stock } = station;
  const { hold } = kitchen;
  const basket = kitchen.baskets[index];
  if (hold?.kind !== 'drain' || hold.basket !== index || !basket)
    return station;
  const drainMs = now - hold.since;
  if (drainMs < DRAIN_MIN_MS)
    return { stock, kitchen: { ...kitchen, hold: null } };
  const noodle = { boiledMs: hold.since - basket.droppedAt, drainMs };
  return {
    stock,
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

export function pressPot(station: Station, now: number): Station {
  const { kitchen, stock } = station;
  const seat = kitchen.selected;
  if (kitchen.hold || seat === null || !canPour(station, seat)) return station;
  return {
    stock,
    kitchen: { ...kitchen, hold: { kind: 'pour', seat, since: now } },
  };
}

export function releasePot(station: Station, now: number): Station {
  const { kitchen, stock } = station;
  const { hold } = kitchen;
  if (hold?.kind !== 'pour') return station;
  const bowl = kitchen.bowls[hold.seat];
  const brothMs = brothIncludingPour(kitchen, hold.seat, now);
  if (brothMs === bowl.brothMs)
    return { stock, kitchen: { ...kitchen, hold: null } };
  const firstPour = bowl.brothMs === 0;
  return {
    stock: firstPour ? { ...stock, broth: stock.broth - 1 } : stock,
    kitchen: {
      ...kitchen,
      hold: null,
      bowls: withBowl(kitchen, hold.seat, { ...bowl, brothMs }),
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
  const { kitchen, stock } = station;
  const seat = kitchen.selected;
  if (seat === null) return station;
  const bowl = kitchen.bowls[seat];
  const { undo, toppings } = bowl;
  if (!undo) return station;
  return {
    stock,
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
  const { kitchen, stock } = station;
  return kitchen.selected === seat
    ? station
    : { stock, kitchen: { ...kitchen, selected: seat } };
}

export function emptyBowl(station: Station, seat: SeatIndex): Station {
  const { kitchen, stock } = station;
  const { noodle, brothMs } = kitchen.bowls[seat];
  const held = kitchen.hold?.seat === seat;
  if (!noodle && brothMs === 0 && !held) return station;
  return {
    stock,
    kitchen: {
      ...kitchen,
      bowls: withBowl(kitchen, seat, EMPTY_BOWL),
      hold: held ? null : kitchen.hold,
      said: kitchen.said?.seat === seat ? null : kitchen.said,
    },
  };
}

export function releaseOnPause(station: Station, now: number): Station {
  const { kitchen, stock } = station;
  if (kitchen.hold?.kind === 'drain')
    return { stock, kitchen: { ...kitchen, hold: null } };
  return releasePot(station, now);
}
