import {
  type Action,
  type ClosingPage,
  type GameState,
  ramenTotal,
  tipTotal,
} from '../sim/game';
import { guestsPerNight, type Outcome, stageOf } from '../sim/reputation';
import { REPUTATION, SOY_RAMEN_PRICE } from '../sim/rules';
import { button, element, setText, won } from './dom';

type Closing = Extract<GameState, { phase: 'closing' }>;

const STAGE_NAME = [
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

function createMoneyPage(parent: HTMLElement) {
  const page = element('div', 'money', parent);
  const first = element('div', '', page);
  element('p', '', first, '오늘 번 돈');
  const total = element('p', 'earned', first);
  const ramen = fold(page, '라멘');
  const bowls = element('p', 'sub', ramen.detail);
  const bowlCount = element('span', '', bowls);
  const bowlSum = element('span', '', bowls);
  const extra = line(ramen.detail, '토핑 추가', 'sub');
  const tips = fold(page, '팁');
  const best = line(tips.detail, '최고 등급 팁', 'sub');
  const fast = line(tips.detail, '빠른 팁', 'sub');
  const before = line(page, '영업 전에 있던 돈');
  const left = line(page, '남은 돈', 'line left');
  const soldOut = element(
    'p',
    'closing-note',
    page,
    '간장 라멘이 품절이었어요',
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
    },
    show({ sales, money, soldOut: ranOut }: Closing) {
      const earned = ramenTotal(sales) + tipTotal(sales);
      setText(total, won(earned));
      setText(ramen.sum, won(ramenTotal(sales)));
      setText(bowlCount, `간장 라멘 ${sales.bowls}그릇`);
      setText(bowlSum, won(sales.bowls * SOY_RAMEN_PRICE));
      setText(extra, won(sales.extra));
      setText(tips.sum, won(tipTotal(sales)));
      setText(best, won(sales.bestTips));
      setText(fast, won(sales.fastTips));
      setText(before, won(money - earned));
      setText(left, won(money));
      soldOut.hidden = !ranOut;
    },
  };
}

function createReputationPage(parent: HTMLElement) {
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

  const widen = (from: number, to: number, delay: number) =>
    fill.animate([{ width: `${from}%` }, { width: `${to}%` }], {
      delay,
      duration: BAR_MS,
      easing: 'ease-out',
      fill: 'backwards',
    });

  function move(before: number, after: number) {
    for (const animation of fill.getAnimations()) animation.cancel();
    const [from, to] = [stageOf(before), stageOf(after)];
    const up = to > from;
    const arrive = () => {
      setText(name, STAGE_NAME[to] ?? '');
      fill.style.width = `${barPercent(after)}%`;
      changed.style.visibility = 'visible';
    };
    setText(
      changed,
      from === to
        ? ''
        : up
          ? '한 단계 올랐어요. 내일부터 손님이 더 와요.'
          : '한 단계 내려갔어요. 내일부터 손님이 덜 와요.',
    );
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return arrive();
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
      missed.hidden = state.missed === 0;
      setText(missed, `놓친 손님 ${state.missed}명`);
      move(state.reputationBefore, state.reputation);
    },
  };
}

export function createClosing(
  root: HTMLElement,
  dispatch: (action: Action) => void,
) {
  const sheet = element('section', 'closing', root);
  sheet.setAttribute('aria-label', '마감 정산');
  sheet.hidden = true;
  const body = element('div', 'closing-body', sheet);
  const money = createMoneyPage(body);
  const reputation = createReputationPage(body);
  const tomorrow = element('div', '', body);
  const coming = element('p', 'earned', tomorrow);
  const foot = element('div', 'closing-foot', sheet);
  const turn = (label: string, page: ClosingPage) =>
    button(label, () => dispatch({ kind: 'turnPage', page }), foot);
  const pages: Readonly<
    Record<ClosingPage, { page: HTMLElement; buttons: HTMLButtonElement[] }>
  > = {
    money: { page: money.page, buttons: [turn('평판 보기', 'reputation')] },
    reputation: {
      page: reputation.page,
      buttons: [turn('이전', 'money'), turn('내일 준비', 'tomorrow')],
    },
    tomorrow: {
      page: tomorrow,
      buttons: [
        turn('이전', 'reputation'),
        button('다음 날로', () => dispatch({ kind: 'startNextDay' }), foot),
      ],
    },
  };
  for (const { buttons } of Object.values(pages))
    if (buttons.length > 1) buttons[0]?.classList.add('ghost');

  const showAll = () => {
    if (!sheet.hidden) money.skip();
  };
  document.addEventListener('pointerdown', showAll);
  document.addEventListener('keydown', showAll);

  let shown: ClosingPage | undefined;

  return {
    render(state: GameState) {
      sheet.hidden = state.phase !== 'closing';
      if (state.phase !== 'closing') {
        shown = undefined;
        return;
      }
      if (state.page === shown) return;
      if (shown === undefined) money.reset();
      else if (shown === 'money') money.skip();
      shown = state.page;
      for (const [name, { page, buttons }] of Object.entries(pages)) {
        page.hidden = name !== state.page;
        for (const node of buttons) node.hidden = name !== state.page;
      }
      body.scrollTop = 0;
      money.show(state);
      if (state.page === 'reputation') reputation.show(state);
      setText(
        coming,
        `내일 손님 ${guestsPerNight(state.day + 1, state.reputation)}명`,
      );
    },
    /** 장부가 화면 오른쪽이나 아래에서 가리는 너비와 높이 */
    covered() {
      const { offsetWidth: width, offsetHeight: height } = sheet;
      return width < root.clientWidth
        ? { right: width, bottom: 0 }
        : { right: 0, bottom: height };
    },
  };
}
