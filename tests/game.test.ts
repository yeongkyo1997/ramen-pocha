import { expect, test } from 'bun:test';
import { endingOf } from '../src/sim/debt';
import {
  type Action,
  type GameState,
  newCampaign,
  ramenTotal,
  reduce,
  type SeatIndex,
  tipTotal,
} from '../src/sim/game';
import { type Guest, orderOf } from '../src/sim/guests';
import {
  type BasketIndex,
  brothVerdict,
  cookedMs,
  noodleVerdict,
  servingsLeft,
  waterVerdict,
} from '../src/sim/kitchen';
import {
  type GuestType,
  type SupplierId,
  TOPPINGS,
  type Topping,
} from '../src/sim/rules';
import { NO_ORDER, sellable, suggestOrder } from '../src/sim/stock';

const SEED = 29;
const SEATS: readonly SeatIndex[] = [0, 1, 2];

const run = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);
const tick = (ms: number): Action => ({ kind: 'tick', ms });
const buy = (
  order: Partial<typeof NO_ORDER>,
  from: SupplierId = 'wholesale',
): Action => ({
  kind: 'buy',
  from,
  order: { ...NO_ORDER, ...order },
});
const BOIL: Action = { kind: 'boilBroth' };
const startCut = (ingredient: Topping): Action => ({
  kind: 'startCut',
  ingredient,
});
const delegateCut = (ingredient: Topping): Action => ({
  kind: 'delegateCut',
  ingredient,
});
const slice = (x: number): Action => ({
  kind: 'slice',
  from: { x, y: 150 },
  to: { x, y: 250 },
});
const negiStrokes = (width = 20) =>
  Array.from({ length: 14 }, (_, i) => slice(350 - width * (i + 1)));
const tapEgg: Action = { kind: 'tapEgg', at: { x: 200, y: 200 } };
const peel = (piece: number, { side = 0, ms = 200 } = {}): Action => {
  const angle = (piece * Math.PI) / 2 + Math.PI / 4;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const from = { x: 200 + cos * 45, y: 200 + sin * 60 };
  const to = {
    x: from.x + cos * 70 - sin * side,
    y: from.y + sin * 70 + cos * side,
  };
  return { kind: 'peelEgg', from, to, ms };
};
const eggStrokes = (torn = 0) =>
  [0, 1, 2].flatMap((egg) => [
    tapEgg,
    tapEgg,
    tapEgg,
    ...[0, 1, 2, 3].map((piece) =>
      peel(piece, { side: egg * 4 + piece < torn ? 45 : 0 }),
    ),
  ]);

const NEGI = [startCut('negi'), ...negiStrokes()];
const EGG = [startCut('egg'), ...eggStrokes()];
const READY = [
  buy({ noodle: 2, negi: 1, egg: 1, bone: 1 }),
  BOIL,
  ...NEGI,
  ...EGG,
];
const prepared = (seed = SEED) => run(newCampaign(seed), ...READY);
const open = (seed = SEED) => run(prepared(seed), { kind: 'openShop' });

function prep(state: GameState) {
  if (state.phase !== 'prep') throw new Error(`낮 준비가 아님: ${state.phase}`);
  return state;
}

function night(state: GameState) {
  if (state.phase !== 'service')
    throw new Error(`영업 중이 아님: ${state.phase}`);
  return state.night;
}

function autoCook(state: GameState): [GameState, number] {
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
    if (bowls[seat].brothMs === 0) return [run(at, { kind: 'pressPot' }), 0];
    const done = baskets.findIndex(
      (basket) => basket && elapsed - basket.droppedAt >= 11_000,
    ) as BasketIndex | -1;
    if (!bowls[seat].noodle && done !== -1)
      return [run(at, { kind: 'pressBasket', basket: done }), 0];
  }
  return [state, 0];
}

const missingToppings = (state: GameState, seat: SeatIndex) => {
  const waiting = night(state).seats[seat];
  if (waiting?.kind !== 'waiting') return [];
  const order = orderOf(waiting.guest);
  return TOPPINGS.flatMap((name) =>
    Array.from({ length: order[name] - bowl(state, seat).toppings[name] }, () =>
      add(name),
    ),
  );
};

