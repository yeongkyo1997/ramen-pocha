import type { Calendar } from '../src/sim/calendar';
import {
  type Action,
  type GameState,
  newCampaign,
  reduce,
  type SeatIndex,
} from '../src/sim/game';
import { type Guest, orderOf } from '../src/sim/guests';
import type { BasketIndex } from '../src/sim/kitchen';
import {
  type BrothId,
  LAST_DAY,
  MENUS,
  type SupplierId,
  TOPPINGS,
  type Topping,
} from '../src/sim/rules';
import { NO_ORDER } from '../src/sim/stock';

export const SEED = 29;
export const SEATS: readonly SeatIndex[] = [0, 1, 2];

export const run = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);
export const tick = (ms: number): Action => ({ kind: 'tick', ms });
export const buy = (
  order: Partial<typeof NO_ORDER>,
  from: SupplierId = 'wholesale',
): Action => ({
  kind: 'buy',
  from,
  order: { ...NO_ORDER, ...order },
});
export const boilPot = (broth: BrothId): Action => ({
  kind: 'boilBroth',
  broth,
});
export const BOIL = boilPot('soy');
export const startCut = (ingredient: Topping): Action => ({
  kind: 'startCut',
  ingredient,
});
export const delegateCut = (ingredient: Topping): Action => ({
  kind: 'delegateCut',
  ingredient,
});
export const slice = (x: number): Action => ({
  kind: 'slice',
  from: { x, y: 150 },
  to: { x, y: 250 },
});
export const negiStrokes = (width = 20) =>
  Array.from({ length: 14 }, (_, i) => slice(350 - width * (i + 1)));
/** 점선에서 `off`만큼 벗어나 덩이를 위에서 `bottom`까지 긋는다. */
export const carve = (line: number, off = 0, bottom = 280): Action => ({
  kind: 'carve',
  path: [
    { x: line + off, y: 120 },
    { x: line + off, y: bottom },
  ],
});
export const chashuStrokes = (off = 0) =>
  Array.from({ length: 7 }, (_, i) => carve(360 - 38 * (i + 1), off));
export const CHASHU = [startCut('chashu'), ...chashuStrokes()];
export const tapEgg: Action = { kind: 'tapEgg', at: { x: 200, y: 200 } };
export const peel = (piece: number, { side = 0, ms = 200 } = {}): Action => {
  const angle = (piece * Math.PI) / 2 + Math.PI / 4;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const from = { x: 200 + cos * 45, y: 200 + sin * 60 };
  const to = {
    x: from.x + cos * 70 - sin * side,
    y: from.y + sin * 70 + cos * side,
  };
  return { kind: 'peelEgg', from, to, ms };
};
export const eggStrokes = (torn = 0) =>
  [0, 1, 2].flatMap((egg) => [
    tapEgg,
    tapEgg,
    tapEgg,
    ...[0, 1, 2, 3].map((piece) =>
      peel(piece, { side: egg * 4 + piece < torn ? 45 : 0 }),
    ),
  ]);

export const NEGI = [startCut('negi'), ...negiStrokes()];
export const EGG = [startCut('egg'), ...eggStrokes()];
export const READY = [
  buy({ noodle: 2, negi: 1, egg: 1, chashu: 0, bone: 1 }),
  BOIL,
  ...NEGI,
  ...EGG,
];
export const prepared = (seed = SEED) => run(newCampaign(seed), ...READY);
export const open = (seed = SEED) => run(prepared(seed), { kind: 'openShop' });

export function prep(state: GameState) {
  if (state.phase !== 'prep') throw new Error(`낮 준비가 아님: ${state.phase}`);
  return state;
}

export function night(state: GameState) {
  if (state.phase !== 'service')
    throw new Error(`영업 중이 아님: ${state.phase}`);
  return state.night;
}

