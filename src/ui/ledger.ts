import { depositShown, dueOn, nextPayday, owed } from '../sim/debt';
import { type Freshness, freshnessOf, isLastNight } from '../sim/freshness';
import { type Action, type GameState, stationOf } from '../sim/game';
import { servingsLeft } from '../sim/kitchen';
import { toppingsOf } from '../sim/menu';
import { type Pot, potQuality, simmer } from '../sim/pot';
import { guestsPerNight } from '../sim/reputation';
import {
  BUNDLES,
  CUT,
  DEPOSIT,
  type Ingredient,
  MENU_IDS,
  MENUS,
  type Perishable,
  SUPPLIERS,
  type SupplierId,
} from '../sim/rules';
import { brothsOf, gearOf, ownedMenus } from '../sim/shop';
import {
  bundlePrice,
  creditOrder,
  INGREDIENTS,
  NO_ORDER,
  type Order,
  orderCost,
  suggestOrder,
} from '../sim/stock';
import { button, element, setText, won } from './dom';
import { BROTH_NAME, MENU_NAME, TOPPING_NAME } from './names';

const FRESHNESS_WORD: Readonly<Record<Freshness, string>> = {
  fresh: '싱싱함',
  okay: '괜찮음',
  wilted: '시들함',
};

const freshnessText = (
  quality: number,
  item: Perishable,
  { qualityTonight = quality, solidTimes = 1 } = {},
) =>
  `${FRESHNESS_WORD[freshnessOf(quality)]}${isLastNight(qualityTonight, item, solidTimes) ? ' · 오늘까지' : ''}`;

export const brothFreshnessText = (pot: NonNullable<Pot>, slots: number) =>
  freshnessText(potQuality(pot), 'broth', {
    qualityTonight: potQuality(simmer(pot, slots) ?? pot),
  });

const stockText = (
  { stock, quality, owned }: GameState,
  item: 'noodle' | 'cutNegi' | 'cutEgg' | 'cutChashu',
) => {
  const solidTimes = gearOf(owned).solidNightLossTimes;
  return stock[item]
    ? ` · ${freshnessText(quality[item], item, { solidTimes })}`
    : '';
};

type Row = {
  readonly name: string;
  readonly unit: (state: GameState) => string;
  readonly have: (state: GameState) => string;
};

const ROWS: Readonly<Record<Ingredient, Row>> = {
  noodle: {
    name: '면',
    unit: () => '그릇분',
    have: (state) => `${state.stock.noodle}그릇분${stockText(state, 'noodle')}`,
  },
  negi: {
    name: '파',
    unit: () => '개',
    have: (state) =>
      `생 ${state.stock.negi} · 손질 ${state.stock.cutNegi}${stockText(state, 'cutNegi')}`,
  },
  egg: {
    name: '달걀',
    unit: () => '개',
    have: (state) =>
      `생 ${state.stock.egg} · 손질 ${state.stock.cutEgg}${stockText(state, 'cutEgg')}`,
  },
  chashu: {
    name: '차슈',
    unit: () => '개',
    have: (state) =>
      `생 ${state.stock.chashu} · 손질 ${state.stock.cutChashu}${stockText(state, 'cutChashu')}`,
  },
  bone: {
    name: '뼈',
    unit: ({ owned }) => (gearOf(owned).potBones > 1 ? '묶음' : '솥분'),
    have: (state) => {
      const { stock, pots, owned } = state;
      const slots = state.phase === 'prep' ? state.slots : 0;
      const soups = brothsOf(owned).map((broth) => {
        const pot = pots[broth];
        const freshness = pot ? ` · ${brothFreshnessText(pot, slots)}` : '';
        return `\n${BROTH_NAME[broth]} ${pot?.servings ?? 0}그릇${freshness}`;
      });
      const { potBones } = gearOf(owned);
      const needed = potBones > 1 ? ` · 한 솥에 ${potBones}묶음` : '';
      return `${stock.bone}${ROWS.bone.unit(state)}${needed}${soups.join('')}`;
    },
  },
};

const SUPPLIER_NAME: Readonly<Record<SupplierId, string>> = {
  wholesale: '도매상',
  market: '시장',
};

