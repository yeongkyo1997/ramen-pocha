export const START_MONEY = 30_000;
export const SOY_RAMEN_PRICE = 8_000;

export const GAME_HOUR_MS = 40_000;
export const OPENING_HOUR = 18;

export const PATIENCE_MS = 45_000;
export const EATING_MS = 5_000;

export const ARRIVAL_WEIGHTS: readonly number[] = [1, 2, 4, 4, 2, 1];

const closingHour = (day: number) => (day === 1 ? 22.5 : 24);
export const nightMs = (day: number) =>
  (closingHour(day) - OPENING_HOUR) * GAME_HOUR_MS;

export const guestsPerNight = (day: number) => (day === 1 ? 6 : 8);
