import { expect, test } from 'bun:test';
import {
  type Action,
  type GameState,
  newCampaign,
  reduce,
  type SeatIndex,
} from '../src/sim/game';
import { NO_ORDER, sellable, suggestOrder } from '../src/sim/stock';

const SEED = 29;
const SEATS: readonly SeatIndex[] = [0, 1, 2];

const run = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);
const tick = (ms: number): Action => ({ kind: 'tick', ms });
const buy = (order: Partial<typeof NO_ORDER>): Action => ({
  kind: 'buy',
  order: { ...NO_ORDER, ...order },
});
const NEGI: Action = { kind: 'prep', ingredient: 'negi' };
const EGG: Action = { kind: 'prep', ingredient: 'egg' };
const BOIL: Action = { kind: 'boilBroth' };
const READY = [buy({ noodle: 2, negi: 1, egg: 1, bone: 1 }), NEGI, EGG, BOIL];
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

function serveAll(start: GameState) {
  let state = start;
  let served = 0;
  let ms = 0;
  while (state.phase === 'service') {
    state = reduce(state, tick(100));
    ms += 100;
    for (const seat of SEATS) {
      const next = reduce(state, { kind: 'serve', seat });
      if (next !== state) served += 1;
      state = next;
    }
  }
  return { state, served, ms };
}

const firstGuest = () => {
  let state = open();
  while (night(state).seats.every((seat) => !seat))
    state = reduce(state, tick(100));
  return state;
};

test('30,000원으로 시작하고 라멘 값은 손님이 먹고 나갈 때 받는다', () => {
  expect(newCampaign(SEED)).toMatchObject({ day: 1, money: 30_000 });
  const served = run(firstGuest(), { kind: 'serve', seat: 0 });
  expect(run(served, tick(4_999)).money).toBe(8_000);
  const left = run(served, tick(5_000));
  expect(left.money).toBe(16_000);
  expect(night(left).seats[0]).toBeNull();
});

test('45초 안에 받지 못한 손님은 돈을 내지 않고 나간다', () => {
  const seated = run(firstGuest(), { kind: 'stopSeating' });
  expect(night(run(seated, tick(44_000))).seats[0]).not.toBeNull();
  expect(run(seated, tick(45_000))).toMatchObject({
    phase: 'closing',
    money: 8_000,
    earned: 0,
  });
});

