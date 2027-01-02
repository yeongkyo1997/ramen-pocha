import { expect, test } from 'bun:test';
import {
  type GameState,
  newCampaign,
  ramenTotal,
  reduce,
} from '../src/sim/game';
import type { Guest } from '../src/sim/guests';
import type { MenuId } from '../src/sim/rules';
import { decode, encode } from '../src/sim/save';
import { suggestOrder } from '../src/sim/stock';
import {
  autoCook,
  morning,
  nextDay,
  night,
  prep,
  prepared,
  READY,
  run,
  SEED,
  tick,
  withPreppedStock,
} from './helpers';

const PICK = { kind: 'togglePick', item: 'negiRamen' } as const;
const OPEN = { kind: 'openShop' } as const;
const toggle = (menu: MenuId) => ({ kind: 'toggleMenu', menu }) as const;

/** 재료 없이 열어 바로 마감한다. 빚이 없는 날에는 돈이 그대로 남는다. */
const closed = (money: number, day = 2, reputation = 0): GameState =>
  run({ ...morning(day, money), reputation }, OPEN);

const closing = (state: GameState) => {
  if (state.phase !== 'closing') throw new Error(`마감이 아님: ${state.phase}`);
  return state;
};

const picks = (state: GameState) => closing(run(state, PICK)).picked;

const withNegiRamen = (menus: readonly MenuId[], seed = SEED): GameState => ({
  ...withPreppedStock({ ...newCampaign(seed), day: 2, reputation: 150 }),
  owned: ['negiRamen'],
  menus,
});

/** 밤을 끝까지 장사하며 앉은 손님을 모은다. */
function serveNight(start: GameState) {
  let state = run(start, OPEN);
  const guests = new Map<number, Guest>();
  while (state.phase === 'service') {
    state = autoCook(reduce(state, tick(100)))[0];
    if (state.phase !== 'service') break;
    for (const seat of state.night.seats)
      if (seat?.kind === 'waiting') guests.set(seat.leavesAt, seat.guest);
  }
  return { state: closing(state), guests: [...guests.values()] };
}

test('사고 나서 내일 손님 한 명마다 3,000원이 남아야 담긴다', () => {
  expect(picks(closed(44_000))).toEqual(['negiRamen']);
  expect(picks(closed(43_999))).toEqual([]);
  expect(picks(closed(50_000, 2, 30))).toEqual(['negiRamen']);
  expect(picks(closed(49_999, 2, 30))).toEqual([]);
});

test('빚을 뗀 뒤의 돈으로 따지고, 갚아서 늘어난 손님은 세지 않는다', () => {
  expect(picks(closed(144_000, 4))).toEqual(['negiRamen']);
  expect(picks(closed(143_999, 4))).toEqual([]);
  const repaid = run(morning(9, 44_000, 400_000), OPEN);
  expect(picks(repaid)).toEqual(['negiRamen']);
});

test('담고 빼는 동안에는 돈이 그대로고, 넘어갈 때 한 번만 산다', () => {
  const day = closed(100_000);
  const back = run(day, PICK, PICK);
  expect(closing(back).picked).toEqual([]);
  expect(nextDay(back)).toMatchObject({
    money: 100_000,
    owned: [],
    menus: ['soy'],
  });
  const again = run(back, PICK);
  expect(again.money).toBe(100_000);
  const bought = nextDay(again);
  expect(bought).toMatchObject({
    money: 80_000,
    owned: ['negiRamen'],
    menus: ['soy', 'negiRamen'],
    debut: ['negiRamen'],
  });
  expect(run(bought, { kind: 'redoDay' })).toEqual(bought);
  const later = run(bought, OPEN);
  expect(run(later, PICK)).toBe(later);
});

test('아직 만들지 않은 것은 담기지 않고, 12일째에는 살 수 없다', () => {
  const day = closed(1_000_000);
  expect(run(day, { kind: 'togglePick', item: 'stove' })).toBe(day);
  const last = closed(1_000_000, 12);
  expect(run(last, PICK)).toBe(last);
});

test('메뉴는 가진 것만 켜고, 마지막 하나는 끌 수 없다', () => {
  const start = newCampaign(SEED);
  expect(run(start, toggle('soy'))).toBe(start);
  expect(run(start, toggle('negiRamen'))).toBe(start);
  const both = run(withNegiRamen(['soy']), toggle('negiRamen'));
  expect(prep(both)).toMatchObject({ menus: ['soy', 'negiRamen'], slots: 6 });
  expect(prep(run(both, toggle('soy'))).menus).toEqual(['negiRamen']);
});

