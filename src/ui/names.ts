import type { BrothId, MenuId, ShopId, Topping } from '../sim/rules';

export const TOPPING_NAME: Readonly<Record<Topping, string>> = {
  negi: '파',
  egg: '달걀',
  chashu: '차슈',
};

export const BROTH_NAME: Readonly<Record<BrothId, string>> = {
  soy: '간장 육수',
  pork: '돼지뼈 육수',
};

export const MENU_NAME: Readonly<Record<MenuId, string>> = {
  soy: '간장 라멘',
  negiRamen: '파 라멘',
  tonkotsu: '돈코츠 라멘',
  chashu: '차슈 라멘',
  moodeum: '모둠 라멘',
};

export const SHOP_TEXT: Readonly<
  Record<ShopId, { readonly name: string; readonly about: string }>
> = {
  negiRamen: {
    name: '파 라멘',
    about: '간장 육수에 파 2, 달걀 1. 9,500원에 팔아요.',
  },
  tonkotsu: {
    name: '돈코츠 라멘',
    about:
      '돼지뼈 육수에 파 1, 차슈 1. 11,000원. 돼지뼈 솥이 없으면 함께 와요.',
  },
  chashu: {
    name: '차슈 라멘',
    about:
      '돼지뼈 육수에 파 1, 차슈 2. 14,000원. 돼지뼈 솥이 없으면 함께 와요.',
  },
  moodeum: {
    name: '모둠 라멘',
    about:
      '돼지뼈 육수에 파 1, 달걀 1, 차슈 1. 13,000원. 돼지뼈 솥이 없으면 함께 와요.',
  },
  extraBasket: { name: '건지개 하나 더', about: '건지개가 세 개가 돼요.' },
  bigPot: { name: '큰 솥', about: '한 솥의 그릇 수와 드는 뼈가 두 배가 돼요.' },
  noodleStand: {
    name: '면 받침대',
    about: '남는 면 한 그릇분을 걸어 두었다가 담아요.',
  },
  bigBoard: { name: '큰 도마', about: '1칸에 두 묶음을 손질해요.' },
  fridge: {
    name: '냉장고',
    about: '면과 손질한 토핑이 하룻밤에 절반만 시들어요.',
  },
  stove: { name: '난로', about: '앉은 손님이 10초 더 기다려요.' },
};
