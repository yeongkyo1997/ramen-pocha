import { type Action, type GameState, reduce } from '../sim/game';
import { type Pot, strength } from '../sim/pot';
import {
  BROTHS,
  type BrothId,
  DELEGATE_LEAST,
  DELEGATE_SHARE,
  PREP_SLOTS,
  TOPPINGS,
  type Topping,
} from '../sim/rules';
import { brothsOf, gearOf } from '../sim/shop';
import { cutCount, sellable } from '../sim/stock';
import { button, element, setText } from './dom';
import { forecastText } from './forecast';
import { brothFreshnessText, usesChashu } from './ledger';
import { BROTH_NAME } from './names';

const CUT_LABEL: Readonly<Record<Topping, string>> = {
  negi: '파 손질',
  egg: '달걀 손질',
  chashu: '차슈 손질',
};

function potText(broth: BrothId, pot: Pot, slots: number, between: string) {
  if (!pot) return `${BROTH_NAME[broth]} 솥이 비었어요`;
  const boiled = `${pot.simmered}칸 끓임 · 진하기 ${Math.round(strength(pot.simmered) * 100)}%`;
  return `${BROTH_NAME[broth]} ${pot.servings}그릇 · ${brothFreshnessText(pot, slots)}${pot.lit ? '' : ' · 불 꺼짐'}${between}${boiled}`;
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
  const forecast = element('p', 'forecast', panel);
  const soup = element('p', 'soup', panel);
  const jobs = element('div', 'jobs', panel);

  function job(label: string, action: Action, parent: HTMLElement) {
    const node = button('', () => dispatch(action), parent, 'job');
    const name = element('span', '', node, label);
    const cost = element('small', '', node);
    return { node, name, cost, action };
  }

  const cuts = TOPPINGS.map((item) => {
    const column = element('div', 'cut', jobs);
    return {
      item,
      column,
      ...job(CUT_LABEL[item], { kind: 'startCut', ingredient: item }, column),
      delegate: job(
        '맡기기',
        { kind: 'delegateCut', ingredient: item },
        column,
      ),
    };
  });
  const boils = BROTHS.map((broth) => ({
    broth,
    ...job('', { kind: 'boilBroth', broth }, jobs),
  }));
  for (const { node } of [...cuts.map((cut) => cut.delegate), ...boils])
    node.dataset.sound = 'none';

  return {
    render(state: GameState) {
      panel.hidden = state.phase !== 'prep' || Boolean(state.cutting);
      if (state.phase !== 'prep') return;
      panel.classList.toggle('wide', usesChashu(state));
      const { stock, pots } = state;
      const owned = brothsOf(state.owned);
      const today = forecastText(state, state.day, '오늘은');
      forecast.hidden = !today;
      setText(forecast, today ?? '');
      pips.forEach((pip, index) => {
        pip.classList.toggle('used', index >= state.slots);
      });
      setText(slotText, `남은 칸 ${state.slots}`);
      setText(bowls, `팔 수 있는 라멘 ${sellable(state)}그릇`);
      const between = owned.length > 1 ? ' · ' : '\n';
      setText(
        soup,
        owned
          .map((broth) => potText(broth, pots[broth], state.slots, between))
          .join('\n'),
      );
      for (const { item, column, node, cost, action, delegate } of cuts) {
        column.hidden = item === 'chashu' && !usesChashu(state);
        const best = state.best[item];
        delegate.node.hidden = best === null || best < DELEGATE_LEAST;
        delegate.node.disabled = reduce(state, delegate.action) === state;
        if (best !== null)
          setText(delegate.cost, `${Math.round(best * DELEGATE_SHARE)}점`);
        const count = cutCount(state, item);
        node.disabled = reduce(state, action) === state;
        setText(cost, count ? `1칸 · ${count}개` : '1칸 · 생 재료 없음');
      }
      const { potBones } = gearOf(state.owned);
      for (const { broth, node, name, cost, action } of boils) {
        const pot = pots[broth];
        node.hidden = !owned.includes(broth);
        node.classList.toggle('split', owned.length > 1);
        node.disabled = reduce(state, action) === state;
        setText(
          name,
          owned.length > 1 ? `${BROTH_NAME[broth]} 올리기` : '육수 올리기',
        );
        setText(
          cost,
          stock.bone < potBones
            ? stock.bone === 0
              ? '1칸 · 뼈 없음'
              : `1칸 · 뼈 ${potBones}묶음 필요`
            : pot && !node.disabled
              ? `1칸 · 남은 ${pot.servings}그릇 버림`
              : '1칸',
        );
      }
    },
  };
}
