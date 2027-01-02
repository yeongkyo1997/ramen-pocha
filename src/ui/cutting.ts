import {
  CHASHU_BOTTOM,
  CHASHU_RIGHT,
  CHASHU_TOP,
  type ChashuCutting,
  type Cutting,
  type CutWord,
  chashuLine,
  EGG_CENTER,
  EGG_RADIUS,
  type EggCutting,
  gripPoint,
  gripped,
  NEGI_LINE_Y,
  NEGI_RIGHT,
  type NegiCutting,
  negiEdge,
  type Point,
  pushedOut,
  SHELL_ANGLES,
  sliceScore,
} from '../sim/cutting';
import type { Action, CutSaid, GameState } from '../sim/game';
import {
  CHASHU_SLICE_WIDTH,
  CHASHU_SLICES,
  EGG_TAPS,
  EGGS_PER_CUT,
  NEGI_SLICE_WIDTH,
  NEGI_SLICES,
} from '../sim/rules';
import { element, setText } from './dom';

const WORD: Readonly<Record<CutWord, string>> = {
  perfect: '딱!',
  thick: '두꺼워요',
  thin: '얇아요',
  tap: '톡',
  peeled: '쏙!',
  torn: '흰자가 뜯겼어요',
  straight: '곧아요!',
  crooked: '삐뚤어요',
};
const HINT: Readonly<Record<Cutting['ingredient'], string>> = {
  negi: '점선에 맞춰 파를 위에서 아래로 그어요',
  egg: '세 번 두드리고, 껍질 조각을 바깥으로 밀어요',
  chashu: '점선을 따라 덩이 위에서 아래 끝까지 곧게 그어요',
};
const ARM_Y = 185;
const NEGI_LEFT = 40;
const CHASHU_LEFT = 50;

const said = ({ word, score }: NonNullable<CutSaid>) =>
  [word && WORD[word], score !== null && `솜씨 ${Math.round(score)}점`]
    .filter(Boolean)
    .join(' · ');

function shape<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Readonly<Record<string, string | number>>,
  parent: Element,
) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes))
    node.setAttribute(name, String(value));
  parent.append(node);
  return node;
}

const egg = (parent: Element, x: number, y: number, r: number, fill: string) =>
  shape('ellipse', { cx: x, cy: y, rx: r * 0.78, ry: r, fill }, parent);

function drawNegi(parent: Element, cutting: NegiCutting) {
  const edge = negiEdge(cutting);
  shape(
    'rect',
    {
      x: NEGI_LEFT,
      y: NEGI_LINE_Y - 17,
      width: Math.max(edge - NEGI_LEFT, 0),
      height: 34,
      rx: 6,
      fill: '#4f9d3c',
    },
    parent,
  );
  shape(
    'ellipse',
    { cx: edge, cy: NEGI_LINE_Y, rx: 5, ry: 17, fill: '#d9efb8' },
    parent,
  );
  cutting.widths.forEach((width, index) => {
    const x = 120 + (index % 8) * 24;
    const y = 285 + Math.floor(index / 8) * 34;
    shape(
      'ellipse',
      {
        cx: x,
        cy: y,
        rx: Math.max(3, width * 0.3),
        ry: 15,
        fill: sliceScore(width) >= 90 ? '#8fd46a' : '#6d9e50',
        stroke: '#e4f5c6',
        'stroke-width': 3,
        transform: `rotate(${((index * 37) % 60) - 30} ${x} ${y})`,
      },
      parent,
    );
  });
  const guide = edge - NEGI_SLICE_WIDTH;
  if (guide >= NEGI_RIGHT - NEGI_SLICE_WIDTH * NEGI_SLICES)
    shape(
      'line',
      {
        x1: guide,
        x2: guide,
        y1: NEGI_LINE_Y - 45,
        y2: NEGI_LINE_Y + 45,
        stroke: '#fff',
        'stroke-width': 3,
        'stroke-dasharray': '6 5',
      },
      parent,
    );
}

