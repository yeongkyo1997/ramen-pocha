import { expect, test } from 'bun:test';
import { type Action, type GameState, reduce } from '../src/sim/game';
import type { ShopId } from '../src/sim/rules';
import { suggestOrder } from '../src/sim/stock';
import {
  BOIL,
  boil,
  bowl,
  buy,
  delegateCut,
  drop,
  empty,
  FULL_POT,
  morning,
  NEGI,
  nextDay,
  night,
  POUR,
  pour,
  prep,
  run,
  tick,
  withPreppedStock,
} from './helpers';

const OPEN = { kind: 'openShop' } as const;
const pick = (item: ShopId): Action => ({ kind: 'togglePick', item });

test('냉장고는 산 다음 날 밤부터 면과 손질한 토핑을 절반만 시들게 한다', () => {
  const start = morning(2, 200_000);
  const stocked: GameState = {
    ...start,
    stock: { ...start.stock, noodle: 5, cutNegi: 5 },
    quality: { ...start.quality, noodle: 95, cutNegi: 55 },
    pots: { soy: FULL_POT, pork: null },
    menus: ['tonkotsu'],
    owned: ['tonkotsu'],
  };
  const bought = closingWithPick('fridge', stocked);
  expect(bought).toMatchObject({
    quality: { noodle: 70 },
    stock: { cutNegi: 0 },
    pots: { soy: { lostOvernight: 15 } },
  });
  const next = nextDay(bought);
  const night = run(
    { ...next, stock: { ...next.stock, cutNegi: 5 }, quality: stocked.quality },
    OPEN,
  );
  expect(night).toMatchObject({
    quality: { noodle: 82.5, cutNegi: 45 },
    stock: { noodle: 5, cutNegi: 5 },
    pots: { soy: { lostOvernight: 30 } },
  });
});

const bigPotDay = () => nextDay(closingWithPick('bigPot'));

test('큰 솥은 산 다음 날부터 뼈 두 묶음으로 20그릇을 끓인다', () => {
  const today = run(morning(2, 200_000), buy({ bone: 1 }), BOIL);
  expect(prep(today).pots.soy?.servings).toBe(10);
  const one = run(bigPotDay(), buy({ bone: 1 }));
  expect(reduce(one, BOIL)).toBe(one);
  const boiled = run(one, buy({ bone: 1 }), BOIL);
  expect(prep(boiled)).toMatchObject({
    stock: { bone: 0 },
    pots: { soy: { servings: 20 } },
  });
});

test('사기 전에 남은 육수는 큰 솥을 사도 그릇 수가 그대로다', () => {
  const left = {
    ...morning(2, 200_000),
    pots: { soy: { ...FULL_POT, servings: 4 }, pork: null },
  };
  expect(nextDay(closingWithPick('bigPot', left))).toMatchObject({
    pots: { soy: { servings: 4 } },
  });
});

test('큰 솥은 밤에 다시 끓일 때도 뼈 두 묶음을 쓴다', () => {
  const morningAfter = bigPotDay();
  const stocked = (bone: number): GameState => ({
    ...morningAfter,
    stock: { ...withPreppedStock(morningAfter).stock, bone },
    pots: { soy: { ...FULL_POT, servings: 1 }, pork: null },
  });
  const emptied = (bone: number) =>
    run(
      stocked(bone),
      OPEN,
      tick(night(run(stocked(bone), OPEN)).arrivals[0]?.at ?? 0),
      ...pour(1_600),
      empty(0),
    );
  const boiling = run(emptied(3), POUR);
  expect(boiling).toMatchObject({ stock: { bone: 1 } });
  expect(run(boiling, tick(40_000))).toMatchObject({
    pots: { soy: { servings: 20 } },
  });
  expect(emptied(1)).toMatchObject({ phase: 'closing', soldOut: true });
});

test('큰 솥의 자동 주문과 외상은 뼈를 한 솥분씩 채운다', () => {
  const day = { ...bigPotDay(), money: 1_000_000 };
  const boneFor = (bone: number) =>
    suggestOrder({ ...day, stock: { ...day.stock, bone } }, 'wholesale').order
      .bone;
  expect(boneFor(0)).toBe(2);
  expect(boneFor(1)).toBe(1);
  expect(boneFor(2)).toBe(0);
  const broke = run({ ...day, money: 0 }, { kind: 'takeCredit' });
  expect(prep(broke).stock.bone).toBe(2);
});

const closingWithPick = (
  item: ShopId,
  start: GameState = morning(2, 200_000),
) => run(start, OPEN, pick(item));

