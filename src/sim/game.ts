import {
  type Cutting,
  type CutWord,
  newCutting,
  type Point,
  peelEgg,
  type Stroke,
  slice,
  tapEgg,
} from './cutting';
import { type Graded, gradeBowl } from './grade';
import {
  addTopping,
  type BasketIndex,
  bowlReady,
  canStillFill,
  EMPTY_KITCHEN,
  emptyBowl,
  type Kitchen,
  pressBasket,
  pressPot,
  releaseBasket,
  releaseOnPause,
  releasePot,
  removeTopping,
  type Station,
  selectBowl,
  servingsLeft,
} from './kitchen';
import { nextRandom } from './rng';
import {
  ARRIVAL_WEIGHTS,
  BUNDLES,
  CUT,
  type CutQuality,
  DELEGATE_LEAST,
  DELEGATE_SHARE,
  EATING_MS,
  GAME_HOUR_MS,
  guestsPerNight,
  INGREDIENT_QUALITY,
  nightMs,
  PATIENCE_MS,
  POT_SERVINGS,
  PREP_SLOTS,
  QUALITY_LOSS_PER_POINT,
  SOY_RAMEN_PRICE,
  START_MONEY,
  type Stock,
  TIP_BEST,
  type Topping,
} from './rules';
import { EMPTY_STOCK, type Order, orderCost, sellable } from './stock';

export type SeatIndex = 0 | 1 | 2;

export type Seat =
  | { readonly kind: 'waiting'; readonly leavesAt: number }
  | ({ readonly kind: 'eating'; readonly leavesAt: number } & Graded)
  | null;

export type Seats = readonly [Seat, Seat, Seat];

export type Night = {
  readonly elapsed: number;
  readonly arrivals: readonly number[];
  readonly seats: Seats;
  readonly lastCall: boolean;
  readonly paused: boolean;
  readonly earned: number;
  readonly tips: number;
  readonly kitchen: Kitchen;
  readonly soldOut: boolean;
};

type Campaign = {
  readonly day: number;
  readonly money: number;
  readonly rng: number;
  readonly stock: Stock;
  readonly quality: CutQuality;
  /** 손으로 한 최고 점수. */
  readonly best: Readonly<Record<Topping, number | null>>;
};

export type CutSaid = {
  readonly word: CutWord | null;
  readonly score: number | null;
} | null;

export type GameState = Campaign &
  (
    | {
        readonly phase: 'prep';
        readonly slots: number;
        readonly cutting: Cutting | null;
        readonly said: CutSaid;
      }
    | { readonly phase: 'service'; readonly night: Night }
    | {
        readonly phase: 'closing';
        readonly earned: number;
        readonly tips: number;
        readonly soldOut: boolean;
      }
  );

export type Phase = GameState['phase'];
type Prep = Extract<GameState, { phase: 'prep' }>;
type Service = Extract<GameState, { phase: 'service' }>;

export type Action =
  | { readonly kind: 'buy'; readonly order: Order }
  | { readonly kind: 'prep'; readonly ingredient: Topping }
  | { readonly kind: 'startCut'; readonly ingredient: Topping }
  | { readonly kind: 'delegateCut'; readonly ingredient: Topping }
  | { readonly kind: 'slice'; readonly from: Point; readonly to: Point }
  | { readonly kind: 'tapEgg'; readonly at: Point }
  | {
      readonly kind: 'peelEgg';
      readonly from: Point;
      readonly to: Point;
      readonly ms: number;
    }
  | { readonly kind: 'boilBroth' }
  | { readonly kind: 'openShop' }
  | { readonly kind: 'tick'; readonly ms: number }
  | { readonly kind: 'pressBasket'; readonly basket: BasketIndex }
  | { readonly kind: 'releaseBasket'; readonly basket: BasketIndex }
  | { readonly kind: 'pressPot' }
  | { readonly kind: 'releasePot' }
  | { readonly kind: 'selectBowl'; readonly seat: SeatIndex }
  | { readonly kind: 'emptyBowl'; readonly seat: SeatIndex }
  | { readonly kind: 'addTopping'; readonly topping: Topping }
  | { readonly kind: 'removeTopping' }
  | { readonly kind: 'serve'; readonly seat: SeatIndex }
  | { readonly kind: 'stopSeating' }
  | { readonly kind: 'pause' }
  | { readonly kind: 'resume' }
  | { readonly kind: 'startNextDay' };

