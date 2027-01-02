import { expect, test } from 'bun:test';
import { type GameState, reduce } from '../src/sim/game';
import { decode, encode } from '../src/sim/save';
import { type Cast, nextCast, walkOf } from '../src/stage/cast';
import { gestureOf } from '../src/stage/gesture';
import {
  morning,
  NORMAL,
  night,
  tick,
  waiting,
  withPreppedStock,
} from './helpers';

const visitor = (arrivalIndex: number) => ({
  arrivalIndex,
  type: 'normal' as const,
  request: null,
  pick: 0,
});

const idsOf = (state: GameState) => [
  ...night(state).seats.flatMap((seat) =>
    seat ? [seat.guest.arrivalIndex] : [],
  ),
  ...night(state).line.map((waiting) => waiting.guest.arrivalIndex),
];

test('온 순서가 자리와 줄의 손님에게 남고 저장해도 그대로다', () => {
  const busy = { ...withPreppedStock(morning(9, 0, 400_000)), reputation: 150 };
  let state = reduce(busy, { kind: 'openShop' });
  const ids = night(state).arrivals.map(({ guest }) => guest.arrivalIndex);
  expect(ids).toEqual(ids.map((_, order) => order));
  while (!night(state).line.length) state = reduce(state, tick(100));

  const onFloor = idsOf(state);
  expect(new Set(onFloor).size).toBe(onFloor.length);

  const loaded = decode(encode(state));
  if (loaded.kind !== 'exact') throw new Error(loaded.kind);
  expect(idsOf(loaded.state)).toEqual(onFloor);

  const queued = night(state).line[0]?.guest.arrivalIndex;
  while (night(state).line.some(({ guest }) => guest.arrivalIndex === queued))
    state = reduce(state, tick(100));
  expect(night(state).seats.map((seat) => seat?.guest.arrivalIndex)).toContain(
    queued,
  );
});

test('인내심과 먹는 시간이 얼마 남았는지가 몸짓을 정한다', () => {
  const seat = waiting(45_000);
  expect(gestureOf(seat, 34_999)).toBe('wait');
  expect(gestureOf(seat, 35_000)).toBe('fidget');

  const inLine = { guest: visitor(0), leavesAt: 30_000 };
  expect(gestureOf(inLine, 24_999)).toBe('wait');
  expect(gestureOf(inLine, 25_000)).toBe('peek');

  const eating = {
    kind: 'eating',
    guest: NORMAL,
    leavesAt: 5_000,
    price: 8_000,
    tip: { best: 0, fast: 0, broth: 0 },
    grade: 'poor',
    reason: 'topping',
  } as const;
  expect(gestureOf(eating, 2_999)).toBe('eat');
  expect(gestureOf(eating, 3_000)).toBe('poor');
});

const floor = (
  elapsed: number,
  seats: Parameters<typeof nextCast>[2]['seats'],
  line: Parameters<typeof nextCast>[2]['line'] = [],
) => ({ elapsed, seats, line });
const empty = [null, null, null] as const;
const position = (cast: Cast, elapsed: number) => {
  const actor = cast[0];
  if (!actor) throw new Error('손님이 없음');
  const { x, z } = walkOf(actor, elapsed);
  return [x, z];
};

test('새 손님은 걸어 들어오고, 이어한 밤의 손님은 바로 앉아 있다', () => {
  const seated = [waiting(45_000), null, null] as const;
  const arrived = nextCast(nextCast(null, 1, floor(0, empty)), 1, {
    ...floor(1_000, seated),
  });
  expect(position(arrived, 1_000)).not.toEqual([0.54, 0.8]);
  expect(position(arrived, 5_000)).toEqual([0.54, 0.8]);

  expect(position(nextCast(null, 1, floor(1_000, seated)), 1_000)).toEqual([
    0.54, 0.8,
  ]);
});

test('떠난 까닭에 따라 화내거나 포기하며 걸어 나가고 사라진다', () => {
  const left = (
    before: Parameters<typeof nextCast>[2],
    elapsed: number,
  ): Cast => nextCast(nextCast(null, 1, before), 1, floor(elapsed, empty));
  const seated = floor(0, [waiting(45_000), null, null]);

  const angry = left(seated, 45_000);
  expect(angry.map((actor) => actor.mood)).toEqual(['angry']);
  expect(left(seated, 10_000).map((actor) => actor.mood)).toEqual(['quiet']);
  expect(
    left(
      floor(0, empty, [{ guest: visitor(0), leavesAt: 30_000 }]),
      30_000,
    ).map((actor) => actor.mood),
  ).toEqual(['giveup']);
  expect(nextCast(angry, 1, floor(60_000, empty))).toEqual([]);
});
