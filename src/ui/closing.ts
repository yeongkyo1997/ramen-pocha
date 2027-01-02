import type { Discarded } from '../sim/freshness';
import {
  type Action,
  type ClosingPage,
  type GameState,
  ramenTotal,
  tipTotal,
} from '../sim/game';
import { type Outcome, stageOf } from '../sim/reputation';
import {
  DEPOSIT,
  DEPOSIT_DAY,
  LAST_DAY,
  MENU_IDS,
  MENUS,
  type Perishable,
  REPUTATION,
} from '../sim/rules';
import { button, coveredBy, element, setText, won } from './dom';
import type { Session } from './hud';
import { BROTH_NAME, MENU_NAME } from './names';
import { createShop } from './shop';

type Closing = Extract<GameState, { phase: 'closing' }>;

export const STAGE_NAME = [
  '낯선 포차',
  '아는 포차',
  '동네 맛집',
  '소문난 포차',
  '골목 명물',
];

const OUTCOME_WORD: Readonly<Record<Outcome, string>> = {
  best: '최고',
  good: '좋음',
  poor: '아쉬움',
  left: '화나서 떠남',
};

const DISCARDED_TEXT: Readonly<
  Record<Exclude<Perishable, 'broth'>, (amount: number) => string>
> = {
  noodle: (amount) => `면 ${amount}그릇분`,
  cutNegi: (amount) => `손질한 파 ${amount}개`,
  cutEgg: (amount) => `손질한 달걀 ${amount}개`,
  cutChashu: (amount) => `손질한 차슈 ${amount}개`,
};

const discardedText = (discarded: readonly Discarded[]) =>
  `시들어서 버렸어요: ${discarded
    .map((entry) =>
      entry.item === 'broth'
        ? `${BROTH_NAME[entry.broth]} ${entry.amount}그릇`
        : DISCARDED_TEXT[entry.item](entry.amount),
    )
    .join(', ')}`;

const POINTS_PER_ARROW = 4;
const MOST_ARROWS = 3;
const BAR_DELAY_MS = 350;
const BAR_MS = 600;

const barPercent = (reputation: number) =>
  reputation >= REPUTATION.max
    ? 100
    : ((reputation % REPUTATION.stage) / REPUTATION.stage) * 100;

const line = (parent: HTMLElement, label: string, className = 'line') => {
  const node = element('p', className, parent);
  element('span', '', node, label);
  return element('span', '', node);
};

function fold(parent: HTMLElement, label: string) {
  const group = element('div', '', parent);
  const head = button(
    '',
    () => open(head.getAttribute('aria-expanded') !== 'true'),
    group,
    'fold',
  );
  element('span', '', head, label);
  const sum = element('span', '', head);
  const detail = element('div', '', group);
  const open = (shown: boolean) => {
    head.setAttribute('aria-expanded', String(shown));
    detail.hidden = !shown;
  };
  open(false);
  return { sum, detail, open };
}

const reducedMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