export const newCampaign = (seed: number): GameState => ({
  day: 1,
  money: START_MONEY,
  rng: seed >>> 0,
  stock: EMPTY_STOCK,
  quality: { cutNegi: INGREDIENT_QUALITY, cutEgg: INGREDIENT_QUALITY },
  best: { negi: null, egg: null },
  phase: 'prep',
  slots: PREP_SLOTS,
  cutting: null,
  said: null,
});

const campaignOf = ({
  day,
  money,
  rng,
  stock,
  quality,
  best,
}: Campaign): Campaign => ({ day, money, rng, stock, quality, best });

const isIdle = (state: GameState): state is Prep =>
  state.phase === 'prep' && !state.cutting;

/** 현재 상태에서 할 수 없는 행동이면 같은 state 객체를 그대로 돌려준다. */
export function reduce(state: GameState, action: Action): GameState {
  switch (action.kind) {
    case 'buy':
      return isIdle(state) ? buy(state, action.order) : state;
    case 'prep':
      return isIdle(state) ? cut(state, action.ingredient) : state;
    case 'startCut':
      return isIdle(state) ? startCut(state, action.ingredient) : state;
    case 'delegateCut':
      return isIdle(state) ? delegateCut(state, action.ingredient) : state;
    case 'slice':
      return state.phase === 'prep' && state.cutting?.ingredient === 'negi'
        ? stroke(state, slice(state.cutting, action.from, action.to))
        : state;
    case 'tapEgg':
      return state.phase === 'prep' && state.cutting?.ingredient === 'egg'
        ? stroke(state, tapEgg(state.cutting, action.at))
        : state;
    case 'peelEgg':
      return state.phase === 'prep' && state.cutting?.ingredient === 'egg'
        ? stroke(
            state,
            peelEgg(state.cutting, action.from, action.to, action.ms),
          )
        : state;
    case 'boilBroth':
      return isIdle(state) ? boilBroth(state) : state;
    case 'openShop':
      return isIdle(state) ? openShop(state) : state;
    case 'tick':
      return isRunning(state) && Number.isInteger(action.ms) && action.ms > 0
        ? tick(state, action.ms)
        : state;
    case 'pressBasket':
      return isRunning(state)
        ? cookAndSettle(state, (at, now) => pressBasket(at, action.basket, now))
        : state;
    case 'releaseBasket':
      return isRunning(state)
        ? cookAndSettle(state, (at, now) =>
            releaseBasket(at, action.basket, now),
          )
        : state;
    case 'pressPot':
      return isRunning(state) ? cookAndSettle(state, pressPot) : state;
    case 'releasePot':
      return isRunning(state) ? cookAndSettle(state, releasePot) : state;
    case 'selectBowl':
      return isRunning(state)
        ? cookAndSettle(state, (at) => selectBowl(at, action.seat))
        : state;
    case 'emptyBowl':
      return isRunning(state)
        ? cookAndSettle(state, (at) => emptyBowl(at, action.seat))
        : state;
    case 'addTopping':
      return isRunning(state)
        ? cookAndSettle(state, (at) => addTopping(at, action.topping))
        : state;
    case 'removeTopping':
      return isRunning(state) ? cookAndSettle(state, removeTopping) : state;
    case 'serve':
      return isRunning(state) ? serve(state, action.seat) : state;
    case 'stopSeating':
      return isRunning(state) && !state.night.lastCall
        ? closeIfEmpty(state, lastCall(state.night))
        : state;
    case 'pause':
      return isRunning(state) ? pause(state) : state;
    case 'resume':
      return state.phase === 'service' && state.night.paused
        ? { ...state, night: { ...state.night, paused: false } }
        : state;
    case 'startNextDay':
      return state.phase === 'closing'
        ? {
            ...campaignOf(state),
            day: state.day + 1,
            phase: 'prep',
            slots: PREP_SLOTS,
            cutting: null,
            said: null,
          }
        : state;
    default: {
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}

export const isRunning = (state: GameState): state is Service =>
  state.phase === 'service' && !state.night.paused;

function buy(state: Prep, order: Order): GameState {
  const counts = Object.values(order);
  const cost = orderCost(order);
  if (
    !counts.every((count) => Number.isInteger(count) && count >= 0) ||
    cost === 0 ||
    cost > state.money
  )
    return state;
  const { stock } = state;
  return {
    ...state,
    money: state.money - cost,
    stock: {
      ...stock,
      noodle: stock.noodle + order.noodle * BUNDLES.noodle.amount,
      negi: stock.negi + order.negi * BUNDLES.negi.amount,
      egg: stock.egg + order.egg * BUNDLES.egg.amount,
      bone: stock.bone + order.bone * BUNDLES.bone.amount,
    },
  };
}

function cut(state: Prep, ingredient: Topping): GameState {
  const { slots, stock } = state;
  const count = Math.min(stock[ingredient], BUNDLES[ingredient].amount);
  if (slots === 0 || count === 0) return state;
  const done = CUT[ingredient];
  return {
    ...state,
    slots: slots - 1,
    stock: {
      ...stock,
      [ingredient]: stock[ingredient] - count,
      [done]: stock[done] + count,
    },
  };
}

function startCut(state: Prep, ingredient: Topping): GameState {
  const { slots, stock } = state;
  const count = Math.min(stock[ingredient], BUNDLES[ingredient].amount);
  if (slots === 0 || count === 0) return state;
  return {
    ...state,
    slots: slots - 1,
    stock: { ...stock, [ingredient]: stock[ingredient] - count },
    cutting: newCutting(ingredient, count),
    said: null,
  };
}

function finishCut(
  state: Prep,
  { ingredient, count }: Cutting,
  score: number,
): Prep {
  const { stock, quality } = state;
  const done = CUT[ingredient];
  const fresh = INGREDIENT_QUALITY - QUALITY_LOSS_PER_POINT * (100 - score);
  return {
    ...state,
    stock: { ...stock, [done]: stock[done] + count },
    quality: {
      ...quality,
      [done]:
        (quality[done] * stock[done] + fresh * count) / (stock[done] + count),
    },
    cutting: null,
  };
}

function stroke(state: Prep, made: Stroke | null): GameState {
  if (!made) return state;
  const { cutting, word, score } = made;
  const said = { word, score };
  if (score === null) return { ...state, cutting, said };
  const { ingredient } = cutting;
  return {
    ...finishCut(state, cutting, score),
    best: {
      ...state.best,
      [ingredient]: Math.max(state.best[ingredient] ?? 0, score),
    },
    said,
  };
}

function delegateCut(state: Prep, ingredient: Topping): GameState {
  const best = state.best[ingredient];
  if (best === null || best < DELEGATE_LEAST) return state;
  const started = startCut(state, ingredient);
  if (started === state || started.phase !== 'prep' || !started.cutting)
    return state;
  const score = best * DELEGATE_SHARE;
  return {
    ...finishCut(started, started.cutting, score),
    said: { word: null, score },
  };
}

function boilBroth(state: Prep): GameState {
  const { slots, stock } = state;
  if (slots === 0 || stock.bone === 0 || stock.broth >= POT_SERVINGS)
    return state;
  return {
    ...state,
    slots: slots - 1,
    stock: { ...stock, bone: stock.bone - 1, broth: POT_SERVINGS },
  };
}

function openShop(state: Prep): GameState {
  const { day, rng, stock } = state;
  if (sellable(stock) === 0)
    return {
      ...campaignOf(state),
      phase: 'closing',
      earned: 0,
      tips: 0,
      soldOut: true,
    };
  const [arrivals, next] = drawArrivals(day, rng);
  return {
    ...campaignOf(state),
    rng: next,
    phase: 'service',
    night: {
      elapsed: 0,
      arrivals,
      seats: [null, null, null],
      lastCall: false,
      paused: false,
      earned: 0,
      tips: 0,
      kitchen: EMPTY_KITCHEN,
      soldOut: false,
    },
  };
}

function drawArrivals(day: number, rng: number): [number[], number] {
  const end = nightMs(day);
  const hours = ARRIVAL_WEIGHTS.map((weight, hour) => {
    const start = hour * GAME_HOUR_MS;
    const length = Math.max(0, Math.min(GAME_HOUR_MS, end - start));
    return { start, length, weight: (weight * length) / GAME_HOUR_MS };
  });
  const total = hours.reduce((sum, hour) => sum + hour.weight, 0);
  const count = guestsPerNight(day);
  let state = rng;
  const arrivals = Array.from({ length: count }, (_, guest) => {
    const [random, next] = nextRandom(state);
    state = next;
    let left = ((guest + random) / count) * total;
    for (const { start, length, weight } of hours) {
      if (left < weight) return Math.floor(start + (left / weight) * length);
      left -= weight;
    }
    return end - 1;
  });
  return [arrivals, state];
}

function tick(state: Service, ms: number): GameState {
  const target = state.night.elapsed + ms;
  const end = nightMs(state.day);
  let { night, money } = state;
  for (;;) {
    const at = Math.min(
      night.lastCall ? Number.POSITIVE_INFINITY : end,
      night.arrivals[0] ?? Number.POSITIVE_INFINITY,
      ...night.seats.map((seat) => seat?.leavesAt ?? Number.POSITIVE_INFINITY),
    );
    if (at > target) break;

    let earned = 0;
    let tips = 0;
    const seats = mapSeats(night.seats, (seat) => {
      if (!seat || seat.leavesAt > at) return seat;
      if (seat.kind === 'eating') {
        earned += SOY_RAMEN_PRICE;
        if (seat.grade === 'best') tips += TIP_BEST;
      }
      return null;
    });
    money += earned + tips;
    night = {
      ...night,
      elapsed: at,
      seats,
      earned: night.earned + earned,
      tips: night.tips + tips,
    };

    if (!night.lastCall && at >= end) night = lastCall(night);
    if (night.arrivals[0] === at) night = arrive(night, state.stock);
    if (isOver(night)) return close({ ...state, money }, night);
  }
  return { ...state, money, night: { ...night, elapsed: target } };
}

function arrive(night: Night, stock: Stock): Night {
  const [at = 0, ...arrivals] = night.arrivals;
  const station = { kitchen: night.kitchen, stock };
  const free = night.seats.findIndex(
    (seat, index) => !seat && canStillFill(station, index as SeatIndex),
  );
  if (free === -1) return { ...night, arrivals };
  const seats = mapSeats(night.seats, (seat, index) =>
    index === free ? { kind: 'waiting', leavesAt: at + PATIENCE_MS } : seat,
  );
  const kitchen =
    night.kitchen.selected === null
      ? { ...night.kitchen, selected: free as SeatIndex }
      : night.kitchen;
  return { ...night, arrivals, seats, kitchen };
}

function cookAndSettle(
  state: Service,
  change: (station: Station, now: number) => Station,
): GameState {
  const { night, stock } = state;
  const before: Station = { kitchen: night.kitchen, stock };
  const after = change(before, night.elapsed);
  if (after === before) return state;
  return settle(
    { ...state, stock: after.stock },
    { ...night, kitchen: after.kitchen },
  );
}

function settle(state: Service, night: Night): GameState {
  const station = { kitchen: night.kitchen, stock: state.stock };
  const seats = mapSeats(night.seats, (seat, index) =>
    seat?.kind === 'waiting' && !canStillFill(station, index) ? null : seat,
  );
  const { selected } = night.kitchen;
  const left = selected !== null && night.seats[selected] && !seats[selected];
  const kitchen = left
    ? { ...night.kitchen, selected: mostUrgent(seats) }
    : night.kitchen;
  const kept = { ...night, seats, kitchen };
  return closeIfEmpty(state, servingsLeft(station) > 0 ? kept : soldOut(kept));
}

function pause(state: Service): GameState {
  const next = cookAndSettle(state, releaseOnPause);
  return next.phase === 'service'
    ? { ...next, night: { ...next.night, paused: true } }
    : next;
}

function serve(state: Service, index: SeatIndex): GameState {
  const { night } = state;
  const { kitchen } = night;
  const bowl = kitchen.bowls[index];
  if (night.seats[index]?.kind !== 'waiting' || !bowlReady(bowl)) return state;
  const eating = {
    kind: 'eating',
    leavesAt: night.elapsed + EATING_MS,
    ...gradeBowl(bowl, state.quality),
  } as const;
  const seats = mapSeats(night.seats, (seat, i) =>
    i === index ? eating : seat,
  );
  const emptied = emptyBowl({ kitchen, stock: state.stock }, index).kitchen;
  return settle(state, {
    ...night,
    seats,
    kitchen: { ...emptied, selected: mostUrgent(seats) },
  });
}

function mostUrgent(seats: Seats): SeatIndex | null {
  let found: SeatIndex | null = null;
  let least = Number.POSITIVE_INFINITY;
  mapSeats(seats, (seat, index) => {
    if (seat?.kind === 'waiting' && seat.leavesAt < least) {
      found = index;
      least = seat.leavesAt;
    }
    return seat;
  });
  return found;
}

const mapSeats = (
  [a, b, c]: Seats,
  change: (seat: Seat, index: SeatIndex) => Seat,
): Seats => [change(a, 0), change(b, 1), change(c, 2)];

const lastCall = (night: Night): Night => ({
  ...night,
  lastCall: true,
  arrivals: [],
});

const soldOut = (night: Night): Night => lastCall({ ...night, soldOut: true });

const isOver = (night: Night) =>
  night.lastCall && night.seats.every((seat) => seat === null);

const close = (
  campaign: Campaign,
  { earned, tips, soldOut }: Night,
): GameState => ({
  ...campaignOf(campaign),
  phase: 'closing',
  earned,
  tips,
  soldOut,
});

const closeIfEmpty = (state: Service, night: Night): GameState =>
  isOver(night) ? close(state, night) : { ...state, night };
