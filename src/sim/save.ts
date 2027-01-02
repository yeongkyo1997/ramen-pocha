import { drawCalendar, specialOn } from './calendar';
import type { Cutting } from './cutting';
import type { Ending } from './debt';
import type { Discarded } from './freshness';
import {
  type Arrival,
  type ClosingPage,
  type CutSaid,
  dayStart,
  type GameState,
  type InLine,
  type Night,
  type Progress,
  type Sales,
  type Seat,
} from './game';
import type { Guest, Request, Visitor } from './guests';
import type {
  Basket,
  Bowl,
  Broth,
  Hold,
  Kitchen,
  Noodle,
  Rack,
  Reboil,
  Said,
} from './kitchen';
import type { Pot, Pots } from './pot';
import type { Reviews } from './reputation';
import {
  type BrothId,
  type MenuId,
  type Quality,
  type ShopId,
  type SpecialDay,
  type Stock,
  SUPPLIERS,
  type Topping,
} from './rules';
import {
  array,
  boolean,
  isRecord,
  nullable,
  number,
  numbers,
  object,
  type Schema,
  tagged,
  tuple,
  words,
} from './schema';

export const SAVE_VERSION = 6;

const stockShape = {
  noodle: number,
  negi: number,
  egg: number,
  chashu: number,
  bone: number,
  cutNegi: number,
  cutEgg: number,
  cutChashu: number,
};
const stock: Schema<Stock> = object(stockShape);
const quality: Schema<Quality> = object(stockShape);

const pot: Schema<Pot> = nullable(
  object<NonNullable<Pot>>({
    servings: number,
    boneQuality: number,
    simmered: number,
    lostOvernight: number,
    lit: boolean,
  }),
);

const pots: Schema<Pots> = object({ soy: pot, pork: pot });
const brothId = words<BrothId>({ soy: true, pork: true });

const menu = words<MenuId>({
  soy: true,
  negiRamen: true,
  tonkotsu: true,
  chashu: true,
  moodeum: true,
});
const shopItem = words<ShopId>({
  negiRamen: true,
  tonkotsu: true,
  chashu: true,
  moodeum: true,
  extraBasket: true,
  bigPot: true,
  noodleStand: true,
  bigBoard: true,
  fridge: true,
  stove: true,
});

const topping = words<Topping>({ negi: true, egg: true, chashu: true });
const specialDay = words<SpecialDay>({
  rain: true,
  cold: true,
  festival: true,
  gourmets: true,
  sale: true,
});

const progressShape: { readonly [K in keyof Progress]: Schema<Progress[K]> } = {
  day: number,
  money: number,
  repaid: number,
  credit: number,
  record: object({ bowls: number, best: number }),
  reputation: number,
  rng: number,
  stock,
  pots,
  quality,
  best: object({
    negi: nullable(number),
    egg: nullable(number),
    chashu: nullable(number),
  }),
  owned: array(shopItem),
  menus: array(menu),
  debut: array(menu),
  calendar: array(nullable(specialDay)),
  sale: nullable(topping),
};
const progress: Schema<Progress> = object(progressShape);

const seatIndex = numbers<0 | 1 | 2>({ 0: true, 1: true, 2: true });

const request: Schema<Request> = nullable(
  tagged<NonNullable<Request>, 'kind'>('kind', {
    without: object({
      kind: words({ without: true }),
      topping: words({ negi: true }),
    }),
    extra: object({ kind: words({ extra: true }), topping }),
  }),
);
const guestType = words({ normal: true, hurry: true, gourmet: true });
const visitor: Schema<Visitor> = object({
  arrivalIndex: number,
  type: guestType,
  request,
  pick: number,
});
const guest: Schema<Guest> = object({
  arrivalIndex: number,
  type: guestType,
  request,
  menu,
});

const cutting: Schema<Cutting> = tagged('ingredient', {
  negi: object({
    ingredient: words({ negi: true }),
    count: number,
    widths: array(number),
  }),
  egg: object({
    ingredient: words({ egg: true }),
    count: number,
    done: number,
    taps: number,
    shell: array(words({ on: true, peeled: true, torn: true })),
    torn: number,
  }),
  chashu: object({
    ingredient: words({ chashu: true }),
    count: number,
    scores: array(number),
  }),
});

