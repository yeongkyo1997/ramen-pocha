import type { SeatIndex } from './game';
import { toppingsOf } from './menu';
import { brothAhead, ladle, type Pots, potQuality } from './pot';
import {
  BROTH_GOOD_MS,
  BROTH_MAX_MS,
  type BrothId,
  CUT,
  DRAIN_COOK_RATE,
  DRAIN_MIN_MS,
  MENUS,
  type MenuId,
  NOODLE_GOOD_MS,
  RACK_HOLD_MS,
  REBOIL_MS,
  type Stock,
  type Topping,
  WATER_GOOD_MS,
} from './rules';
import type { Gear } from './shop';

export type BasketIndex = 0 | 1 | 2;
export const BASKET_INDEXES: readonly BasketIndex[] = [0, 1, 2];

export type Noodle = { readonly boiledMs: number; readonly drainMs: number };
/** 그릇에 든 육수. 품질은 처음 부을 때의 것이다. */
export type Broth = {
  readonly kind: BrothId;
  readonly ms: number;
  readonly quality: number;
};
export type Bowl = {
  readonly noodle: Noodle | null;
  readonly broth: Broth | null;
  readonly toppings: Readonly<Record<Topping, number>>;
  readonly undo: Topping | null;
};
export type ReadyBowl = Bowl & {
  readonly noodle: Noodle;
  readonly broth: Broth;
};
export type Basket = { readonly droppedAt: number } | null;
export type Rack = {
  readonly noodle: Noodle;
  readonly hungAt: number;
} | null;

export type Hold =
  | {
      readonly kind: 'drain';
      readonly basket: BasketIndex;
      readonly seat: SeatIndex;
      readonly since: number;
    }
  | {
      readonly kind: 'pour';
      readonly broth: BrothId;
      readonly seat: SeatIndex;
      readonly since: number;
    }
  | null;

export type Said = {
  readonly part: 'noodle' | 'broth' | 'rack';
  readonly seat: SeatIndex;
  readonly at: number;
} | null;

export type Kitchen = {
  readonly bowls: readonly [Bowl, Bowl, Bowl];
  readonly baskets: readonly [Basket, Basket, Basket];
  readonly rack: Rack;
  readonly hold: Hold;
  readonly selected: SeatIndex | null;
  readonly said: Said;
};

export type Reboil = { readonly readyAt: number } | null;
export type Reboils = Readonly<Record<BrothId, Reboil>>;

export type Station = {
  readonly kitchen: Kitchen;
  readonly stock: Stock;
  readonly pots: Pots;
  readonly reboils: Reboils;
  readonly gear: Gear;
};

const EMPTY_BOWL: Bowl = {
  noodle: null,
  broth: null,
  toppings: { negi: 0, egg: 0, chashu: 0 },
  undo: null,
};

export const EMPTY_KITCHEN: Kitchen = {
  bowls: [EMPTY_BOWL, EMPTY_BOWL, EMPTY_BOWL],
  baskets: [null, null, null],
  rack: null,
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
/** 받침대에 건 면은 `RACK_HOLD_MS`를 넘긴 시간만큼만 더 붇는다. */
export const hungNoodle = (
  { noodle, hungAt }: NonNullable<Rack>,
  now: number,
): Noodle => ({
  ...noodle,
  boiledMs: noodle.boiledMs + Math.max(0, now - hungAt - RACK_HOLD_MS),
});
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
  return Math.min((bowls[seat].broth?.ms ?? 0) + pouring, BROTH_MAX_MS);
}

export const bowlReady = (bowl: Bowl): bowl is ReadyBowl =>
  bowl.noodle !== null && bowl.broth !== null;

/** 손님이 받지 않는 육수. 그릇을 비우고 다시 만들어야 한다. */
export const wrongBroth = ({ broth }: Bowl, menu: MenuId) =>
  broth !== null && broth.kind !== MENUS[menu].broth;

const aheadOf = ({ stock, pots, reboils, gear }: Station, kind: BrothId) =>
  brothAhead(stock, pots[kind], gear, reboils[kind]);

/** 이 자리에서 이 육수의 라멘을 아직 만들 수 있는지. 다른 육수가 든 그릇은 비운 것으로 센다. */
export function canStillFill(station: Station, seat: SeatIndex, kind: BrothId) {
  const { kitchen, stock } = station;
  const { noodle, broth } = kitchen.bowls[seat];
  const other = broth !== null && broth.kind !== kind;
  const noodleLeft =
    (!other && noodle !== null) ||
    stock.noodle > 0 ||
    kitchen.rack !== null ||
    kitchen.baskets.some(Boolean);
  return noodleLeft && (broth?.kind === kind || aheadOf(station, kind) > 0);
}

