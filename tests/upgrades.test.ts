import { expect, test } from 'bun:test';
import type { Action, GameState } from '../src/sim/game';
import type { ShopId } from '../src/sim/rules';
import {
  buy,
  delegateCut,
  FULL_POT,
  morning,
  NEGI,
  nextDay,
  prep,
  run,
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
  const bought = picked('fridge', stocked);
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
