import {
  type Action,
  type GameState,
  type Night,
  reduce,
  type SeatIndex,
} from '../sim/game';
import {
  BASKET_INDEXES,
  type BasketIndex,
  brothIncludingPour,
  brothVerdict,
  cookedMs,
  hungNoodle,
  type Kitchen,
  noodleVerdict,
  type Said,
  type Verdict,
  waterVerdict,
} from '../sim/kitchen';
import { toppingsOf } from '../sim/menu';
import {
  BROTH_GOOD_MS,
  BROTH_MAX_MS,
  BROTHS,
  type BrothId,
  NOODLE_GOOD_MS,
  TOPPINGS,
  type Topping,
  WATER_GOOD_MS,
} from '../sim/rules';
import { brothsOf, gearOf } from '../sim/shop';
import type { Placement, ScreenRect } from '../stage/stage';
import { element, setText, tapButton } from './dom';
import { BROTH_NAME } from './names';

const SEATS: readonly SeatIndex[] = [0, 1, 2];
const BASKET_NAME = ['왼쪽 건지개', '오른쪽 건지개', '세 번째 건지개'] as const;
const BOWL_NAME = ['왼쪽 그릇', '가운데 그릇', '오른쪽 그릇'] as const;
const TUB_NAME: Readonly<Record<Topping, string>> = {
  negi: '파 통',
  egg: '달걀 통',
  chashu: '차슈 통',
};
const SAID_MS = 1_200;
const NOODLE_SCALE_MS = 16_000;
const WATER_SCALE_MS = 2_300;

const NOODLE_WORD: Readonly<Record<Verdict, string>> = {
  under: '덜 익었어요',
  good: '탱글탱글!',
  over: '불었어요',
};
const WATER_WORD: Readonly<Record<Verdict, string>> = {
  under: '물이 많아요',
  good: '물기 딱 좋아요!',
  over: '식었어요',
};
const BROTH_WORD: Readonly<Record<Verdict, string>> = {
  under: '조금 더!',
  good: '딱 좋아요!',
  over: '넘쳤어요!',
};

function wordFor(kitchen: Kitchen, { part, seat }: NonNullable<Said>) {
  const { broth } = kitchen.bowls[seat];
  if (part === 'broth') return broth ? BROTH_WORD[brothVerdict(broth.ms)] : '';
  const noodle =
    part === 'rack' ? kitchen.rack?.noodle : kitchen.bowls[seat].noodle;
  if (!noodle) return '';
  const boiled = noodleVerdict(noodle);
  const water = waterVerdict(noodle);
  if (water === 'good') return NOODLE_WORD[boiled];
  return boiled === 'good'
    ? WATER_WORD[water]
    : `${NOODLE_WORD[boiled]} · ${WATER_WORD[water]}`;
}

const POT_NAME: Readonly<Record<BrothId, string>> = {
  soy: '간장 솥',
  pork: '돼지뼈 솥',
};

function potStatusText(
  { pots, stock, owned }: GameState,
  { reboils, elapsed }: Night,
  broth: BrothId,
) {
  const pot = pots[broth];
  const reboil = reboils[broth];
  if (pot) return `${pot.servings}그릇`;
  if (reboil) return `${Math.ceil((reboil.readyAt - elapsed) / 1_000)}초 뒤`;
  if (stock.bone >= gearOf(owned).potBones) return '끓이기';
  return stock.bone > 0 ? '뼈 모자람' : '뼈 없음';
}

function holdButton(
  parent: HTMLElement,
  name: string,
  press: Action,
  release: Action,
  dispatch: (action: Action) => void,
) {
  const node = element('button', 'hit', parent);
  node.type = 'button';
  node.setAttribute('aria-label', name);
  let by: number | 'key' | null = null;
  const down = (source: number | 'key') => {
    by = source;
    dispatch(press);
  };
  const up = (source: number | 'key') => {
    if (by !== source) return;
    by = null;
    dispatch(release);
  };
  node.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    node.setPointerCapture(event.pointerId);
    down(event.pointerId);
  });
  for (const type of [
    'pointerup',
    'pointercancel',
    'lostpointercapture',
  ] as const)
    node.addEventListener(type, (event) => up(event.pointerId));
  const isPressKey = (key: string) => key === ' ' || key === 'Enter';
  node.addEventListener('keydown', (event) => {
    if (!isPressKey(event.key)) return;
    event.preventDefault();
    if (!event.repeat) down('key');
  });
  node.addEventListener('keyup', (event) => {
    if (isPressKey(event.key)) up('key');
  });
  node.addEventListener('blur', () => up('key'));
  node.addEventListener('contextmenu', (event) => event.preventDefault());
  return node;
}

