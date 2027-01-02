import { expect, test } from 'bun:test';
import { type GameState, reduce } from '../src/sim/game';
import { decode, encode } from '../src/sim/save';
import { morning, night, tick, withPreppedStock } from './helpers';

const idsOf = (state: GameState) => [
  ...night(state).seats.flatMap((seat) => (seat ? [seat.guest.id] : [])),
  ...night(state).line.map((waiting) => waiting.guest.id),
];

test('온 순서가 자리와 줄의 손님에게 남고 저장해도 그대로다', () => {
  const busy = { ...withPreppedStock(morning(9, 0, 400_000)), reputation: 150 };
  let state = reduce(busy, { kind: 'openShop' });
  const ids = night(state).arrivals.map(({ guest }) => guest.id);
  expect(ids).toEqual(ids.map((_, order) => order));
  while (!night(state).line.length) state = reduce(state, tick(100));

  const onFloor = idsOf(state);
  expect(new Set(onFloor).size).toBe(onFloor.length);

  const loaded = decode(encode(state));
  if (loaded.kind !== 'exact') throw new Error(loaded.kind);
  expect(idsOf(loaded.state)).toEqual(onFloor);

  const queued = night(state).line[0]?.guest.id;
  while (night(state).line.some(({ guest }) => guest.id === queued))
    state = reduce(state, tick(100));
  expect(night(state).seats.map((seat) => seat?.guest.id)).toContain(queued);
});
