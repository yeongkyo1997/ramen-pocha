import { expect, test } from 'bun:test';
import { type Calendar, drawCalendar } from '../src/sim/calendar';
import { type GameState, reduce, tipTotal } from '../src/sim/game';
import { type Guest, tipOf } from '../src/sim/guests';
import { guestsPerNight } from '../src/sim/reputation';
import {
  type GuestType,
  ORDINARY_DAY,
  SPECIAL_EFFECTS,
  type SpecialDay,
} from '../src/sim/rules';
import { decode, encode, SAVE_VERSION } from '../src/sim/save';
import { suggestOrder } from '../src/sim/stock';
import {
  buy,
  cookBowl,
  FULL_POT,
  missingToppings,
  morning,
  NORMAL,
  nextDay,
  night,
  ORDINARY,
  run,
  serve,
  tick,
  waiting,
  withPreppedStock,
} from './helpers';

const OPEN = { kind: 'openShop' } as const;
const SEEDS = Array.from({ length: 500 }, (_, seed) => seed);

const only = (day: number, special: SpecialDay): Calendar =>
  ORDINARY.map((ordinary, index) => (index === day - 1 ? special : ordinary));

const dayOf = (special: SpecialDay | null, reputation = 0): GameState => ({
  ...morning(5, 1_000_000),
  reputation,
  calendar: special ? only(5, special) : ORDINARY,
});

const openDay = (special: SpecialDay | null, reputation = 0, rng = 1) =>
  run(withPreppedStock({ ...dayOf(special, reputation), rng }), OPEN);

test('3일째부터 비 두 번, 나머지 한 번씩이 간격을 지켜 온다', () => {
  for (const seed of SEEDS) {
    const calendar = drawCalendar(seed);
    expect(calendar).toHaveLength(12);
    expect(calendar.slice(0, 2)).toEqual([null, null]);
    expect(calendar.filter(Boolean).sort()).toEqual([
      'cold',
      'festival',
      'gourmets',
      'rain',
      'rain',
      'sale',
    ]);
    calendar.forEach((special, index) => {
      if (!special) return;
      expect(special).not.toBe(calendar[index - 1]);
      expect([calendar[index - 1], calendar[index - 2]]).toContain(null);
    });
    expect(calendar.indexOf('gourmets') + 1).toBeGreaterThanOrEqual(5);
    expect(calendar.indexOf('sale') + 1).toBeLessThanOrEqual(10);
  }
  const orders = SEEDS.map((seed) => drawCalendar(seed).join());
  expect(new Set(orders).size).toBeGreaterThan(100);
});

test('비는 손님이 2명 줄고 축제는 4명 늘며 자동 주문도 따른다', () => {
  const guests = (special: SpecialDay | null) =>
    night(openDay(special, 150)).arrivals.length;
  expect([guests(null), guests('rain'), guests('festival')]).toEqual([
    17, 15, 21,
  ]);
  for (const special of ['cold', 'gourmets', 'sale'] as const)
    expect(guests(special)).toBe(17);
  const noodles = (special: SpecialDay | null) =>
    suggestOrder(dayOf(special, 150), 'wholesale').order.noodle;
  expect([noodles(null), noodles('rain'), noodles('festival')]).toEqual([
    4, 3, 5,
  ]);
  expect(guestsPerNight(dayOf('rain'))).toBe(6);
});

test('축제에는 급한 손님이, 미식가 모임에는 미식가가 많다', () => {
  const share = (
    special: SpecialDay | null,
    type: GuestType,
    reputation = 0,
  ) => {
    const types = SEEDS.flatMap((seed) =>
      night(openDay(special, reputation, seed)).arrivals.map(
        (arrival) => arrival.guest.type,
      ),
    );
    return types.filter((other) => other === type).length / types.length;
  };
  expect(share(null, 'hurry')).toBeCloseTo(0.2, 1);
  expect(share('festival', 'hurry')).toBeCloseTo(0.4, 1);
  expect(share('gourmets', 'gourmet')).toBeCloseTo(0.5, 1);
  expect(share('gourmets', 'gourmet', 150)).toBeCloseTo(0.5, 1);
});

test('한파에는 앉은 손님이 5초 덜 기다린다', () => {
  const patience = (special: SpecialDay | null) => {
    let state = openDay(special);
    while (night(state).seats.every((seat) => !seat))
      state = reduce(state, tick(100));
    const seat = night(state).seats.find(Boolean);
    return seat?.kind === 'waiting' ? seat.patience : 0;
  };
  expect(patience('cold')).toBe(patience(null) - 5_000);
});

/** 한 손님에게 최고 등급을 빠르게 내고 먹고 나갈 때까지 기다린다. */
function served(
  special: SpecialDay | null,
  guest: Guest = NORMAL,
  boneQuality = FULL_POT.boneQuality,
) {
  const opened = openDay(special);
  if (opened.phase !== 'service') throw new Error('영업 중이 아님');
  const seated: GameState = {
    ...opened,
    pots: { soy: { ...FULL_POT, boneQuality }, pork: null },
    night: {
      ...opened.night,
      arrivals: [],
      seats: [waiting(45_000, guest), null, null],
    },
  };
  const cooked = cookBowl(seated, 0);
  const eating = run(cooked, ...missingToppings(cooked, 0), serve(0));
  const seat = night(eating).seats[0];
  if (seat?.kind !== 'eating') throw new Error('내지 못함');
  return { tip: seat.tip, after: run(eating, tick(5_000)) };
}

