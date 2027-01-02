import { expect, test } from 'bun:test';
import {
  type GameState,
  newCampaign,
  reduce,
  type Seat,
  type Seats,
} from '../src/sim/game';
import { type Guest, orderOf } from '../src/sim/guests';
import { MENUS, type MenuId, TOPPINGS } from '../src/sim/rules';
import { decode, encode } from '../src/sim/save';
import { suggestOrder } from '../src/sim/stock';
import {
  add,
  autoCook,
  boil,
  boilPot,
  bowl,
  buy,
  empty,
  FULL_POT,
  morning,
  nextDay,
  night,
  pour,
  prep,
  pressPot,
  run,
  SEED,
  serve,
  tick,
  waiting,
  withPreppedStock,
} from './helpers';

const OPEN = { kind: 'openShop' } as const;

/** 돼지뼈 메뉴를 산 둘째 날, 재료와 두 솥이 가득하다. */
const porkShop = (menus: readonly MenuId[]): GameState => ({
  ...withPreppedStock({ ...newCampaign(SEED), day: 2 }),
  owned: ['tonkotsu', 'chashu', 'moodeum'],
  menus,
});

/** 첫 자리에 이 손님이 앉아 있고 그릇은 비어 있는 밤. */
function seatedNight(
  guest: Guest,
  menus: readonly MenuId[] = ['soy', guest.menu],
): GameState {
  const state = run(porkShop(menus), OPEN);
  if (state.phase !== 'service') throw new Error('영업 중이 아님');
  const seats: Seats = [waiting(45_000, guest), null, null];
  return {
    ...state,
    night: {
      ...state.night,
      arrivals: [],
      seats,
      kitchen: { ...state.night.kitchen, selected: 0 },
    },
  };
}

const guestOf = (menu: MenuId, request: Guest['request'] = null): Guest => ({
  arrivalIndex: 0,
  type: 'normal',
  menu,
  request,
});

const toppingsFor = (guest: Guest) =>
  TOPPINGS.flatMap((topping) =>
    Array.from({ length: orderOf(guest)[topping] }, () => add(topping)),
  );

const cook = (
  state: GameState,
  guest: Guest,
  broth = MENUS[guest.menu].broth,
) =>
  run(
    state,
    ...boil(11_000, 1_200),
    pressPot(broth),
    tick(1_600),
    { kind: 'releasePot' },
    ...toppingsFor(guest),
  );

const eating = (state: GameState) => {
  const seat: Seat = night(state).seats[0];
  if (seat?.kind !== 'eating') throw new Error('먹는 손님이 없음');
  return seat;
};

for (const [menu, price] of [
  ['tonkotsu', 11_000],
  ['chashu', 14_000],
  ['moodeum', 13_000],
] as const) {
  test(`${menu}은 돼지뼈 육수와 정해진 토핑으로 최고 등급이고 ${price}원이다`, () => {
    const guest = guestOf(menu);
    const served = run(cook(seatedNight(guest), guest), serve(0));
    expect(eating(served)).toMatchObject({ grade: 'best', price });
  });
}

test('차슈 추가는 2,000원을 더 받는다', () => {
  const guest = guestOf('tonkotsu', { kind: 'extra', topping: 'chashu' });
  const served = run(cook(seatedNight(guest), guest), serve(0));
  expect(eating(served)).toMatchObject({ grade: 'best', price: 13_000 });
});

test('다른 육수가 든 그릇에는 부어지지 않는다', () => {
  const guest = guestOf('tonkotsu');
  const soy = run(seatedNight(guest), ...pour(800));
  expect(bowl(soy).broth).toMatchObject({ kind: 'soy' });
  expect(reduce(soy, pressPot('pork'))).toBe(soy);
});

test('육수가 틀린 그릇은 손님이 받지 않고 인내심은 그대로 줄어든다', () => {
  const guest = guestOf('tonkotsu');
  const wrong = cook(seatedNight(guest), guest, 'soy');
  expect(reduce(wrong, serve(0))).toBe(wrong);
  const later = run(wrong, tick(1_000), empty(0));
  expect(night(later).seats[0]).toEqual(night(wrong).seats[0]);
  const again = run(cook(later, guest), serve(0));
  expect(eating(again).price).toBe(11_000);
});

test('솥이 비면 다른 육수가 든 그릇을 골라도 다시 끓인다', () => {
  const guest = guestOf('tonkotsu');
  const start = seatedNight(guest);
  const emptyPork = {
    ...run(start, ...pour(800)),
    pots: { soy: FULL_POT, pork: null },
  };
  const boiling = run(emptyPork, pressPot('pork'));
  expect(night(boiling).reboils).toMatchObject({
    soy: null,
    pork: { readyAt: 40_800 },
  });
});