function serveAll(start: GameState) {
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

const drop = (basket: BasketIndex = 0): Action => ({
  kind: 'pressBasket',
  basket,
});
const lift = (basket: BasketIndex = 0): Action => ({
  kind: 'releaseBasket',
  basket,
});
const POUR: Action = { kind: 'pressPot' };
const STOP_POUR: Action = { kind: 'releasePot' };
const select = (seat: SeatIndex): Action => ({ kind: 'selectBowl', seat });
const empty = (seat: SeatIndex): Action => ({ kind: 'emptyBowl', seat });
const serve = (seat: SeatIndex): Action => ({ kind: 'serve', seat });
const add = (topping: Topping): Action => ({ kind: 'addTopping', topping });
const NEGI_ON = add('negi');
const EGG_ON = add('egg');
const REMOVE: Action = { kind: 'removeTopping' };
const boil = (boilMs: number, drainMs: number, basket: BasketIndex = 0) => [
  drop(basket),
  tick(boilMs),
  drop(basket),
  tick(drainMs),
  lift(basket),
];
const pour = (ms: number) => [POUR, tick(ms), STOP_POUR];
const cookBowl = (state: GameState, seat: SeatIndex) =>
  run(state, select(seat), ...boil(11_000, 1_200), ...pour(1_600));

const NORMAL: Guest = { type: 'normal', request: null };
const waiting = (leavesAt: number, guest = NORMAL) =>
  ({ kind: 'waiting', guest, leavesAt, patience: 45_000 }) as const;

const firstGuest = () => {
  let state = open();
  while (night(state).seats.every((seat) => !seat))
    state = reduce(state, tick(100));
  return state;
};

test('30,000원으로 시작하고 라멘 값은 손님이 먹고 나갈 때 받는다', () => {
  expect(newCampaign(SEED)).toMatchObject({ day: 1, money: 30_000 });
  const served = run(cookBowl(firstGuest(), 0), serve(0));
  expect(run(served, tick(4_999)).money).toBe(8_000);
  const left = run(served, tick(5_000));
  expect(left.money).toBe(17_000);
  expect(night(left).seats[0]).toBeNull();
});

test('45초 안에 받지 못한 손님은 돈을 내지 않고 나간다', () => {
  const seated = run(firstGuest(), { kind: 'stopSeating' });
  expect(night(run(seated, tick(44_000))).seats[0]).not.toBeNull();
  expect(run(seated, tick(45_000))).toMatchObject({
    phase: 'closing',
    money: 8_000,
    sales: { bowls: 0 },
  });
});

test('첫날은 6명이 3분 동안, 둘째 날은 8명이 4분 동안 온다', () => {
  const first = serveAll(open());
  expect(first.served).toBe(6);
  expect(first.state).toMatchObject({
    money: 71_000,
    sales: { bowls: 6, extra: 0, bestTips: 9_000, fastTips: 6_000 },
  });
  expect(first.ms).toBeGreaterThanOrEqual(180_000);
  expect(first.ms).toBeLessThan(230_000);

  const second = serveAll(
    run(
      first.state,
      { kind: 'startNextDay' },
      buy({ noodle: 1, egg: 1, bone: 1 }),
      ...EGG,
      BOIL,
      { kind: 'openShop' },
    ),
  );
  expect(second.served).toBe(8);
  expect(second.state).toMatchObject({ day: 2, money: 141_000 });
  expect(second.ms).toBeGreaterThanOrEqual(240_000);
  expect(second.ms).toBeLessThan(290_000);
});

test('시간이 다 되면 새 손님이 끊기고 앉은 손님이 나가면 마감한다', () => {
  let state = open();
  while (state.phase === 'service' && !state.night.lastCall)
    state = reduce(state, tick(100));
  expect(night(state)).toMatchObject({ elapsed: 180_000, arrivals: [] });
  expect(run(state, tick(45_000)).phase).toBe('closing');
});

test('그만 받기를 누르면 새 손님이 끊기고 앉은 손님은 받을 수 있다', () => {
  const stopped = run(firstGuest(), { kind: 'stopSeating' });
  expect(night(stopped)).toMatchObject({ lastCall: true, arrivals: [] });
  expect(run(stopped, { kind: 'stopSeating' })).toBe(stopped);
  expect(run(cookBowl(stopped, 0), serve(0), tick(5_000))).toMatchObject({
    phase: 'closing',
    money: 17_000,
    sales: { bowls: 1, extra: 0 },
  });
});

test('앉은 손님이 없을 때 그만 받으면 바로 마감한다', () => {
  expect(run(open(), { kind: 'stopSeating' }).phase).toBe('closing');
});

test('멈춘 동안에는 시간이 흐르지 않고 받거나 마감할 수 없다', () => {
  const before = firstGuest();
  const paused = run(before, { kind: 'pause' });
  for (const action of [
    tick(60_000),
    { kind: 'serve', seat: 0 },
    { kind: 'stopSeating' },
    { kind: 'pause' },
  ] as const)
    expect(reduce(paused, action)).toBe(paused);
  expect(run(paused, { kind: 'resume' })).toEqual(before);
});

test('맞지 않는 행동은 같은 상태 객체를 돌려준다', () => {
  const morning = newCampaign(SEED);
  const service = open();
  const closing = run(service, { kind: 'stopSeating' });
  const cases: [GameState, Action[]][] = [
    [
      morning,
      [
        tick(100),
        { kind: 'serve', seat: 0 },
        { kind: 'stopSeating' },
        { kind: 'pause' },
        { kind: 'resume' },
        { kind: 'startNextDay' },
      ],
    ],
    [
      service,
      [
        { kind: 'openShop' },
        buy({ noodle: 1 }),
        startCut('negi'),
        BOIL,
        { kind: 'serve', seat: 0 },
        { kind: 'resume' },
        { kind: 'startNextDay' },
        tick(0),
        tick(-1),
        tick(1.5),
      ],
    ],
    [
      closing,
      [
        tick(100),
        buy({ noodle: 1 }),
        startCut('egg'),
        delegateCut('egg'),
        tapEgg,
        BOIL,
        { kind: 'openShop' },
        { kind: 'serve', seat: 0 },
        { kind: 'stopSeating' },
        { kind: 'pause' },
        { kind: 'resume' },
      ],
    ],
  ];
  for (const [state, actions] of cases)
    for (const action of actions) expect(reduce(state, action)).toBe(state);
  const eating = run(cookBowl(firstGuest(), 0), serve(0));
  expect(reduce(eating, { kind: 'serve', seat: 0 })).toBe(eating);
});

test('손님이 나가는 순간에 온 손님은 그 자리에 앉는다', () => {
  const state = open();
  const leaving = waiting(1_000);
  const full: GameState = {
    ...state,
    phase: 'service',
    night: {
      ...night(state),
      arrivals: [{ at: 1_000, guest: NORMAL }],
      seats: [leaving, leaving, leaving],
    },
  };
  expect(night(run(full, tick(1_000))).seats).toEqual([
    waiting(46_000),
    null,
    null,
  ]);
});

test('같은 시드와 같은 행동은 같은 결과를 낸다', () => {
  expect(serveAll(open())).toEqual(serveAll(open()));
  expect(open(1)).not.toEqual(open(2));
});

test('같은 시간을 다르게 쪼개 보내도 결과가 같다', () => {
  const play = (step: number) => {
    let state = open();
    let now = 0;
    const history: GameState[] = [];
    for (let at = 20_000; at <= 240_000; at += 20_000) {
      while (now < at) {
        const ms = Math.min(step, at - now);
        state = reduce(state, tick(ms));
        now += ms;
      }
      history.push(state);
      for (const seat of SEATS) state = reduce(state, serve(seat));
      state = run(state, drop(0), STOP_POUR, lift(0), drop(0), POUR);
    }
    return history;
  };
  const whole = play(20_000);
  expect(whole.at(-1)?.phase).toBe('closing');
  expect(whole.at(-1)?.money).toBeGreaterThan(8_000);
  for (const step of [16, 333, 7_001]) expect(play(step)).toEqual(whole);
});

test('도매상에서 묶음으로 사고 칸은 쓰지 않는다', () => {
  const bought = prep(
    run(newCampaign(SEED), buy({ noodle: 1, negi: 1, egg: 1, bone: 1 })),
  );
  expect(bought).toMatchObject({ money: 12_000, slots: 6 });
  expect(bought.stock).toMatchObject({
    noodle: 5,
    negi: 18,
    egg: 10,
    bone: 1,
  });
  expect(prep(run(bought, buy({ noodle: 3 }))).money).toBe(0);
});

test('빈 주문, 음수나 소수 묶음, 돈이 모자란 주문은 사지 못한다', () => {
  const state = newCampaign(SEED);
  for (const order of [
    {},
    { noodle: -1, egg: 2 },
    { noodle: 0.5 },
    { noodle: Number.NaN },
    { egg: 7 },
  ])
    expect(reduce(state, buy(order))).toBe(state);
});

test('손질 한 번과 육수 올리기는 1칸씩이고 한 묶음까지 만든다', () => {
  const bought = run(newCampaign(SEED), buy({ negi: 2, bone: 1 }));
  const once = prep(run(bought, ...NEGI));
  expect(once).toMatchObject({ slots: 5, stock: { negi: 18, cutNegi: 18 } });
  expect(reduce(once, startCut('egg'))).toBe(once);
  const boiled = prep(run(once, BOIL));
  expect(boiled).toMatchObject({
    slots: 4,
    stock: { bone: 0 },
    pot: { servings: 10, simmered: 1 },
  });
  expect(reduce(boiled, BOIL)).toBe(boiled);
});

test('여섯 칸을 다 쓰면 더 손질하거나 끓일 수 없다', () => {
  let state = run(newCampaign(SEED), buy({ negi: 7 }));
  for (let slot = 0; slot < 6; slot += 1) state = run(state, ...NEGI);
  expect(prep(state)).toMatchObject({ slots: 0, stock: { negi: 18 } });
  expect(reduce(state, startCut('negi'))).toBe(state);
  expect(reduce(state, delegateCut('negi'))).toBe(state);
});

test('팔고 남은 재료와 돈은 다음 날로 이어지고 칸은 다시 여섯이다', () => {
  const closed = serveAll(open()).state;
  const left = {
    noodle: 4,
    negi: 0,
    egg: 0,
    bone: 0,
    cutNegi: 12,
    cutEgg: 4,
  };
  const pot = { servings: 4 };
  expect(closed).toMatchObject({ money: 71_000, stock: left, pot });
  expect(run(closed, { kind: 'startNextDay' })).toMatchObject({
    day: 2,
    phase: 'prep',
    money: 71_000,
    slots: 6,
    stock: left,
    pot: { ...pot, lit: false },
  });
});

test('남은 육수를 새로 끓이면 한 솥만 남는다', () => {
  const next = run(
    serveAll(open()).state,
    { kind: 'startNextDay' },
    buy({ bone: 1 }),
    BOIL,
  );
  expect(prep(next)).toMatchObject({
    stock: { bone: 0 },
    pot: { servings: 10, simmered: 1, lit: true },
  });
});

test('마지막 그릇을 내면 품절이 되어 기다리던 손님은 그냥 가고 마지막 주문이 된다', () => {
  const start = open();
  const seated = waiting(40_000);
  const oneLeft: GameState = {
    ...start,
    stock: { ...start.stock, noodle: 1 },
    phase: 'service',
    night: { ...night(start), seats: [seated, seated, null] },
  };
  const cooked = cookBowl(oneLeft, 0);
  expect(night(cooked).soldOut).toBe(false);
  const served = run(cooked, serve(0));
  expect(night(served)).toMatchObject({
    lastCall: true,
    soldOut: true,
    arrivals: [],
    seats: [{ kind: 'eating' }, null, null],
  });
  expect(reduce(served, serve(1))).toBe(served);
  expect(run(served, tick(5_000))).toMatchObject({
    phase: 'closing',
    soldOut: true,
    money: 17_000,
    sales: { bowls: 1, extra: 0 },
  });
});

test('팔 수 있는 라멘이 없으면 가게를 열자마자 마감한다', () => {
  const raw = run(
    newCampaign(SEED),
    buy({ noodle: 1, negi: 1, egg: 1, bone: 1 }),
    ...NEGI,
    BOIL,
  );
  expect(sellable(prep(raw).stock, raw.pot)).toBe(0);
  expect(run(raw, { kind: 'openShop' })).toMatchObject({
    phase: 'closing',
    money: 12_000,
    sales: { bowls: 0 },
  });
});

test('예상 손님 수에서 가진 재료를 뺀 만큼 주문을 채운다', () => {
  expect(suggestOrder(newCampaign(SEED), 'wholesale')).toEqual({
    order: { noodle: 2, negi: 1, egg: 1, bone: 1 },
    short: false,
  });
  expect(suggestOrder(prepared(), 'wholesale')).toEqual({
    order: NO_ORDER,
    short: false,
  });
  const next = run(serveAll(open()).state, { kind: 'startNextDay' });
  expect(suggestOrder(next, 'wholesale')).toEqual({
    order: { noodle: 1, negi: 0, egg: 1, bone: 1 },
    short: false,
  });
});

test('돈이 모자라면 가장 모자란 재료부터 살 수 있는 만큼만 채운다', () => {
  const state = { ...newCampaign(SEED), money: 13_000 };
  const { order, short } = suggestOrder(state, 'wholesale');
  expect({ order, short }).toEqual({
    order: { noodle: 1, negi: 1, egg: 1, bone: 0 },
    short: true,
  });
  expect(run(state, buy(order)).money).toBe(0);
});

const bowl = (state: GameState, seat: SeatIndex = 0) =>
  night(state).kitchen.bowls[seat];
const noodleOf = (state: GameState, seat: SeatIndex = 0) => {
  const { noodle } = bowl(state, seat);
  if (!noodle) throw new Error('그릇에 면이 없음');
  return noodle;
};

test('앉은 손님의 그릇이 저절로 골라지고, 내면 가장 급한 손님의 그릇이 골라진다', () => {
  const start = firstGuest();
  expect(night(start).kitchen.selected).toBe(0);
  let two = start;
  while (!night(two).seats[1]) two = reduce(two, tick(100));
  expect(night(two).seats[1]).not.toBeNull();
  expect(night(two).kitchen.selected).toBe(0);
  const served = run(cookBowl(two, 0), serve(0));
  expect(night(served).kitchen.selected).toBe(1);
  expect(bowl(served)).toEqual({
    noodle: null,
    brothMs: 0,
    brothQuality: 0,
    toppings: { negi: 0, egg: 0 },
    undo: null,
  });
});

test('면은 10초부터 13초까지 알맞고 물을 터는 시간의 4분의 1만큼 더 익는다', () => {
  for (const [boilMs, drainMs, verdict] of [
    [9_749, 1_000, 'under'],
    [9_750, 1_000, 'good'],
    [12_750, 1_000, 'good'],
    [12_751, 1_000, 'over'],
  ] as const)
    expect(
      noodleVerdict(noodleOf(run(firstGuest(), ...boil(boilMs, drainMs)))),
    ).toBe(verdict);
  expect(cookedMs(noodleOf(run(firstGuest(), ...boil(9_000, 1_600))))).toBe(
    9_400,
  );
});

test('물은 0.9초부터 1.7초까지 알맞다', () => {
  for (const [drainMs, verdict] of [
    [200, 'under'],
    [899, 'under'],
    [900, 'good'],
    [1_700, 'good'],
    [1_701, 'over'],
  ] as const)
    expect(
      waterVerdict(noodleOf(run(firstGuest(), ...boil(11_000, drainMs)))),
    ).toBe(verdict);
});

test('0.2초 안에 떼면 면은 냄비에 남아 계속 삶긴다', () => {
  const tapped = run(firstGuest(), ...boil(5_000, 199));
  expect(bowl(tapped).noodle).toBeNull();
  const later = run(tapped, tick(5_000), drop(), tick(1_000), lift());
  expect(noodleOf(later).boiledMs).toBe(10_199);
});

test('육수는 1.5초부터 1.7초까지 알맞고, 모자라면 더 부을 수 있다', () => {
  for (const [ms, verdict] of [
    [1_499, 'under'],
    [1_500, 'good'],
    [1_700, 'good'],
    [1_701, 'over'],
  ] as const)
    expect(brothVerdict(bowl(run(firstGuest(), ...pour(ms))).brothMs)).toBe(
      verdict,
    );
  const topped = run(firstGuest(), ...pour(1_000), ...pour(600));
  expect(bowl(topped).brothMs).toBe(1_600);
  expect(topped.pot?.servings).toBe(9);
});

test('넘친 육수는 2.3초에서 멈추고 더 붓거나 되돌릴 수 없다', () => {
  const full = run(firstGuest(), ...pour(5_000));
  expect(bowl(full).brothMs).toBe(2_300);
  expect(reduce(full, POUR)).toBe(full);
});

test('면과 육수는 어느 쪽을 먼저 해도 되고, 둘 다 있어야 낼 수 있다', () => {
  const noodleOnly = run(firstGuest(), ...boil(11_000, 1_200));
  expect(reduce(noodleOnly, serve(0))).toBe(noodleOnly);
  const brothOnly = run(firstGuest(), ...pour(1_600));
  expect(reduce(brothOnly, serve(0))).toBe(brothOnly);
  for (const state of [
    run(noodleOnly, ...pour(1_600)),
    run(brothOnly, ...boil(11_000, 1_200)),
  ])
    expect(night(run(state, serve(0))).seats[0]?.kind).toBe('eating');
});

test('재료는 건지개에 넣을 때, 처음 부을 때, 토핑을 올릴 때 줄어든다', () => {
  const start = firstGuest();
  const dropped = run(start, drop());
  expect(dropped.stock.noodle).toBe(start.stock.noodle - 1);
  const cooked = cookBowl(start, 0);
  expect(cooked.pot?.servings).toBe(9);
  expect(cooked.stock).toMatchObject({
    noodle: 9,
    cutNegi: 18,
    cutEgg: 10,
  });
  const topped = run(cooked, NEGI_ON, EGG_ON);
  expect(topped.stock).toMatchObject({ cutNegi: 17, cutEgg: 9 });
  expect(run(topped, serve(0)).stock).toEqual(topped.stock);
});

test('손은 하나라 누르고 있는 동안 다른 그릇에 털거나 부을 수 없다', () => {
  const pouring = run(firstGuest(), drop(0), drop(1), POUR);
  for (const action of [POUR, drop(0), drop(1), lift(0)])
    expect(reduce(pouring, action)).toBe(pouring);
  const draining = run(firstGuest(), drop(0), drop(1), drop(0));
  for (const action of [POUR, drop(0), drop(1), lift(1), STOP_POUR])
    expect(reduce(draining, action)).toBe(draining);
});

test('누르고 있다가 다른 그릇을 골라도 처음 고른 그릇에 담긴다', () => {
  const moved = run(
    firstGuest(),
    POUR,
    tick(800),
    select(2),
    tick(800),
    STOP_POUR,
  );
  expect(bowl(moved, 0).brothMs).toBe(1_600);
  expect(bowl(moved, 2).brothMs).toBe(0);
});

test('면이 든 그릇에는 또 털어 넣을 수 없다', () => {
  const state = run(firstGuest(), ...boil(11_000, 1_200), drop(0), tick(1_000));
  expect(reduce(state, drop(0))).toBe(state);
});

test('그릇은 언제든 비울 수 있고, 털던 면은 건지개에 남는다', () => {
  const draining = run(
    firstGuest(),
    ...pour(1_600),
    drop(),
    tick(5_000),
    drop(),
  );
  const emptied = run(draining, empty(0));
  expect(bowl(emptied)).toEqual({
    noodle: null,
    brothMs: 0,
    brothQuality: 0,
    toppings: { negi: 0, egg: 0 },
    undo: null,
  });
  expect(emptied.stock).toEqual(draining.stock);
  expect(night(emptied).kitchen.baskets[0]).not.toBeNull();
  expect(reduce(emptied, lift())).toBe(emptied);
  expect(reduce(emptied, empty(0))).toBe(emptied);
});

test('손님이 나가도 만들던 그릇은 자리에 남는다', () => {
  const left = run(firstGuest(), ...pour(1_600), tick(45_000));
  expect(bowl(left).brothMs).toBe(1_600);
});

test('멈추면 물 털기는 없던 일이 되고 붓던 육수는 그만큼 남는다', () => {
  const draining = run(firstGuest(), drop(), tick(11_000), drop(), tick(500));
  const resumed = run(draining, { kind: 'pause' }, { kind: 'resume' });
  expect(bowl(resumed).noodle).toBeNull();
  expect(reduce(resumed, lift())).toBe(resumed);
  expect(night(resumed).kitchen.baskets[0]).not.toBeNull();

  const pouring = run(firstGuest(), POUR, tick(700), { kind: 'pause' });
  expect(bowl(pouring).brothMs).toBe(700);
  expect(pouring.pot?.servings).toBe(9);
});

test('멈췄거나 밤이 아니면 조리할 수 없다', () => {
  const actions = [drop(), lift(), POUR, STOP_POUR, select(1), empty(0)];
  for (const state of [
    run(firstGuest(), { kind: 'pause' }),
    newCampaign(SEED),
    run(open(), { kind: 'stopSeating' }),
  ])
    for (const action of actions) expect(reduce(state, action)).toBe(state);
});

test('재료가 건지개와 그릇에만 남아 있으면 품절이 아니다', () => {
  const start = firstGuest();
  const last = lastLadle({
    ...start,
    stock: { ...start.stock, noodle: 1 },
  });
  const cooking = run(last, drop(), ...pour(1_600));
  expect(night(cooking)).toMatchObject({ soldOut: false, lastCall: false });
  expect(
    servingsLeft({
      ...night(cooking),
      stock: cooking.stock,
      pot: cooking.pot,
    }),
  ).toBe(1);
});

test('마지막 남은 라멘을 버리면 품절이 되고, 손님이 없으면 바로 마감한다', () => {
  const start = firstGuest();
  const last = lastLadle(start);
  const poured = run(last, ...pour(1_600));
  expect(run(poured, empty(0))).toMatchObject({
    phase: 'closing',
    soldOut: true,
    sales: { bowls: 0 },
  });
});

test('마지막 육수를 면이 있는 그릇이 아닌 곳에 부으면 품절이다', () => {
  const start = firstGuest();
  const last = lastLadle({
    ...start,
    stock: { ...start.stock, noodle: 1 },
  });
  const wasted = run(last, ...boil(11_000, 1_200), select(1), ...pour(1_600));
  expect(wasted).toMatchObject({ phase: 'closing', soldOut: true });
});

const graded = (state: GameState) => {
  const seat = night(state).seats[0];
  if (seat?.kind !== 'eating') throw new Error('손님이 먹고 있지 않음');
  return { grade: seat.grade, reason: seat.reason };
};
const serveBowl = ({
  boilMs = 11_000,
  drainMs = 1_200,
  pourMs = 1_600,
  toppings = [NEGI_ON, EGG_ON],
}: {
  boilMs?: number;
  drainMs?: number;
  pourMs?: number;
  toppings?: readonly Action[];
} = {}) =>
  run(
    firstGuest(),
    ...boil(boilMs, drainMs),
    ...pour(pourMs),
    ...toppings,
    serve(0),
  );

test('제대로 만든 그릇은 최고이고 깎인 이유가 없다', () => {
  expect(graded(serveBowl())).toEqual({ grade: 'best', reason: null });
});

test('85점부터 최고이고 65점부터 좋음이다', () => {
  for (const [bowlOf, grade] of [
    [{ drainMs: 420, pourMs: 1_764 }, 'best'],
    [{ drainMs: 419, pourMs: 1_764 }, 'good'],
    [{ drainMs: 390, pourMs: 1_828, toppings: [] }, 'good'],
    [{ drainMs: 389, pourMs: 1_828, toppings: [] }, 'poor'],
  ] as const)
    expect(graded(serveBowl(bowlOf)).grade).toBe(grade);
});

test('가장 크게 깎인 조작 하나가 이유로 보인다', () => {
  for (const [bowlOf, reason] of [
    [{ boilMs: 7_000 }, 'noodleUnder'],
    [{ boilMs: 17_000 }, 'noodleOver'],
    [{ drainMs: 300 }, 'waterUnder'],
    [{ drainMs: 3_000 }, 'waterOver'],
    [{ pourMs: 1_000 }, 'brothUnder'],
    [{ pourMs: 2_200 }, 'brothOver'],
    [{ toppings: [NEGI_ON] }, 'topping'],
    [{ pourMs: 1_400, toppings: [NEGI_ON] }, 'topping'],
    [{ pourMs: 1_000, toppings: [NEGI_ON] }, 'brothUnder'],
  ] as const)
    expect(graded(serveBowl(bowlOf)).reason).toBe(reason);
});

test('토핑이 하나 빠지거나 더 올라가면 좋음이고, 아예 없어도 낼 수 있다', () => {
  for (const toppings of [[NEGI_ON], [EGG_ON], [NEGI_ON, NEGI_ON, EGG_ON], []])
    expect(graded(serveBowl({ toppings }))).toEqual({
      grade: 'good',
      reason: 'topping',
    });
  expect(graded(serveBowl({ pourMs: 2_100, toppings: [NEGI_ON] })).grade).toBe(
    'good',
  );
  expect(graded(serveBowl({ pourMs: 2_300, toppings: [] })).grade).toBe('poor');
});

test('값은 등급과 같고 팁은 마감에 따로 남는다', () => {
  for (const [toppings, tips] of [
    [[NEGI_ON, EGG_ON], 2_500],
    [[NEGI_ON], 1_000],
  ] as const) {
    const served = serveBowl({ toppings });
    expect(served.money).toBe(8_000);
    const closed = run(served, { kind: 'stopSeating' }, tick(5_000));
    expect(closed).toMatchObject({
      phase: 'closing',
      money: 16_000 + tips,
      sales: { bowls: 1, extra: 0 },
    });
  }
});

test('토핑은 면이 있는 고른 그릇에만 올린다', () => {
  const start = firstGuest();
  expect(reduce(start, NEGI_ON)).toBe(start);
  const brothOnly = run(start, ...pour(1_600));
  expect(reduce(brothOnly, NEGI_ON)).toBe(brothOnly);
  const noNoodleElsewhere = run(start, ...boil(11_000, 1_200), select(1));
  expect(reduce(noNoodleElsewhere, NEGI_ON)).toBe(noNoodleElsewhere);
});

test('방금 올린 토핑 하나만 뺄 수 있고 뺀 재료는 버린다', () => {
  const noodled = run(firstGuest(), ...boil(11_000, 1_200));
  expect(reduce(noodled, REMOVE)).toBe(noodled);
  const removed = run(noodled, NEGI_ON, EGG_ON, REMOVE);
  expect(bowl(removed).toppings).toEqual({ negi: 1, egg: 0 });
  expect(removed.stock).toMatchObject({ cutNegi: 17, cutEgg: 9 });
  expect(reduce(removed, REMOVE)).toBe(removed);
});

test('그릇을 비우면 올린 토핑도 잃는다', () => {
  const topped = run(firstGuest(), ...boil(11_000, 1_200), NEGI_ON, EGG_ON);
  const emptied = run(topped, empty(0));
  expect(bowl(emptied).toppings).toEqual({ negi: 0, egg: 0 });
  expect(emptied.stock).toEqual(topped.stock);
  expect(reduce(emptied, REMOVE)).toBe(emptied);
});

const lastLadle = (state: GameState): GameState => ({
  ...state,
  pot: state.pot && { ...state.pot, servings: 1 },
});

const twoWaiting = (stock: Partial<GameState['stock']>): GameState => {
  const start = open();
  const seated = waiting(40_000);
  return {
    ...start,
    stock: { ...start.stock, ...stock },
    phase: 'service',
    night: {
      ...night(start),
      seats: [seated, seated, null],
      kitchen: { ...night(start).kitchen, selected: 0 },
    },
  };
};

test('토핑이 떨어지면 새 손님은 끊기고, 앉은 손님에게는 빼고 낼 수 있다', () => {
  const state = run(
    twoWaiting({ cutEgg: 1 }),
    ...boil(11_000, 1_200),
    ...pour(1_600),
    NEGI_ON,
    EGG_ON,
    serve(0),
  );
  expect(night(state)).toMatchObject({
    soldOut: true,
    lastCall: true,
    arrivals: [],
    seats: [{ kind: 'eating' }, { kind: 'waiting' }, null],
  });
  const second = run(
    state,
    ...boil(11_000, 1_200),
    ...pour(1_600),
    NEGI_ON,
    EGG_ON,
    serve(1),
  );
  expect(night(second).seats[1]).toMatchObject({
    kind: 'eating',
    grade: 'good',
    reason: 'topping',
  });
  expect(run(second, tick(5_000))).toMatchObject({
    phase: 'closing',
    soldOut: true,
    sales: { bowls: 2, bestTips: 1_500, fastTips: 1_000 },
  });
});

test('마지막 토핑이 그릇에 올라가 있으면 품절이 아니고, 빼서 버리면 품절이다', () => {
  const topped = run(twoWaiting({ cutEgg: 1 }), ...boil(11_000, 1_200), EGG_ON);
  expect(night(topped).soldOut).toBe(false);
  expect(night(run(topped, REMOVE))).toMatchObject({ soldOut: true });
});

test('면이 떨어지면 남은 손님은 값을 내지 않고 바로 돌아간다', () => {
  const state = run(twoWaiting({ noodle: 1 }), ...boil(11_000, 1_200));
  expect(night(state).seats).toEqual([waiting(40_000), null, null]);
  expect(run(state, empty(0))).toMatchObject({
    phase: 'closing',
    soldOut: true,
    money: 8_000,
    sales: { bowls: 0 },
  });
});

test('새 손님은 라멘을 만들 수 있는 자리에만 앉는다', () => {
  const start = twoWaiting({ noodle: 1 });
  const waitingForArrival: GameState = {
    ...start,
    phase: 'service',
    night: {
      ...night(start),
      arrivals: [{ at: 20_000, guest: NORMAL }],
      seats: [null, null, null],
      kitchen: { ...night(start).kitchen, selected: 2 },
    },
  };
  const noodled = run(waitingForArrival, ...boil(11_000, 1_200));
  const seats = night(
    run(noodled, tick(20_000 - night(noodled).elapsed)),
  ).seats;
  expect(seats.map((seat) => seat?.kind ?? null)).toEqual([
    null,
    null,
    'waiting',
  ]);
});

test('낸 뒤에 가장 급한 손님이 그냥 가면 남은 손님의 그릇이 골라진다', () => {
  const start = cookBowl(cookBowl(firstGuest(), 0), 2);
  const state: GameState = {
    ...start,
    stock: { ...start.stock, noodle: 0 },
    phase: 'service',
    night: {
      ...night(start),
      seats: [waiting(90_000), waiting(60_000), waiting(80_000)],
    },
  };
  const served = run(state, serve(0));
  expect(night(served).seats[1]).toBeNull();
  expect(night(served).kitchen.selected).toBe(2);
});

const cutNegi = (state: GameState, width = 20) =>
  run(state, startCut('negi'), ...negiStrokes(width));
const raw = (order: Partial<typeof NO_ORDER> = { negi: 2, egg: 1 }) =>
  run(newCampaign(SEED), buy(order));

test('손질은 1칸과 한 묶음을 쓰고 끝까지 해야 손질한 재료가 된다', () => {
  const started = prep(run(raw(), startCut('negi')));
  expect(started).toMatchObject({ slots: 5, stock: { negi: 18, cutNegi: 0 } });
  for (const action of [
    startCut('egg'),
    delegateCut('negi'),
    buy({ noodle: 1 }),
    BOIL,
    tapEgg,
    { kind: 'openShop' } as const,
  ])
    expect(reduce(started, action)).toBe(started);
  const almost = prep(run(started, ...negiStrokes().slice(0, 13)));
  expect(almost.stock.cutNegi).toBe(0);
  const done = prep(run(almost, ...negiStrokes().slice(13)));
  expect(done).toMatchObject({
    cutting: null,
    stock: { negi: 18, cutNegi: 18 },
    said: { word: 'perfect', score: 100 },
  });
});

test('재료가 한 묶음보다 적으면 있는 만큼만 손질한다', () => {
  const few = { ...raw(), stock: { ...raw().stock, egg: 4 } };
  expect(prep(run(few, startCut('egg'), ...eggStrokes()))).toMatchObject({
    slots: 5,
    stock: { egg: 0, cutEgg: 4 },
  });
});

test('선 위에서 아래로 긋지 않거나 남은 파 밖을 그으면 썰리지 않는다', () => {
  const state = run(raw(), startCut('negi'));
  for (const action of [
    { kind: 'slice', from: { x: 300, y: 250 }, to: { x: 300, y: 150 } },
    { kind: 'slice', from: { x: 300, y: 100 }, to: { x: 300, y: 199 } },
    slice(360),
    slice(20),
  ] as const)
    expect(reduce(state, action)).toBe(state);
});

test('한 번 그을 때마다 두께를 알려준다', () => {
  const state = run(raw(), startCut('negi'));
  for (const [width, word] of [
    [20, 'perfect'],
    [30, 'thick'],
    [10, 'thin'],
  ] as const)
    expect(prep(run(state, slice(350 - width))).said?.word).toBe(word);
});

test('달걀은 세 번 두드려야 벗겨지고, 옆으로 밀거나 빨리 밀면 흰자가 뜯긴다', () => {
  const start = run(raw(), startCut('egg'));
  const twice = run(start, tapEgg, tapEgg);
  expect(reduce(twice, peel(0))).toBe(twice);
  const cracked = run(twice, tapEgg);
  expect(reduce(cracked, tapEgg)).toBe(cracked);
  for (const [stroke, word] of [
    [peel(0), 'peeled'],
    [peel(0, { side: 37, ms: 90 }), 'peeled'],
    [peel(0, { side: 39 }), 'torn'],
    [peel(0, { ms: 89 }), 'torn'],
  ] as const)
    expect(prep(run(cracked, stroke)).said?.word).toBe(word);
});

test('못한 손질은 양이 아니라 품질만 1점에 0.3씩 깎는다', () => {
  const clean = prep(run(raw(), startCut('egg'), ...eggStrokes()));
  const rough = prep(run(raw(), startCut('egg'), ...eggStrokes(5)));
  expect(clean.quality.cutEgg).toBe(75);
  expect(rough.said?.score).toBe(60);
  expect(rough.quality.cutEgg).toBeCloseTo(63);
  expect(rough.stock).toEqual(clean.stock);
});

test('새로 손질한 것은 가진 것과 양에 따라 섞인다', () => {
  const first = cutNegi(raw({ negi: 2 }));
  const half = {
    ...first,
    stock: { ...first.stock, cutNegi: 6 },
  };
  const mixed = prep(cutNegi(half, 12));
  expect(mixed.said?.score).toBe(58);
  expect(mixed.stock.cutNegi).toBe(24);
  expect(mixed.quality.cutNegi).toBeCloseTo((75 * 6 + 62.4 * 18) / 24);
});

test('손질이 나쁘면 같은 손으로 만든 그릇의 등급이 내려간다', () => {
  const gradeWith = (torn: number, width: number) => {
    let state = run(
      newCampaign(SEED),
      buy({ noodle: 2, negi: 1, egg: 1, bone: 1 }),
      startCut('negi'),
      ...negiStrokes(width),
      startCut('egg'),
      ...eggStrokes(torn),
      BOIL,
      { kind: 'openShop' },
    );
    while (night(state).seats.every((seat) => !seat))
      state = reduce(state, tick(100));
    return graded(
      run(
        state,
        ...boil(11_000, 500),
        ...pour(1_760),
        NEGI_ON,
        EGG_ON,
        serve(0),
      ),
    ).grade;
  };
  expect(gradeWith(0, 20)).toBe('best');
  expect(gradeWith(12, 10)).toBe('good');
});

test('70점부터 맡길 수 있고, 최고 기록의 90% 솜씨로 1칸을 쓴다', () => {
  const short = prep(cutNegi(raw(), 13.5));
  expect(short.best.negi).toBe(69);
  expect(reduce(short, delegateCut('negi'))).toBe(short);
  const enough = prep(cutNegi(raw(), 13.6));
  expect(enough.best.negi).toBe(70);
  const done = prep(run(enough, delegateCut('negi')));
  expect(done).toMatchObject({
    slots: 4,
    cutting: null,
    stock: { negi: 0, cutNegi: 36 },
    best: { negi: 70 },
    said: { score: 63 },
  });
  expect(done.quality.cutNegi).toBeCloseTo((66 + 63.9) / 2);
  expect(reduce(done, delegateCut('negi'))).toBe(done);
  expect(reduce(done, delegateCut('egg'))).toBe(done);
});

const PREP_JOBS = [NEGI, NEGI, NEGI, NEGI, EGG];
const boiledAfter = (jobs: number) =>
  run(
    newCampaign(SEED),
    buy({ noodle: 1, negi: 4, egg: 1, bone: 1 }),
    ...PREP_JOBS.slice(0, jobs).flat(),
    BOIL,
    ...PREP_JOBS.slice(jobs).flat(),
    { kind: 'openShop' },
  );
const seated = (state: GameState) => {
  let next = state;
  while (night(next).seats.every((seat) => !seat))
    next = reduce(next, tick(100));
  return next;
};

test('육수는 올린 칸까지 1칸부터 6칸까지 끓은 만큼 진하다', () => {
  for (const [jobsBefore, quality] of [
    [5, 52.5],
    [4, 60],
    [3, 65.25],
    [2, 69.75],
    [1, 72.75],
    [0, 75],
  ] as const) {
    const poured = run(seated(boiledAfter(jobsBefore)), ...pour(1_600));
    expect(bowl(poured).brothQuality).toBeCloseTo(quality);
  }
});

test('늦게 올린 육수는 같은 손으로 만들어도 등급이 낮다', () => {
  const grade = (jobsBefore: number) =>
    graded(
      run(
        seated(boiledAfter(jobsBefore)),
        ...boil(11_000, 420),
        ...pour(1_764),
        NEGI_ON,
        EGG_ON,
        serve(0),
      ),
    ).grade;
  expect(grade(0)).toBe('best');
  expect(grade(5)).toBe('good');
});

test('칸을 쓸 때마다 함께 끓고, 가게를 열면 남은 칸만큼 더 끓는다', () => {
  const boiled = run(raw(), buy({ bone: 1 }), BOIL);
  expect(prep(boiled).pot?.simmered).toBe(1);
  const cut = cutNegi(boiled);
  expect(prep(cut).pot?.simmered).toBe(2);
  expect(prep(run(cut, delegateCut('negi'))).pot?.simmered).toBe(3);
  expect(run(cut, { kind: 'openShop' }).pot?.simmered).toBe(6);
});

test('남은 육수는 다음 날 그 진하기 그대로이고 더 끓지 않는다', () => {
  const next = run(serveAll(open()).state, { kind: 'startNextDay' });
  expect(next.pot).toMatchObject({ servings: 4, simmered: 6, lit: false });
  const worked = run(next, buy({ negi: 1 }), ...NEGI);
  expect(worked.pot).toEqual(next.pot);
});

const emptyPot = (bone: number): GameState => {
  const start = open();
  return { ...start, pot: null, stock: { ...start.stock, bone } };
};

test('밤에 빈 솥을 누르면 뼈를 쓰고 40초 뒤 1칸 끓인 육수가 나온다', () => {
  const start = seated(emptyPot(1));
  const boiling = run(start, POUR);
  expect(boiling).toMatchObject({ pot: null, stock: { bone: 0 } });
  expect(night(boiling)).toMatchObject({ soldOut: false, lastCall: false });
  expect(night(boiling).seats[0]?.kind).toBe('waiting');
  expect(reduce(boiling, POUR)).toBe(boiling);
  const almost = run(boiling, tick(39_999));
  expect(almost.pot).toBeNull();
  const done = run(almost, tick(1));
  expect(done.pot).toMatchObject({ servings: 10, simmered: 1 });
  expect(bowl(run(done, ...pour(1_600))).brothQuality).toBeCloseTo(52.5);
});

test('마지막 그릇이 덜 찼으면 더 붓고, 다 부었으면 솥을 다시 끓인다', () => {
  const start = seated(open());
  const last = lastLadle({ ...start, stock: { ...start.stock, bone: 1 } });
  const short = run(last, ...pour(1_000));
  expect(short.pot).toBeNull();
  const filled = run(short, ...pour(600));
  expect(bowl(filled).brothMs).toBe(1_600);
  expect(filled.stock.bone).toBe(1);
  expect(run(filled, POUR).stock.bone).toBe(0);
});

test('솥이 비고 뼈도 없으면 품절이라 누를 수 없고 바로 마감한다', () => {
  const dry = emptyPot(0);
  expect(reduce(dry, POUR)).toBe(dry);
  const closed = run({ ...prepared(), pot: null }, { kind: 'openShop' });
  expect(closed).toMatchObject({ phase: 'closing', soldOut: true });
});

test('끓는 중에 마감하면 다 끓은 솥이 되고, 한 번 끓인 도매상 육수는 밤을 넘기지 못한다', () => {
  const closed = run(emptyPot(1), POUR, { kind: 'stopSeating' });
  expect(closed).toMatchObject({
    phase: 'closing',
    pot: null,
    stock: { bone: 0 },
    discarded: expect.arrayContaining([{ item: 'broth', amount: 10 }]),
  });
});

const guest = (type: GuestType, request: Guest['request'] = null): Guest => ({
  type,
  request,
});
const withoutNegi = guest('normal', { kind: 'without', topping: 'negi' });
const extra = (topping: Topping) => guest('normal', { kind: 'extra', topping });

/** 넉넉히 준비한 가게에 1초에 온 손님들 */
const crowd = (...guests: Guest[]): GameState => {
  const start = open();
  return run(
    {
      ...start,
      phase: 'service',
      night: {
        ...night(start),
        arrivals: guests.map((guest) => ({ at: 1_000, guest })),
      },
    },
    tick(1_000),
  );
};

const guestsOf = (seats: ReturnType<typeof night>['seats']) =>
  seats.map((seat) => seat?.guest.type ?? null);

test('보통 손님은 45초, 급한 손님은 35초, 미식가는 60초를 기다린다', () => {
  const state = crowd(guest('normal'), guest('hurry'), guest('gourmet'));
  expect(night(state).seats).toMatchObject([
    { leavesAt: 46_000, patience: 45_000 },
    { leavesAt: 36_000, patience: 35_000 },
    { leavesAt: 61_000, patience: 60_000 },
  ]);
});

const served = (
  customer: Guest,
  waited: number,
  toppings: readonly Action[] = [NEGI_ON, EGG_ON],
) => {
  const seated = crowd(customer);
  const cooked = run(cookBowl(seated, 0), ...toppings);
  const done = run(
    cooked,
    tick(1_000 + waited - night(cooked).elapsed),
    serve(0),
    { kind: 'stopSeating' },
    tick(5_000),
  );
  if (done.phase !== 'closing') throw new Error('마감하지 않음');
  return { earned: ramenTotal(done.sales), tips: tipTotal(done.sales) };
};

test('빠른 팁은 인내심이 절반 넘게 남았을 때만 붙고, 최고 팁과 겹친다', () => {
  for (const [type, half, fast, late] of [
    ['normal', 22_500, 2_500, 1_500],
    ['hurry', 17_500, 3_500, 1_500],
    ['gourmet', 30_000, 4_000, 3_000],
  ] as const) {
    expect(served(guest(type), half - 1).tips).toBe(fast);
    expect(served(guest(type), half).tips).toBe(late);
  }
});

test('좋음은 빠른 팁만 받고 아쉬움은 팁이 없다', () => {
  expect(served(guest('gourmet'), 20_000, [NEGI_ON]).tips).toBe(1_000);
  expect(served(guest('hurry'), 15_000, [NEGI_ON]).tips).toBe(2_000);
  const poor = [...pour(700)];
  expect(served(guest('hurry'), 15_000, poor).tips).toBe(0);
});

test('추가 요청은 파 500원, 달걀 1,000원을 더 받고 채점에 반영한다', () => {
  expect(
    served(extra('negi'), 30_000, [NEGI_ON, NEGI_ON, EGG_ON]),
  ).toMatchObject({ earned: 8_500, tips: 1_500 });
  expect(served(extra('egg'), 30_000, [NEGI_ON, EGG_ON, EGG_ON])).toMatchObject(
    { earned: 9_000, tips: 1_500 },
  );
  expect(served(extra('egg'), 30_000).tips).toBe(0);
});

test('파를 빼 달라는 손님에게는 파 없이 내야 최고다', () => {
  expect(served(withoutNegi, 30_000, [EGG_ON])).toMatchObject({
    earned: 8_000,
    tips: 1_500,
  });
  expect(served(withoutNegi, 30_000).tips).toBe(0);
});

test('앉아 있는 손님들 몫까지 토핑이 모자라면 추가 요청 없이 앉는다', () => {
  const start = open();
  const scarce: GameState = {
    ...start,
    stock: { ...start.stock, cutEgg: 3 },
    phase: 'service',
    night: {
      ...night(start),
      arrivals: [extra('egg'), extra('egg')].map((guest) => ({
        at: 1_000,
        guest,
      })),
    },
  };
  expect(night(run(scarce, tick(1_000))).seats).toMatchObject([
    { guest: { request: { kind: 'extra' } } },
    { guest: { request: null } },
    null,
  ]);
});

const FIVE = ['normal', 'normal', 'normal', 'hurry', 'gourmet'] as const;
const full = () => crowd(...FIVE.map((type) => guest(type)), guest('normal'));

test('자리가 차면 두 명까지 30초를 기다리고, 줄도 차면 지나간다', () => {
  const state = full();
  expect(night(state)).toMatchObject({
    arrivals: [],
    line: [
      { guest: { type: 'hurry' }, leavesAt: 31_000 },
      { guest: { type: 'gourmet' }, leavesAt: 31_000 },
    ],
  });
  expect(night(run(state, tick(29_999))).line).toHaveLength(2);
  const gone = run(state, tick(30_000));
  expect(night(gone).line).toEqual([]);
  expect(gone.money).toBe(state.money);
});

test('자리가 나면 줄 맨 앞 손님이 가득 찬 인내심으로 앉는다', () => {
  const cooked = cookBowl(full(), 1);
  const freed = run(cooked, NEGI_ON, EGG_ON, serve(1), tick(5_000));
  expect(guestsOf(night(freed).seats)).toEqual(['normal', 'hurry', 'normal']);
  expect(night(freed).seats[1]).toMatchObject({
    leavesAt: night(freed).elapsed + 35_000,
  });
  expect(night(freed).line).toMatchObject([{ guest: { type: 'gourmet' } }]);
});

test('마지막 주문이 되면 줄 선 손님은 돌아간다', () => {
  expect(night(run(full(), { kind: 'stopSeating' })).line).toEqual([]);
});

test('급한 손님과 요청은 2일째부터, 미식가는 4일째부터 온다', () => {
  const guestsOn = (day: number) =>
    Array.from({ length: 500 }, (_, seed) => {
      const ready = { ...prepared(seed), day };
      return night(run(ready, { kind: 'openShop' })).arrivals;
    })
      .flat()
      .map(({ guest }) => guest);
  const share = (guests: Guest[], match: (guest: Guest) => boolean) =>
    guests.filter(match).length / guests.length;

  for (const [day, hurry, gourmet, without, more] of [
    [1, 0, 0, 0, 0],
    [2, 0.2, 0, 0.1, 0.15],
    [3, 0.2, 0, 0.1, 0.15],
    [4, 0.2, 0.1, 0.1, 0.15],
  ] as const) {
    const guests = guestsOn(day);
    expect(share(guests, (g) => g.type === 'hurry')).toBeCloseTo(hurry, 1);
    expect(share(guests, (g) => g.type === 'gourmet')).toBeCloseTo(gourmet, 1);
    expect(share(guests, (g) => g.request?.kind === 'without')).toBeCloseTo(
      without,
      1,
    );
    expect(share(guests, (g) => g.request?.kind === 'extra')).toBeCloseTo(
      more,
      1,
    );
    expect(
      guests.some(
        (g) => g.request?.kind === 'without' && g.request.topping !== 'negi',
      ),
    ).toBe(false);
    if (day === 1) {
      expect(guests.every((g) => g.type === 'normal')).toBe(true);
      expect(guests.every((g) => g.request === null)).toBe(true);
    }
    if (day < 4) expect(guests.some((g) => g.type === 'gourmet')).toBe(false);
  }
});

const closed = (state: GameState) => {
  if (state.phase !== 'closing') throw new Error(`마감이 아님: ${state.phase}`);
  return state;
};

const withReputation = (state: GameState, reputation: number) => ({
  ...state,
  reputation,
});

const closedAfterOneGuest = (
  type: GuestType,
  toppings: readonly Action[] | null,
  brothMs = 1_600,
) => {
  const seated = withReputation(crowd(guest(type)), 60);
  const done = toppings
    ? run(
        seated,
        ...boil(11_000, 1_200),
        ...pour(brothMs),
        ...toppings,
        serve(0),
        { kind: 'stopSeating' },
        tick(5_000),
      )
    : run(seated, { kind: 'stopSeating' }, tick(60_000));
  return closed(done);
};

test('최고 +2, 좋음 +1, 아쉬움 -2, 화나서 떠남 -4이고 미식가는 두 배다', () => {
  const all = [NEGI_ON, EGG_ON];
  for (const [toppings, brothMs, outcome, points] of [
    [all, 1_600, 'best', 2],
    [[NEGI_ON], 1_600, 'good', 1],
    [[], 2_300, 'poor', -2],
    [null, 0, 'left', -4],
  ] as const)
    for (const [type, times] of [
      ['normal', 1],
      ['hurry', 1],
      ['gourmet', 2],
    ] as const) {
      const done = closedAfterOneGuest(type, toppings, brothMs);
      expect(done.reputation).toBe(60 + points * times);
      expect(done.reputationBefore).toBe(60);
      expect(done.reviews[outcome]).toEqual({
        people: 1,
        points: points * times,
      });
    }
});

const gourmetNight = (reputation: number, how: 'serveAll' | 'ignoreAll') => {
  const start = open();
  const state: GameState = {
    ...start,
    reputation,
    phase: 'service',
    night: {
      ...night(start),
      arrivals: Array.from({ length: 9 }, (_, i) => ({
        at: 1_000 + Math.floor(i / 3) * 61_000,
        guest: guest('gourmet'),
      })),
    },
  };
  return closed(
    how === 'serveAll' ? serveAll(state).state : run(state, tick(250_000)),
  );
};

test('평판은 하루에 30점까지만 오르내린다', () => {
  const down = gourmetNight(90, 'ignoreAll');
  expect(down.reviews.left).toEqual({ people: 9, points: -72 });
  expect(down.reputation).toBe(60);
  const up = gourmetNight(60, 'serveAll');
  expect(up.reviews.best.points).toBeGreaterThan(30);
  expect(up.reputation).toBe(90);
});

test('평판은 0점 아래로도 150점 위로도 가지 않는다', () => {
  expect(gourmetNight(10, 'ignoreAll').reputation).toBe(0);
  expect(gourmetNight(140, 'serveAll').reputation).toBe(150);
});

test('다음 날 손님은 평판 30점마다 8, 10, 12, 15, 17명이고 첫날은 늘 6명이다', () => {
  const guestsWith = (day: number, reputation: number) =>
    night(run({ ...prepared(), day, reputation }, { kind: 'openShop' }))
      .arrivals.length;
  for (const [reputation, count] of [
    [0, 8],
    [29, 8],
    [30, 10],
    [59, 10],
    [60, 12],
    [89, 12],
    [90, 15],
    [119, 15],
    [120, 17],
    [150, 17],
  ] as const) {
    expect(guestsWith(2, reputation)).toBe(count);
    expect(guestsWith(1, reputation)).toBe(6);
  }
  const next = run(gourmetNight(0, 'serveAll'), { kind: 'startNextDay' });
  expect(next.reputation).toBe(30);
  expect(
    night(run(next, buy({ bone: 1 }), BOIL, { kind: 'openShop' })).arrivals,
  ).toHaveLength(10);
});

test('미식가의 비율은 평판 단계에 따라 10%에서 30%까지 커진다', () => {
  for (const [reputation, share] of [
    [0, 0.1],
    [30, 0.15],
    [60, 0.2],
    [90, 0.25],
    [120, 0.3],
  ] as const) {
    const guests = Array.from(
      { length: 500 },
      (_, seed) =>
        night(
          run({ ...prepared(seed), day: 4, reputation }, { kind: 'openShop' }),
        ).arrivals,
    ).flat();
    const gourmets = guests.filter(({ guest }) => guest.type === 'gourmet');
    expect(gourmets.length / guests.length).toBeCloseTo(share, 1);
  }
});

test('낮의 자동 주문은 평판에 맞는 손님 수만큼 채운다', () => {
  const morning = {
    ...newCampaign(SEED),
    day: 2,
    money: 100_000,
    reputation: 120,
  };
  expect(suggestOrder(morning, 'wholesale').order).toEqual({
    noodle: 4,
    negi: 1,
    egg: 2,
    bone: 2,
  });
});

test('줄에서 떠나거나 지나간 손님은 평판을 깎지 않고 놓친 손님이 된다', () => {
  const state = withReputation(full(), 60);
  expect(night(state).missed).toBe(1);
  expect(night(run(state, tick(30_000))).missed).toBe(3);
  const done = closed(run(state, tick(60_000), { kind: 'stopSeating' }));
  expect(done).toMatchObject({ missed: 3, reputationBefore: 60 });
  expect(done.reviews.left.people).toBe(3);
  expect(done.reputation).toBe(48);
});

test('마지막 주문에 돌려보낸 줄 손님은 놓친 손님이 아니다', () => {
  const done = run(full(), { kind: 'stopSeating' }, tick(60_000));
  expect(closed(done).missed).toBe(1);
});

test('품절 때문에 빈자리에 앉지 못한 손님은 놓친 손님이 아니고 평판도 그대로다', () => {
  const start = open();
  const dry: GameState = {
    ...start,
    reputation: 60,
    stock: { ...start.stock, noodle: 0 },
    phase: 'service',
    night: { ...night(start), arrivals: [{ at: 1_000, guest: NORMAL }] },
  };
  expect(closed(run(dry, tick(200_000)))).toMatchObject({
    missed: 0,
    reputation: 60,
  });
});

test('정산은 번 돈 장부터 보고 장을 넘길 수 있다', () => {
  const closing = run(open(), { kind: 'stopSeating' });
  expect(closed(closing).page).toBe('money');
  expect(reduce(closing, { kind: 'turnPage', page: 'money' })).toBe(closing);
  const turned = run(closing, { kind: 'turnPage', page: 'reputation' });
  expect(closed(turned).page).toBe('reputation');
  const service = open();
  expect(reduce(service, { kind: 'turnPage', page: 'money' })).toBe(service);
});

/** 손질 재료와 육수를 넉넉히 둔 아침. 돈과 빚만 시험하려고 손질은 건너뛴다. */
const stocked = (state: GameState): GameState => ({
  ...state,
  quality: newCampaign(SEED).quality,
  stock: {
    noodle: 99,
    negi: 0,
    egg: 0,
    bone: 9,
    cutNegi: 99,
    cutEgg: 99,
  },
  pot: {
    servings: 10,
    boneQuality: 75,
    simmered: 6,
    lostOvernight: 0,
    lit: true,
  },
});

/** 손님을 받지 않고 그날을 마감한다. */
const idleDay = (state: GameState) =>
  run(stocked(state), { kind: 'openShop' }, { kind: 'stopSeating' });

const busyDay = (state: GameState) =>
  serveAll(run(stocked(state), { kind: 'openShop' })).state;

const nextDay = (state: GameState) => run(state, { kind: 'startNextDay' });

/** `day`의 마감까지 간다. */
const playTo = (
  day: number,
  play: (state: GameState) => GameState,
  start: GameState = newCampaign(SEED),
) => {
  let state = play(start);
  while (state.day < day) state = play(nextDay(state));
  return closed(state);
};

const morning = (day: number, money: number, repaid = 0): GameState => ({
  ...newCampaign(SEED),
  day,
  money,
  repaid,
});

const ended = (state: GameState) => {
  const done = run(state, { kind: 'finish' });
  if (done.phase !== 'ending') throw new Error(`엔딩이 아님: ${done.phase}`);
  return done;
};

test('12일을 장사하면 빚을 다 갚고 가게를 마련한다', () => {
  const last = playTo(12, busyDay);
  const end = ended(last);
  expect(end.repaid).toBe(1_100_000);
  expect(endingOf(end)).toBe('shop');
  expect(end.record.bowls).toBeGreaterThan(100);
  expect(end.record.best).toBeGreaterThan(0);
  expect(end.record.best).toBeLessThanOrEqual(end.record.bowls);
});

test('12일을 손님 없이 보내면 가진 돈만 내고 못 갚는다', () => {
  const end = ended(playTo(12, idleDay));
  expect(end).toMatchObject({ money: 0, repaid: 30_000 });
  expect(endingOf(end)).toBe('unpaid');
});

test('빚을 다 갚고 보증금이 모자라면 다 갚음이다', () => {
  const end = ended(playTo(12, idleDay, morning(1, 1_200_000)));
  expect(end).toMatchObject({ money: 100_000, repaid: 1_100_000 });
  expect(endingOf(end)).toBe('paid');
});

test('빚을 다 갚고 280,000원부터 가게 마련이다', () => {
  for (const [money, left, ending] of [
    [980_000, 280_000, 'shop'],
    [979_999, 279_999, 'paid'],
    [699_999, 0, 'unpaid'],
  ] as const) {
    const end = ended(idleDay(morning(12, money, 400_000)));
    expect(end.money).toBe(left);
    expect(endingOf(end)).toBe(ending);
  }
});

test('갚는 날에만 갚고, 모자란 금액은 벌금 없이 다음 갚는 날에 더한다', () => {
  const third = playTo(3, idleDay, morning(1, 60_000));
  expect(third).toMatchObject({ money: 60_000, repaid: 0, payment: null });
  const fourth = playTo(4, idleDay, nextDay(third));
  expect(fourth).toMatchObject({
    money: 0,
    repaid: 60_000,
    payment: { due: 100_000, paid: 60_000 },
  });
  const eighth = playTo(8, idleDay, {
    ...nextDay(fourth),
    money: 500_000,
  });
  expect(eighth).toMatchObject({
    money: 160_000,
    repaid: 400_000,
    payment: { due: 340_000, paid: 340_000 },
  });
  expect(playTo(12, idleDay, nextDay(eighth)).payment).toEqual({
    due: 700_000,
    paid: 160_000,
  });
});

test('4, 8일째 몫을 갚으면 손님이 한 명씩 늘고 늦게 따라잡아도 얻는다', () => {
  const guestsWith = (repaid: number, day = 9) =>
    night(
      run(stocked({ ...morning(day, 0, repaid), reputation: 0 }), {
        kind: 'openShop',
      }),
    ).arrivals.length;
  for (const [repaid, count] of [
    [0, 8],
    [99_999, 8],
    [100_000, 9],
    [399_999, 9],
    [400_000, 10],
    [1_100_000, 10],
  ] as const)
    expect(guestsWith(repaid)).toBe(count);
  expect(guestsWith(0, 1)).toBe(6);

  const late = playTo(8, idleDay, morning(5, 400_000));
  expect(late.repaid).toBe(400_000);
  expect(
    night(run(stocked(nextDay(late)), { kind: 'openShop' })).arrivals,
  ).toHaveLength(10);
});

test('낮의 자동 주문은 빚을 갚아 늘어난 손님까지 채운다', () => {
  const state = { ...morning(9, 100_000, 400_000), reputation: 0 };
  expect(suggestOrder(state, 'wholesale').order.egg).toBe(1);
  expect(
    suggestOrder({ ...state, reputation: 30 }, 'wholesale').order.egg,
  ).toBe(2);
});

test('팔 것이 없어 바로 마감해도 빚을 갚는다', () => {
  expect(run(morning(4, 150_000), { kind: 'openShop' })).toMatchObject({
    phase: 'closing',
    money: 50_000,
    repaid: 100_000,
  });
});

test('12일째에는 다음 날이 없고, 마무리하면 엔딩이며 첫날부터 새로 시작한다', () => {
  const eleventh = idleDay(morning(11, 0));
  expect(reduce(eleventh, { kind: 'finish' })).toBe(eleventh);
  expect(reduce(eleventh, { kind: 'restart', seed: 1 })).toBe(eleventh);

  const last = run(idleDay(morning(12, 0)), {
    kind: 'turnPage',
    page: 'reputation',
  });
  for (const action of [
    { kind: 'startNextDay' },
    { kind: 'turnPage', page: 'tomorrow' },
    { kind: 'restart', seed: 1 },
  ] as const)
    expect(reduce(last, action)).toBe(last);

  const end = ended(last);
  for (const action of [
    tick(100),
    buy({ noodle: 1 }),
    startCut('negi'),
    delegateCut('egg'),
    BOIL,
    { kind: 'openShop' },
    { kind: 'stopSeating' },
    { kind: 'pause' },
    { kind: 'resume' },
    { kind: 'turnPage', page: 'money' },
    { kind: 'startNextDay' },
    { kind: 'finish' },
  ] as const)
    expect(reduce(end, action)).toBe(end);
  expect(run(end, { kind: 'restart', seed: SEED })).toEqual(newCampaign(SEED));
});

const OPEN: Action = { kind: 'openShop' };
const closeWithoutGuests = (state: GameState) =>
  closed(run(state, OPEN, { kind: 'stopSeating' }));
const sleep = (state: GameState) =>
  closeWithoutGuests(run(state, { kind: 'startNextDay' }));

test('면과 손질한 토핑과 육수는 밤마다 시들고 40 아래가 되면 버린다', () => {
  const first = closeWithoutGuests(prepared());
  expect(first.quality).toMatchObject({
    noodle: 50,
    negi: 75,
    bone: 75,
    cutNegi: 55,
    cutEgg: 65,
  });
  expect(first.discarded).toEqual([]);

  const second = sleep(first);
  expect(second.discarded).toEqual([
    { item: 'noodle', amount: 10 },
    { item: 'cutNegi', amount: 18 },
  ]);
  expect(second.stock).toMatchObject({ noodle: 0, cutNegi: 0, cutEgg: 10 });
  expect(second.pot).not.toBeNull();

  const third = sleep(second);
  expect(third.discarded).toEqual([{ item: 'broth', amount: 10 }]);
  expect(third.pot).toBeNull();

  const fourth = sleep(third);
  expect(fourth.discarded).toEqual([{ item: 'cutEgg', amount: 10 }]);
  expect(fourth.stock.cutEgg).toBe(0);
});

test('손질하지 않은 파와 달걀과 뼈는 며칠이 지나도 그대로다', () => {
  const start = run(newCampaign(SEED), buy({ negi: 1, egg: 1, bone: 1 }));
  const later = sleep(sleep(closeWithoutGuests(start)));
  expect(later.stock).toMatchObject({ negi: 18, egg: 10, bone: 1 });
  expect(later.quality).toMatchObject({ negi: 75, egg: 75, bone: 75 });
});

test('시장은 값이 1.25배이고 살 때마다 1칸을 쓰며 올린 솥도 함께 끓는다', () => {
  const boiling = run(newCampaign(SEED), buy({ bone: 1 }), BOIL);
  const bought = run(boiling, buy({ noodle: 1, egg: 1 }, 'market'));
  expect(bought.money).toBe(boiling.money - 11_250);
  expect(prep(bought)).toMatchObject({
    slots: 4,
    pot: { simmered: 2 },
    stock: { noodle: 5, egg: 10 },
    quality: { noodle: 95, egg: 95 },
  });
});

test('칸이 없으면 시장에는 못 가고 도매상에서는 살 수 있다', () => {
  let state: GameState = { ...newCampaign(SEED), money: 100_000 };
  for (let i = 0; i < 6; i++) state = run(state, buy({ noodle: 1 }, 'market'));
  expect(prep(state).slots).toBe(0);
  expect(run(state, buy({ noodle: 1 }, 'market'))).toBe(state);
  expect(run(state, buy({ noodle: 1 })).stock.noodle).toBe(35);
});

test('품질이 다른 재료는 양에 따라 섞이고 손질한 품질도 따라간다', () => {
  const mixed = run(
    { ...newCampaign(SEED), money: 100_000 },
    buy({ noodle: 1, egg: 2 }, 'market'),
    buy({ noodle: 3, egg: 1 }),
  );
  expect(mixed.quality.noodle).toBe(80);
  expect(mixed.quality.egg).toBeCloseTo((95 * 20 + 75 * 10) / 30);
  const cut = run(mixed, ...EGG);
  expect(cut.quality.cutEgg).toBeCloseTo((95 * 20 + 75 * 10) / 30);
});

test('시장 뼈로 한 번 끓인 육수는 밤을 넘긴다', () => {
  const state = run(newCampaign(SEED), buy({ bone: 1 }, 'market'), BOIL);
  const done = closeWithoutGuests({ ...prep(state), slots: 0 });
  expect(done.discarded).toEqual([]);
  expect(done.pot).toMatchObject({ servings: 10 });
});

test('같은 솜씨라도 시장 면을 섞으면 등급이 오른다', () => {
  const gradeWith = (second: Action) => {
    let state = run(
      newCampaign(SEED),
      buy({ noodle: 1, negi: 1, egg: 1, bone: 1 }),
      second,
      BOIL,
      ...NEGI,
      ...EGG,
      OPEN,
    );
    while (night(state).seats.every((seat) => !seat))
      state = reduce(state, tick(100));
    const served = run(
      state,
      select(0),
      ...boil(14_800, 1_200),
      ...pour(1_600),
      NEGI_ON,
      EGG_ON,
      serve(0),
    );
    return night(served).seats[0];
  };
  expect(gradeWith(buy({ noodle: 1 }))).toMatchObject({ grade: 'good' });
  expect(gradeWith(buy({ noodle: 1 }, 'market'))).toMatchObject({
    grade: 'best',
  });
});

const CREDIT: Action = { kind: 'takeCredit' };

test('0원이어도 외상으로 6명분을 받아 장사하고, 번 돈에서 갚는다', () => {
  const broke = { ...morning(2, 0), reputation: 0 };
  const taken = run(broke, CREDIT);
  expect(taken).toMatchObject({
    money: 0,
    credit: 22_000,
    slots: 6,
    stock: { noodle: 10, negi: 18, egg: 10, bone: 1 },
    quality: { noodle: 75, negi: 75, egg: 75, bone: 75 },
  });
  expect(reduce(taken, CREDIT)).toBe(taken);
  const done = serveAll(run(taken, BOIL, ...NEGI, ...EGG, OPEN));
  expect(done.served).toBeGreaterThan(0);
  const closing = closed(done.state);
  expect(closing).toMatchObject({
    credit: 0,
    creditPayment: { due: 22_000, paid: 22_000 },
  });
  expect(closing.money).toBe(
    ramenTotal(closing.sales) + tipTotal(closing.sales) - 22_000,
  );
});

test('6명분을 살 돈이 있거나 낮 준비가 아니면 외상을 받지 못한다', () => {
  for (const state of [
    newCampaign(SEED),
    morning(2, 22_000),
    prepared(),
    open(),
    run(morning(2, 0), OPEN),
  ])
    expect(reduce(state, CREDIT)).toBe(state);
  expect(run(morning(2, 21_999), CREDIT)).toMatchObject({
    money: 21_999,
    credit: 22_000,
  });
});

test('외상은 가진 재료와 육수를 빼고 모자란 묶음만 받는다', () => {
  const start = morning(2, 0);
  const held: GameState = {
    ...start,
    stock: { ...start.stock, noodle: 5, cutNegi: 6, egg: 2, cutEgg: 3 },
    pot: stocked(start).pot,
  };
  expect(run(held, CREDIT)).toMatchObject({
    credit: 9_000,
    stock: { noodle: 10, negi: 0, cutNegi: 6, egg: 12, bone: 0 },
  });
});

test('갚는 날에는 외상을 빚보다 먼저 뗀다', () => {
  const start: GameState = { ...morning(4, 100_000), credit: 30_000 };
  expect(idleDay(start)).toMatchObject({
    money: 0,
    credit: 0,
    repaid: 70_000,
    creditPayment: { due: 30_000, paid: 30_000 },
    payment: { due: 100_000, paid: 70_000 },
  });
});

test('다 못 갚은 외상은 이자 없이 다음 날로 넘어간다', () => {
  const first = closed(idleDay({ ...morning(2, 5_000), credit: 18_000 }));
  expect(first).toMatchObject({
    money: 0,
    credit: 13_000,
    creditPayment: { due: 18_000, paid: 5_000 },
  });
  const next = run(first, { kind: 'startNextDay' });
  expect(next.credit).toBe(13_000);
  expect(closed(idleDay({ ...next, money: 20_000 }))).toMatchObject({
    money: 7_000,
    credit: 0,
    creditPayment: { due: 13_000, paid: 13_000 },
  });
});