const slotText = (from: SupplierId) =>
  SUPPLIERS[from].slots ? ` · ${SUPPLIERS[from].slots}칸` : '';

const creditText = (order: Order, state: GameState) =>
  `외상으로 받는 것: ${INGREDIENTS.filter((item) => order[item])
    .map(
      (item) =>
        `${ROWS[item].name} ${order[item] * BUNDLES[item].amount}${ROWS[item].unit(state)}`,
    )
    .join(
      ', ',
    )}\n외상 ${won(orderCost(order, 'wholesale', state.sale))}은 오늘 정산에서 가장 먼저 갚아요`;

/** 차슈는 차슈를 올리는 레시피가 있거나 가진 것이 있을 때만 보인다. */
export const usesChashu = ({ owned, stock }: GameState) =>
  stock.chashu + stock.cutChashu > 0 ||
  toppingsOf(ownedMenus(owned)).includes('chashu');

export function debtText(
  { day, money, repaid, credit, phase }: GameState,
  { deposit = true } = {},
) {
  const settled = phase === 'closing';
  const lines = [`남은 빚 ${won(owed(repaid))}`];
  if (credit > 0) lines.push(`남은 외상 ${won(credit)}`);
  const payday = nextPayday(day, settled);
  if (payday !== undefined) {
    const due = dueOn(payday, repaid);
    lines.push(
      money < due + credit
        ? `${payday}일째까지 ${won(due + credit - money)} 모자라요`
        : `${payday}일째에 갚을 ${won(due)}을 모았어요`,
    );
  }
  if (deposit && depositShown(day, settled))
    lines.push(`가게 보증금 ${won(DEPOSIT)}`);
  return lines.join('\n');
}