export function canPour(
  { kitchen, pots }: Station,
  seat: SeatIndex,
  kind: BrothId,
) {
  const { broth } = kitchen.bowls[seat];
  return broth
    ? broth.kind === kind && broth.ms < BROTH_MAX_MS
    : pots[kind] !== null;
}

export function servingsLeft(station: Station, menu: MenuId) {
  const { kitchen, stock } = station;
  const bowls = kitchen.bowls.filter((bowl) => !wrongBroth(bowl, menu));
  const broth = aheadOf(station, MENUS[menu].broth);
  const full = bowls.filter(bowlReady).length;
  const needBroth = bowls.filter((b) => b.noodle && !b.broth).length;
  const needNoodle = bowls.filter((b) => !b.noodle && b.broth).length;
  const noodle =
    stock.noodle + [...kitchen.baskets, kitchen.rack].filter(Boolean).length;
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
  { baskets: [a, b, c] }: Kitchen,
  index: BasketIndex,
  basket: Basket,
): Kitchen['baskets'] => [
  index === 0 ? basket : a,
  index === 1 ? basket : b,
  index === 2 ? basket : c,
];

export function pressBasket(
  station: Station,
  index: BasketIndex,
  now: number,
): Station {
  const { kitchen, stock, gear } = station;
  if (index >= gear.baskets) return station;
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
  if (
    kitchen.hold ||
    seat === null ||
    (kitchen.bowls[seat].noodle && !gear.noodleStand)
  )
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
  const bowl = kitchen.bowls[hold.seat];
  if (drainMs < DRAIN_MIN_MS || (bowl.noodle && kitchen.rack))
    return { ...station, kitchen: { ...kitchen, hold: null } };
  const noodle = { boiledMs: hold.since - basket.droppedAt, drainMs };
  const drained: Kitchen = {
    ...kitchen,
    hold: null,
    baskets: withBasket(kitchen, index, null),
  };
  return {
    ...station,
    kitchen: bowl.noodle
      ? {
          ...drained,
          rack: { noodle, hungAt: now },
          said: { part: 'rack', seat: hold.seat, at: now },
        }
      : {
          ...drained,
          bowls: withBowl(kitchen, hold.seat, { ...bowl, noodle }),
          said: { part: 'noodle', seat: hold.seat, at: now },
        },
  };
}

export function pressRack(station: Station, now: number): Station {
  const { kitchen } = station;
  const { rack, selected } = kitchen;
  if (!rack || selected === null || kitchen.bowls[selected].noodle)
    return station;
  return {
    ...station,
    kitchen: {
      ...kitchen,
      rack: null,
      bowls: withBowl(kitchen, selected, {
        ...kitchen.bowls[selected],
        noodle: hungNoodle(rack, now),
      }),
    },
  };
}

function reboilPot(station: Station, kind: BrothId, now: number): Station {
  const { stock, reboils, gear } = station;
  if (reboils[kind] || stock.bone < gear.potBones) return station;
  return {
    ...station,
    stock: { ...stock, bone: stock.bone - gear.potBones },
    reboils: { ...reboils, [kind]: { readyAt: now + REBOIL_MS } },
  };
}

export function pressPot(
  station: Station,
  kind: BrothId,
  now: number,
): Station {
  const { kitchen, pots } = station;
  const seat = kitchen.selected;
  const { broth } = seat === null ? EMPTY_BOWL : kitchen.bowls[seat];
  const toppingUp = broth?.kind === kind && brothVerdict(broth.ms) === 'under';
  if (!pots[kind] && !toppingUp) return reboilPot(station, kind, now);
  if (kitchen.hold || seat === null || !canPour(station, seat, kind))
    return station;
  return {
    ...station,
    kitchen: {
      ...kitchen,
      hold: { kind: 'pour', broth: kind, seat, since: now },
    },
  };
}

export function releasePot(station: Station, now: number): Station {
  const { kitchen, pots } = station;
  const { hold } = kitchen;
  if (hold?.kind !== 'pour') return station;
  const bowl = kitchen.bowls[hold.seat];
  const pot = pots[hold.broth];
  const ms = brothIncludingPour(kitchen, hold.seat, now);
  const quality = bowl.broth?.quality ?? (pot && potQuality(pot));
  if (quality === null || ms === (bowl.broth?.ms ?? 0))
    return { ...station, kitchen: { ...kitchen, hold: null } };
  return {
    ...station,
    pots: bowl.broth ? pots : { ...pots, [hold.broth]: ladle(pot) },
    kitchen: {
      ...kitchen,
      hold: null,
      bowls: withBowl(kitchen, hold.seat, {
        ...bowl,
        broth: { kind: hold.broth, ms, quality },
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
  const { noodle, broth } = kitchen.bowls[seat];
  const held = kitchen.hold?.seat === seat;
  if (!noodle && !broth && !held) return station;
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
