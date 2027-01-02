import { expect, test } from 'bun:test';
import { earnedDecor } from '../src/sim/debt';
import { dayStart, type GameState, reduce } from '../src/sim/game';
import { morning, run, withPreppedStock } from './helpers';

const start = (day: number, money: number, repaid: number) =>
  dayStart(morning(day, money, repaid));
const close = (state: GameState) =>
  run(withPreppedStock(state), { kind: 'openShop' }, { kind: 'stopSeating' });

test('몫을 갚을 때마다 장식이 한 단계씩 늘고, 밀렸다가 따라잡아도 얻는다', () => {
  expect(earnedDecor(close(start(4, 100_000, 0)))).toBe(1);
  expect(earnedDecor(close(start(4, 99_999, 0)))).toBe(0);
  expect(earnedDecor(close(start(8, 300_000, 100_000)))).toBe(2);
  expect(earnedDecor(close(start(8, 400_000, 0)))).toBe(2);
  expect(earnedDecor(close(start(8, 40_000, 60_000)))).toBe(1);
});

test('장식은 다음 날에도 남는다', () => {
  const next = reduce(close(start(8, 400_000, 0)), { kind: 'startNextDay' });
  expect(next).toMatchObject({ phase: 'prep', day: 9 });
  expect(earnedDecor(next)).toBe(2);
});

test('마지막 날에 따라잡으면 정산과 엔딩의 장식은 아침 그대로다', () => {
  const last = close(start(12, 1_100_000, 0));
  expect(last).toMatchObject({ phase: 'closing', repaid: 1_100_000 });
  expect(earnedDecor(last)).toBe(0);
  expect(earnedDecor(reduce(last, { kind: 'finish' }))).toBe(0);
  expect(earnedDecor(close(start(12, 1_000_000, 100_000)))).toBe(1);
});