test('한파에는 빠른 팁이 두 배이고 급한 손님은 세 배다', () => {
  const fast = (special: SpecialDay | null, type: GuestType) =>
    served(special, { ...NORMAL, type }).tip.fast;
  expect([fast(null, 'normal'), fast(null, 'hurry')]).toEqual([1_000, 2_000]);
  expect([
    fast('cold', 'normal'),
    fast('cold', 'hurry'),
    fast('cold', 'gourmet'),
  ]).toEqual([2_000, 3_000, 2_000]);
});

test('비 오는 날 싱싱한 육수에 국물 팁이 붙어 매출에 들어간다', () => {
  const rainy = served('rain');
  expect(rainy.tip.broth).toBe(2_000);
  expect(served(null).tip.broth).toBe(0);
  expect(served('rain', NORMAL, 69).tip.broth).toBe(0);
  const { after } = rainy;
  if (after.phase === 'prep' || after.phase === 'ending')
    throw new Error(after.phase);
  const sales = after.phase === 'service' ? after.night.sales : after.sales;
  expect(sales.brothTips).toBe(2_000);
  expect(tipTotal(sales)).toBe(2_000 + sales.bestTips + sales.fastTips);
  expect(after.money - 1_000_000).toBe(8_000 + tipTotal(sales));
});

test('국물 팁은 좋음 이상에만 붙는다', () => {
  const rain = { ...ORDINARY_DAY, ...SPECIAL_EFFECTS.rain };
  expect(tipOf(NORMAL, 'good', false, rain, 70).broth).toBe(2_000);
  expect(tipOf(NORMAL, 'poor', true, rain, 95)).toEqual({
    best: 0,
    fast: 0,
    broth: 0,
  });
});

/** 3일째를 팔 것 없이 마감한다. 4일째가 할인이다. */
const eveOfSale = (rng: number, state: GameState = morning(3, 100_000)) =>
  run({ ...state, calendar: only(4, 'sale'), rng }, OPEN);

test('할인 토핑은 전날 마감에 가진 레시피에서 정해져 다음 날까지 간다', () => {
  const drawn = (state: GameState) =>
    new Set(SEEDS.map((seed) => eveOfSale(seed, state).sale));
  expect(drawn(morning(3, 100_000))).toEqual(new Set(['negi', 'egg']));
  expect(drawn({ ...morning(3, 100_000), owned: ['chashu'] })).toEqual(
    new Set(['negi', 'egg', 'chashu']),
  );
  const closed = eveOfSale(1);
  expect(nextDay(closed).sale).toBe(closed.sale);
  expect(nextDay(nextDay(closed)).sale).toBe(closed.sale);
  expect(run(morning(3, 100_000), OPEN).sale).toBeNull();
  expect(run(nextDay(closed), { kind: 'redoDay' }).sale).toBe(closed.sale);
});

test('할인 토핑은 두 거래처에서, 외상에서도 반값이다', () => {
  const sale: GameState = { ...morning(4, 100_000), sale: 'egg' };
  expect(run(sale, buy({ egg: 1 })).money).toBe(97_500);
  expect(run(sale, buy({ egg: 1 }, 'market')).money).toBe(96_875);
  expect(run(sale, buy({ negi: 1 })).money).toBe(96_000);
  const broke = (state: GameState) =>
    run({ ...state, money: 0 }, { kind: 'takeCredit' });
  const full = broke(morning(4, 0)).credit;
  expect(broke(sale).credit).toBeLessThan(full);
});

test('반값이면 자동 주문이 같은 돈으로 더 채운다', () => {
  const day: GameState = { ...morning(4, 0), reputation: 0 };
  const { order } = suggestOrder({ ...day, money: 1_000_000 }, 'wholesale');
  const money = 4_000 * order.noodle + 4_000 * order.negi + 5_000;
  const needs = money + 5_000 * (order.egg + order.bone - 1);
  const short = (sale: 'egg' | null) =>
    suggestOrder(
      { ...day, money: needs - 2_500 * order.egg, sale },
      'wholesale',
    ).short;
  expect([short(null), short('egg')]).toEqual([true, false]);
});

test('예보와 반값은 저장했다 읽어도 같다', () => {
  const closed = eveOfSale(1);
  expect(decode(encode(closed))).toEqual({ kind: 'exact', state: closed });
});

test('특별한 날이 없던 저장에는 달력을 채운다', () => {
  const state = morning(4, 100_000);
  const { calendar, sale, ...old } = JSON.parse(encode(state)).morning;
  for (let version = 3; version < SAVE_VERSION; version += 1) {
    const loaded = decode(JSON.stringify({ version, morning: old }));
    if (loaded.kind !== 'morning') throw new Error(loaded.kind);
    const filled = drawCalendar(old.rng);
    expect(loaded.state.calendar).toEqual(filled);
    expect(loaded.state.sale).toBe(filled[3] === 'sale' ? 'negi' : null);
  }
});