function createMoneyPage(parent: HTMLElement, onRepayShown: () => void) {
  const page = element('div', 'money', parent);
  const first = element('div', '', page);
  element('p', '', first, '오늘 번 돈');
  const total = element('p', 'earned', first);
  const ramen = fold(page, '라멘');
  const menuRows = MENU_IDS.map((menu) => {
    const row = element('p', 'sub', ramen.detail);
    const count = element('span', '', row);
    const sum = element('span', '', row);
    return { menu, row, count, sum };
  });
  const extra = line(ramen.detail, '토핑 추가', 'sub');
  const tips = fold(page, '팁');
  const best = line(tips.detail, '최고 등급 팁', 'sub');
  const fast = line(tips.detail, '빠른 팁', 'sub');
  const broth = line(tips.detail, '국물 팁', 'sub');
  const before = line(page, '영업 전에 있던 돈');
  const creditRow = element('p', 'line', page);
  element('span', '', creditRow, '외상 갚기');
  const creditRepay = element('span', '', creditRow);
  const repayRow = element('p', 'line', page);
  element('span', '', repayRow, '빚 갚기');
  repayRow.addEventListener('animationstart', onRepayShown);
  const repay = element('span', '', repayRow);
  const left = line(page, '남은 돈', 'line left');
  const soldOut = element('p', 'closing-note', page);
  const creditLeft = element('p', 'closing-note', page);
  const short = element('p', 'closing-note', page);
  const deposit = element(
    'p',
    'closing-note',
    page,
    `새 목표: 가게 보증금 ${won(DEPOSIT)}`,
  );

  return {
    page,
    reset() {
      page.classList.remove('skip');
      ramen.open(false);
      tips.open(false);
    },
    skip() {
      page.classList.add('skip');
      onRepayShown();
    },
    show({
      day,
      sales,
      money,
      payment,
      creditPayment,
      soldOut: ranOut,
      menus,
    }: Closing) {
      const earned = ramenTotal(sales) + tipTotal(sales);
      setText(total, won(earned));
      setText(ramen.sum, won(ramenTotal(sales)));
      for (const { menu, row, count, sum } of menuRows) {
        row.hidden = !menus.includes(menu);
        setText(count, `${MENU_NAME[menu]} ${sales.bowls[menu]}그릇`);
        setText(sum, won(sales.bowls[menu] * MENUS[menu].price));
      }
      setText(extra, won(sales.extra));
      setText(tips.sum, won(tipTotal(sales)));
      setText(best, won(sales.bestTips));
      setText(fast, won(sales.fastTips));
      if (broth.parentElement)
        broth.parentElement.hidden = sales.brothTips === 0;
      setText(broth, won(sales.brothTips));
      const paid = payment?.paid ?? 0;
      const lacking = payment ? payment.due - payment.paid : 0;
      const creditPaid = creditPayment?.paid ?? 0;
      const unpaid = creditPayment ? creditPayment.due - creditPaid : 0;
      setText(before, won(money + paid + creditPaid - earned));
      creditRow.hidden = !creditPayment;
      setText(creditRepay, won(creditPaid && -creditPaid));
      creditLeft.hidden = unpaid === 0 || day === LAST_DAY;
      setText(
        creditLeft,
        `외상 ${won(unpaid)}이 남았어요. 다음 정산에서 먼저 갚아요.`,
      );
      repayRow.hidden = !payment;
      setText(repay, won(paid && -paid));
      short.hidden = lacking === 0 || day === LAST_DAY;
      setText(short, `${won(lacking)} 모자라요. 다음 갚는 날 몫에 더해요.`);
      deposit.hidden = day !== DEPOSIT_DAY;
      setText(left, won(money));
      soldOut.hidden = !ranOut;
      const [only, ...others] = menus;
      setText(
        soldOut,
        only && !others.length
          ? `${MENU_NAME[only]}이 품절이었어요`
          : '모든 메뉴가 품절이었어요',
      );
      // 줄이 움직이지 않으면 animationstart가 오지 않는다.
      if (page.classList.contains('skip') || reducedMotion()) onRepayShown();
    },
  };
}

function createReputationPage(parent: HTMLElement, saves: () => boolean) {
  const page = element('div', '', parent);
  element('p', '', page, '오늘의 평판');
  const name = element('p', 'stage-name', page);
  const track = element('div', 'reputation-track', page);
  track.setAttribute('aria-hidden', 'true');
  const fill = element('div', 'reputation-fill', track);
  const changed = element('p', 'changed', page);
  changed.setAttribute('role', 'status');
  const reasons = element('div', '', page);
  const missed = element('p', 'closing-note', page);
  const discarded = element('p', 'closing-note', page);
  const saved = element(
    'p',
    'closing-note',
    page,
    '자동으로 저장돼요. 오래 열지 않으면 브라우저가 지울 수 있어요.',
  );

  const widen = (from: number, to: number, delay: number) =>
    fill.animate([{ width: `${from}%` }, { width: `${to}%` }], {
      delay,
      duration: BAR_MS,
      easing: 'ease-out',
      fill: 'backwards',
    });

  function move(before: number, after: number, lastDay: boolean) {
    for (const animation of fill.getAnimations()) animation.cancel();
    const [from, to] = [stageOf(before), stageOf(after)];
    const up = to > from;
    const arrive = () => {
      setText(name, STAGE_NAME[to] ?? '');
      fill.style.width = `${barPercent(after)}%`;
      changed.style.visibility = 'visible';
    };
    const moved = up ? '한 단계 올랐어요.' : '한 단계 내려갔어요.';
    const coming = up
      ? ' 내일부터 손님이 더 와요.'
      : ' 내일부터 손님이 덜 와요.';
    setText(changed, from === to ? '' : moved + (lastDay ? '' : coming));
    if (reducedMotion()) return arrive();
    if (from === to) {
      arrive();
      widen(barPercent(before), barPercent(after), BAR_DELAY_MS);
      return;
    }
    changed.style.visibility = 'hidden';
    setText(name, STAGE_NAME[from] ?? '');
    const end = up ? 100 : 0;
    fill.style.width = `${end}%`;
    widen(barPercent(before), end, BAR_DELAY_MS).onfinish = () => {
      arrive();
      widen(100 - end, barPercent(after), 0);
    };
  }

  return {
    page,
    show(state: Closing) {
      reasons.replaceChildren();
      for (const [outcome, word] of Object.entries(OUTCOME_WORD)) {
        const { people, points } = state.reviews[outcome as Outcome];
        if (people === 0) continue;
        const arrows = Math.min(
          MOST_ARROWS,
          Math.ceil(Math.abs(points) / POINTS_PER_ARROW),
        );
        const mark = line(reasons, `${word} ${people}명`);
        mark.className = points > 0 ? 'up' : 'down';
        mark.textContent = (points > 0 ? '▲' : '▼').repeat(arrows);
      }
      saved.hidden = state.day !== 1 || !saves();
      missed.hidden = state.missed === 0;
      setText(missed, `놓친 손님 ${state.missed}명`);
      discarded.hidden = state.discarded.length === 0;
      setText(discarded, discardedText(state.discarded));
      move(state.reputationBefore, state.reputation, state.day === LAST_DAY);
    },
  };
}