export function createLedger(
  root: HTMLElement,
  dispatch: (action: Action) => void,
  close: () => void,
) {
  const sheet = element('div', 'sheet', root);
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', '장부');
  const head = element('div', 'sheet-head', sheet);
  const title = element('p', '', head);
  button('닫기', close, head, 'ghost').dataset.sound = 'page';
  const debt = element('p', 'debt', sheet);
  const creditBox = element('div', 'credit', sheet);
  button('외상 받기', () => dispatch({ kind: 'takeCredit' }), creditBox);
  const creditNote = element('p', '', creditBox);
  const menuBox = element('div', 'menus', sheet);
  element('p', '', menuBox, '오늘의 메뉴 · 하나는 켜 둬요');
  const menuButtons = element('div', 'suppliers menu-toggles', menuBox);
  const menuToggles = MENU_IDS.map((menu) => {
    const node = button(
      MENU_NAME[menu],
      () => dispatch({ kind: 'toggleMenu', menu }),
      menuButtons,
    );
    return { menu, node };
  });
  const tabs = element('div', 'suppliers', sheet);
  const market = element('p', 'supplier-note', sheet);
  const rows = element('div', 'rows', sheet);
  const warning = element(
    'p',
    'short',
    sheet,
    '돈이 모자라 살 수 있는 만큼만 채웠어요',
  );
  const foot = element('div', 'sheet-foot', sheet);
  const total = element('p', '', foot);
  const buy = button(
    '사기',
    () => dispatch({ kind: 'buy', from, order: draft }),
    foot,
  );

  let draft: Order = NO_ORDER;
  let money = 0;
  let filledFor = '';
  let from: SupplierId = 'wholesale';
  let day = 0;
  let current: GameState;

  const suppliers = (Object.keys(SUPPLIER_NAME) as SupplierId[]).map((id) => {
    const tab = button(
      `${SUPPLIER_NAME[id]}${slotText(id)}`,
      () => {
        from = id;
        render(current, true);
      },
      tabs,
    );
    return { id, tab };
  });

  const lines = INGREDIENTS.map((item) => {
    const { name } = ROWS[item];
    const row = element('div', 'row', rows);
    const info = element('div', 'info', row);
    const label = element('strong', '', info);
    const have = element('span', '', info);
    const stepper = element('div', 'stepper', row);
    const change = (by: number) => {
      draft = { ...draft, [item]: draft[item] + by };
      paint();
    };
    const less = button('−', () => change(-1), stepper, 'ghost');
    less.setAttribute('aria-label', `${name} 한 묶음 빼기`);
    const count = element('output', '', stepper);
    const more = button('+', () => change(1), stepper, 'ghost');
    more.setAttribute('aria-label', `${name} 한 묶음 더하기`);
    return { item, row, label, have, less, count, more };
  });

  function paint() {
    const { sale } = current;
    const cost = orderCost(draft, from, sale);
    for (const { item, label, less, count, more } of lines) {
      const { name } = ROWS[item];
      const unit = ROWS[item].unit(current);
      const price = bundlePrice(item, from, sale);
      const half = item === sale ? ' · 반값' : '';
      setText(
        label,
        `${name} ${BUNDLES[item].amount}${unit} ${won(price)}${half}`,
      );
      setText(count, String(draft[item]));
      less.disabled = draft[item] === 0;
      more.disabled = cost + price > money;
    }
    setText(total, `합계 ${won(cost)}${slotText(from)}`);
    buy.disabled = cost === 0;
  }

  function render(state: GameState, open: boolean) {
    current = state;
    sheet.hidden = !open;
    const slots = state.phase === 'prep' ? state.slots : 0;
    const marketOpen = slots >= SUPPLIERS.market.slots;
    if (state.day !== day || !marketOpen) from = 'wholesale';
    day = state.day;
    const key = JSON.stringify([
      from,
      state.day,
      state.money,
      state.stock,
      state.pots,
      state.menus,
    ]);
    if (key !== filledFor) {
      filledFor = key;
      const suggestion = suggestOrder(state, from);
      draft = suggestion.order;
      warning.hidden = !suggestion.short;
    }
    money = state.money;
    setText(debt, debtText(state));
    const owned = ownedMenus(state.owned);
    menuBox.hidden = owned.length < 2;
    for (const { menu, node } of menuToggles) {
      const on = state.menus.includes(menu);
      node.hidden = !owned.includes(menu);
      node.classList.toggle('ghost', !on);
      node.setAttribute('aria-pressed', String(on));
    }
    setText(title, `예상 손님 ${guestsPerNight(state)}명 · ${won(money)}`);
    for (const { id, tab } of suppliers) {
      tab.classList.toggle('ghost', id !== from);
      tab.setAttribute('aria-pressed', String(id === from));
      tab.disabled = id === 'market' && !marketOpen;
    }
    market.hidden = marketOpen && from !== 'market';
    setText(
      market,
      marketOpen
        ? '시장은 더 좋은 재료를 비싸게 팔아요. 살 때 1칸을 써요.'
        : '남은 칸이 없어 시장에 갈 수 없어요.',
    );
    for (const { item, row, have } of lines) {
      row.hidden = item === 'chashu' && !usesChashu(state);
      setText(have, `있는 것: ${ROWS[item].have(state)}`);
    }
    paint();
    const credit = state.phase === 'prep' ? creditOrder(state) : null;
    creditBox.hidden = !credit;
    if (credit) setText(creditNote, creditText(credit, state));
  }

  return { render };
}

export function createNote(root: HTMLElement) {
  const note = element('div', 'note', root);
  const bowls = element('p', '', note);
  const left = element('p', '', note);
  const debt = element('p', 'debt', note);
  return {
    render(state: GameState, open: boolean) {
      note.hidden = !open;
      if (state.phase !== 'service') return;
      const { stock, pots, owned, night } = state;
      const station = stationOf(state, night);
      setText(debt, debtText(state, { deposit: false }));
      setText(
        bowls,
        state.menus
          .map((menu) => {
            const count = servingsLeft(station, menu);
            const each = toppingsOf([menu])
              .map(
                (topping) =>
                  `${TOPPING_NAME[topping]} ${MENUS[menu].toppings[topping]}`,
              )
              .join(' ');
            return `${MENU_NAME[menu]} ${count}그릇 · ${each}씩`;
          })
          .join('\n'),
      );
      setText(
        left,
        [
          `면 ${stock.noodle}`,
          ...toppingsOf(state.menus).map(
            (topping) => `${TOPPING_NAME[topping]} ${stock[CUT[topping]]}`,
          ),
          ...brothsOf(owned).map(
            (broth) => `${BROTH_NAME[broth]} ${pots[broth]?.servings ?? 0}`,
          ),
        ].join(' · '),
      );
    },
  };
}
