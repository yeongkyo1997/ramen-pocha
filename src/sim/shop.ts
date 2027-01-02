import { stageGuests } from './reputation';
import {
  MENU_IDS,
  type MenuId,
  RESERVE_PER_GUEST,
  SHOP,
  SHOP_IDS,
  type ShopId,
} from './rules';

/** 산 것 가운데 레시피의 메뉴. 메뉴 순서다. */
export const recipesIn = (items: readonly ShopId[]): MenuId[] => {
  const bought: readonly string[] = items;
  return MENU_IDS.filter((menu) => bought.includes(menu));
};

/** 간장 라멘은 처음부터 있고, 나머지는 레시피를 사야 있다. */
export const ownedMenus = (owned: readonly ShopId[]): MenuId[] => [
  'soy',
  ...recipesIn(owned),
];

export const costOf = (items: readonly ShopId[]) =>
  items.reduce((sum, item) => sum + SHOP[item].price, 0);

export const inShopOrder = (items: readonly ShopId[]) =>
  SHOP_IDS.filter((item) => items.includes(item));

/** `reputation`은 오늘 밤이 반영된 값이어야 한다. */
export const reserveOf = (reputation: number) =>
  stageGuests(reputation) * RESERVE_PER_GUEST;

/** 담은 것에 `item`을 더해 사려면 모자란 돈. 0이면 담을 수 있다. */
export function shortfallOf(
  {
    money,
    reputation,
    picked,
  }: {
    readonly money: number;
    readonly reputation: number;
    readonly picked: readonly ShopId[];
  },
  item: ShopId,
) {
  const cost = costOf(inShopOrder([...picked, item]));
  return Math.max(0, reserveOf(reputation) - (money - cost));
}
