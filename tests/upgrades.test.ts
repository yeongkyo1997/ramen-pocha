import { expect, test } from 'bun:test';
import type { Action, GameState } from '../src/sim/game';
import type { ShopId } from '../src/sim/rules';
import { buy, delegateCut, morning, NEGI, nextDay, prep, run } from './helpers';

const OPEN = { kind: 'openShop' } as const;
const pick = (item: ShopId): Action => ({ kind: 'togglePick', item });

/** 둘째 날 마감에서 이 업그레이드를 담은 상태. */
const picked = (item: ShopId, start: GameState = morning(2, 200_000)) =>
  run(start, OPEN, pick(item));

test('큰 도마는 산 다음 날부터 1칸에 두 묶음을 손질하고 맡기기도 같다', () => {
  const cutToday = (state: GameState) =>
    prep(run(state, buy({ negi: 2 }), ...NEGI));
  expect(cutToday(morning(2, 200_000))).toMatchObject({
    slots: 5,
    stock: { negi: 18, cutNegi: 18 },
  });
  const next = cutToday(nextDay(picked('bigBoard')));
  expect(next).toMatchObject({ slots: 5, stock: { negi: 0, cutNegi: 36 } });
  const again = run(next, buy({ negi: 2 }), delegateCut('negi'));
  expect(prep(again)).toMatchObject({
    slots: 4,
    stock: { negi: 0, cutNegi: 72 },
  });
});