test('한쪽 육수만 떨어지면 그 육수의 메뉴만 품절이고 그 손님만 돌아간다', () => {
  const base = seatedNight(guestOf('tonkotsu'));
  if (base.phase !== 'service') throw new Error('영업 중이 아님');
  const low: GameState = {
    ...base,
    stock: { ...base.stock, bone: 0 },
    pots: { soy: FULL_POT, pork: { ...FULL_POT, servings: 1 } },
    night: {
      ...base.night,
      seats: [
        waiting(45_000, guestOf('tonkotsu')),
        waiting(45_000, guestOf('chashu')),
        waiting(45_000, guestOf('soy')),
      ],
    },
  };
  const ladled = run(low, pressPot('pork'), tick(1_600), {
    kind: 'releasePot',
  });
  expect(night(ladled).seats.map((seat) => seat?.guest.menu)).toEqual([
    'tonkotsu',
    undefined,
    'soy',
  ]);
  expect(night(ladled)).toMatchObject({ lastCall: false, soldOut: false });
});

test('가지지 않은 솥은 올리거나 누를 수 없다', () => {
  const fresh = run(newCampaign(SEED), buy({ bone: 1 }));
  expect(reduce(fresh, boilPot('pork'))).toBe(fresh);
  const open = run(withPreppedStock(newCampaign(SEED)), OPEN);
  expect(reduce(open, pressPot('pork'))).toBe(open);
});

test('두 육수는 같은 뼈를 쓰고 솥마다 따로 끓는다', () => {
  const both = run(
    { ...newCampaign(SEED), owned: ['tonkotsu'] },
    buy({ bone: 2 }),
    boilPot('soy'),
    boilPot('pork'),
  );
  expect(prep(both)).toMatchObject({
    stock: { bone: 0 },
    pots: {
      soy: { servings: 10, simmered: 2 },
      pork: { servings: 10, simmered: 1 },
    },
  });
});

test('돼지뼈 메뉴를 사면 다음 날 돼지뼈 솥을 올릴 수 있다', () => {
  const closed = run(morning(2, 100_000), OPEN);
  const picked = run(closed, { kind: 'togglePick', item: 'tonkotsu' });
  const next = run(nextDay(picked), buy({ bone: 1 }), boilPot('pork'));
  expect(prep(next)).toMatchObject({
    menus: ['soy', 'tonkotsu'],
    pots: { pork: { servings: 10 } },
  });
});

const guestsOf = (start: GameState) => {
  let state = run(start, OPEN);
  const guests = new Map<number, Guest>();
  while (state.phase === 'service') {
    state = autoCook(reduce(state, tick(100)))[0];
    if (state.phase !== 'service') break;
    for (const seat of state.night.seats)
      if (seat?.kind === 'waiting') guests.set(seat.leavesAt, seat.guest);
  }
  return [...guests.values()];
};

test('추가 요청은 오늘의 메뉴에 들어가는 토핑으로만 나온다', () => {
  const extras = (menus: readonly MenuId[]) => {
    const toppings = new Set<string>();
    for (let seed = 0; seed < 20; seed += 1)
      for (const { request } of guestsOf({
        ...porkShop(menus),
        rng: seed,
        reputation: 150,
      }))
        if (request?.kind === 'extra') toppings.add(request.topping);
    return [...toppings].sort();
  };
  expect(extras(['soy'])).toEqual(['egg', 'negi']);
  expect(extras(['tonkotsu'])).toEqual(['chashu', 'negi']);
  expect(extras(['soy', 'tonkotsu'])).toEqual(['chashu', 'egg', 'negi']);
});

const order = (menus: readonly MenuId[], pots = porkShop(menus).pots) =>
  suggestOrder(
    {
      ...porkShop(menus),
      pots,
      stock: newCampaign(SEED).stock,
      money: 1_000_000,
    },
    'wholesale',
  ).order;

test('자동 주문은 켠 메뉴의 토핑과 육수마다 모자란 뼈를 채운다', () => {
  const none = { soy: null, pork: null };
  expect(order(['soy', 'chashu'], none)).toEqual({
    noodle: 2,
    negi: 1,
    egg: 1,
    chashu: 1,
    bone: 2,
  });
  expect(order(['chashu', 'moodeum'], none)).toEqual({
    noodle: 2,
    negi: 1,
    egg: 1,
    chashu: 1,
    bone: 1,
  });
  expect(order(['soy', 'chashu'], { soy: FULL_POT, pork: null })).toMatchObject(
    { bone: 1 },
  );
  expect(
    order(['soy', 'chashu'], { soy: FULL_POT, pork: FULL_POT }),
  ).toMatchObject({ bone: 0 });
});

test('2판 저장은 간장 솥 하나와 차슈 없는 그날 아침으로 읽는다', () => {
  const current = JSON.parse(encode(newCampaign(SEED)));
  const { pots, stock, quality, best, ...rest } = current.morning;
  const { chashu, cutChashu, ...oldStock } = stock;
  const {
    chashu: boughtQuality,
    cutChashu: cutQuality,
    ...oldQuality
  } = quality;
  const { chashu: chashuBest, ...oldBest } = best;
  const old = {
    ...rest,
    day: 3,
    pot: FULL_POT,
    stock: oldStock,
    quality: oldQuality,
    best: oldBest,
  };
  for (const version of [1, 2])
    expect(
      decode(JSON.stringify({ version, morning: old, now: current.now })),
    ).toMatchObject({
      kind: 'morning',
      state: {
        day: 3,
        phase: 'prep',
        pots: { soy: FULL_POT, pork: null },
        stock: { chashu: 0, cutChashu: 0 },
        quality: { chashu: 75, cutChashu: 75 },
        best: { chashu: null },
      },
    });
});
