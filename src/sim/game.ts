import { type Calendar, drawCalendar, effectsOn, specialOn } from './calendar';
import {
  type Cutting,
  type CutWord,
  carve,
  newCutting,
  type Point,
  peelEgg,
  type Stroke,
  slice,
  tapEgg,
} from './cutting';
import { dueOn } from './debt';
import { type Discarded, mixedQuality, passNight } from './freshness';
import { type Graded, gradeBowl } from './grade';
import {
  chooseMenu,
  drawGuest,
  type Guest,
  orderOf,
  priceOf,
  seatedGuest,
  type Tip,
  type Toppings,
  tipOf,
  tipSum,
  type Visitor,
} from './guests';
import {
  addTopping,
  type BasketIndex,
  bowlReady,
  canStillFill,
  EMPTY_KITCHEN,
  emptyBowl,
  type Kitchen,
  pressBasket,
  pressPot,
  pressRack,
  type Reboils,
  releaseBasket,
  releaseOnPause,
  releasePot,
  removeTopping,
  type Station,
  selectBowl,
  servingsLeft,
  wrongBroth,
} from './kitchen';
import { toppingsOf } from './menu';
import { mapPots, NO_POTS, newPot, type Pots, simmerPots } from './pot';
import {
  guestsPerNight,
  NO_REVIEWS,
  type Reviews,
  reputationAfter,
  review,
} from './reputation';
import { nextRandom } from './rng';
import { withoutFloatError } from './round';
import {
  ARRIVAL_WEIGHTS,
  BROTHS,
  type BrothId,
  BUNDLES,
  CUT,
  DELEGATE_LEAST,
  DELEGATE_SHARE,
  EATING_MS,
  GAME_HOUR_MS,
  GUESTS,
  LAST_DAY,
  LINE_LENGTH,
  LINE_MS,
  MENU_IDS,
  MENUS,
  type MenuId,
  nightMs,
  PREP_SLOTS,
  QUALITY_LOSS_PER_POINT,
  type Quality,
  type ShopId,
  START_MONEY,
  type Stock,
  SUPPLIERS,
  type SupplierId,
  type Topping,
} from './rules';
import {
  brothsOf,
  costOf,
  gearOf,
  inShopOrder,
  ownedMenus,
  recipesIn,
  shortfallOf,
} from './shop';
import {
  creditOrder,
  cutCount,
  EMPTY_STOCK,
  INGREDIENTS,
  type Order,
  orderCost,
  sellable,
} from './stock';

export type SeatIndex = 0 | 1 | 2;

export type Seat =
  | {
      readonly kind: 'waiting';
      readonly guest: Guest;
      readonly leavesAt: number;
      readonly patience: number;
    }
  | ({
      readonly kind: 'eating';
      readonly guest: Guest;
      readonly leavesAt: number;
      readonly price: number;
      readonly tip: Tip;
    } & Graded)
  | null;

export type Seats = readonly [Seat, Seat, Seat];

export type Arrival = { readonly at: number; readonly guest: Visitor };
export type InLine = { readonly guest: Visitor; readonly leavesAt: number };

export type Sales = {
  readonly bowls: Readonly<Record<MenuId, number>>;
  readonly extra: number;
  readonly bestTips: number;
  readonly fastTips: number;
  readonly brothTips: number;
};

export const NO_SALES: Sales = {
  bowls: Object.fromEntries(MENU_IDS.map((menu) => [menu, 0])) as Record<
    MenuId,
    number
  >,
  extra: 0,
  bestTips: 0,
  fastTips: 0,
  brothTips: 0,
};

export const bowlTotal = ({ bowls }: Sales) =>
  MENU_IDS.reduce((sum, menu) => sum + bowls[menu], 0);
export const ramenTotal = ({ bowls, extra }: Sales) =>
  MENU_IDS.reduce((sum, menu) => sum + bowls[menu] * MENUS[menu].price, extra);
export const tipTotal = ({ bestTips, fastTips, brothTips }: Sales) =>
  bestTips + fastTips + brothTips;

