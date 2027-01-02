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
import type { Basket, Bowl, Hold, Kitchen, Noodle, Said } from './kitchen';
import type { Pot } from './pot';
import type { Reviews } from './reputation';
import type { MenuId, Quality, ShopId, Stock, Topping } from './rules';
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

export const SAVE_VERSION = 2;

const stockShape = {
  noodle: number,
  negi: number,
  egg: number,
  bone: number,
  cutNegi: number,
  cutEgg: number,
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

const menu = words<MenuId>({ soy: true, negiRamen: true });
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

const progressShape: { readonly [K in keyof Progress]: Schema<Progress[K]> } = {
  day: number,
  money: number,
  repaid: number,
  credit: number,
  record: object({ bowls: number, best: number }),
  reputation: number,
  rng: number,
  stock,
  pot,
  quality,
  best: object({ negi: nullable(number), egg: nullable(number) }),
  owned: array(shopItem),
  menus: array(menu),
  debut: array(menu),
};
const progress: Schema<Progress> = object(progressShape);

const topping = words<Topping>({ negi: true, egg: true });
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
  type: guestType,
  request,
  pick: number,
});
const guest: Schema<Guest> = object({ type: guestType, request, menu });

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
      tip: object({ best: number, fast: number }),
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
const bowl: Schema<Bowl> = object({
  noodle: nullable(noodle),
  brothMs: number,
  brothQuality: number,
  toppings: object({ negi: number, egg: number }),
  undo: nullable(topping),
});
const basket: Schema<Basket> = nullable(
  object<NonNullable<Basket>>({ droppedAt: number }),
);
const hold: Schema<Hold> = nullable(
  tagged<NonNullable<Hold>, 'kind'>('kind', {
    drain: object({
      kind: words({ drain: true }),
      basket: numbers({ 0: true, 1: true }),
      seat: seatIndex,
      since: number,
    }),
    pour: object({
      kind: words({ pour: true }),
      seat: seatIndex,
      since: number,
    }),
  }),
);
const said: Schema<Said> = nullable(
  object<NonNullable<Said>>({
    part: words({ noodle: true, broth: true }),
    seat: seatIndex,
    at: number,
  }),
);
const kitchen: Schema<Kitchen> = object({
  bowls: tuple(bowl, bowl, bowl),
  baskets: tuple(basket, basket),
  hold,
  selected: nullable(seatIndex),
  said,
});

const sales: Schema<Sales> = object({
  bowls: object({ soy: number, negiRamen: number }),
  extra: number,
  bestTips: number,
  fastTips: number,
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
  reboil: nullable(object({ readyAt: number })),
  soldOut: boolean,
});

const discarded: Schema<Discarded> = object({
  item: words({ noodle: true, cutNegi: true, cutEgg: true, broth: true }),
  amount: number,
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

/** 1판의 아침에는 산 것과 오늘의 메뉴가 없다. 그때는 간장 라멘만 팔았다. */
const upgraded = (version: unknown, morning: unknown) =>
  version === 1 && isRecord(morning)
    ? { owned: [], menus: ['soy'], debut: [], ...morning }
    : morning;

export function decode(text: string): Loaded {
  const saved = parseJson(text);
  if (!isRecord(saved)) return { kind: 'lost' };
  const morning = upgraded(saved.version, saved.morning);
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
