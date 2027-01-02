import { expect, test } from 'bun:test';
import { newCampaign, reduce } from '../src/sim/game';
import { decode, encode } from '../src/sim/save';
import {
  buy,
  CHASHU,
  carve,
  chashuStrokes,
  delegateCut,
  morning,
  nextDay,
  prep,
  run,
  SEED,
  startCut,
} from './helpers';

const stocked = (chashu = 1) => run(newCampaign(SEED), buy({ chashu: chashu }));
const cutting = (chashu = 1) => run(stocked(chashu), startCut('chashu'));

test('차슈는 12개 한 묶음 13,000원이고 시장에서는 1.25배에 좋은 품질이다', () => {
  expect(stocked()).toMatchObject({ money: 17_000, stock: { chashu: 12 } });
  expect(run(newCampaign(SEED), buy({ chashu: 1 }, 'market'))).toMatchObject({
    money: 13_750,
    slots: 5,
    quality: { chashu: 95 },
  });
});

test('점선을 따라 7번 끝까지 그으면 손질한 차슈 12개가 곧은 품질로 남는다', () => {
  const six = run(cutting(), ...chashuStrokes().slice(0, 6));
  expect(prep(six).cutting).not.toBeNull();
  expect(prep(six).said).toMatchObject({ word: 'straight', score: null });
  const done = run(stocked(), ...CHASHU);
  expect(prep(done)).toMatchObject({
    slots: 5,
    cutting: null,
    said: { score: 100 },
    stock: { chashu: 0, cutChashu: 12 },
    quality: { cutChashu: 75 },
    best: { chashu: 100 },
  });
});

test('덩이의 위에서 바닥까지 닿지 않은 획은 아무 일도 하지 않는다', () => {
  const start = cutting();
  expect(reduce(start, carve(322, 0, 250))).toBe(start);
  const late = {
    kind: 'carve',
    path: [
      { x: 322, y: 160 },
      { x: 322, y: 300 },
    ],
  } as const;
  expect(reduce(start, late)).toBe(start);
});

test('삐뚤게 그으면 삐뚤다고 알리고 품질이 깎인다', () => {
  expect(prep(run(cutting(), carve(322, 14))).said?.word).toBe('crooked');
  const done = run(cutting(), ...chashuStrokes(9));
  expect(prep(done)).toMatchObject({
    said: { score: 70 },
    quality: { cutChashu: 66 },
  });
});

test('70점부터 맡길 수 있고 못 미치면 맡길 수 없다', () => {
  const rough = run(cutting(2), ...chashuStrokes(10));
  expect(reduce(rough, delegateCut('chashu'))).toBe(rough);
  const able = run(cutting(2), ...chashuStrokes(9));
  expect(run(able, delegateCut('chashu'))).toMatchObject({
    slots: 4,
    stock: { chashu: 0, cutChashu: 24 },
    said: { score: 63 },
  });
});

test('손질 도중에 저장하면 그은 획이 남는다', () => {
  const half = run(cutting(), ...chashuStrokes().slice(0, 3));
  expect(decode(encode(half))).toEqual({ kind: 'exact', state: half });
});

test('손질한 차슈는 밤마다 시들고 생 차슈는 그대로다', () => {
  const held = {
    ...morning(2, 0),
    stock: { ...morning(2, 0).stock, chashu: 12, cutChashu: 5 },
  };
  const night = run(held, { kind: 'openShop' });
  expect(nextDay(night)).toMatchObject({
    stock: { chashu: 12, cutChashu: 5 },
    quality: { chashu: 75, cutChashu: 65 },
  });
});
