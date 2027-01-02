import { expect, test } from 'bun:test';
import type { Calendar } from '../src/sim/calendar';
import type { GameState } from '../src/sim/game';
import type { SpecialDay } from '../src/sim/rules';
import { underRoof, weatherOf } from '../src/stage/weather';
import { morning, ORDINARY, run, withPreppedStock } from './helpers';

const dayOf = (special: SpecialDay): GameState => {
  const calendar: Calendar = ORDINARY.map((_, index) =>
    index === 4 ? special : null,
  );
  return { ...morning(5, 1_000_000), calendar };
};

const opened = (special: SpecialDay) =>
  run(withPreppedStock(dayOf(special)), { kind: 'openShop' });

test('특별한 날의 날씨는 낮 준비부터 마감 정산까지 이어진다', () => {
  const days = [
    ['rain', 'rain'],
    ['cold', 'snow'],
    ['festival', 'festival'],
    ['gourmets', 'clear'],
    ['sale', 'clear'],
  ] as const;
  for (const [special, weather] of days) {
    const closed = run(opened(special), { kind: 'stopSeating' });
    expect(closed.phase).toBe('closing');
    expect([dayOf(special), opened(special), closed].map(weatherOf)).toEqual([
      weather,
      weather,
      weather,
    ]);
  }
});

test('평범한 날, 시작 화면, 엔딩은 맑다', () => {
  expect(weatherOf(morning(5, 0))).toBe('clear');
  expect(weatherOf(undefined)).toBe('clear');
  expect(weatherOf({ ...dayOf('rain'), phase: 'ending' } as GameState)).toBe(
    'clear',
  );
});

test('비와 눈은 포차 안쪽에 닿지 않고 골목에는 내린다', () => {
  const inside = [
    [0, 0],
    [1, -0.8],
    [-1, 0.9],
  ] as const;
  const outside = [
    [1.2, 0],
    [-1.2, 0.5],
    [0, -1],
    [0, 1],
  ] as const;
  expect(inside.filter(([x, z]) => !underRoof(x, z))).toEqual([]);
  expect(outside.filter(([x, z]) => underRoof(x, z))).toEqual([]);
});