test('꺼 둔 메뉴는 주문되지 않고, 파 라멘에는 파 빼기가 없다', () => {
  for (const menu of ['soy', 'negiRamen'] as const) {
    const { state, guests } = serveNight(withNegiRamen([menu]));
    expect(guests.length).toBeGreaterThan(10);
    expect(guests.every((guest) => guest.menu === menu)).toBe(true);
    expect(state.sales.bowls[menu]).toBeGreaterThan(10);
    expect(ramenTotal(state.sales) - state.sales.extra).toBe(
      state.sales.bowls[menu] * (menu === 'soy' ? 8_000 : 9_500),
    );
    expect(guests.some((guest) => guest.request?.kind === 'without')).toBe(
      menu === 'soy',
    );
  }
});

test('자동 주문은 오늘의 메뉴에 드는 만큼만 채운다', () => {
  const day = { ...morning(2, 1_000_000), reputation: 150 };
  const negi = (menus: readonly MenuId[]) =>
    suggestOrder({ ...day, menus }, 'wholesale').order.negi;
  expect(negi(['soy'])).toBe(1);
  expect(negi(['negiRamen'])).toBe(2);
});

test('한 메뉴만 재료가 없으면 남은 메뉴로 장사를 잇는다', () => {
  const start = withNegiRamen(['soy', 'negiRamen']);
  const oneNegi = { ...start, stock: { ...start.stock, cutNegi: 1 } };
  let state = run(oneNegi, OPEN);
  while (night(state).seats.every((seat) => !seat))
    state = reduce(state, tick(100));
  expect(night(state)).toMatchObject({ soldOut: false, lastCall: false });
  for (const seat of night(state).seats)
    if (seat) expect(seat.guest.menu).toBe('soy');
  const none = { ...start, stock: { ...start.stock, cutNegi: 0 } };
  expect(run(none, OPEN)).toMatchObject({ phase: 'closing', soldOut: true });
});

test('새 메뉴는 처음 파는 밤에만 두 배로 나온다', () => {
  const share = (debut: readonly MenuId[]) => {
    const menus = Array.from({ length: 300 }, (_, seed) => {
      let state = run(
        { ...withNegiRamen(['soy', 'negiRamen'], seed), debut },
        OPEN,
      );
      while (night(state).seats.every((seat) => !seat))
        state = reduce(state, tick(1_000));
      return night(state).seats.find((seat) => seat)?.guest.menu;
    });
    return menus.filter((menu) => menu === 'negiRamen').length / menus.length;
  };
  expect(share(['negiRamen'])).toBeCloseTo(2 / 3, 1);
  expect(share([])).toBeCloseTo(1 / 2, 1);
});

test('문을 연 밤이 지나야 새 메뉴가 아니게 된다', () => {
  const start = {
    ...withNegiRamen(['soy', 'negiRamen']),
    debut: ['negiRamen'] as const,
  };
  expect(serveNight(start).state.debut).toEqual([]);
  expect(run({ ...start, stock: newCampaign(SEED).stock }, OPEN)).toMatchObject(
    { phase: 'closing', debut: ['negiRamen'] },
  );
  expect(serveNight({ ...start, menus: ['soy'] }).state.debut).toEqual([
    'negiRamen',
  ]);
});

test('외상을 받으면 간장 라멘이 켜진다', () => {
  const broke = { ...morning(2, 0), owned: ['negiRamen'] as const };
  const state = run({ ...broke, menus: ['negiRamen'] }, { kind: 'takeCredit' });
  expect(prep(state).menus).toEqual(['soy', 'negiRamen']);
});

test('두 메뉴를 파는 밤과 담은 것이 저장했다 읽어도 남는다', () => {
  const reload = (state: GameState) => {
    const loaded = decode(encode(state));
    expect(loaded).toEqual({ kind: 'exact', state });
  };
  let state = run(withNegiRamen(['soy', 'negiRamen']), OPEN);
  for (let step = 0; step < 300; step += 1)
    state = autoCook(reduce(state, tick(100)))[0];
  reload(state);
  reload(run(closed(100_000), PICK));
});

test('1판 저장은 산 것 없이 간장 라멘만 켠 그날 아침으로 읽는다', () => {
  const start = run(prepared(), { kind: 'redoDay' });
  const { morning: saved, now } = JSON.parse(encode(prepared()));
  const { owned, menus, debut, ...old } = saved;
  expect(decode(JSON.stringify({ version: 1, morning: old, now }))).toEqual({
    kind: 'morning',
    state: start,
  });
  expect(decode(JSON.stringify({ version: 2, morning: old, now }))).toEqual({
    kind: 'lost',
  });
  expect(run(newCampaign(SEED), ...READY, { kind: 'redoDay' })).toEqual(start);
});
