import type { SeatIndex } from './game';
import {
  BROTH_GOOD_MS,
  BROTH_MAX_MS,
  DRAIN_COOK_RATE,
  DRAIN_MIN_MS,
  NOODLE_GOOD_MS,
  type Stock,
  WATER_GOOD_MS,
} from './rules';

export type BasketIndex = 0 | 1;
export const BASKET_INDEXES: readonly BasketIndex[] = [0, 1];

/** 그릇에 담긴 면. 삶은 시간과 물을 턴 시간을 그대로 두고 판정은 읽을 때 한다. */
export type Noodle = { readonly boiledMs: number; readonly drainMs: number };
export type Bowl = {
  readonly noodle: Noodle | null;
  readonly brothMs: number;
};
/** `since`는 면을 넣은 때의 밤 시계다. */
export type Basket = { readonly since: number } | null;

/** 누르고 있는 조작. 한 번에 하나뿐이다. */
export type Hold =
  | {
      readonly kind: 'drain';
      readonly basket: BasketIndex;
      readonly seat: SeatIndex;
      readonly since: number;
    }
  | { readonly kind: 'pour'; readonly seat: SeatIndex; readonly since: number }
  | null;

/** 방금 끝낸 조작. 화면이 짧은 말을 띄울 때 읽는다. */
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

/** 조리가 바꾸는 것. 할 수 없는 조작은 받은 객체를 그대로 돌려준다. */
export type Station = { readonly kitchen: Kitchen; readonly stock: Stock };

const EMPTY_BOWL: Bowl = { noodle: null, brothMs: 0 };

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

/** 누르고 있는 것까지 친 그릇의 육수. */
export function brothNow(kitchen: Kitchen, seat: SeatIndex, now: number) {
  const { hold, bowls } = kitchen;
  const pouring =
    hold?.kind === 'pour' && hold.seat === seat ? now - hold.since : 0;
  return Math.min(bowls[seat].brothMs + pouring, BROTH_MAX_MS);
}

export const bowlReady = ({ noodle, brothMs }: Bowl) =>
  noodle !== null && brothMs > 0;

export const canPour = ({ kitchen, stock }: Station, seat: SeatIndex) => {
  const { brothMs } = kitchen.bowls[seat];
  return brothMs < BROTH_MAX_MS && (brothMs > 0 || stock.broth > 0);
};

/** 남은 재료와 만들던 것으로 더 낼 수 있는 라멘 수. */
export function servingsLeft({ kitchen, stock }: Station) {
  const { bowls, baskets } = kitchen;
  const full = bowls.filter(bowlReady).length;
  const needBroth = bowls.filter((b) => b.noodle && b.brothMs === 0).length;
  const needNoodle = bowls.filter((b) => !b.noodle && b.brothMs > 0).length;
  const noodle = stock.noodle + baskets.filter(Boolean).length;
  const finishNoodle = Math.min(needNoodle, noodle);
  const finishBroth = Math.min(needBroth, stock.broth);
  const fresh = Math.min(noodle - finishNoodle, stock.broth - finishBroth);
  return Math.min(
    stock.cutNegi,
    stock.cutEgg,
    full + finishNoodle + finishBroth + fresh,
  );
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
        baskets: withBasket(kitchen, index, { since: now }),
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
  const noodle = { boiledMs: hold.since - basket.since, drainMs };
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

/** 육수 한 그릇분은 빈 그릇에 처음 부을 때 쓴다. */
export function releasePot(station: Station, now: number): Station {
  const { kitchen, stock } = station;
  const { hold } = kitchen;
  if (hold?.kind !== 'pour') return station;
  const bowl = kitchen.bowls[hold.seat];
  const brothMs = brothNow(kitchen, hold.seat, now);
  if (brothMs === bowl.brothMs)
    return { stock, kitchen: { ...kitchen, hold: null } };
  return {
    stock: bowl.brothMs === 0 ? { ...stock, broth: stock.broth - 1 } : stock,
    kitchen: {
      ...kitchen,
      hold: null,
      bowls: withBowl(kitchen, hold.seat, { ...bowl, brothMs }),
      said: { part: 'broth', seat: hold.seat, at: now },
    },
  };
}

export function selectBowl(station: Station, seat: SeatIndex): Station {
  const { kitchen, stock } = station;
  return kitchen.selected === seat
    ? station
    : { stock, kitchen: { ...kitchen, selected: seat } };
}

/** 담긴 재료는 버린다. 이 그릇에 하던 조작도 그만둔다. */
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

/** 멈추면 물 털기는 없던 일이 되고 육수는 그때까지 부은 만큼 남는다. */
export function letGo(station: Station, now: number): Station {
  const { kitchen, stock } = station;
  if (kitchen.hold?.kind === 'drain')
    return { stock, kitchen: { ...kitchen, hold: null } };
  return releasePot(station, now);
}
