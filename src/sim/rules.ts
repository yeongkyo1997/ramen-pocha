export const START_MONEY = 30_000;

export type Ingredient = 'noodle' | 'negi' | 'egg' | 'chashu' | 'bone';
export type Topping = 'negi' | 'egg' | 'chashu';

/** 면은 그릇분, 파와 달걀과 차슈는 개, 뼈는 작은 솥의 솥분으로 센다. */
export type Stock = Readonly<
  Record<Ingredient | 'cutNegi' | 'cutEgg' | 'cutChashu', number>
>;

export type Quality = Readonly<Record<keyof Stock, number>>;

export type SupplierId = 'wholesale' | 'market';

export const SUPPLIERS: Readonly<
  Record<
    SupplierId,
    {
      readonly quality: number;
      readonly priceTimes: number;
      readonly slots: 0 | 1;
    }
  >
> = {
  wholesale: { quality: 75, priceTimes: 1, slots: 0 },
  market: { quality: 95, priceTimes: 1.25, slots: 1 },
};

export type Perishable =
  'noodle' | 'cutNegi' | 'cutEgg' | 'cutChashu' | 'broth';

export const NIGHT_LOSS: Readonly<Record<Perishable, number>> = {
  noodle: 25,
  cutNegi: 20,
  cutEgg: 10,
  cutChashu: 10,
  broth: 15,
};
export const DISCARD_BELOW = 40;
export const FRIDGE_LOSS_TIMES = 0.5;
export const FRESHNESS_LEAST = { fresh: 70, okay: 50 } as const;

export const PREP_SLOTS = 6;
export const BIG_BOARD_BUNDLES = 2;
export const POT_SERVINGS = 10;
export const BIG_POT_TIMES = 2;
export const BASKETS = 2;
export const MORE_BASKETS = 3;
export const STOVE_PATIENCE_MS = 10_000;
export const CREDIT_SERVINGS = 6;
/** 끓인 칸이 1부터 6일 때 뼈의 품질에 곱한다. */
export const SIMMER: readonly number[] = [0.7, 0.8, 0.87, 0.93, 0.97, 1];
export const REBOIL_MS = 40_000;

export const BUNDLES: Readonly<
  Record<Ingredient, { readonly amount: number; readonly price: number }>
> = {
  noodle: { amount: 5, price: 4_000 },
  negi: { amount: 18, price: 4_000 },
  egg: { amount: 10, price: 5_000 },
  chashu: { amount: 12, price: 13_000 },
  bone: { amount: 1, price: 5_000 },
};

export const CUT: Readonly<Record<Topping, `cut${Capitalize<Topping>}`>> = {
  negi: 'cutNegi',
  egg: 'cutEgg',
  chashu: 'cutChashu',
};

export const TOPPINGS: readonly Topping[] = ['negi', 'egg', 'chashu'];

export type BrothId = 'soy' | 'pork';
export const BROTHS: readonly BrothId[] = ['soy', 'pork'];

export type MenuId = 'soy' | 'negiRamen' | 'tonkotsu' | 'chashu' | 'moodeum';

export const MENUS: Readonly<
  Record<
    MenuId,
    {
      readonly price: number;
      readonly broth: BrothId;
      readonly toppings: Readonly<Record<Topping, number>>;
      readonly without: Topping | null;
    }
  >
> = {
  soy: {
    price: 8_000,
    broth: 'soy',
    toppings: { negi: 1, egg: 1, chashu: 0 },
    without: 'negi',
  },
  negiRamen: {
    price: 9_500,
    broth: 'soy',
    toppings: { negi: 2, egg: 1, chashu: 0 },
    without: null,
  },
  tonkotsu: {
    price: 11_000,
    broth: 'pork',
    toppings: { negi: 1, egg: 0, chashu: 1 },
    without: 'negi',
  },
  chashu: {
    price: 14_000,
    broth: 'pork',
    toppings: { negi: 1, egg: 0, chashu: 2 },
    without: 'negi',
  },
  moodeum: {
    price: 13_000,
    broth: 'pork',
    toppings: { negi: 1, egg: 1, chashu: 1 },
    without: 'negi',
  },
};
export const MENU_IDS = Object.keys(MENUS) as MenuId[];
export const DEBUT_WEIGHT = 2;

export type ShopId =
  | 'negiRamen'
  | 'tonkotsu'
  | 'chashu'
  | 'moodeum'
  | 'extraBasket'
  | 'bigPot'
  | 'noodleStand'
  | 'bigBoard'
  | 'fridge'
  | 'stove';

export const SHOP: Readonly<Record<ShopId, { readonly price: number }>> = {
  negiRamen: { price: 20_000 },
  tonkotsu: { price: 60_000 },
  chashu: { price: 80_000 },
  moodeum: { price: 60_000 },
  extraBasket: { price: 20_000 },
  bigPot: { price: 30_000 },
  noodleStand: { price: 30_000 },
  bigBoard: { price: 20_000 },
  fridge: { price: 20_000 },
  stove: { price: 50_000 },
};
export const SHOP_IDS = Object.keys(SHOP) as ShopId[];
export const RESERVE_PER_GUEST = 3_000;