test('첫날은 6명이 3분 동안, 둘째 날은 8명이 4분 동안 온다', () => {
  const first = serveAll(open());
  expect(first.served).toBe(6);
  expect(first.state).toMatchObject({ money: 56_000, earned: 48_000 });
  expect(first.ms).toBeGreaterThanOrEqual(180_000);
  expect(first.ms).toBeLessThan(230_000);

  const second = serveAll(
    run(
      first.state,
      { kind: 'startNextDay' },
      buy({ noodle: 1, egg: 1, bone: 1 }),
      EGG,
      BOIL,
      { kind: 'openShop' },
    ),
  );
  expect(second.served).toBe(8);
  expect(second.state).toMatchObject({ day: 2, money: 106_000 });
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
  expect(run(stopped, { kind: 'serve', seat: 0 }, tick(5_000))).toMatchObject({
    phase: 'closing',
    money: 16_000,
    earned: 8_000,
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
        NEGI,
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
        EGG,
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
  const eating = run(firstGuest(), { kind: 'serve', seat: 0 });
  expect(reduce(eating, { kind: 'serve', seat: 0 })).toBe(eating);
});

test('손님이 나가는 순간에 온 손님은 그 자리에 앉는다', () => {
  const state = open();
  const leaving = { kind: 'waiting', leavesAt: 1_000 } as const;
  const full: GameState = {
    ...state,
    phase: 'service',
    night: {
      ...night(state),
      arrivals: [1_000],
      seats: [leaving, leaving, leaving],
    },
  };
  expect(night(run(full, tick(1_000))).seats).toEqual([
    { kind: 'waiting', leavesAt: 46_000 },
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
      for (const seat of SEATS) state = reduce(state, { kind: 'serve', seat });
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
  const once = prep(run(bought, NEGI));
  expect(once).toMatchObject({ slots: 5, stock: { negi: 18, cutNegi: 18 } });
  expect(reduce(once, EGG)).toBe(once);
  const boiled = prep(run(once, BOIL));
  expect(boiled).toMatchObject({ slots: 4, stock: { bone: 0, broth: 10 } });
  expect(reduce(boiled, BOIL)).toBe(boiled);
  const full = run(boiled, buy({ bone: 1 }));
  expect(reduce(full, BOIL)).toBe(full);
});

test('여섯 칸을 다 쓰면 더 손질하거나 끓일 수 없다', () => {
  let state = run(newCampaign(SEED), buy({ negi: 7 }));
  for (let slot = 0; slot < 6; slot += 1) state = run(state, NEGI);
  expect(prep(state)).toMatchObject({ slots: 0, stock: { negi: 18 } });
  expect(reduce(state, NEGI)).toBe(state);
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
    broth: 4,
  };
  expect(closed).toMatchObject({ money: 56_000, stock: left });
  expect(run(closed, { kind: 'startNextDay' })).toMatchObject({
    day: 2,
    phase: 'prep',
    money: 56_000,
    slots: 6,
    stock: left,
  });
});

test('남은 육수를 새로 끓이면 한 솥만 남는다', () => {
  const next = run(
    serveAll(open()).state,
    { kind: 'startNextDay' },
    buy({ bone: 1 }),
    BOIL,
  );
  expect(prep(next).stock).toMatchObject({ bone: 0, broth: 10 });
});

test('마지막 그릇을 내면 품절이 되어 기다리던 손님은 그냥 가고 마지막 주문이 된다', () => {
  const start = open();
  const waiting = { kind: 'waiting', leavesAt: 40_000 } as const;
  const oneLeft: GameState = {
    ...start,
    stock: { ...start.stock, noodle: 1 },
    phase: 'service',
    night: { ...night(start), seats: [waiting, waiting, null] },
  };
  const served = run(oneLeft, { kind: 'serve', seat: 0 });
  expect(sellable(served.stock)).toBe(0);
  expect(night(served)).toMatchObject({
    lastCall: true,
    arrivals: [],
    seats: [{ kind: 'eating' }, null, null],
  });
  expect(reduce(served, { kind: 'serve', seat: 1 })).toBe(served);
  expect(run(served, tick(5_000))).toMatchObject({
    phase: 'closing',
    money: 16_000,
    earned: 8_000,
  });
});

test('팔 수 있는 라멘이 없으면 가게를 열자마자 마감한다', () => {
  const raw = run(
    newCampaign(SEED),
    buy({ noodle: 1, negi: 1, egg: 1, bone: 1 }),
    NEGI,
    BOIL,
  );
  expect(sellable(raw.stock)).toBe(0);
  expect(run(raw, { kind: 'openShop' })).toMatchObject({
    phase: 'closing',
    money: 12_000,
    earned: 0,
  });
});

test('예상 손님 수에서 가진 재료를 뺀 만큼 주문을 채운다', () => {
  expect(suggestOrder(newCampaign(SEED))).toEqual({
    order: { noodle: 2, negi: 1, egg: 1, bone: 1 },
    short: false,
  });
  expect(suggestOrder(prepared())).toEqual({
    order: NO_ORDER,
    short: false,
  });
  const next = run(serveAll(open()).state, { kind: 'startNextDay' });
  expect(suggestOrder(next)).toEqual({
    order: { noodle: 1, negi: 0, egg: 1, bone: 1 },
    short: false,
  });
});

test('돈이 모자라면 가장 모자란 재료부터 살 수 있는 만큼만 채운다', () => {
  const state = { ...newCampaign(SEED), money: 13_000 };
  const { order, short } = suggestOrder(state);
  expect({ order, short }).toEqual({
    order: { noodle: 1, negi: 1, egg: 1, bone: 0 },
    short: true,
  });
  expect(run(state, buy(order)).money).toBe(0);
});