export type Night = {
  readonly elapsed: number;
  readonly arrivals: readonly Arrival[];
  readonly line: readonly InLine[];
  readonly seats: Seats;
  readonly lastCall: boolean;
  readonly paused: boolean;
  readonly sales: Sales;
  readonly reviews: Reviews;
  readonly missed: number;
  readonly kitchen: Kitchen;
  readonly reboils: Reboils;
  readonly soldOut: boolean;
};

type Report = Pick<Night, 'sales' | 'reviews' | 'missed' | 'soldOut'>;

export type ClosingPage = 'money' | 'reputation' | 'tomorrow';

export type Progress = {
  readonly day: number;
  readonly money: number;
  readonly repaid: number;
  readonly credit: number;
  readonly record: { readonly bowls: number; readonly best: number };
  readonly reputation: number;
  readonly rng: number;
  readonly stock: Stock;
  readonly pots: Pots;
  readonly quality: Quality;
  readonly best: Readonly<Record<Topping, number | null>>;
  readonly owned: readonly ShopId[];
  readonly menus: readonly MenuId[];
  readonly debut: readonly MenuId[];
  readonly calendar: Calendar;
  /** 반값인 토핑. 마감 정산부터는 내일 것이다. */
  readonly sale: Topping | null;
};

type Campaign = Progress & { readonly morning: Progress };

export type CutSaid = {
  readonly word: CutWord | null;
  readonly score: number | null;
} | null;

export type GameState = Campaign &
  (
    | {
        readonly phase: 'prep';
        readonly slots: number;
        readonly cutting: Cutting | null;
        readonly said: CutSaid;
      }
    | { readonly phase: 'service'; readonly night: Night }
    | ({
        readonly phase: 'closing';
        readonly page: ClosingPage;
        readonly reputationBefore: number;
        readonly picked: readonly ShopId[];
        readonly discarded: readonly Discarded[];
        readonly payment: {
          readonly due: number;
          readonly paid: number;
        } | null;
        readonly creditPayment: {
          readonly due: number;
          readonly paid: number;
        } | null;
      } & Report)
    | { readonly phase: 'ending' }
  );

export type Phase = GameState['phase'];
type Prep = Extract<GameState, { phase: 'prep' }>;
type Service = Extract<GameState, { phase: 'service' }>;
type Closing = Extract<GameState, { phase: 'closing' }>;

export type Action =
  | {
      readonly kind: 'buy';
      readonly from: SupplierId;
      readonly order: Order;
    }
  | { readonly kind: 'takeCredit' }
  | { readonly kind: 'toggleMenu'; readonly menu: MenuId }
  | { readonly kind: 'togglePick'; readonly item: ShopId }
  | { readonly kind: 'startCut'; readonly ingredient: Topping }
  | { readonly kind: 'delegateCut'; readonly ingredient: Topping }
  | { readonly kind: 'slice'; readonly from: Point; readonly to: Point }
  | { readonly kind: 'carve'; readonly path: readonly Point[] }
  | { readonly kind: 'tapEgg'; readonly at: Point }
  | {
      readonly kind: 'peelEgg';
      readonly from: Point;
      readonly to: Point;
      readonly ms: number;
    }
  | { readonly kind: 'boilBroth'; readonly broth: BrothId }
  | { readonly kind: 'openShop' }
  | { readonly kind: 'tick'; readonly ms: number }
  | { readonly kind: 'pressBasket'; readonly basket: BasketIndex }
  | { readonly kind: 'releaseBasket'; readonly basket: BasketIndex }
  | { readonly kind: 'pressRack' }
  | { readonly kind: 'pressPot'; readonly broth: BrothId }
  | { readonly kind: 'releasePot' }
  | { readonly kind: 'selectBowl'; readonly seat: SeatIndex }
  | { readonly kind: 'emptyBowl'; readonly seat: SeatIndex }
  | { readonly kind: 'addTopping'; readonly topping: Topping }
  | { readonly kind: 'removeTopping' }
  | { readonly kind: 'serve'; readonly seat: SeatIndex }
  | { readonly kind: 'stopSeating' }
  | { readonly kind: 'pause' }
  | { readonly kind: 'resume' }
  | { readonly kind: 'turnPage'; readonly page: ClosingPage }
  | { readonly kind: 'startNextDay' }
  | { readonly kind: 'redoDay' }
  | { readonly kind: 'finish' };