export function createClosing(
  root: HTMLElement,
  dispatch: (action: Action) => void,
  redoDay: () => void,
  { signal, saves, onRepayShown }: Session,
) {
  const sheet = element('section', 'closing', root);
  sheet.setAttribute('aria-label', '마감 정산');
  sheet.hidden = true;
  const body = element('div', 'closing-body', sheet);
  button('오늘을 처음부터', redoDay, sheet, 'ghost redo');
  const money = createMoneyPage(body, onRepayShown);
  const reputation = createReputationPage(body, saves);
  const tomorrow = element('div', '', body);
  const shop = createShop(tomorrow, dispatch);
  const foot = element('div', 'closing-foot', sheet);
  const turn = (label: string, page: ClosingPage) => {
    const node = button(
      label,
      () => dispatch({ kind: 'turnPage', page }),
      foot,
    );
    node.dataset.sound = 'page';
    return node;
  };
  const back = turn('이전', 'money');
  const prepare = turn('내일 준비', 'tomorrow');
  const finish = button('마무리', () => dispatch({ kind: 'finish' }), foot);
  const toNextDay = button(
    '다음 날로',
    () => dispatch({ kind: 'startNextDay' }),
    foot,
  );
  const pages: Readonly<
    Record<ClosingPage, { page: HTMLElement; buttons: HTMLButtonElement[] }>
  > = {
    money: { page: money.page, buttons: [turn('평판 보기', 'reputation')] },
    reputation: {
      page: reputation.page,
      buttons: [back, prepare, finish],
    },
    tomorrow: {
      page: tomorrow,
      buttons: [turn('이전', 'reputation'), toNextDay],
    },
  };
  for (const { buttons } of Object.values(pages))
    if (buttons.length > 1) buttons[0]?.classList.add('ghost');

  const showAll = () => {
    if (!sheet.hidden) money.skip();
  };
  document.addEventListener('pointerdown', showAll, { signal });
  document.addEventListener('keydown', showAll, { signal });

  let shown: ClosingPage | undefined;

  return {
    render(state: GameState) {
      sheet.hidden = state.phase !== 'closing';
      if (state.phase !== 'closing') {
        shown = undefined;
        shop.reset();
        return;
      }
      if (state.page === 'tomorrow') {
        shop.render(state);
        const count = state.picked.length;
        setText(toNextDay, count ? `${count}개 사고 다음 날로` : '다음 날로');
      } else shop.reset();
      if (state.page === shown) return;
      if (shown === undefined) money.reset();
      else if (shown === 'money') money.skip();
      shown = state.page;
      for (const [name, { page, buttons }] of Object.entries(pages)) {
        page.hidden = name !== state.page;
        for (const node of buttons) node.hidden = name !== state.page;
      }
      if (state.page === 'reputation') {
        prepare.hidden = state.day === LAST_DAY;
        finish.hidden = state.day !== LAST_DAY;
      }
      sheet.classList.toggle('shopping', state.page === 'tomorrow');
      body.scrollTop = 0;
      money.show(state);
      if (state.page === 'reputation') reputation.show(state);
    },
    coveredByLedger: () => coveredBy(sheet),
  };
}