function drawChashu(parent: Element, cutting: ChashuCutting) {
  const line = chashuLine(cutting);
  const edge = line + CHASHU_SLICE_WIDTH;
  const height = CHASHU_BOTTOM - CHASHU_TOP;
  const middle = CHASHU_TOP + height / 2;
  shape(
    'rect',
    {
      x: CHASHU_LEFT,
      y: CHASHU_TOP,
      width: Math.max(edge - CHASHU_LEFT, 0),
      height,
      rx: 24,
      fill: '#8f4a2b',
    },
    parent,
  );
  shape(
    'ellipse',
    { cx: edge, cy: middle, rx: 13, ry: height / 2 - 2, fill: '#d98f6c' },
    parent,
  );
  cutting.scores.forEach((score, index) => {
    const cx = CHASHU_RIGHT - 300 + index * 44;
    shape(
      'circle',
      {
        cx,
        cy: 325,
        r: 19,
        fill: score >= 85 ? '#d98f6c' : '#a9684a',
        stroke: '#f6d9c0',
        'stroke-width': 3,
      },
      parent,
    );
  });
  if (cutting.scores.length < CHASHU_SLICES)
    shape(
      'line',
      {
        x1: line,
        x2: line,
        y1: CHASHU_TOP - 25,
        y2: CHASHU_BOTTOM + 25,
        stroke: '#fff',
        'stroke-width': 3,
        'stroke-dasharray': '6 5',
      },
      parent,
    );
}

function wedge(angle: number) {
  const at = (turn: number) =>
    `${EGG_CENTER.x + Math.cos(turn) * EGG_RADIUS.x} ${EGG_CENTER.y + Math.sin(turn) * EGG_RADIUS.y}`;
  return `M${EGG_CENTER.x} ${EGG_CENTER.y} L${at(angle - Math.PI / 4)} A${EGG_RADIUS.x} ${EGG_RADIUS.y} 0 0 1 ${at(angle + Math.PI / 4)} Z`;
}

function drawEgg(parent: Element, { shell, taps, done }: EggCutting) {
  shape(
    'ellipse',
    {
      cx: EGG_CENTER.x,
      cy: EGG_CENTER.y,
      rx: EGG_RADIUS.x,
      ry: EGG_RADIUS.y,
      fill: '#fffaf0',
    },
    parent,
  );
  const cracked = taps >= EGG_TAPS;
  const pieces = SHELL_ANGLES.map((angle, piece) => {
    const group = shape('g', {}, parent);
    const grip = gripPoint(angle);
    if (shell[piece] === 'torn')
      shape(
        'circle',
        { cx: grip.x, cy: grip.y, r: 12, fill: '#d8cfc0' },
        group,
      );
    if (shell[piece] !== 'on') return group;
    shape(
      'path',
      {
        d: wedge(angle),
        fill: '#c98f62',
        stroke: cracked ? '#7a4c2c' : 'none',
        'stroke-width': 2,
      },
      group,
    );
    if (cracked)
      shape(
        'line',
        {
          x1: grip.x,
          y1: grip.y,
          x2: grip.x + Math.cos(angle) * 30,
          y2: grip.y + Math.sin(angle) * 30,
          stroke: '#fff',
          'stroke-width': 5,
          'stroke-linecap': 'round',
        },
        group,
      );
    return group;
  });
  if (!cracked)
    for (let crack = 0; crack < taps; crack += 1)
      shape(
        'polyline',
        {
          points: `${160 + crack * 30},150 ${178 + crack * 30},175 ${166 + crack * 30},190 ${180 + crack * 30},215`,
          fill: 'none',
          stroke: '#7a4c2c',
          'stroke-width': 4,
        },
        parent,
      );
  for (let index = 0; index < EGGS_PER_CUT; index += 1)
    egg(
      parent,
      140 + index * 60,
      368,
      18,
      index < done ? '#fffaf0' : '#c98f62',
    );
  return pieces;
}

const progress = (cutting: Cutting) => {
  if (cutting.ingredient === 'negi')
    return `${cutting.widths.length} / ${NEGI_SLICES}`;
  if (cutting.ingredient === 'chashu')
    return `${cutting.scores.length} / ${CHASHU_SLICES}`;
  const taps =
    cutting.taps < EGG_TAPS ? ` · 두드리기 ${cutting.taps} / ${EGG_TAPS}` : '';
  return `깐 달걀 ${cutting.done} / ${EGGS_PER_CUT}${taps}`;
};

type Drag = {
  readonly id: number;
  readonly from: Point;
  readonly at: number;
  last: Point;
  armed: boolean;
  readonly path: Point[];
  trail: SVGPolylineElement | null;
};

