/** 게임의 숫자를 모아 둔 곳. 시간은 실제 ms, 돈은 원이다. */

export const START_MONEY = 30_000;
export const SOY_RAMEN_PRICE = 8_000;

/** 게임 속 1시간이 흐르는 실제 시간. */
export const HOUR_MS = 40_000;
/** 밤 영업이 시작하는 게임 속 시각. */
export const OPENING_HOUR = 18;

export const PATIENCE_MS = 45_000;
export const EATING_MS = 5_000;

/** 18시부터 한 시간씩, 손님이 오는 비율. 20시에서 22시 사이에 몰린다. */
export const ARRIVAL_WEIGHTS: readonly number[] = [1, 2, 4, 4, 2, 1];

/** 첫날은 22:30에, 그 뒤로는 자정에 끝난다. */
export const nightMs = (day: number) => (day === 1 ? 4.5 : 6) * HOUR_MS;

export const guestsPerNight = (day: number) => (day === 1 ? 6 : 8);
