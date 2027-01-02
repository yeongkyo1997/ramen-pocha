import { depositShown, dueOn, nextPayday, owed } from '../sim/debt';
import type { Action, GameState } from '../sim/game';
import { servingsLeft } from '../sim/kitchen';
import { guestsPerNight } from '../sim/reputation';
import {
  BUNDLES,
  CUT,
  DEPOSIT,
  type Ingredient,
  SOY_RAMEN,
} from '../sim/rules';
import { NO_ORDER, type Order, orderCost, suggestOrder } from '../sim/stock';
import { button, element, setText, won } from './dom';

type Row = {
  readonly name: string;
  readonly bundle: string;
  readonly have: (state: GameState) => string;
};

const ROWS: Readonly<Record<Ingredient, Row>> = {
  noodle: {
    name: '면',
    bundle: `${BUNDLES.noodle.amount}그릇분`,
    have: ({ stock }) => `${stock.noodle}그릇분`,
  },
  negi: {
    name: '파',
    bundle: `${BUNDLES.negi.amount}개`,
    have: ({ stock }) => `생 ${stock.negi} · 손질 ${stock.cutNegi}`,
  },
  egg: {
    name: '달걀',
    bundle: `${BUNDLES.egg.amount}개`,
    have: ({ stock }) => `생 ${stock.egg} · 손질 ${stock.cutEgg}`,
  },
  bone: {
    name: '뼈',
    bundle: `${BUNDLES.bone.amount}솥분`,
    have: ({ stock, pot }) =>
      `${stock.bone}솥분 · 육수 ${pot?.servings ?? 0}그릇`,
  },
};

export function debtText(
  { day, money, repaid, phase }: GameState,
  { deposit = true } = {},
) {
  const settled = phase === 'closing';
  const lines = [`남은 빚 ${won(owed(repaid))}`];
  const payday = nextPayday(day, settled);
  if (payday !== undefined) {
    const due = dueOn(payday, repaid);
    lines.push(
      money < due
        ? `${payday}일째까지 ${won(due - money)} 모자라요`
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
  button('닫기', close, head, 'ghost');
  const debt = element('p', 'debt', sheet);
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
    () => dispatch({ kind: 'buy', from: 'wholesale', order: draft }),
    foot,
  );

  let draft: Order = NO_ORDER;
  let money = 0;
  let filledFor = '';

  const lines = (Object.keys(ROWS) as Ingredient[]).map((item) => {
    const { name, bundle } = ROWS[item];
    const row = element('div', 'row', rows);
    const info = element('div', 'info', row);
    element(
      'strong',
      '',
      info,
      `${name} ${bundle} ${won(BUNDLES[item].price)}`,
    );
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
    return { item, have, less, count, more };
  });

  function paint() {
    const cost = orderCost(draft, 'wholesale');
    for (const { item, less, count, more } of lines) {
      setText(count, String(draft[item]));
      less.disabled = draft[item] === 0;
      more.disabled = cost + BUNDLES[item].price > money;
    }
    setText(total, `합계 ${won(cost)}`);
    buy.disabled = cost === 0;
  }

  return {
    render(state: GameState, open: boolean) {
      sheet.hidden = !open;
      const key = JSON.stringify([
        state.day,
        state.money,
        state.stock,
        state.pot,
      ]);
      if (key !== filledFor) {
        filledFor = key;
        const suggestion = suggestOrder(state, 'wholesale');
        draft = suggestion.order;
        warning.hidden = !suggestion.short;
      }
      money = state.money;
      setText(debt, debtText(state));
      setText(
        title,
        `도매상 · 예상 손님 ${guestsPerNight(state)}명 · ${won(money)}`,
      );
      for (const { item, have } of lines)
        setText(have, `있는 것: ${ROWS[item].have(state)}`);
      paint();
    },
  };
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
      const { stock, pot, night } = state;
      setText(debt, debtText(state, { deposit: false }));
      setText(
        bowls,
        `라멘 ${servingsLeft({ ...night, stock, pot: state.pot })}그릇 · 파 ${SOY_RAMEN[CUT.negi]} 달걀 ${SOY_RAMEN[CUT.egg]}씩`,
      );
      setText(
        left,
        `면 ${stock.noodle} · 파 ${stock.cutNegi} · 달걀 ${stock.cutEgg} · 육수 ${pot?.servings ?? 0}`,
      );
    },
  };
}