export function createCuttingBoard(
  root: HTMLElement,
  dispatch: (action: Action) => void,
) {
  const result = element('p', 'cut-result', root);
  result.setAttribute('role', 'status');
  const layer = element('div', 'cutting', root);
  const head = element('div', 'cutting-head', layer);
  const hint = element('p', '', head);
  const count = element('p', '', head);
  const word = element('p', 'cut-word', head);
  word.setAttribute('role', 'status');
  const svg = shape(
    'svg',
    { viewBox: '0 60 400 340', role: 'img', 'aria-label': '도마' },
    layer,
  );
  shape(
    'rect',
    { x: 5, y: 65, width: 390, height: 330, rx: 18, fill: '#b98350' },
    svg,
  );
  const drawing = shape('g', {}, svg);

  let cutting: Cutting | null = null;
  let heard: CutSaid = null;
  let pieces: readonly SVGGElement[] = [];
  let drag: Drag | null = null;

  const pointOn = ({ clientX, clientY }: PointerEvent): Point => {
    const matrix = svg.getScreenCTM()?.inverse();
    const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(matrix);
    return { x, y };
  };

  const push = (piece: SVGGElement | undefined, by: number, angle: number) =>
    piece?.setAttribute(
      'transform',
      `translate(${Math.cos(angle) * by} ${Math.sin(angle) * by})`,
    );

  const drop = () => {
    for (const piece of pieces) piece.removeAttribute('transform');
    drag?.trail?.remove();
    drag = null;
  };

  svg.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag || !cutting) return;
    const from = pointOn(event);
    if (cutting.ingredient === 'egg' && cutting.taps < EGG_TAPS) {
      dispatch({ kind: 'tapEgg', at: from });
      return;
    }
    svg.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId,
      from,
      at: event.timeStamp,
      last: from,
      armed: from.y < ARM_Y,
      path: [from],
      trail:
        cutting.ingredient === 'chashu'
          ? shape(
              'polyline',
              {
                fill: 'none',
                stroke: '#ffef9e',
                'stroke-width': 4,
                'stroke-linecap': 'round',
              },
              svg,
            )
          : null,
    };
  });

  svg.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId || !cutting) return;
    const to = pointOn(event);
    const { from, last } = drag;
    drag.last = to;
    if (cutting.ingredient === 'chashu') {
      const { path, trail } = drag;
      path.push(to);
      trail?.setAttribute(
        'points',
        path.map(({ x, y }) => `${x},${y}`).join(' '),
      );
      const before = cutting;
      if (to.y >= CHASHU_BOTTOM) dispatch({ kind: 'carve', path });
      if (cutting !== before) drop();
      return;
    }
    if (cutting.ingredient === 'negi') {
      if (drag.armed && last.y < NEGI_LINE_Y && to.y >= NEGI_LINE_Y) {
        drag.armed = false;
        dispatch({ kind: 'slice', from: last, to });
      } else if (to.y < ARM_Y) drag.armed = true;
      return;
    }
    const piece = gripped(cutting, from);
    if (piece === null) return;
    push(pieces[piece], pushedOut(piece, from, to), SHELL_ANGLES[piece] ?? 0);
    const before = cutting;
    dispatch({ kind: 'peelEgg', from, to, ms: event.timeStamp - drag.at });
    if (cutting !== before) drag = null;
  });

  for (const type of [
    'pointerup',
    'pointercancel',
    'lostpointercapture',
  ] as const)
    svg.addEventListener(type, (event) => {
      if (drag?.id === event.pointerId) drop();
    });

  return {
    render(state: GameState) {
      const prep = state.phase === 'prep' ? state : undefined;
      const next = prep?.cutting ?? null;
      const news = prep?.said ?? null;

      result.hidden = Boolean(next) || !news || news.score === null;
      if (news !== heard) {
        heard = news;
        const text = news ? said(news) : '';
        for (const node of [word, result]) {
          setText(node, text);
          node.getAnimations().forEach((animation) => {
            animation.cancel();
            animation.play();
          });
        }
      }

      layer.classList.toggle('open', Boolean(next));
      if (next === cutting) return;
      cutting = next;
      if (!next) {
        drop();
        return;
      }
      setText(hint, HINT[next.ingredient]);
      setText(count, progress(next));
      drawing.replaceChildren();
      pieces = next.ingredient === 'egg' ? drawEgg(drawing, next) : [];
      if (next.ingredient === 'negi') drawNegi(drawing, next);
      if (next.ingredient === 'chashu') drawChashu(drawing, next);
    },
  };
}
