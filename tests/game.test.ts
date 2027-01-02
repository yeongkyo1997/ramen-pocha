import { expect, test } from 'bun:test';
import {
  type Action,
  type GameState,
  newCampaign,
  reduce,
  type SeatIndex,
} from '../src/sim/game';

const SEED = 29;
const SEATS: readonly SeatIndex[] = [0, 1, 2];

const run = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);
const open = (seed = SEED) => run(newCampaign(seed), { kind: 'openShop' });
const tick = (ms: number): Action => ({ kind: 'tick', ms });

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
  expect(run(served, tick(4_999)).money).toBe(30_000);
  const left = run(served, tick(5_000));
  expect(left.money).toBe(38_000);
  expect(night(left).seats[0]).toBeNull();
});

test('45초 안에 받지 못한 손님은 돈을 내지 않고 나간다', () => {
  const seated = run(firstGuest(), { kind: 'stopSeating' });
  expect(night(run(seated, tick(44_000))).seats[0]).not.toBeNull();
  expect(run(seated, tick(45_000))).toMatchObject({
    phase: 'closing',
    money: 30_000,
    earned: 0,
  });
});

test('첫날은 6명이 3분 동안, 둘째 날은 8명이 4분 동안 온다', () => {
  const first = serveAll(open());
  expect(first.served).toBe(6);
  expect(first.state).toMatchObject({ money: 78_000, earned: 48_000 });
  expect(first.ms).toBeGreaterThanOrEqual(180_000);
  expect(first.ms).toBeLessThan(230_000);

  const second = serveAll(
    run(first.state, { kind: 'startNextDay' }, { kind: 'openShop' }),
  );
  expect(second.served).toBe(8);
  expect(second.state).toMatchObject({ day: 2, money: 142_000 });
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
    money: 38_000,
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
  const prep = newCampaign(SEED);
  const service = open();
  const closing = run(service, { kind: 'stopSeating' });
  const cases: [GameState, Action[]][] = [
    [
      prep,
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
  expect(whole.at(-1)?.money).toBeGreaterThan(30_000);
  for (const step of [16, 333, 7_001]) expect(play(step)).toEqual(whole);
});
