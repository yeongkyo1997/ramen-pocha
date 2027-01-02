import type { Grade } from './grade';
import { gourmetShare } from './reputation';
import { nextRandom } from './rng';
import {
  DEBUT_WEIGHT,
  EXTRA_PRICE,
  EXTRA_SHARE,
  GUESTS,
  type GuestType,
  HURRY_SHARE,
  MENUS,
  type MenuId,
  REQUEST_FIRST_DAY,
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

/** 아직 앉지 않은 손님. `pick`은 앉을 때 메뉴를 고르는 난수다. */
export type Visitor = {
  readonly type: GuestType;
  readonly request: Request;
  readonly pick: number;
};

export type Guest = {
  readonly type: GuestType;
  readonly request: Request;
  readonly menu: MenuId;
};

export type Toppings = Readonly<Record<Topping, number>>;

/** 오늘의 메뉴에서 고르게 고르고, 처음 파는 메뉴는 두 배로 나온다. */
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

/** 메뉴를 정한다. 그 메뉴에서 뺄 수 없는 토핑의 빼기 요청은 없어진다. */
export function seatedGuest({ type, request }: Visitor, menu: MenuId): Guest {
  const refused =
    request?.kind === 'without' && MENUS[menu].without !== request.topping;
  return { type, request: refused ? null : request, menu };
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
  menus: readonly MenuId[],
): [Visitor, number] {
  const [type, next] = nextRandom(rng);
  const [request, last] = nextRandom(next);
  const [pick, after] = menus.length > 1 ? nextRandom(last) : [0, last];
  return [
    {
      type: drawType(day, reputation, type),
      request: drawRequest(day, request),
      pick,
    },
    after,
  ];
}