export const NEGI_SLICES = 14;
export const NEGI_SLICE_WIDTH = 20;
export const THICKNESS_SLACK = 0.12;
export const THICKNESS_LOSS = 150;
export const EGGS_PER_CUT = 3;
export const EGG_TAPS = 3;
export const TORN_SIDE = 38;
export const TORN_MS = 90;
export const TORN_LOSS = 8;
export const CHASHU_SLICES = 7;
export const CHASHU_SLICE_WIDTH = 38;
/** 점선에서 평균 이만큼 벗어나도 깎지 않고, 넘는 만큼 1마다 점수를 깎는다. */
export const CHASHU_SLACK = 4;
export const CHASHU_LOSS = 6;
export const QUALITY_LOSS_PER_POINT = 0.3;
export const DELEGATE_LEAST = 70;
export const DELEGATE_SHARE = 0.9;

export const TIP_BEST = 1_500;
export const TIP_FAST = 1_000;
export const EXTRA_PRICE: Readonly<Record<Topping, number>> = {
  negi: 500,
  egg: 1_000,
  chashu: 2_000,
};

export const SKILL_SHARE = 0.6;
export const PART_POINTS = { noodle: 40, broth: 30, topping: 30 } as const;
export const COOK_SHARE_OF_NOODLE = 0.75;
export const GRADE_LEAST = { best: 85, good: 65 } as const;

export const COOK_FADE_MS = { under: 5_000, over: 7_000 } as const;
export const WATER_OVER_FADE_MS = 1_000;
export const WATER_OVER_LOSS = 0.6;
export const BROTH_FADE_MS = 640;
export const WRONG_TOPPING_LOSS = 0.5;

export const INSTALLMENTS: readonly {
  readonly day: number;
  readonly amount: number;
  readonly extraGuests: number;
}[] = [
  { day: 4, amount: 100_000, extraGuests: 1 },
  { day: 8, amount: 300_000, extraGuests: 1 },
  { day: 12, amount: 700_000, extraGuests: 0 },
];
export const LAST_DAY = 12;
export const DEPOSIT = 280_000;
export const DEPOSIT_DAY = 8;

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
      readonly reputationTimes: number;
    }
  >
> = {
  normal: {
    patienceMs: 45_000,
    firstDay: 1,
    bestTipTimes: 1,
    fastTipTimes: 1,
    reputationTimes: 1,
  },
  hurry: {
    patienceMs: 35_000,
    firstDay: 2,
    bestTipTimes: 1,
    fastTipTimes: 2,
    reputationTimes: 1,
  },
  gourmet: {
    patienceMs: 60_000,
    firstDay: 4,
    bestTipTimes: 2,
    fastTipTimes: 1,
    reputationTimes: 2,
  },
};
export const HURRY_SHARE = 0.2;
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
export const RACK_HOLD_MS = 20_000;
export const BROTH_GOOD_MS = [1_500, 1_700] as const;
export const BROTH_MAX_MS = 2_300;

export type SpecialDay = 'rain' | 'cold' | 'festival' | 'gourmets' | 'sale';

/** 3일째부터 마지막 날까지에 섞어 넣는다. 남는 날은 평범한 날이다. */
export const SPECIALS: readonly SpecialDay[] = [
  'rain',
  'rain',
  'cold',
  'festival',
  'gourmets',
  'sale',
];
export const FIRST_SPECIAL_DAY = 3;
export const MOST_SPECIAL_IN_ROW = 2;
export const SPECIAL_LIMITS: Readonly<
  Partial<
    Record<SpecialDay, { readonly first?: number; readonly last?: number }>
  >
> = { gourmets: { first: 5 }, sale: { last: 10 } };

export type DayEffects = {
  readonly extraGuests: number;
  readonly patienceMs: number;
  readonly extraFastTipTimes: number;
  readonly hurryShare: number;
  /** null이면 평판 단계의 비율을 쓴다. */
  readonly gourmetShare: number | null;
  readonly brothTip: number;
};

export const ORDINARY_DAY: DayEffects = {
  extraGuests: 0,
  patienceMs: 0,
  extraFastTipTimes: 0,
  hurryShare: HURRY_SHARE,
  gourmetShare: null,
  brothTip: 0,
};

/** 평범한 날과 다른 것만 적는다. */
export const SPECIAL_EFFECTS: Readonly<
  Record<SpecialDay, Partial<DayEffects>>
> = {
  rain: { extraGuests: -2, brothTip: 2_000 },
  cold: { patienceMs: -5_000, extraFastTipTimes: 1 },
  festival: { extraGuests: 4, hurryShare: 0.4 },
  gourmets: { gourmetShare: 0.5 },
  sale: {},
};
/** 국물 팁은 싱싱한 육수에만 붙는다. */
export const BROTH_TIP_LEAST = FRESHNESS_LEAST.fresh;
export const LEAST_GUESTS = 6;
export const SALE_PRICE_TIMES = 0.5;

export const ARRIVAL_WEIGHTS: readonly number[] = [1, 2, 4, 4, 2, 1];

const closingHour = (day: number) => (day === 1 ? 22.5 : 24);
export const nightMs = (day: number) =>
  (closingHour(day) - OPENING_HOUR) * GAME_HOUR_MS;

export const REPUTATION = {
  max: 150,
  stage: 30,
  daily: 30,
  points: { best: 2, good: 1, poor: -2, left: -4 },
} as const;
export const FIRST_NIGHT_GUESTS = 6;
export const REPUTATION_STAGES: readonly {
  readonly guests: number;
  readonly gourmetShare: number;
}[] = [
  { guests: 8, gourmetShare: 0.1 },
  { guests: 10, gourmetShare: 0.15 },
  { guests: 12, gourmetShare: 0.2 },
  { guests: 15, gourmetShare: 0.25 },
  { guests: 17, gourmetShare: 0.3 },
];