function gauge(
  parent: HTMLElement,
  name: string,
  scale: number,
  [least, most]: readonly [number, number],
) {
  const row = element('div', 'gauge', parent);
  element('span', 'gauge-name', row, name);
  const track = element('div', 'track', row);
  const fill = element('div', 'fill', track);
  const zone = element('div', 'zone', track);
  zone.style.left = `${(least / scale) * 100}%`;
  zone.style.width = `${((most - least) / scale) * 100}%`;
  return (value: number) => {
    fill.style.width = `${Math.min(value / scale, 1) * 100}%`;
  };
}

const MIN_HIT = 44;

/** 누르는 영역은 가운데를 지키며 44px 이상으로 넓힌다. */
function grown({ x, y, width, height }: ScreenRect): ScreenRect {
  const w = Math.max(width, MIN_HIT);
  const h = Math.max(height, MIN_HIT);
  return {
    x: x - (w - width) / 2,
    y: y - (h - height) / 2,
    width: w,
    height: h,
  };
}

function put(node: HTMLElement, rect: ScreenRect) {
  const { x, y, width, height } = grown(rect);
  node.style.translate = `${x}px ${y}px`;
  node.style.width = `${width}px`;
  node.style.height = `${height}px`;
}

/**
 * 한 줄에 놓인 영역을 겹치지 않게 벌리되 옮기는 거리를 가장 작게 하고, `bottom` 아래로 내려가지 않게 올린다.
 * 돌려주는 순서는 받은 순서다.
 */
function apart(rects: readonly ScreenRect[], bottom: number) {
  const boxes = rects.map(grown);
  const order = boxes
    .map((_, index) => index)
    .sort((a, b) => (boxes[a]?.x ?? 0) - (boxes[b]?.x ?? 0));
  let width = 0;
  const groups: { sum: number; indexes: number[]; offsets: number[] }[] = [];
  for (const index of order) {
    const box = boxes[index] as ScreenRect;
    let group = { sum: box.x - width, indexes: [index], offsets: [width] };
    width += box.width;
    let last = groups.at(-1);
    while (
      last &&
      last.sum / last.indexes.length > group.sum / group.indexes.length
    ) {
      groups.pop();
      group = {
        sum: last.sum + group.sum,
        indexes: [...last.indexes, ...group.indexes],
        offsets: [...last.offsets, ...group.offsets],
      };
      last = groups.at(-1);
    }
    groups.push(group);
  }
  for (const { sum, indexes, offsets } of groups)
    for (const [at, index] of indexes.entries()) {
      const box = boxes[index] as ScreenRect;
      const middle = box.y + box.height / 2;
      boxes[index] = {
        ...box,
        x: sum / indexes.length + (offsets[at] ?? 0),
        y: middle < bottom ? Math.min(box.y, bottom - box.height) : box.y,
      };
    }
  return boxes;
}

