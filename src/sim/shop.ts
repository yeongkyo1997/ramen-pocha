import { stageGuests } from './reputation';
import {
  BASKETS,
  BIG_BOARD_BUNDLES,
  BIG_POT_TIMES,
  BROTHS,
  FRIDGE_LOSS_TIMES,
  MENU_IDS,
  MENUS,
  type MenuId,
  MORE_BASKETS,
  POT_SERVINGS,
  RESERVE_PER_GUEST,
  SHOP,
  SHOP_IDS,
  type ShopId,
  STOVE_PATIENCE_MS,
} from './rules';

export const recipesIn = (items: readonly ShopId[]): MenuId[] => {
  const bought: readonly string[] = items;
  return MENU_IDS.filter((menu) => bought.includes(menu));
};

export const ownedMenus = (owned: readonly ShopId[]): MenuId[] => [
  'soy',
  ...recipesIn(owned),
];

/** 가진 솥. 돼지뼈 솥은 돼지뼈 메뉴의 레시피에 딸려 온다. */
export const brothsOf = (owned: readonly ShopId[]) =>
  BROTHS.filter((broth) =>
    ownedMenus(owned).some((menu) => MENUS[menu].broth === broth),
  );

export const gearOf = (owned: readonly ShopId[]) => {
  const potBones = owned.includes('bigPot') ? BIG_POT_TIMES : 1;
  return {
    baskets: owned.includes('extraBasket') ? MORE_BASKETS : BASKETS,
    noodleStand: owned.includes('noodleStand'),
    potBones,
    potServings: POT_SERVINGS * potBones,
    cutBundles: owned.includes('bigBoard') ? BIG_BOARD_BUNDLES : 1,
    patienceBonusMs: owned.includes('stove') ? STOVE_PATIENCE_MS : 0,
    solidNightLossTimes: owned.includes('fridge') ? FRIDGE_LOSS_TIMES : 1,
  };
};
export type Gear = ReturnType<typeof gearOf>;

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
