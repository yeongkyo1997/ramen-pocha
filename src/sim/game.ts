import { nextRandom } from './rng';
import {
  ARRIVAL_WEIGHTS,
  EATING_MS,
  guestsPerNight,
  HOUR_MS,
  nightMs,
  PATIENCE_MS,
  SOY_RAMEN_PRICE,
  START_MONEY,
} from './rules';

export type SeatIndex = 0 | 1 | 2;

/** `until`은 밤이 시작한 뒤의 시각(ms). 그때 손님이 일어난다. */
export type Seat = {
  readonly kind: 'waiting' | 'eating';
  readonly until: number;
} | null;

export type Seats = readonly [Seat, Seat, Seat];

export type Night = {
  readonly elapsed: number;
  /** 아직 오지 않은 손님이 오는 시각. 이른 순서다. */
  readonly arrivals: readonly number[];
  readonly seats: Seats;
  readonly lastCall: boolean;
  readonly paused: boolean;
  readonly earned: number;
};

type Campaign = {
  readonly day: number;
  readonly money: number;
  readonly rng: number;
};

export type GameState = Campaign &
  (
    | { readonly phase: 'prep' }
    | { readonly phase: 'service'; readonly night: Night }
    | { readonly phase: 'closing'; readonly earned: number }
  );

export type Phase = GameState['phase'];
type Service = Extract<GameState, { phase: 'service' }>;

export type Action =
  | { readonly kind: 'openShop' }
  | { readonly kind: 'tick'; readonly ms: number }
  | { readonly kind: 'serve'; readonly seat: SeatIndex }
  | { readonly kind: 'stopSeating' }
  | { readonly kind: 'pause' }
  | { readonly kind: 'resume' }
  | { readonly kind: 'startNextDay' };

export const newCampaign = (seed: number): GameState => ({
  day: 1,
  money: START_MONEY,
  rng: seed >>> 0,
  phase: 'prep',
});

/** 현재 상태에서 할 수 없는 행동이면 같은 state 객체를 그대로 돌려준다. */
export function reduce(state: GameState, action: Action): GameState {
  switch (action.kind) {
    case 'openShop':
      return state.phase === 'prep' ? openShop(state) : state;
    case 'tick':
      return isRunning(state) && Number.isInteger(action.ms) && action.ms > 0
        ? tick(state, action.ms)
        : state;
    case 'serve':
      return isRunning(state) ? serve(state, action.seat) : state;
    case 'stopSeating':
      return isRunning(state) && !state.night.lastCall
        ? closeIfEmpty(state, lastCall(state.night))
        : state;
    case 'pause':
      return isRunning(state)
        ? { ...state, night: { ...state.night, paused: true } }
        : state;
    case 'resume':
      return state.phase === 'service' && state.night.paused
        ? { ...state, night: { ...state.night, paused: false } }
        : state;
    case 'startNextDay':
      return state.phase === 'closing'
        ? {
            day: state.day + 1,
            money: state.money,
            rng: state.rng,
            phase: 'prep',
          }
        : state;
    default: {
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}

/** 밤의 시계가 흐르는 중인지. */
export const isRunning = (state: GameState): state is Service =>
  state.phase === 'service' && !state.night.paused;

function openShop({ day, money, rng }: Campaign): GameState {
  const [arrivals, next] = drawArrivals(day, rng);
  return {
    day,
    money,
    rng: next,
    phase: 'service',
    night: {
      elapsed: 0,
      arrivals,
      seats: [null, null, null],
      lastCall: false,
      paused: false,
      earned: 0,
    },
  };
}

/**
 * 시간대별 비율을 손님 수만큼 같은 몫으로 나누고 몫마다 한 명씩 뽑는다.
 * 어느 밤이든 손님이 한쪽에 뭉치지 않고 비율대로 몰린다.
 */
function drawArrivals(day: number, rng: number): [number[], number] {
  const end = nightMs(day);
  const hours = ARRIVAL_WEIGHTS.map((weight, hour) => {
    const start = hour * HOUR_MS;
    const length = Math.max(0, Math.min(HOUR_MS, end - start));
    return { start, length, weight: (weight * length) / HOUR_MS };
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

/**
 * 다음에 일이 일어나는 시각으로 차례로 건너뛴다. 그래서 같은 시간은 어떻게
 * 쪼개 보내도 결과가 같다. 같은 시각이면 손님이 나가고, 마감하고, 새 손님이 온다.
 */
function tick(state: Service, ms: number): GameState {
  const target = state.night.elapsed + ms;
  const end = nightMs(state.day);
  let { night, money } = state;
  for (;;) {
    const at = Math.min(
      night.lastCall ? Number.POSITIVE_INFINITY : end,
      night.arrivals[0] ?? Number.POSITIVE_INFINITY,
      ...night.seats.map((seat) => seat?.until ?? Number.POSITIVE_INFINITY),
    );
    if (at > target) break;

    let earned = 0;
    const seats = mapSeats(night.seats, (seat) => {
      if (!seat || seat.until > at) return seat;
      if (seat.kind === 'eating') earned += SOY_RAMEN_PRICE;
      return null;
    });
    money += earned;
    night = { ...night, elapsed: at, seats, earned: night.earned + earned };

    if (!night.lastCall && at >= end) night = lastCall(night);
    if (night.arrivals[0] === at) night = arrive(night);
    if (isOver(night)) return close({ ...state, money }, night);
  }
  return { ...state, money, night: { ...night, elapsed: target } };
}

/** 빈자리가 없으면 손님은 그냥 지나간다. */
function arrive(night: Night): Night {
  const [at = 0, ...arrivals] = night.arrivals;
  const free = night.seats.indexOf(null);
  const seats = mapSeats(night.seats, (seat, index) =>
    index === free ? { kind: 'waiting', until: at + PATIENCE_MS } : seat,
  );
  return { ...night, arrivals, seats };
}

function serve(state: Service, index: SeatIndex): GameState {
  const { night } = state;
  if (night.seats[index]?.kind !== 'waiting') return state;
  const seats = mapSeats(night.seats, (seat, i) =>
    i === index ? { kind: 'eating', until: night.elapsed + EATING_MS } : seat,
  );
  return { ...state, night: { ...night, seats } };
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

const isOver = (night: Night) =>
  night.lastCall && night.seats.every((seat) => seat === null);

const close = (
  { day, money, rng }: Campaign,
  { earned }: Night,
): GameState => ({ day, money, rng, phase: 'closing', earned });

const closeIfEmpty = (state: Service, night: Night): GameState =>
  isOver(night) ? close(state, night) : { ...state, night };
