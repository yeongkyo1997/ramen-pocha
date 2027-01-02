import type { Grade } from './grade';
import { gourmetShare } from './reputation';
import { nextRandom } from './rng';
import {
  CUT,
  EXTRA_PRICE,
  EXTRA_SHARE,
  GUESTS,
  type GuestType,
  HURRY_SHARE,
  REQUEST_FIRST_DAY,
  SOY_RAMEN,
  SOY_RAMEN_PRICE,
  TIP_BEST,
  TIP_FAST,
  TOPPINGS,
  type Topping,
  WITHOUT_SHARE,
} from './rules';

export type Request =
  | { readonly kind: 'without'; readonly topping: 'negi' }
  | { readonly kind: 'extra'; readonly topping: Topping }
  | null;

export type Guest = { readonly type: GuestType; readonly request: Request };

export type Toppings = Readonly<Record<Topping, number>>;

/** 요청까지 반영해 그릇에 올려야 할 토핑 */
export function orderOf({ request }: Guest): Toppings {
  const order = {
    negi: SOY_RAMEN[CUT.negi] ?? 0,
    egg: SOY_RAMEN[CUT.egg] ?? 0,
  };
  if (request)
    order[request.topping] =
      request.kind === 'extra' ? order[request.topping] + 1 : 0;
  return order;
}

export const priceOf = ({ request }: Guest) =>
  SOY_RAMEN_PRICE +
  (request?.kind === 'extra' ? EXTRA_PRICE[request.topping] : 0);

export type Tip = { readonly best: number; readonly fast: number };

export function tipOf({ type }: Guest, grade: Grade, fast: boolean): Tip {
  const { bestTipTimes, fastTipTimes } = GUESTS[type];
  return {
    best: grade === 'best' ? TIP_BEST * bestTipTimes : 0,
    fast: fast && grade !== 'poor' ? TIP_FAST * fastTipTimes : 0,
  };
}

function drawType(day: number, reputation: number, random: number): GuestType {
  const gourmet = day >= GUESTS.gourmet.firstDay ? gourmetShare(reputation) : 0;
  const hurry = day >= GUESTS.hurry.firstDay ? HURRY_SHARE : 0;
  if (random < gourmet) return 'gourmet';
  return random < gourmet + hurry ? 'hurry' : 'normal';
}

function drawRequest(day: number, random: number): Request {
  if (day < REQUEST_FIRST_DAY) return null;
  if (random < WITHOUT_SHARE) return { kind: 'without', topping: 'negi' };
  const extra = (random - WITHOUT_SHARE) / EXTRA_SHARE;
  const topping = TOPPINGS[Math.floor(extra * TOPPINGS.length)];
  return topping ? { kind: 'extra', topping } : null;
}

export function drawGuest(
  day: number,
  reputation: number,
  rng: number,
): [Guest, number] {
  const [type, next] = nextRandom(rng);
  const [request, last] = nextRandom(next);
  return [
    {
      type: drawType(day, reputation, type),
      request: drawRequest(day, request),
    },
    last,
  ];
}
