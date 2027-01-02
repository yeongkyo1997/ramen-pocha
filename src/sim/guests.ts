import { type Calendar, effectsOn } from './calendar';
import type { Grade } from './grade';
import { toppingsOf } from './menu';
import { gourmetShare } from './reputation';
import { nextRandom } from './rng';
import {
  BROTH_TIP_LEAST,
  type DayEffects,
  DEBUT_WEIGHT,
  EXTRA_PRICE,
  EXTRA_SHARE,
  GUESTS,
  type GuestType,
  MENUS,
  type MenuId,
  REQUEST_FIRST_DAY,
  TIP_BEST,
  TIP_FAST,
  type Topping,
  WITHOUT_SHARE,
} from './rules';

export type Request =
  | { readonly kind: 'without'; readonly topping: 'negi' }
  | { readonly kind: 'extra'; readonly topping: Topping }
  | null;

export type Visitor = {
  readonly arrivalIndex: number;
  readonly type: GuestType;
  readonly request: Request;
  readonly pick: number;
};

export type Guest = {
  readonly arrivalIndex: number;
  readonly type: GuestType;
  readonly request: Request;
  readonly menu: MenuId;
};

export type Toppings = Readonly<Record<Topping, number>>;

export function chooseMenu(
  pick: number,
  menus: readonly MenuId[],
  debut: readonly MenuId[],
): MenuId {
  const weights = menus.map((menu) =>
    debut.includes(menu) ? DEBUT_WEIGHT : 1,
  );
  let left = pick * weights.reduce((sum, weight) => sum + weight, 0);
  const found = menus.find((_, index) => {
    left -= weights[index] ?? 0;
    return left < 0;
  });
  return found ?? 'soy';
}

export function seatedGuest(
  { arrivalIndex, type, request }: Visitor,
  menu: MenuId,
): Guest {
  const refused =
    request?.kind === 'without' && MENUS[menu].without !== request.topping;
  return { arrivalIndex, type, request: refused ? null : request, menu };
}

/** 요청까지 반영해 그릇에 올려야 할 토핑 */
export function orderOf({ request, menu }: Guest): Toppings {
  const order = { ...MENUS[menu].toppings };
  if (request)
    order[request.topping] =
      request.kind === 'extra' ? order[request.topping] + 1 : 0;
  return order;
}

export const priceOf = ({ request, menu }: Guest) =>
  MENUS[menu].price +
  (request?.kind === 'extra' ? EXTRA_PRICE[request.topping] : 0);

export type Tip = {
  readonly best: number;
  readonly fast: number;
  readonly broth: number;
};

export const tipSum = ({ best, fast, broth }: Tip) => best + fast + broth;

export function tipOf(
  { type }: Guest,
  grade: Grade,
  fast: boolean,
  { extraFastTipTimes, brothTip }: DayEffects,
  brothQuality: number,
): Tip {
  const { bestTipTimes, fastTipTimes } = GUESTS[type];
  const liked = grade !== 'poor';
  return {
    best: grade === 'best' ? TIP_BEST * bestTipTimes : 0,
    fast: fast && liked ? TIP_FAST * (fastTipTimes + extraFastTipTimes) : 0,
    broth: liked && brothQuality >= BROTH_TIP_LEAST ? brothTip : 0,
  };
}

function drawType(
  day: number,
  reputation: number,
  { gourmetShareOverride, hurryShare }: DayEffects,
  random: number,
): GuestType {
  const usual = day >= GUESTS.gourmet.firstDay ? gourmetShare(reputation) : 0;
  const gourmet = gourmetShareOverride ?? usual;
  const hurry = day >= GUESTS.hurry.firstDay ? hurryShare : 0;
  if (random < gourmet) return 'gourmet';
  return random < gourmet + hurry ? 'hurry' : 'normal';
}

function drawRequest(
  day: number,
  random: number,
  toppings: readonly Topping[],
): Request {
  if (day < REQUEST_FIRST_DAY) return null;
  if (random < WITHOUT_SHARE) return { kind: 'without', topping: 'negi' };
  const extra = (random - WITHOUT_SHARE) / EXTRA_SHARE;
  const topping = toppings[Math.floor(extra * toppings.length)];
  return topping ? { kind: 'extra', topping } : null;
}

export function drawGuest(
  {
    day,
    reputation,
    calendar,
    menus,
  }: {
    readonly day: number;
    readonly reputation: number;
    readonly calendar: Calendar;
    readonly menus: readonly MenuId[];
  },
  rng: number,
): [Omit<Visitor, 'arrivalIndex'>, number] {
  const [type, next] = nextRandom(rng);
  const [request, last] = nextRandom(next);
  const [pick, after] = menus.length > 1 ? nextRandom(last) : [0, last];
  return [
    {
      type: drawType(day, reputation, effectsOn({ calendar, day }), type),
      request: drawRequest(day, request, toppingsOf(menus)),
      pick,
    },
    after,
  ];
}
