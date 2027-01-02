import { describe, expect, test } from 'bun:test';
import type { Ending } from '../src/sim/debt';
import { REPUTATION } from '../src/sim/rules';
import {
  type Crowd,
  crowdOf,
  endingFrame,
  MOMENT_MS,
} from '../src/stage/ending';

const ENDINGS: readonly Ending[] = ['unpaid', 'paid', 'shop'];
const CROWDS: readonly Crowd[] = ['quiet', 'known', 'famous'];
const LAST = 3 * MOMENT_MS;
const LATER = LAST + 10_000;

const times = (until: number) =>
  Array.from({ length: until / 100 + 1 }, (_, i) => i * 100);

const mostVisitors = (ending: Ending, crowd: Crowd) =>
  Math.max(
    ...times(LATER).map((ms) => endingFrame(ending, crowd, ms).visitors.length),
  );

describe('엔딩 장면', () => {
  test('평판 다섯 단계를 손님 세 묶음으로 나눈다', () => {
    const crowds = [0, 1, 2, 3, 4].map((stage) =>
      crowdOf(stage * REPUTATION.stage),
    );
    expect(crowds).toEqual(['quiet', 'quiet', 'known', 'known', 'famous']);
    expect(crowdOf(REPUTATION.max)).toBe('famous');
  });

  test('못 갚으면 아무도 없거나 한 명이나 세 명이 왔다가 돌아간다', () => {
    expect(CROWDS.map((crowd) => mostVisitors('unpaid', crowd))).toEqual([
      0, 1, 3,
    ]);
    for (const crowd of CROWDS)
      expect(endingFrame('unpaid', crowd, LATER).visitors).toEqual([]);
  });

  test('못 갚은 손님은 빈자리 앞에서 귀를 떨군다', () => {
    const poses = times(LAST).flatMap((ms) =>
      endingFrame('unpaid', 'famous', ms).visitors.map(({ pose }) => pose),
    );
    expect(poses).toContain('dejected');
  });

  test.each<Ending>(['paid', 'shop'])(
    '%s 엔딩에는 손님이 1명, 3명, 8명 남는다',
    (ending) => {
      expect(
        CROWDS.map((crowd) => endingFrame(ending, crowd, LAST).visitors.length),
      ).toEqual([1, 3, 8]);
    },
  );

  test('화면이 가로여도 손님 수는 같다', () => {
    for (const ending of ENDINGS)
      for (const crowd of CROWDS)
        expect(endingFrame(ending, crowd, LAST, 'wide').visitors.length).toBe(
          endingFrame(ending, crowd, LAST, 'tall').visitors.length,
        );
  });

  test('골목 명물에서만 급한 손님과 미식가가 섞인다', () => {
    const animals = (crowd: Crowd) =>
      endingFrame('paid', crowd, LAST).visitors.map(({ animal }) => animal);
    expect(animals('famous')).toContain('rabbit');
    expect(animals('famous')).toContain('fox');
    expect(animals('known')).not.toContain('rabbit');
    expect(animals('known')).not.toContain('fox');
  });

  test('못 갚으면 초롱이 모두 꺼지고 포차 자리는 비어 있다', () => {
    const end = endingFrame('unpaid', 'quiet', LAST);
    expect(end.litShare).toBe(0);
    expect(end.place).toBe('emptyLot');
    expect(end.shutterRaised).toBe(0);
    expect(endingFrame('unpaid', 'quiet', 0)).toMatchObject({
      place: 'pocha',
      litShare: 1,
    });
  });

  test('다 갚으면 어두운 포차에 초롱이 모두 켜진다', () => {
    expect(endingFrame('paid', 'quiet', 0).litShare).toBe(0);
    expect(endingFrame('paid', 'quiet', LAST)).toMatchObject({
      place: 'pocha',
      litShare: 1,
    });
  });

  test('가게를 마련하면 포차가 사라지고 셔터가 열린 가게에 불이 켜진다', () => {
    expect(endingFrame('shop', 'quiet', 0)).toMatchObject({
      place: 'pocha',
      litShare: 1,
      shutterRaised: 0,
    });
    expect(endingFrame('shop', 'quiet', LAST)).toMatchObject({
      place: 'shop',
      litShare: 1,
      shutterRaised: 1,
    });
  });

  test.each(ENDINGS)('%s 엔딩은 따라잡은 장식을 켜고 밝게 끝난다', (ending) => {
    const end = endingFrame(ending, 'quiet', LAST);
    expect(end.showsCaughtUpDecor).toBe(true);
    expect(end.brightness).toBeGreaterThan(0.8);
  });

  test.each(ENDINGS)('%s 엔딩은 포차가 보일 때 장식을 켠다', (ending) => {
    const lit = times(LAST).find(
      (ms) => endingFrame(ending, 'quiet', ms).showsCaughtUpDecor,
    ) as number;
    expect(endingFrame(ending, 'quiet', lit).place).toBe('pocha');
  });
});
