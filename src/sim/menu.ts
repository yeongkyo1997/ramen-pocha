import { MENUS, type MenuId, TOPPINGS } from './rules';

/** 이 메뉴들 가운데 하나라도 올리는 토핑. */
export const toppingsOf = (menus: readonly MenuId[]) =>
  TOPPINGS.filter((topping) =>
    menus.some((menu) => MENUS[menu].toppings[topping] > 0),
  );