const STARTING_QUALITY: Quality = {
  noodle: SUPPLIERS.wholesale.quality,
  negi: SUPPLIERS.wholesale.quality,
  egg: SUPPLIERS.wholesale.quality,
  chashu: SUPPLIERS.wholesale.quality,
  bone: SUPPLIERS.wholesale.quality,
  cutNegi: SUPPLIERS.wholesale.quality,
  cutEgg: SUPPLIERS.wholesale.quality,
  cutChashu: SUPPLIERS.wholesale.quality,
};

const progressOf = ({
  day,
  money,
  repaid,
  credit,
  record,
  reputation,
  rng,
  stock,
  pots,
  quality,
  best,
  owned,
  menus,
  debut,
  calendar,
  sale,
}: Progress): Progress => ({
  day,
  money,
  repaid,
  credit,
  record,
  reputation,
  rng,
  stock,
  pots,
  quality,
  best,
  owned,
  menus,
  debut,
  calendar,
  sale,
});

const campaignOf = (campaign: Campaign): Campaign => ({
  ...progressOf(campaign),
  morning: campaign.morning,
});

export const dayStart = (morning: Progress): GameState => ({
  ...progressOf(morning),
  morning: progressOf(morning),
  phase: 'prep',
  slots: PREP_SLOTS,
  cutting: null,
  said: null,
});

export const newCampaign = (seed: number): GameState =>
  dayStart({
    day: 1,
    money: START_MONEY,
    repaid: 0,
    credit: 0,
    record: { bowls: 0, best: 0 },
    reputation: 0,
    rng: seed >>> 0,
    stock: EMPTY_STOCK,
    pots: NO_POTS,
    quality: STARTING_QUALITY,
    best: { negi: null, egg: null, chashu: null },
    owned: [],
    menus: ['soy'],
    debut: [],
    calendar: drawCalendar(seed >>> 0),
    sale: null,
  });

const isIdle = (state: GameState): state is Prep =>
  state.phase === 'prep' && !state.cutting;

