export const START_MONEY = 30_000;
export const SOY_RAMEN_PRICE = 8_000;

export type Ingredient = 'noodle' | 'negi' | 'egg' | 'bone';
export type Topping = 'negi' | 'egg';

/** 면은 그릇분, 파와 달걀은 개, 뼈는 솥분, 육수는 그릇으로 센다. */
export type Stock = Readonly<
  Record<Ingredient | 'cutNegi' | 'cutEgg' | 'broth', number>
>;

export const PREP_SLOTS = 6;
export const POT_SERVINGS = 10;

export const BUNDLES: Readonly<
  Record<Ingredient, { readonly amount: number; readonly price: number }>
> = {
  noodle: { amount: 5, price: 4_000 },
  negi: { amount: 18, price: 4_000 },
  egg: { amount: 10, price: 5_000 },
  bone: { amount: 1, price: 5_000 },
};

export const CUT: Readonly<Record<Topping, 'cutNegi' | 'cutEgg'>> = {
  negi: 'cutNegi',
  egg: 'cutEgg',
};

export const SOY_RAMEN: Partial<Stock> = {
  noodle: 1,
  cutNegi: 1,
  cutEgg: 1,
  broth: 1,
};

export const GAME_HOUR_MS = 40_000;
export const OPENING_HOUR = 18;

export const PATIENCE_MS = 45_000;
export const EATING_MS = 5_000;

/** 면이 가장 좋은 익힘. 물을 터는 동안에도 아래 비율만큼 더 익는다. */
export const NOODLE_GOOD_MS = [10_000, 13_000] as const;
export const DRAIN_COOK_RATE = 0.25;
/** 이보다 짧게 누르면 면이 냄비로 돌아간다. */
export const DRAIN_MIN_MS = 200;
export const WATER_GOOD_MS = [900, 1_700] as const;
export const BROTH_GOOD_MS = [1_500, 1_700] as const;
/** 여기까지 차면 더 부을 수 없다. */
export const BROTH_MAX_MS = 2_300;

export const ARRIVAL_WEIGHTS: readonly number[] = [1, 2, 4, 4, 2, 1];

const closingHour = (day: number) => (day === 1 ? 22.5 : 24);
export const nightMs = (day: number) =>
  (closingHour(day) - OPENING_HOUR) * GAME_HOUR_MS;

export const guestsPerNight = (day: number) => (day === 1 ? 6 : 8);