const cutSaid: Schema<CutSaid> = nullable(
  object<NonNullable<CutSaid>>({
    word: nullable(
      words({
        perfect: true,
        thick: true,
        thin: true,
        tap: true,
        peeled: true,
        torn: true,
        straight: true,
        crooked: true,
      }),
    ),
    score: nullable(number),
  }),
);

const seat: Schema<Seat> = nullable(
  tagged<NonNullable<Seat>, 'kind'>('kind', {
    waiting: object({
      kind: words({ waiting: true }),
      guest,
      leavesAt: number,
      patience: number,
    }),
    eating: object({
      kind: words({ eating: true }),
      guest,
      leavesAt: number,
      price: number,
      tip: object({ best: number, fast: number, broth: number }),
      grade: words({ poor: true, good: true, best: true }),
      reason: nullable(
        words({
          noodleUnder: true,
          noodleOver: true,
          waterUnder: true,
          waterOver: true,
          brothUnder: true,
          brothOver: true,
          topping: true,
        }),
      ),
    }),
  }),
);

const noodle: Schema<Noodle> = object({ boiledMs: number, drainMs: number });
const broth: Schema<Broth> = object({
  kind: brothId,
  ms: number,
  quality: number,
});
const bowl: Schema<Bowl> = object({
  noodle: nullable(noodle),
  broth: nullable(broth),
  toppings: object({ negi: number, egg: number, chashu: number }),
  undo: nullable(topping),
});
const basket: Schema<Basket> = nullable(
  object<NonNullable<Basket>>({ droppedAt: number }),
);
const rack: Schema<Rack> = nullable(
  object<NonNullable<Rack>>({ noodle, hungAt: number }),
);
const hold: Schema<Hold> = nullable(
  tagged<NonNullable<Hold>, 'kind'>('kind', {
    drain: object({
      kind: words({ drain: true }),
      basket: numbers({ 0: true, 1: true, 2: true }),
      seat: seatIndex,
      since: number,
    }),
    pour: object({
      kind: words({ pour: true }),
      broth: brothId,
      seat: seatIndex,
      since: number,
    }),
  }),
);
const said: Schema<Said> = nullable(
  object<NonNullable<Said>>({
    part: words({ noodle: true, broth: true, rack: true }),
    seat: seatIndex,
    at: number,
  }),
);
const kitchen: Schema<Kitchen> = object({
  bowls: tuple(bowl, bowl, bowl),
  baskets: tuple(basket, basket, basket),
  rack,
  hold,
  selected: nullable(seatIndex),
  said,
});

const sales: Schema<Sales> = object({
  bowls: object({
    soy: number,
    negiRamen: number,
    tonkotsu: number,
    chashu: number,
    moodeum: number,
  }),
  extra: number,
  bestTips: number,
  fastTips: number,
  brothTips: number,
});
const review = object({ people: number, points: number });
const reviews: Schema<Reviews> = object({
  best: review,
  good: review,
  poor: review,
  left: review,
});

const arrival: Schema<Arrival> = object({ at: number, guest: visitor });
const inLine: Schema<InLine> = object({ guest: visitor, leavesAt: number });

const reboil: Schema<Reboil> = nullable(
  object<NonNullable<Reboil>>({ readyAt: number }),
);
const night: Schema<Night> = object({
  elapsed: number,
  arrivals: array(arrival),
  line: array(inLine),
  seats: tuple(seat, seat, seat),
  lastCall: boolean,
  paused: boolean,
  sales,
  reviews,
  missed: number,
  kitchen,
  reboils: object({ soy: reboil, pork: reboil }),
  soldOut: boolean,
});