/** 현재 상태에서 할 수 없는 행동이면 같은 state 객체를 그대로 돌려준다. */
export function reduce(state: GameState, action: Action): GameState {
  switch (action.kind) {
    case 'buy':
      return isIdle(state) ? buy(state, action.from, action.order) : state;
    case 'takeCredit':
      return isIdle(state) ? takeCredit(state) : state;
    case 'toggleMenu':
      return isIdle(state) ? toggleMenu(state, action.menu) : state;
    case 'togglePick':
      return state.phase === 'closing' && state.day < LAST_DAY
        ? togglePick(state, action.item)
        : state;
    case 'startCut':
      return isIdle(state) ? startCut(state, action.ingredient) : state;
    case 'delegateCut':
      return isIdle(state) ? delegateCut(state, action.ingredient) : state;
    case 'slice':
      return state.phase === 'prep' && state.cutting?.ingredient === 'negi'
        ? stroke(state, slice(state.cutting, action.from, action.to))
        : state;
    case 'carve':
      return state.phase === 'prep' && state.cutting?.ingredient === 'chashu'
        ? stroke(state, carve(state.cutting, action.path))
        : state;
    case 'tapEgg':
      return state.phase === 'prep' && state.cutting?.ingredient === 'egg'
        ? stroke(state, tapEgg(state.cutting, action.at))
        : state;
    case 'peelEgg':
      return state.phase === 'prep' && state.cutting?.ingredient === 'egg'
        ? stroke(
            state,
            peelEgg(state.cutting, action.from, action.to, action.ms),
          )
        : state;
    case 'boilBroth':
      return isIdle(state) ? boilBroth(state, action.broth) : state;
    case 'openShop':
      return isIdle(state) ? openShop(state) : state;
    case 'tick':
      return isRunning(state) && Number.isInteger(action.ms) && action.ms > 0
        ? tick(state, action.ms)
        : state;
    case 'pressBasket':
      return isRunning(state)
        ? cookAndSettle(state, (at, now) => pressBasket(at, action.basket, now))
        : state;
    case 'releaseBasket':
      return isRunning(state)
        ? cookAndSettle(state, (at, now) =>
            releaseBasket(at, action.basket, now),
          )
        : state;
    case 'pressRack':
      return isRunning(state) ? cookAndSettle(state, pressRack) : state;
    case 'pressPot':
      return isRunning(state) && brothsOf(state.owned).includes(action.broth)
        ? cookAndSettle(state, (at, now) => pressPot(at, action.broth, now))
        : state;
    case 'releasePot':
      return isRunning(state) ? cookAndSettle(state, releasePot) : state;
    case 'selectBowl':
      return isRunning(state)
        ? cookAndSettle(state, (at) => selectBowl(at, action.seat))
        : state;
    case 'emptyBowl':
      return isRunning(state)
        ? cookAndSettle(state, (at) => emptyBowl(at, action.seat))
        : state;
    case 'addTopping':
      return isRunning(state)
        ? cookAndSettle(state, (at) => addTopping(at, action.topping))
        : state;
    case 'removeTopping':
      return isRunning(state) ? cookAndSettle(state, removeTopping) : state;
    case 'serve':
      return isRunning(state) ? serve(state, action.seat) : state;
    case 'stopSeating':
      return isRunning(state) && !state.night.lastCall
        ? closeIfEmpty(state, lastCall(state.night))
        : state;
    case 'pause':
      return isRunning(state) ? pause(state) : state;
    case 'resume':
      return state.phase === 'service' && state.night.paused
        ? { ...state, night: { ...state.night, paused: false } }
        : state;
    case 'turnPage':
      return state.phase === 'closing' &&
        state.page !== action.page &&
        !(state.day === LAST_DAY && action.page === 'tomorrow')
        ? { ...state, page: action.page }
        : state;
    case 'startNextDay':
      return state.phase === 'closing' && state.day < LAST_DAY
        ? startNextDay(state)
        : state;
    case 'redoDay':
      return canRedoDay(state) ? dayStart(state.morning) : state;
    case 'finish':
      return state.phase === 'closing' && state.day === LAST_DAY
        ? { ...campaignOf(state), phase: 'ending' }
        : state;
    default: {
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}

const canRedoDay = (state: GameState) =>
  isIdle(state) ||
  (state.phase === 'service' && state.night.paused) ||
  state.phase === 'closing';

export const isRunning = (state: GameState): state is Service =>
  state.phase === 'service' && !state.night.paused;

function buy(state: Prep, from: SupplierId, order: Order): GameState {
  const supplier = SUPPLIERS[from];
  const counts = Object.values(order);
  const cost = orderCost(order, from, state.sale);
  if (
    !counts.every((count) => Number.isInteger(count) && count >= 0) ||
    cost === 0 ||
    cost > state.money ||
    supplier.slots > state.slots
  )
    return state;
  return {
    ...state,
    ...delivered(state, order, from),
    money: state.money - cost,
    slots: state.slots - supplier.slots,
    pots: simmerPots(state.pots, supplier.slots),
  };
}

const withMenus = (menus: readonly MenuId[], added: readonly MenuId[]) =>
  MENU_IDS.filter((menu) => menus.includes(menu) || added.includes(menu));

function toggleMenu(state: Prep, menu: MenuId): Prep {
  const { owned, menus } = state;
  if (!ownedMenus(owned).includes(menu)) return state;
  if (!menus.includes(menu))
    return { ...state, menus: withMenus(menus, [menu]) };
  return menus.length === 1
    ? state
    : { ...state, menus: menus.filter((other) => other !== menu) };
}

function togglePick(state: Closing, item: ShopId): Closing {
  const { picked, owned } = state;
  if (picked.includes(item))
    return { ...state, picked: picked.filter((other) => other !== item) };
  if (owned.includes(item) || shortfallOf(state, item) > 0) return state;
  return { ...state, picked: inShopOrder([...picked, item]) };
}

function startNextDay(state: Closing): GameState {
  const { picked, owned, menus, debut, money, pots, day } = state;
  const bought = recipesIn(picked);
  return dayStart({
    ...progressOf(state),
    money: money - costOf(picked),
    owned: inShopOrder([...owned, ...picked]),
    menus: withMenus(menus, bought),
    debut: withMenus(debut, bought),
    pots: mapPots(pots, (pot) => pot && { ...pot, lit: false }),
    day: day + 1,
  });
}

function takeCredit(state: Prep): Prep {
  const order = creditOrder(state);
  if (!order) return state;
  return {
    ...state,
    ...delivered(state, order, 'wholesale'),
    menus: withMenus(state.menus, ['soy']),
    credit: state.credit + orderCost(order, 'wholesale', state.sale),
  };
}

function delivered(
  state: Prep,
  order: Order,
  from: SupplierId,
): Pick<Progress, 'stock' | 'quality'> {
  const stock = { ...state.stock };
  const quality = { ...state.quality };
  for (const item of INGREDIENTS) {
    const amount = order[item] * BUNDLES[item].amount;
    quality[item] = mixedQuality(
      { amount: stock[item], quality: quality[item] },
      { amount, quality: SUPPLIERS[from].quality },
    );
    stock[item] += amount;
  }
  return { stock, quality };
}

function startCut(state: Prep, ingredient: Topping): Prep {
  const { slots, stock, pots } = state;
  const count = cutCount(state, ingredient);
  if (slots === 0 || count === 0) return state;
  return {
    ...state,
    slots: slots - 1,
    pots: simmerPots(pots, 1),
    stock: { ...stock, [ingredient]: stock[ingredient] - count },
    cutting: newCutting(ingredient, count),
    said: null,
  };
}

function finishCut(
  state: Prep,
  { ingredient, count }: Cutting,
  score: number,
): Prep {
  const { stock, quality } = state;
  const done = CUT[ingredient];
  const made = withoutFloatError(
    quality[ingredient] - QUALITY_LOSS_PER_POINT * (100 - score),
  );
  return {
    ...state,
    stock: { ...stock, [done]: stock[done] + count },
    quality: {
      ...quality,
      [done]: mixedQuality(
        { amount: stock[done], quality: quality[done] },
        { amount: count, quality: made },
      ),
    },
    cutting: null,
  };
}

function stroke(state: Prep, made: Stroke | null): Prep {
  if (!made) return state;
  const { cutting, word, score } = made;
  const said = { word, score };
  if (score === null) return { ...state, cutting, said };
  const { ingredient } = cutting;
  return {
    ...finishCut(state, cutting, score),
    best: {
      ...state.best,
      [ingredient]: Math.max(state.best[ingredient] ?? 0, score),
    },
    said,
  };
}

function delegateCut(state: Prep, ingredient: Topping): GameState {
  const best = state.best[ingredient];
  if (best === null || best < DELEGATE_LEAST) return state;
  const started = startCut(state, ingredient);
  if (!started.cutting) return state;
  const score = best * DELEGATE_SHARE;
  return {
    ...finishCut(started, started.cutting, score),
    said: { word: null, score },
  };
}

function boilBroth(state: Prep, broth: BrothId): GameState {
  const { slots, stock, pots, owned } = state;
  const gear = gearOf(owned);
  if (
    slots === 0 ||
    stock.bone < gear.potBones ||
    !brothsOf(owned).includes(broth)
  )
    return state;
  return {
    ...state,
    slots: slots - 1,
    stock: { ...stock, bone: stock.bone - gear.potBones },
    pots: {
      ...simmerPots(pots, 1),
      [broth]: newPot(true, state.quality.bone, gear),
    },
  };
}

function openShop(state: Prep): GameState {
  const { rng, slots } = state;
  const pots = simmerPots(state.pots, slots);
  if (sellable({ ...state, pots }) === 0)
    return closing(
      { ...campaignOf(state), pots },
      { sales: NO_SALES, reviews: NO_REVIEWS, missed: 0, soldOut: true },
    );
  const [arrivals, next] = drawArrivals(state, rng);
  return {
    ...campaignOf(state),
    pots,
    rng: next,
    phase: 'service',
    night: {
      elapsed: 0,
      arrivals,
      line: [],
      seats: [null, null, null],
      lastCall: false,
      paused: false,
      sales: NO_SALES,
      reviews: NO_REVIEWS,
      missed: 0,
      kitchen: EMPTY_KITCHEN,
      reboils: { soy: null, pork: null },
      soldOut: false,
    },
  };
}

function drawArrivals(campaign: Campaign, rng: number): [Arrival[], number] {
  const { day } = campaign;
  const end = nightMs(day);
  const hours = ARRIVAL_WEIGHTS.map((weight, hour) => {
    const start = hour * GAME_HOUR_MS;
    const length = Math.max(0, Math.min(GAME_HOUR_MS, end - start));
    return { start, length, weight: (weight * length) / GAME_HOUR_MS };
  });
  const total = hours.reduce((sum, hour) => sum + hour.weight, 0);
  const count = guestsPerNight(campaign);
  let state = rng;
  const times = Array.from({ length: count }, (_, index) => {
    const [random, next] = nextRandom(state);
    state = next;
    let left = ((index + random) / count) * total;
    for (const { start, length, weight } of hours) {
      if (left < weight) return Math.floor(start + (left / weight) * length);
      left -= weight;
    }
    return end - 1;
  });
  const arrivals = times.map((at) => {
    const [guest, next] = drawGuest(campaign, state);
    state = next;
    return { at, guest };
  });
  return [arrivals, state];
}

function tick(state: Service, ms: number): GameState {
  const target = state.night.elapsed + ms;
  const end = nightMs(state.day);
  let { night, money, pots } = state;
  for (;;) {
    const at = Math.min(
      night.lastCall ? Number.POSITIVE_INFINITY : end,
      night.arrivals[0]?.at ?? Number.POSITIVE_INFINITY,
      ...night.line.map((waiting) => waiting.leavesAt),
      ...BROTHS.map(
        (broth) => night.reboils[broth]?.readyAt ?? Number.POSITIVE_INFINITY,
      ),
      ...night.seats.map((seat) => seat?.leavesAt ?? Number.POSITIVE_INFINITY),
    );
    if (at > target) break;

    let { sales, reviews } = night;
    const seats = mapSeats(night.seats, (seat) => {
      if (!seat || seat.leavesAt > at) return seat;
      if (seat.kind === 'eating') {
        money += seat.price + tipSum(seat.tip);
        sales = sold(sales, seat.guest.menu, seat.price, seat.tip);
      } else reviews = review(reviews, seat.guest.type, 'left');
      return null;
    });
    const line = night.line.filter((waiting) => waiting.leavesAt > at);
    night = {
      ...night,
      elapsed: at,
      seats,
      line,
      sales,
      reviews,
      missed: night.missed + night.line.length - line.length,
    };

    for (const broth of BROTHS) {
      if (night.reboils[broth]?.readyAt !== at) continue;
      pots = {
        ...pots,
        [broth]: newPot(false, state.quality.bone, gearOf(state.owned)),
      };
      night = { ...night, reboils: { ...night.reboils, [broth]: null } };
    }
    if (!night.lastCall && at >= end) night = lastCall(night);
    night = seatLine(night, stationOf({ ...state, pots }, night), state);
    if (night.arrivals[0]?.at === at)
      night = arrive(night, stationOf({ ...state, pots }, night), state);
    if (isOver(night)) return close({ ...state, money, pots }, night);
  }
  return { ...state, money, pots, night: { ...night, elapsed: target } };
}

const sold = (sales: Sales, menu: MenuId, price: number, tip: Tip): Sales => ({
  bowls: { ...sales.bowls, [menu]: sales.bowls[menu] + 1 },
  extra: sales.extra + price - MENUS[menu].price,
  bestTips: sales.bestTips + tip.best,
  fastTips: sales.fastTips + tip.fast,
  brothTips: sales.brothTips + tip.broth,
});

export const stationOf = (
  { stock, pots, owned }: Progress,
  { kitchen, reboils }: Night,
): Station => ({ kitchen, stock, pots, reboils, gear: gearOf(owned) });

const canFill = (station: Station, seat: SeatIndex, menu: MenuId) =>
  canStillFill(station, seat, MENUS[menu].broth);

const freeSeat = ({ seats }: Night, station: Station, { menus }: Today) =>
  ([0, 1, 2] as const).find(
    (index) =>
      !seats[index] && menus.some((menu) => canFill(station, index, menu)),
  );

/** 추가할 토핑이 앉아 기다리는 손님들 몫까지 모자라면 요청을 뺀다. */
function askable(guest: Guest, night: Night, seat: SeatIndex, stock: Stock) {
  const { request } = guest;
  if (request?.kind !== 'extra') return guest;
  const { topping } = request;
  const lacking = (order: Toppings, index: SeatIndex) =>
    Math.max(order[topping] - night.kitchen.bowls[index].toppings[topping], 0);
  let needed = lacking(orderOf(guest), seat);
  mapSeats(night.seats, (other, index) => {
    if (other?.kind === 'waiting')
      needed += lacking(orderOf(other.guest), index);
    return other;
  });
  return needed > stock[CUT[topping]] ? { ...guest, request: null } : guest;
}

type Today = Pick<Progress, 'menus' | 'debut' | 'calendar' | 'day'>;

function sit(
  night: Night,
  free: SeatIndex,
  visitor: Visitor,
  station: Station,
  today: Today,
): Night {
  const { menus, debut } = today;
  const fillable = menus.filter((menu) => canFill(station, free, menu));
  const available = fillable.filter((menu) => servingsLeft(station, menu) > 0);
  const menu = chooseMenu(
    visitor.pick,
    available.length ? available : fillable,
    debut,
  );
  const patience =
    GUESTS[visitor.type].patienceMs +
    effectsOn(today).patienceMs +
    station.gear.patienceBonusMs;
  const seated = {
    kind: 'waiting',
    guest: askable(seatedGuest(visitor, menu), night, free, station.stock),
    leavesAt: night.elapsed + patience,
    patience,
  } as const;
  const seats = mapSeats(night.seats, (seat, index) =>
    index === free ? seated : seat,
  );
  const kitchen =
    night.kitchen.selected === null
      ? { ...night.kitchen, selected: free }
      : night.kitchen;
  return { ...night, seats, kitchen };
}

function seatLine(night: Night, station: Station, today: Today): Night {
  const [first, ...line] = night.line;
  const free = freeSeat(night, station, today);
  if (!first || free === undefined) return night;
  const seated = sit({ ...night, line }, free, first.guest, station, today);
  return seatLine(seated, { ...station, kitchen: seated.kitchen }, today);
}

function arrive(night: Night, station: Station, today: Today): Night {
  const [arrival, ...arrivals] = night.arrivals;
  if (!arrival) return night;
  const rest = { ...night, arrivals };
  const free = freeSeat(night, station, today);
  if (free !== undefined) return sit(rest, free, arrival.guest, station, today);
  if (night.seats.some((seat) => !seat)) return rest;
  if (night.line.length >= LINE_LENGTH)
    return { ...rest, missed: rest.missed + 1 };
  const { at, guest } = arrival;
  return { ...rest, line: [...night.line, { guest, leavesAt: at + LINE_MS }] };
}

function cookAndSettle(
  state: Service,
  change: (station: Station, now: number) => Station,
): GameState {
  const { night } = state;
  const before = stationOf(state, night);
  const after = change(before, night.elapsed);
  if (after === before) return state;
  return settle(
    { ...state, stock: after.stock, pots: after.pots },
    { ...night, kitchen: after.kitchen, reboils: after.reboils },
  );
}

function settle(state: Service, night: Night): GameState {
  const station = stationOf(state, night);
  const seats = mapSeats(night.seats, (seat, index) =>
    seat?.kind === 'waiting' && !canFill(station, index, seat.guest.menu)
      ? null
      : seat,
  );
  const { selected } = night.kitchen;
  const left = selected !== null && night.seats[selected] && !seats[selected];
  const kitchen = left
    ? { ...night.kitchen, selected: mostUrgent(seats) }
    : night.kitchen;
  const kept = { ...night, seats, kitchen };
  const servable = state.menus.some((menu) => servingsLeft(station, menu) > 0);
  return closeIfEmpty(state, servable ? kept : soldOut(kept));
}

function pause(state: Service): GameState {
  const next = cookAndSettle(state, releaseOnPause);
  return next.phase === 'service'
    ? { ...next, night: { ...next.night, paused: true } }
    : next;
}

function serve(state: Service, index: SeatIndex): GameState {
  const { night } = state;
  const { kitchen } = night;
  const bowl = kitchen.bowls[index];
  const waiting = night.seats[index];
  if (waiting?.kind !== 'waiting' || !bowlReady(bowl)) return state;
  const { guest, leavesAt, patience } = waiting;
  if (wrongBroth(bowl, guest.menu)) return state;
  const graded = gradeBowl(bowl, state.quality, orderOf(guest));
  const fast = leavesAt - night.elapsed > patience / 2;
  const eating = {
    kind: 'eating',
    guest,
    leavesAt: night.elapsed + EATING_MS,
    price: priceOf(guest),
    tip: tipOf(guest, graded.grade, fast, effectsOn(state), bowl.broth.quality),
    ...graded,
  } as const;
  const seats = mapSeats(night.seats, (seat, i) =>
    i === index ? eating : seat,
  );
  const emptied = emptyBowl(stationOf(state, night), index).kitchen;
  return settle(state, {
    ...night,
    seats,
    reviews: review(night.reviews, guest.type, graded.grade),
    kitchen: { ...emptied, selected: mostUrgent(seats) },
  });
}

function mostUrgent(seats: Seats): SeatIndex | null {
  let found: SeatIndex | null = null;
  let least = Number.POSITIVE_INFINITY;
  mapSeats(seats, (seat, index) => {
    if (seat?.kind === 'waiting' && seat.leavesAt < least) {
      found = index;
      least = seat.leavesAt;
    }
    return seat;
  });
  return found;
}

const mapSeats = (
  [a, b, c]: Seats,
  change: (seat: Seat, index: SeatIndex) => Seat,
): Seats => [change(a, 0), change(b, 1), change(c, 2)];

const lastCall = (night: Night): Night => ({
  ...night,
  lastCall: true,
  arrivals: [],
  line: [],
});

const soldOut = (night: Night): Night => lastCall({ ...night, soldOut: true });

const isOver = (night: Night) =>
  night.lastCall && night.seats.every((seat) => seat === null);

/** 내일이 할인이면 가진 레시피에 드는 토핑 하나를 뽑는다. */
function drawSale({
  calendar,
  day,
  owned,
  rng,
}: Progress): Pick<Progress, 'sale' | 'rng'> {
  if (specialOn({ calendar, day: day + 1 }) !== 'sale')
    return { sale: null, rng };
  const toppings = toppingsOf(ownedMenus(owned));
  const [random, next] = nextRandom(rng);
  const sale = toppings[Math.floor(random * toppings.length)] ?? null;
  return { sale, rng: next };
}

function closing(campaign: Campaign, report: Report): GameState {
  const {
    day,
    money,
    repaid,
    credit,
    record,
    reputation,
    stock,
    quality,
    pots,
    owned,
  } = campaign;
  const creditPaid = Math.min(money, credit);
  const due = dueOn(day, repaid);
  const paid = Math.min(money - creditPaid, due);
  return {
    ...campaignOf(campaign),
    ...drawSale(campaign),
    ...report,
    ...passNight(stock, quality, pots, gearOf(owned).solidNightLossTimes),
    money: money - creditPaid - paid,
    repaid: repaid + paid,
    credit: credit - creditPaid,
    record: {
      bowls: record.bowls + bowlTotal(report.sales),
      best: record.best + report.reviews.best.people,
    },
    reputation: reputationAfter(reputation, report.reviews),
    reputationBefore: reputation,
    picked: [],
    payment: due ? { due, paid } : null,
    creditPayment: credit ? { due: credit, paid: creditPaid } : null,
    phase: 'closing',
    page: 'money',
  };
}

const close = (
  campaign: Campaign,
  { sales, reviews, missed, soldOut, reboils }: Night,
): GameState =>
  closing(
    {
      ...campaign,
      debut: campaign.debut.filter((menu) => !campaign.menus.includes(menu)),
      pots: mapPots(campaign.pots, (pot, broth) =>
        reboils[broth]
          ? newPot(false, campaign.quality.bone, gearOf(campaign.owned))
          : pot,
      ),
    },
    { sales, reviews, missed, soldOut },
  );

const closeIfEmpty = (state: Service, night: Night): GameState =>
  isOver(night) ? close(state, night) : { ...state, night };
