import { type Action, type GameState, reduce } from '../sim/game';
import { type Pot, strength } from '../sim/pot';
import {
  BUNDLES,
  DELEGATE_LEAST,
  DELEGATE_SHARE,
  PREP_SLOTS,
  type Topping,
} from '../sim/rules';
import { sellable } from '../sim/stock';
import { button, element, setText } from './dom';
import { brothFreshnessText } from './ledger';

const CUT_LABEL: Readonly<Record<Topping, string>> = {
  negi: '파 손질',
  egg: '달걀 손질',
};

function potText(pot: Pot, slots: number) {
  if (!pot) return '솥이 비었어요';
  const boiled = `${pot.simmered}칸 끓임 · 진하기 ${Math.round(strength(pot.simmered) * 100)}%`;
  return `육수 ${pot.servings}그릇 · ${brothFreshnessText(pot, slots)}${pot.lit ? '' : ' · 불 꺼짐'}\n${boiled}`;
}

export function createPrepPanel(
  root: HTMLElement,
  dispatch: (action: Action) => void,
) {
  const panel = element('div', 'panel', root);
  const head = element('div', 'panel-head', panel);
  const slots = element('p', 'slots', head);
  const pips = Array.from({ length: PREP_SLOTS }, () =>
    element('span', 'pip', slots),
  );
  const slotText = element('span', '', slots);
  const bowls = element('p', '', head);
  const soup = element('p', 'soup', panel);
  const jobs = element('div', 'jobs', panel);

  function job(name: string, action: Action, parent: HTMLElement) {
    const node = button('', () => dispatch(action), parent, 'job');
    element('span', '', node, name);
    const cost = element('small', '', node);
    return { node, cost, action };
  }

  const cuts = (['negi', 'egg'] as const).map((item) => {
    const column = element('div', 'cut', jobs);
    return {
      item,
      ...job(CUT_LABEL[item], { kind: 'startCut', ingredient: item }, column),
      delegate: job(
        '맡기기',
        { kind: 'delegateCut', ingredient: item },
        column,
      ),
    };
  });
  const broth = job('육수 올리기', { kind: 'boilBroth' }, jobs);

  return {
    render(state: GameState) {
      panel.hidden = state.phase !== 'prep' || Boolean(state.cutting);
      if (state.phase !== 'prep') return;
      const { stock, pot } = state;
      pips.forEach((pip, index) => {
        pip.classList.toggle('used', index >= state.slots);
      });
      setText(slotText, `남은 칸 ${state.slots}`);
      setText(bowls, `팔 수 있는 라멘 ${sellable(stock, pot)}그릇`);
      setText(soup, potText(pot, state.slots));
      for (const { item, node, cost, action, delegate } of cuts) {
        const best = state.best[item];
        delegate.node.hidden = best === null || best < DELEGATE_LEAST;
        delegate.node.disabled = reduce(state, delegate.action) === state;
        if (best !== null)
          setText(delegate.cost, `${Math.round(best * DELEGATE_SHARE)}점`);
        const count = Math.min(stock[item], BUNDLES[item].amount);
        node.disabled = reduce(state, action) === state;
        setText(cost, count ? `1칸 · ${count}개` : '1칸 · 생 재료 없음');
      }
      broth.node.disabled = reduce(state, broth.action) === state;
      setText(
        broth.cost,
        stock.bone === 0
          ? '1칸 · 뼈 없음'
          : pot && !broth.node.disabled
            ? `1칸 · 남은 ${pot.servings}그릇 버림`
            : '1칸',
      );
    },
  };
}

export function createOpenCheck(
  root: HTMLElement,
  open: () => void,
  cancel: () => void,
) {
  const shade = element('div', 'shade', root);
  const box = element('div', 'confirm', shade);
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-label', '가게 열기 확인');
  const message = element('p', '', box);
  const choices = element('div', 'choices', box);
  const back = button('더 준비하기', cancel, choices, 'ghost');
  button('가게 열기', open, choices);

  return {
    render(state: GameState, asking: boolean) {
      const opening = shade.hidden && asking;
      shade.hidden = !asking;
      if (state.phase !== 'prep') return;
      setText(
        message,
        sellable(state.stock, state.pot) === 0
          ? '팔 수 있는 라멘이 없어요.\n지금 열면 바로 마감해요.'
          : `아직 칸이 ${state.slots}개 남았어요.\n가게를 열까요?`,
      );
      if (opening) back.focus();
    },
  };
}