export function autoCook(state: GameState): [GameState, number] {
  if (state.phase !== 'service') return [state, 0];
  const { elapsed, seats, kitchen } = state.night;
  const { hold, baskets, bowls } = kitchen;
  if (hold?.kind === 'drain')
    return elapsed - hold.since < 1_200
      ? [state, 0]
      : [reduce(state, { kind: 'releaseBasket', basket: hold.basket }), 0];
  if (hold?.kind === 'pour')
    return elapsed - hold.since < 1_600
      ? [state, 0]
      : [reduce(state, { kind: 'releasePot' }), 0];
  const waiting = SEATS.filter((seat) => seats[seat]?.kind === 'waiting');
  for (const seat of waiting) {
    const topped = run(state, select(seat), ...missingToppings(state, seat));
    if (topped.stock !== state.stock) return [topped, 0];
    const served = reduce(state, { kind: 'serve', seat });
    if (served !== state) return [served, 1];
  }
  const wanting = waiting.filter((seat) => !bowls[seat].noodle);
  const empty = baskets.indexOf(null) as BasketIndex | -1;
  if (empty !== -1 && baskets.filter(Boolean).length < wanting.length) {
    const dropped = reduce(state, { kind: 'pressBasket', basket: empty });
    if (dropped !== state) return [dropped, 0];
  }
  for (const seat of waiting) {
    const at = run(state, { kind: 'selectBowl', seat });
    const guest = seats[seat];
    if (guest?.kind === 'waiting' && !bowls[seat].broth)
      return [run(at, pressPot(MENUS[guest.guest.menu].broth)), 0];
    const done = baskets.findIndex(
      (basket) => basket && elapsed - basket.droppedAt >= 11_000,
    ) as BasketIndex | -1;
    if (!bowls[seat].noodle && done !== -1)
      return [run(at, { kind: 'pressBasket', basket: done }), 0];
  }
  return [state, 0];
}

export const missingToppings = (state: GameState, seat: SeatIndex) => {
  const waiting = night(state).seats[seat];
  if (waiting?.kind !== 'waiting') return [];
  const order = orderOf(waiting.guest);
  return TOPPINGS.flatMap((name) =>
    Array.from({ length: order[name] - bowl(state, seat).toppings[name] }, () =>
      add(name),
    ),
  );
};

export function serveAll(start: GameState) {
  let state = start;
  let served = 0;
  let ms = 0;
  while (state.phase === 'service') {
    state = reduce(state, tick(100));
    ms += 100;
    const [next, count] = autoCook(state);
    state = next;
    served += count;
  }
  return { state, served, ms };
}

export const drop = (basket: BasketIndex = 0): Action => ({
  kind: 'pressBasket',
  basket,
});
export const lift = (basket: BasketIndex = 0): Action => ({
  kind: 'releaseBasket',
  basket,
});
export const pressPot = (broth: BrothId): Action => ({
  kind: 'pressPot',
  broth,
});
export const POUR = pressPot('soy');
export const STOP_POUR: Action = { kind: 'releasePot' };
export const select = (seat: SeatIndex): Action => ({
  kind: 'selectBowl',
  seat,
});
export const empty = (seat: SeatIndex): Action => ({ kind: 'emptyBowl', seat });
export const serve = (seat: SeatIndex): Action => ({ kind: 'serve', seat });
export const add = (topping: Topping): Action => ({
  kind: 'addTopping',
  topping,
});
export const NEGI_ON = add('negi');
export const EGG_ON = add('egg');
export const REMOVE: Action = { kind: 'removeTopping' };
export const boil = (
  boilMs: number,
  drainMs: number,
  basket: BasketIndex = 0,
) => [drop(basket), tick(boilMs), drop(basket), tick(drainMs), lift(basket)];
export const pour = (ms: number) => [POUR, tick(ms), STOP_POUR];
export const cookBowl = (state: GameState, seat: SeatIndex) =>
  run(state, select(seat), ...boil(11_000, 1_200), ...pour(1_600));

export const NORMAL: Guest = { type: 'normal', request: null, menu: 'soy' };
export const waiting = (leavesAt: number, guest = NORMAL) =>
  ({ kind: 'waiting', guest, leavesAt, patience: 45_000 }) as const;

export const firstGuest = () => {
  let state = open();
  while (night(state).seats.every((seat) => !seat))
    state = reduce(state, tick(100));
  return state;
};

export const FULL_POT = {
  servings: 10,
  boneQuality: 75,
  simmered: 6,
  lostOvernight: 0,
  lit: true,
};

export const withPreppedStock = (state: GameState): GameState => ({
  ...state,
  quality: newCampaign(SEED).quality,
  stock: {
    noodle: 99,
    negi: 0,
    egg: 0,
    chashu: 0,
    bone: 9,
    cutNegi: 99,
    cutEgg: 99,
    cutChashu: 99,
  },
  pots: { soy: FULL_POT, pork: FULL_POT },
});

export const nextDay = (state: GameState) =>
  run(state, { kind: 'startNextDay' });

export const ORDINARY: Calendar = Array<null>(LAST_DAY).fill(null);

/** 특별한 날이 없는 달력으로 원하는 날의 아침을 만든다. */
export const morning = (day: number, money: number, repaid = 0): GameState => ({
  ...newCampaign(SEED),
  calendar: ORDINARY,
  day,
  money,
  repaid,
});

export const bowl = (state: GameState, seat: SeatIndex = 0) =>
  night(state).kitchen.bowls[seat];
