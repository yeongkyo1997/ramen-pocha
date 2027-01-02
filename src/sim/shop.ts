import { stageGuests } from './reputation';
import {
  MENU_IDS,
  type MenuId,
  RESERVE_PER_GUEST,
  SHOP,
  SHOP_IDS,
  type ShopId,
} from './rules';

export const recipesIn = (items: readonly ShopId[]): MenuId[] => {
  const bought: readonly string[] = items;
  return MENU_IDS.filter((menu) => bought.includes(menu));
};

export const ownedMenus = (owned: readonly ShopId[]): MenuId[] => [
  'soy',
  ...recipesIn(owned),
];

export const costOf = (items: readonly ShopId[]) =>
  items.reduce((sum, item) => sum + SHOP[item].price, 0);

export const inShopOrder = (items: readonly ShopId[]) =>
  SHOP_IDS.filter((item) => items.includes(item));

export const reserveOf = (reputationAfterTonight: number) =>
  stageGuests(reputationAfterTonight) * RESERVE_PER_GUEST;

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
