import type { Action, GameState } from '../sim/game';
import { guestsPerNight } from '../sim/reputation';
import { SHOP, SHOP_IDS, type ShopId } from '../sim/rules';
import { costOf, reserveOf, shortfallOf } from '../sim/shop';
import { button, element, setText, won } from './dom';
import { debtText } from './ledger';
import { SHOP_TEXT } from './names';

type Closing = Extract<GameState, { phase: 'closing' }>;

const HINT = '칸을 누르면 담기고, 다시 누르면 빠져요.';

function aboutText(state: Closing, item: ShopId) {
  const { name, about } = SHOP_TEXT[item];
  const text = `${name} · ${about}`;
  if (state.owned.includes(item)) return `${text}\n이미 샀어요.`;
  if (!SHOP[item].made) return `${text}\n아직 준비 중이에요.`;
  if (state.picked.includes(item)) return `${text}\n담았어요.`;
  const short = shortfallOf(state, item);
  if (short === 0) return text;
  return `${text}\n${won(short)}이 모자라요. 내일 재료값 ${won(reserveOf(state.reputation))}은 남겨야 해요.`;
}

/** 마감 정산의 내일 장. 살 것을 담고, 사고 남는 돈을 보여준다. */
export function createShop(
  page: HTMLElement,
  dispatch: (action: Action) => void,
) {
  const coming = element('p', 'coming', page);
  const about = element('p', 'about', page);
  about.setAttribute('role', 'status');
  const left = element('p', 'line', page);
  element('span', '', left, '사고 남는 돈');
  const money = element('span', '', left);
  const debt = element('p', 'debt', page);
  const grid = element('div', 'shop', page);

  let current: Closing;
  let looking: ShopId | undefined;

  const cells = SHOP_IDS.map((item) => {
    const node = button(
      '',
      () => {
        looking = item;
        dispatch({ kind: 'togglePick', item });
        paint();
      },
      grid,
      'cell',
    );
    element('span', '', node, SHOP_TEXT[item].name);
    const price = element('small', '', node);
    return { item, node, price };
  });

  function paint() {
    const state = current;
    const rest = state.money - costOf(state.picked);
    setText(
      coming,
      `내일 손님 ${guestsPerNight({ ...state, day: state.day + 1 })}명`,
    );
    setText(about, looking ? aboutText(state, looking) : HINT);
    setText(money, won(rest));
    setText(debt, debtText({ ...state, money: rest }));
    for (const { item, node, price } of cells) {
      const owned = state.owned.includes(item);
      const picked = state.picked.includes(item);
      const { made } = SHOP[item];
      const cost = won(SHOP[item].price);
      setText(price, owned ? '산 것' : made ? cost : `${cost} · 아직 준비 중`);
      node.setAttribute('aria-pressed', String(picked));
      node.classList.toggle('owned', owned);
      node.classList.toggle(
        'dim',
        !owned && !picked && (!made || shortfallOf(state, item) > 0),
      );
    }
  }

  return {
    render(state: Closing) {
      current = state;
      paint();
    },
    reset() {
      looking = undefined;
    },
  };
}
