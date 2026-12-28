import { expect, test } from 'bun:test';
import { initialState, reduce } from '../src/sim/game';

test('준비, 영업, 마감을 거치면 다음 날 준비로 돌아온다', () => {
  const service = reduce(initialState, { kind: 'openShop' });
  expect(service.phase).toBe('service');
  const closing = reduce(service, { kind: 'closeShop' });
  expect(closing.phase).toBe('closing');
  const nextDay = reduce(closing, { kind: 'startNextDay' });
  expect(nextDay).toMatchObject({ day: 2, phase: 'prep' });
});

test('현재 단계에 맞지 않는 행동은 상태를 바꾸지 않는다', () => {
  expect(reduce(initialState, { kind: 'closeShop' })).toBe(initialState);
  expect(reduce(initialState, { kind: 'startNextDay' })).toBe(initialState);
});