test('큰 도마는 산 다음 날부터 1칸에 두 묶음을 손질하고 맡기기도 같다', () => {
  const cutToday = (state: GameState) =>
    prep(run(state, buy({ negi: 2 }), ...NEGI));
  expect(cutToday(morning(2, 200_000))).toMatchObject({
    slots: 5,
    stock: { negi: 18, cutNegi: 18 },
  });
  const next = cutToday(nextDay(closingWithPick('bigBoard')));
  expect(next).toMatchObject({ slots: 5, stock: { negi: 0, cutNegi: 36 } });
  const again = run(next, buy({ negi: 2 }), delegateCut('negi'));
  expect(prep(again)).toMatchObject({
    slots: 4,
    stock: { negi: 0, cutNegi: 72 },
  });
});

const firstGuestNightAfterBuying = (item: ShopId) => {
  const bought = nextDay(closingWithPick(item));
  let state = run(withPreppedStock(bought), OPEN);
  while (night(state).seats.every((seat) => !seat))
    state = reduce(state, tick(100));
  return state;
};

test('건지개 하나 더는 산 다음 날부터 세 번째 건지개를 똑같이 쓰게 한다', () => {
  const without = firstGuestNightAfterBuying('fridge');
  expect(reduce(without, drop(2))).toBe(without);
  const used = run(
    firstGuestNightAfterBuying('extraBasket'),
    ...boil(11_000, 1_200, 2),
  );
  expect(bowl(used).noodle).toEqual({ boiledMs: 11_000, drainMs: 1_200 });
  expect(night(used).kitchen.baskets).toEqual([null, null, null]);
});

const RACK = { kind: 'pressRack' } as const;

test('면 받침대는 산 다음 날부터 그릇에 면이 있을 때 턴 면을 걸어 둔다', () => {
  const full = (item: ShopId) =>
    run(firstGuestNightAfterBuying(item), ...boil(11_000, 1_200));
  const without = run(full('fridge'), drop(), tick(11_000));
  expect(reduce(without, drop())).toBe(without);
  const hung = run(full('noodleStand'), ...boil(11_000, 1_200));
  expect(night(hung).kitchen).toMatchObject({
    rack: { noodle: { boiledMs: 11_000, drainMs: 1_200 } },
    said: { part: 'rack' },
  });
  expect(night(hung).kitchen.baskets[0]).toBeNull();
  expect(reduce(hung, RACK)).toBe(hung);
});

test('받침대가 차 있으면 면은 냄비로 돌아간다', () => {
  const hung = run(
    firstGuestNightAfterBuying('noodleStand'),
    ...boil(11_000, 1_200),
    ...boil(11_000, 1_200),
  );
  const { kitchen, elapsed } = night(hung);
  const back = run(hung, ...boil(5_000, 1_200));
  expect(night(back).kitchen).toMatchObject({
    rack: kitchen.rack,
    hold: null,
    baskets: [{ droppedAt: elapsed }, null, null],
  });
});

test('받침대의 면은 20초까지 그대로이고 넘긴 만큼 붇는다', () => {
  const hung = run(
    firstGuestNightAfterBuying('noodleStand'),
    ...boil(11_000, 1_200),
    ...boil(11_000, 1_200),
  );
  const taken = (ms: number) =>
    bowl(run(hung, empty(0), tick(ms), RACK)).noodle;
  expect(taken(20_000)).toEqual({ boiledMs: 11_000, drainMs: 1_200 });
  expect(taken(23_000)).toEqual({ boiledMs: 14_000, drainMs: 1_200 });
  expect(night(run(hung, empty(0), RACK)).kitchen.rack).toBeNull();
});

test('받침대에 건 면이 남아 있으면 품절이 아니다', () => {
  const seated = firstGuestNightAfterBuying('noodleStand');
  const hung = run(
    { ...seated, stock: { ...seated.stock, noodle: 2 } },
    ...boil(11_000, 1_200),
    ...boil(11_000, 1_200),
    empty(0),
  );
  expect(hung).toMatchObject({ stock: { noodle: 0 } });
  expect(night(hung).soldOut).toBe(false);
});

test('난로는 산 다음 날부터 앉은 손님만 10초 더 기다리게 한다', () => {
  const patienceOf = (item: ShopId) => {
    const seated = firstGuestNightAfterBuying(item);
    const guest = night(seated).seats.find((seat) => seat);
    return guest?.kind === 'waiting'
      ? [guest.patience, guest.leavesAt - night(seated).elapsed]
      : [];
  };
  const [patience = 0, left = 0] = patienceOf('fridge');
  expect(patienceOf('stove')).toEqual([patience + 10_000, left + 10_000]);
  const lineMs = (item: ShopId) => {
    let state = firstGuestNightAfterBuying(item);
    while (!night(state).line.length) state = reduce(state, tick(100));
    const [first] = night(state).line;
    return (first?.leavesAt ?? 0) - night(state).elapsed;
  };
  expect(lineMs('stove')).toBeGreaterThan(29_900);
  expect(lineMs('stove')).toBeLessThanOrEqual(30_000);
});
