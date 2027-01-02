import { expect, test } from 'bun:test';
import { newCampaign } from '../src/sim/game';
import { type Backing, createStore, probe } from '../src/store';
import { prepared, SEED } from './helpers';

function shared(): Backing {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

test('나중에 연 탭만 저장하고, 다시 가져오면 최신 저장을 잇는다', () => {
  const storage = shared();
  const first = createStore(storage, 'first');
  first.claim();
  expect(first.save(newCampaign(SEED))).toBe(true);

  const second = createStore(storage, 'second');
  second.claim();
  expect(second.save(prepared())).toBe(true);
  expect(first.owns()).toBe(false);
  expect(first.save(newCampaign(SEED))).toBe(false);
  expect(first.clear()).toBe(false);
  first.seeEnding('shop');
  expect(second.endings()).toEqual([]);

  first.claim();
  expect(first.load()).toEqual({ kind: 'exact', state: prepared() });
  expect(second.save(newCampaign(SEED))).toBe(false);
});

test('캠페인을 지워도 본 엔딩은 남는다', () => {
  const store = createStore(shared(), 'tab');
  store.claim();
  store.save(prepared());
  store.seeEnding('paid');
  store.clear();
  expect(store.load()).toBeNull();
  expect(store.endings()).toEqual(['paid']);
});

test('저장소를 쓸 수 없으면 알 수 있고 게임은 그대로 이어진다', () => {
  const blocked = probe(() => {
    throw new Error('SecurityError');
  });
  expect(blocked).toBeNull();
  const full = probe(() => ({
    ...shared(),
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  }));
  expect(full).toBeNull();

  const store = createStore(blocked, 'tab');
  store.claim();
  expect(store.saves()).toBe(false);
  expect(store.save(prepared())).toBe(true);
  expect(store.load()).toEqual({ kind: 'exact', state: prepared() });
});