export function createCooking(
  root: HTMLElement,
  dispatch: (action: Action) => void,
) {
  const layer = element('div', 'cooking', root);

  const baskets = BASKET_INDEXES.map((basket: BasketIndex) => {
    const node = holdButton(
      layer,
      BASKET_NAME[basket],
      { kind: 'pressBasket', basket },
      { kind: 'releaseBasket', basket },
      dispatch,
    );
    const gauges = element('div', 'gauges above', layer);
    return {
      node,
      gauges,
      boil: gauge(gauges, '면', NOODLE_SCALE_MS, NOODLE_GOOD_MS),
      water: gauge(gauges, '물', WATER_SCALE_MS, WATER_GOOD_MS),
    };
  });

  const pots = BROTHS.map((broth) => ({
    broth,
    node: holdButton(
      layer,
      POT_NAME[broth],
      { kind: 'pressPot', broth },
      { kind: 'releasePot' },
      dispatch,
    ),
    status: element('p', 'pot-status', layer),
  }));

  const takeNoodle: Action = { kind: 'pressRack' };
  const rack = {
    node: tapButton('', () => dispatch(takeNoodle), layer, 'hit'),
    gauges: element('div', 'gauges above', layer),
  };
  rack.node.setAttribute('aria-label', '면 받침대');
  const hung = gauge(rack.gauges, '면', NOODLE_SCALE_MS, NOODLE_GOOD_MS);

  const tubs = TOPPINGS.map((topping) => {
    const add: Action = { kind: 'addTopping', topping };
    const node = tapButton('', () => dispatch(add), layer, 'hit');
    node.setAttribute('aria-label', TUB_NAME[topping]);
    return { topping, add, node };
  });

  const bowls = SEATS.map((seat) => {
    const node = tapButton(
      '',
      () => dispatch({ kind: 'selectBowl', seat }),
      layer,
      'hit bowl',
    );
    node.setAttribute('aria-label', BOWL_NAME[seat]);
    const gauges = element('div', 'gauges', layer);
    return {
      node,
      gauges,
      broth: gauge(gauges, '육수', BROTH_MAX_MS, BROTH_GOOD_MS),
    };
  });

  let selected: SeatIndex | null = null;
  const tools = element('div', 'bowl-tools', layer);
  const remove = tapButton(
    '빼기',
    () => dispatch({ kind: 'removeTopping' }),
    tools,
    'ghost',
  );
  const empty = tapButton(
    '비우기',
    () => {
      if (selected !== null) dispatch({ kind: 'emptyBowl', seat: selected });
    },
    tools,
    'ghost',
  );
  const word = element('p', 'word', layer);
  word.setAttribute('role', 'status');

  return {
    render(state: GameState) {
      layer.hidden = state.phase !== 'service';
      if (state.phase !== 'service') return;
      const { kitchen, elapsed } = state.night;
      const { hold } = kitchen;

      const gear = gearOf(state.owned);
      baskets.forEach(({ node, gauges, boil, water }, index) => {
        node.hidden = index >= gear.baskets;
        gauges.hidden = node.hidden;
        const basket = kitchen.baskets[index as BasketIndex];
        const draining =
          hold?.kind === 'drain' && hold.basket === index ? hold : undefined;
        const drainMs = draining ? elapsed - draining.since : 0;
        boil(
          basket
            ? cookedMs({
                boiledMs: elapsed - basket.droppedAt - drainMs,
                drainMs,
              })
            : 0,
        );
        water(drainMs);
      });

      rack.node.hidden = !gear.noodleStand;
      rack.gauges.hidden = rack.node.hidden;
      rack.node.disabled = reduce(state, takeNoodle) === state;
      hung(kitchen.rack ? cookedMs(hungNoodle(kitchen.rack, elapsed)) : 0);

      const owned = brothsOf(state.owned);
      for (const { broth, node, status } of pots) {
        node.hidden = !owned.includes(broth);
        status.hidden = node.hidden;
        setText(
          status,
          `${BROTH_NAME[broth].replace(' 육수', '')}\n${potStatusText(state, state.night, broth)}`,
        );
      }

      selected = kitchen.selected;
      bowls.forEach(({ node, broth }, index) => {
        const seat = index as SeatIndex;
        node.setAttribute('aria-pressed', String(selected === seat));
        broth(brothIncludingPour(kitchen, seat, elapsed));
      });
      const used = toppingsOf(state.menus);
      for (const { topping, add, node } of tubs) {
        node.hidden = !used.includes(topping);
        node.disabled = reduce(state, add) === state;
      }
      remove.disabled = reduce(state, { kind: 'removeTopping' }) === state;
      empty.disabled =
        selected === null ||
        reduce(state, { kind: 'emptyBowl', seat: selected }) === state;

      const { said } = kitchen;
      setText(
        word,
        said && elapsed - said.at < SAID_MS ? wordFor(kitchen, said) : '',
      );
      word.hidden = !word.textContent;
    },
    place(placement: Placement) {
      const row = [
        ...baskets.map(({ node, gauges }, index) => ({
          node,
          gauges,
          rect: placement.baskets[index] as ScreenRect,
        })),
        ...tubs.map(({ topping, node }) => ({
          node,
          gauges: null,
          rect: placement.tubs[topping],
        })),
      ].filter(({ node }) => !node.hidden);
      const spread = apart(
        row.map(({ rect }) => rect),
        Math.min(...placement.bowls.map(grown).map(({ y }) => y)),
      );
      for (const [index, { node, gauges, rect }] of row.entries()) {
        const box = spread[index] as ScreenRect;
        put(node, box);
        if (!gauges) continue;
        const moved = box.x - grown(rect).x;
        gauges.style.translate = `${rect.x + moved}px ${rect.y}px`;
        gauges.style.width = `${rect.width}px`;
      }
      put(rack.node, placement.rack);
      rack.gauges.style.translate = `${placement.rack.x}px ${placement.rack.y}px`;
      rack.gauges.style.width = `${placement.rack.width}px`;
      bowls.forEach(({ node, gauges }, index) => {
        const rect = placement.bowls[index];
        if (!rect) return;
        put(node, rect);
        const below = rect.y + Math.max(rect.height, MIN_HIT);
        gauges.style.translate = `${rect.x}px ${below}px`;
        gauges.style.width = `${rect.width}px`;
      });
      for (const { broth, node, status } of pots) {
        const rect = placement.pots[broth];
        put(node, rect);
        const { x, y, width } = rect;
        status.style.translate = `calc(${x + width / 2}px - 50%) calc(${y}px - 100%)`;
      }
    },
  };
}
