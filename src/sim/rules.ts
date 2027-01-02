export const START_MONEY = 30_000;
export const SOY_RAMEN_PRICE = 8_000;

export type Ingredient = 'noodle' | 'negi' | 'egg' | 'bone';
export type Topping = 'negi' | 'egg';

/** 면은 그릇분, 파와 달걀은 개, 뼈는 솥분으로 센다. */
export type Stock = Readonly<Record<Ingredient | 'cutNegi' | 'cutEgg', number>>;

export const PREP_SLOTS = 6;
export const POT_SERVINGS = 10;
/** 끓인 칸이 1부터 6일 때 뼈의 품질에 곱한다. */
export const SIMMER: readonly number[] = [0.7, 0.8, 0.87, 0.93, 0.97, 1];
export const REBOIL_MS = 40_000;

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
};

export const TOPPINGS: readonly Topping[] = ['negi', 'egg'];

export type CutQuality = Readonly<Record<'cutNegi' | 'cutEgg', number>>;

export const NEGI_SLICES = 14;
export const NEGI_SLICE_WIDTH = 20;
export const THICKNESS_SLACK = 0.12;
export const THICKNESS_LOSS = 150;
export const EGGS_PER_CUT = 3;
export const EGG_TAPS = 3;
export const TORN_SIDE = 38;
export const TORN_MS = 90;
export const TORN_LOSS = 8;
export const QUALITY_LOSS_PER_POINT = 0.3;
export const DELEGATE_LEAST = 70;
export const DELEGATE_SHARE = 0.9;

export const TIP_BEST = 1_500;
export const TIP_FAST = 1_000;
export const EXTRA_PRICE: Readonly<Record<Topping, number>> = {
  negi: 500,
  egg: 1_000,
};

export const INGREDIENT_QUALITY = 75;
export const SKILL_SHARE = 0.6;
export const PART_POINTS = { noodle: 40, broth: 30, topping: 30 } as const;
export const COOK_SHARE_OF_NOODLE = 0.75;
export const GRADE_LEAST = { best: 85, good: 65 } as const;

export const COOK_FADE_MS = { under: 5_000, over: 7_000 } as const;
export const WATER_OVER_FADE_MS = 1_000;
export const WATER_OVER_LOSS = 0.6;
export const BROTH_FADE_MS = 640;
export const WRONG_TOPPING_LOSS = 0.5;

export const GAME_HOUR_MS = 40_000;
export const OPENING_HOUR = 18;

export type GuestType = 'normal' | 'hurry' | 'gourmet';

export const GUESTS: Readonly<
  Record<
    GuestType,
    {
      readonly patienceMs: number;
      readonly firstDay: number;
      readonly bestTipTimes: number;
      readonly fastTipTimes: number;
    }
  >
> = {
  normal: {
    patienceMs: 45_000,
    firstDay: 1,
    bestTipTimes: 1,
    fastTipTimes: 1,
  },
  hurry: { patienceMs: 35_000, firstDay: 2, bestTipTimes: 1, fastTipTimes: 2 },
  gourmet: {
    patienceMs: 60_000,
    firstDay: 4,
    bestTipTimes: 2,
    fastTipTimes: 1,
  },
};
export const HURRY_SHARE = 0.2;
export const GOURMET_SHARE = 0.1;
export const REQUEST_FIRST_DAY = 2;
export const WITHOUT_SHARE = 0.1;
export const EXTRA_SHARE = 0.15;
export const LINE_LENGTH = 2;
export const LINE_MS = 30_000;
export const EATING_MS = 5_000;

export const NOODLE_GOOD_MS = [10_000, 13_000] as const;
export const DRAIN_COOK_RATE = 0.25;
export const DRAIN_MIN_MS = 200;
export const WATER_GOOD_MS = [900, 1_700] as const;
export const BROTH_GOOD_MS = [1_500, 1_700] as const;
export const BROTH_MAX_MS = 2_300;

export const ARRIVAL_WEIGHTS: readonly number[] = [1, 2, 4, 4, 2, 1];

const closingHour = (day: number) => (day === 1 ? 22.5 : 24);
export const nightMs = (day: number) =>
  (closingHour(day) - OPENING_HOUR) * GAME_HOUR_MS;

export const guestsPerNight = (day: number) => (day === 1 ? 6 : 8);