const discarded: Schema<Discarded> = tagged('item', {
  noodle: object({ item: words({ noodle: true }), amount: number }),
  cutNegi: object({ item: words({ cutNegi: true }), amount: number }),
  cutEgg: object({ item: words({ cutEgg: true }), amount: number }),
  cutChashu: object({ item: words({ cutChashu: true }), amount: number }),
  broth: object({
    item: words({ broth: true }),
    broth: brothId,
    amount: number,
  }),
});
const payment = nullable(object({ due: number, paid: number }));

type Now = GameState extends infer S
  ? S extends GameState
    ? Omit<S, 'morning'>
    : never
  : never;

const now: Schema<Now> = tagged('phase', {
  prep: object({
    ...progressShape,
    phase: words({ prep: true }),
    slots: number,
    cutting: nullable(cutting),
    said: cutSaid,
  }),
  service: object({
    ...progressShape,
    phase: words({ service: true }),
    night,
  }),
  closing: object({
    ...progressShape,
    phase: words({ closing: true }),
    page: words<ClosingPage>({
      money: true,
      reputation: true,
      tomorrow: true,
    }),
    reputationBefore: number,
    picked: array(shopItem),
    discarded: array(discarded),
    payment,
    creditPayment: payment,
    sales,
    reviews,
    missed: number,
    soldOut: boolean,
  }),
  ending: object({ ...progressShape, phase: words({ ending: true }) }),
});

export type Loaded =
  | { readonly kind: 'exact' | 'morning'; readonly state: GameState }
  | { readonly kind: 'lost' };

export function encode({ morning, ...rest }: GameState): string {
  return JSON.stringify({ version: SAVE_VERSION, morning, now: rest });
}

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

function withCalendar(morning: unknown) {
  if (!isRecord(morning)) return morning;
  const { rng, day } = morning;
  if (typeof rng !== 'number' || typeof day !== 'number') return morning;
  const calendar = drawCalendar(rng);
  const sale = specialOn({ calendar, day }) === 'sale' ? 'negi' : null;
  return { calendar, sale, ...morning };
}

function upgradeMorning(version: unknown, morning: unknown) {
  if (version === 1 || version === 2)
    return withCalendar(upgradeFrom1Or2(version, morning));
  return version === 3 || version === 4 ? withCalendar(morning) : morning;
}

function upgradeFrom1Or2(version: 1 | 2, morning: unknown) {
  if (!isRecord(morning)) return morning;
  const { stock, quality, best } = morning;
  if (!isRecord(stock) || !isRecord(quality) || !isRecord(best)) return morning;
  const bought = SUPPLIERS.wholesale.quality;
  return {
    ...(version === 1 ? { owned: [], menus: ['soy'], debut: [] } : {}),
    pots: { soy: morning.pot, pork: null },
    ...morning,
    stock: { chashu: 0, cutChashu: 0, ...stock },
    quality: { chashu: bought, cutChashu: bought, ...quality },
    best: { chashu: null, ...best },
  };
}

export function decode(text: string): Loaded {
  const saved = parseJson(text);
  if (!isRecord(saved)) return { kind: 'lost' };
  const morning = upgradeMorning(saved.version, saved.morning);
  if (!progress.is(morning)) return { kind: 'lost' };
  const start = dayStart(morning);
  return saved.version === SAVE_VERSION && now.is(saved.now)
    ? { kind: 'exact', state: { ...saved.now, morning: start.morning } }
    : { kind: 'morning', state: start };
}

const ending: Schema<Ending> = words({ unpaid: true, paid: true, shop: true });

export const encodeEndings = (endings: readonly Ending[]) =>
  JSON.stringify([...new Set(endings)]);

export function decodeEndings(text: string): readonly Ending[] {
  const saved = parseJson(text);
  return Array.isArray(saved) ? [...new Set(saved.filter(ending.is))] : [];
}

export type SoundSettings = {
  readonly music: boolean;
  readonly sfx: boolean;
};

const soundSettings: Schema<SoundSettings> = object({
  music: boolean,
  sfx: boolean,
});

export const encodeSound = (settings: SoundSettings) =>
  JSON.stringify(settings);

export function decodeSound(text: string): SoundSettings {
  const saved = parseJson(text);
  return soundSettings.is(saved) ? saved : { music: true, sfx: true };
}
