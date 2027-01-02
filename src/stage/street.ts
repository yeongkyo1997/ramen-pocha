import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Ground = 'plain' | 'wet' | 'snowy';

export type StreetLook = {
  readonly lamps: number;
  readonly puddleReflection: number;
  readonly puddles: boolean;
};

type Sign = {
  readonly text: string;
  readonly bg: string;
  readonly fg: string;
  readonly vertical?: boolean;
};

type Windows = readonly [left: number | null, right: number | null];

type Units = {
  shutter: { sign?: Sign; upstairs: Windows; vacant?: true };
  shop: { sign?: Sign; upstairs: Windows; awning: number };
  door: { sign?: Sign; upstairs: Windows };
  alley: object;
};

type Unit<K extends keyof Units = keyof Units> = {
  [P in K]: { readonly kind: P; readonly width: number } & Units[P];
}[K];

type Props = 'pole' | 'vending' | 'boxes' | 'plant';
type Prop = { readonly kind: Props; readonly x: number };

type Side = {
  readonly z: number;
  readonly turn: number;
  readonly blocksCounter: (camera: THREE.Vector3) => boolean;
  readonly units: readonly Unit[];
  readonly props: readonly Prop[];
};

const DARK = null;
const AMBER = 0xffb45c;
const CREAM = 0xffd08a;
const ORANGE = 0xff8a3c;
const PALE = 0xffe2a8;

const BARBER: Sign = {
  text: '이발',
  bg: '#fff3df',
  fg: '#b3261e',
  vertical: true,
};
const HARDWARE: Sign = { text: '철물', bg: '#e0a020', fg: '#2b1810' };
const RICE: Sign = { text: '쌀집', bg: '#3d6a4a', fg: '#fff3df' };
const SNACKS: Sign = { text: '분식', bg: '#c8402c', fg: '#fff3df' };
const LAUNDRY: Sign = {
  text: '세탁',
  bg: '#2f6a5a',
  fg: '#fff3df',
  vertical: true,
};
const SIGNS = [BARBER, HARDWARE, RICE, SNACKS, LAUNDRY];

const STREET_END = 9;
const WIRE_HEIGHTS = [3, 3.15, 3.4] as const;
const WHITE_CELLS = 1;

const SIDES: readonly Side[] = [
  {
    z: -2.3,
    turn: 0,
    blocksCounter: ({ y, z }) => y > WIRE_HEIGHTS[0] - 0.05 && z < -1.3,
    units: [
      { kind: 'shop', width: 2.6, awning: 0x3d6a8a, upstairs: [DARK, AMBER] },
      { kind: 'shutter', width: 2.4, sign: RICE, upstairs: [DARK, DARK] },
      { kind: 'alley', width: 1 },
      { kind: 'door', width: 2.5, sign: BARBER, upstairs: [CREAM, DARK] },
      { kind: 'shutter', width: 2.4, upstairs: [DARK, DARK], vacant: true },
      {
        kind: 'shop',
        width: 2.6,
        awning: 0x4a7a4a,
        sign: HARDWARE,
        upstairs: [DARK, ORANGE],
      },
      { kind: 'alley', width: 1.4 },
      { kind: 'door', width: 2.3, upstairs: [PALE, DARK] },
      { kind: 'shutter', width: 2.4, upstairs: [DARK, AMBER] },
    ],
    props: [
      { kind: 'pole', x: -2.35 },
      { kind: 'boxes', x: -1.4 },
      { kind: 'plant', x: 1.95 },
      { kind: 'vending', x: 2.65 },
      { kind: 'boxes', x: 4.9 },
    ],
  },
  {
    z: 4.3,
    turn: Math.PI,
    blocksCounter: ({ z }) => z > 3.3,
    units: [
      { kind: 'shutter', width: 2.5, upstairs: [DARK, CREAM] },
      { kind: 'shop', width: 2.6, awning: 0x8a6a2c, upstairs: [AMBER, DARK] },
      { kind: 'door', width: 2.3, upstairs: [DARK, DARK] },
      { kind: 'alley', width: 1.4 },
      {
        kind: 'shop',
        width: 2.6,
        awning: 0xb84a34,
        sign: SNACKS,
        upstairs: [PALE, DARK],
      },
      { kind: 'door', width: 2.3, sign: LAUNDRY, upstairs: [DARK, ORANGE] },
      { kind: 'shutter', width: 2.5, upstairs: [DARK, DARK] },
      { kind: 'shop', width: 2.5, awning: 0x3d7a6a, upstairs: [CREAM, AMBER] },
    ],
    props: [
      { kind: 'vending', x: -1 },
      { kind: 'boxes', x: 0.4 },
      { kind: 'pole', x: 1.9 },
      { kind: 'plant', x: 2.5 },
      { kind: 'boxes', x: -2.9 },
    ],
  },
];

const GROUND_M = 40;
const COBBLE_TILE_M = 1.6;
const NEAR_PUDDLES = [
  [0.95, 1.75, 0.55],
  [-0.35, 1.7, 0.45],
  [-1.5, 0.9, 0.55],
  [1.7, 0.3, 0.6],
  [0.3, 2.5, 0.7],
  [-1.9, 2.4, 0.6],
  [2.2, -0.9, 0.5],
  [1.9, -1.4, 0.7],
  [-2.2, -0.8, 0.6],
  [1.5, 1.6, 0.6],
  [-1.2, 2.9, 0.7],
] as const;

const ATLAS = {
  width: 1024,
  height: 512,
  columns: 5,
  cellWidth: 200,
  cellHeight: 150,
};
const PX_PER_M = 150;

type Rect = readonly [x: number, y: number, width: number, height: number];

const signSize = ({ vertical }: Sign): readonly [number, number] =>
  vertical ? [0.4, 0.95] : [1.2, 0.42];

function signRect(sign: Sign): Rect {
  const index = SIGNS.indexOf(sign) + WHITE_CELLS;
  const [width, height] = signSize(sign);
  return [
    (index % ATLAS.columns) * ATLAS.cellWidth,
    Math.floor(index / ATLAS.columns) * ATLAS.cellHeight,
    width * PX_PER_M,
    height * PX_PER_M,
  ];
}

function canvas2d(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('골목을 그릴 2D 캔버스를 만들지 못했습니다.');
  return { canvas, context };
}

function createAtlas() {
  const { canvas, context } = canvas2d(ATLAS.width, ATLAS.height);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, 8, 8);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (const sign of SIGNS) {
    const [x, y, width, height] = signRect(sign);
    context.fillStyle = sign.bg;
    context.fillRect(x, y, width, height);
    context.fillStyle = sign.fg;
    const letters = [...sign.text];
    const size = sign.vertical
      ? Math.min(width * 0.72, (height / letters.length) * 0.8)
      : Math.min(height * 0.72, (width / letters.length) * 0.8);
    context.font = `900 ${size}px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
    if (sign.vertical)
      for (const [i, letter] of letters.entries())
        context.fillText(
          letter,
          x + width / 2,
          y + (height * (i + 0.5)) / letters.length,
        );
    else context.fillText(sign.text, x + width / 2, y + height / 2);
  }
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  return atlas;
}

function createCobbles() {
  const size = 512;
  const { canvas, context } = canvas2d(size, size);
  context.fillStyle = '#2e2e36';
  context.fillRect(0, 0, size, size);
  const stone = size / 8;
  const noise = seeded(11);
  for (let row = 0; row < 8; row++)
    for (let column = -1; column < 8; column++) {
      const shade = 70 + Math.floor(noise() * 16);
      context.fillStyle = `rgb(${shade}, ${shade}, ${shade + 9})`;
      context.beginPath();
      context.roundRect(
        column * stone + (row % 2) * (stone / 2) + 3,
        row * stone + 3,
        stone - 6,
        stone - 6,
        14,
      );
      context.fill();
    }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.setScalar(GROUND_M / COBBLE_TILE_M);
  map.anisotropy = 8;
  return map;
}

const THIN_SNOW_AREA = { x: 1.5, from: -0.9, to: 1.6 };
const SNOW_SPAN_M = 16;

function createSnowCover() {
  const size = 1024;
  const { canvas, context } = canvas2d(size, size);
  const perMeter = size / SNOW_SPAN_M;
  const noise = seeded(17);
  for (let i = 0; i < 1500; i++) {
    const x = (noise() - 0.5) * SNOW_SPAN_M;
    const z = (noise() - 0.5) * SNOW_SPAN_M;
    const thinSnow =
      Math.abs(x) < THIN_SNOW_AREA.x &&
      z > THIN_SNOW_AREA.from &&
      z < THIN_SNOW_AREA.to;
    if (thinSnow && noise() < 0.93) continue;
    const cx = (x + SNOW_SPAN_M / 2) * perMeter;
    const cy = (z + SNOW_SPAN_M / 2) * perMeter;
    const r = (0.23 + noise() * 0.55) * perMeter;
    const fade = context.createRadialGradient(cx, cy, 0, cx, cy, r);
    fade.addColorStop(0, 'rgba(207, 214, 230, 0.7)');
    fade.addColorStop(1, 'rgba(207, 214, 230, 0)');
    context.fillStyle = fade;
    context.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const cover = new THREE.Mesh(
    new THREE.PlaneGeometry(SNOW_SPAN_M, SNOW_SPAN_M).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 1,
    }),
  );
  cover.position.y = 0.002;
  return cover;
}

// 검을수록 젖은 자리다. alphaMap이 되어 바닥 아래의 빛줄기를 비춘다.
function createPuddles(spread: number, dry: string, wet: number) {
  const size = 1024;
  const { canvas, context } = canvas2d(size, size);
  context.fillStyle = dry;
  context.fillRect(0, 0, size, size);
  const perMeter = size / GROUND_M;
  const noise = seeded(5);
  const spots: (readonly [x: number, z: number, radius: number])[] = [
    ...NEAR_PUDDLES,
    ...Array.from(
      { length: 40 },
      () =>
        [
          (noise() - 0.5) * 14,
          (noise() - 0.5) * 11 + 1,
          0.3 + noise() * 0.5,
        ] as const,
    ),
  ];
  for (const [x, z, radius] of spots)
    for (let i = 0; i < 4; i++) {
      const r = radius * (0.5 + noise() * 0.5) * spread * perMeter;
      context.save();
      context.translate(
        (x + GROUND_M / 2 + (noise() - 0.5) * radius * 1.4) * perMeter,
        (z + GROUND_M / 2 + (noise() - 0.5) * radius * 0.6) * perMeter,
      );
      context.scale(1, 0.6);
      const fade = context.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
      fade.addColorStop(0, `rgba(0, 0, 0, ${wet})`);
      fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = fade;
      context.beginPath();
      context.arc(0, 0, r, 0, 2 * Math.PI);
      context.fill();
      context.restore();
    }
  return new THREE.CanvasTexture(canvas);
}

export function createMist() {
  const { canvas, context } = canvas2d(64, 64);
  const fade = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
  context.fillStyle = fade;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

export function painted(geometry: THREE.BufferGeometry, color: number) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const count = flat.getAttribute('position').count;
  const { r, g, b } = new THREE.Color(color);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return flat;
}

type Size = readonly [width: number, height: number, depth: number];
type Spot = readonly [x: number, y: number, z: number];

const box = ([width, height, depth]: Size, [x, y, z]: Spot) =>
  new THREE.BoxGeometry(width, height, depth).translate(x, y, z);

function createKit() {
  const lit: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const streaks: THREE.BufferGeometry[] = [];

  const addStreak = (
    [width, height]: readonly [number, number],
    [x, y, z]: Spot,
    color: number,
  ) => {
    if (width * height <= 0.03) return;
    const length = y + height / 2 + 0.7;
    streaks.push(
      painted(
        new THREE.PlaneGeometry(width * 1.7, length).translate(
          x,
          -length / 2,
          z + 0.05,
        ),
        color,
      ),
    );
  };

  const solid = (geometry: THREE.BufferGeometry, color: number) => {
    geometry.deleteAttribute('uv');
    lit.push(painted(geometry, color));
  };
  const shine = (geometry: THREE.BufferGeometry, color: number) => {
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, 4 / ATLAS.width, 1 - 4 / ATLAS.height);
    glow.push(painted(geometry, color));
  };

  return {
    lit,
    glow,
    streaks,
    solid,
    box(size: Size, at: Spot, color: number) {
      solid(box(size, at), color);
    },
    lamp(size: Size, at: Spot, color: number) {
      shine(box(size, at), color);
      addStreak([size[0], size[1]], at, color);
    },
    sign(sign: Sign, [x, y, z]: Spot) {
      const [width, height] = signSize(sign);
      const plane = new THREE.PlaneGeometry(width, height).translate(x, y, z);
      const [px, py, pw, ph] = signRect(sign);
      const uv = plane.getAttribute('uv');
      for (let i = 0; i < uv.count; i++)
        uv.setXY(
          i,
          (px + uv.getX(i) * pw) / ATLAS.width,
          1 - (py + (1 - uv.getY(i)) * ph) / ATLAS.height,
        );
      glow.push(painted(plane, 0xffffff));
      addStreak([width, height], [x, y, z], new THREE.Color(sign.bg).getHex());
    },
  };
}

type Kit = ReturnType<typeof createKit>;

const WALLS = [0x4a4350, 0x54473f, 0x3d4a52, 0x5a4a4a, 0x474a3e] as const;
const TRIM = 0x2c2a30;

function facade(
  kit: Kit,
  x: number,
  { width, upstairs, sign }: Unit<'shutter' | 'shop' | 'door'>,
  wall: number,
) {
  kit.box([width - 0.02, 4.8, 0.5], [x, 2.4, -0.25], wall);
  kit.box([width, 0.12, 0.16], [x, 2.6, 0.04], TRIM);
  for (const [i, light] of upstairs.entries()) {
    const at = x + (i ? 0.28 : -0.28) * width;
    const pane: Size = [0.6, 0.75, 0.03];
    if (light === null) kit.box(pane, [at, 3.35, 0.02], 0x1a1f2c);
    else kit.lamp(pane, [at, 3.35, 0.02], light);
    kit.box([0.04, 0.75, 0.04], [at, 3.35, 0.03], TRIM);
    kit.box([0.7, 0.06, 0.12], [at, 2.95, 0.05], TRIM);
  }
  if (!sign) return;
  if (sign.vertical) {
    const edge = x + width / 2 - 0.35;
    kit.box([0.44, 0.99, 0.12], [edge, 2.05, 0.18], TRIM);
    kit.sign(sign, [edge, 2.05, 0.245]);
  } else {
    kit.box([1.24, 0.46, 0.1], [x, 2.33, 0.62], TRIM);
    kit.sign(sign, [x, 2.33, 0.675]);
  }
}

const UNITS: {
  readonly [P in keyof Units]: (
    kit: Kit,
    x: number,
    unit: Unit<P>,
    wall: number,
  ) => void;
} = {
  shutter(kit, x, unit, wall) {
    const { width, vacant } = unit;
    facade(kit, x, unit, wall);
    // 빈 가게의 앞면은 열려야 해서 shopfront.ts가 따로 그린다.
    if (vacant) return;
    for (let i = 0; i < 15; i++)
      kit.box([width - 0.5, 0.11, 0.05], [x, 0.1 + i * 0.13, 0.03], 0x6a6e74);
    kit.box([width - 0.4, 0.2, 0.18], [x, 2.05, 0.06], 0x3a3c42);
  },
  shop(kit, x, unit, wall) {
    const { width, awning } = unit;
    facade(kit, x, unit, wall);
    const pane = width - 0.4;
    kit.lamp([pane, 1.35, 0.03], [x, 1.15, 0.02], 0xffc878);
    for (let i = 0; i < 4; i++)
      kit.box(
        [0.05, 1.4, 0.07],
        [x - pane / 2 + (i * pane) / 3, 1.15, 0.04],
        0x2c2422,
      );
    kit.box([width - 0.3, 0.45, 0.12], [x, 0.23, 0.04], 0x3a2c26);
    const stripe = (width - 0.1) / 7;
    for (let i = 0; i < 7; i++)
      kit.solid(
        new THREE.BoxGeometry(stripe, 0.04, 0.62)
          .rotateX(0.42)
          .translate(x + stripe * (i - 3), 1.98, 0.3),
        i % 2 ? 0xe8dcc8 : awning,
      );
  },
  door(kit, x, unit, wall) {
    facade(kit, x, unit, wall);
    kit.box([0.85, 1.9, 0.06], [x - 0.15, 0.95, 0.03], 0x2c3a34);
    kit.lamp([0.5, 0.5, 0.02], [x - 0.15, 1.45, 0.07], CREAM);
    kit.box([1.1, 0.14, 0.35], [x - 0.15, 0.07, 0.17], 0x5a5a60);
    kit.box([0.6, 0.42, 0.3], [x - 0.8, 0.3, 0.16], 0x9a9c9e);
    kit.box([0.6, 0.42, 0.3], [x - 0.8, 1.7, 0.16], 0x8a8c90);
  },
  alley(kit, x, { width }) {
    kit.box([width, 4.6, 0.1], [x, 2.3, -3], 0x1c1e2a);
    kit.lamp([0.3, 0.4, 0.05], [x + 0.2, 1.7, -2.9], AMBER);
    kit.box([0.34, 0.5, 0.3], [x - 0.2, 0.25, -0.6], 0x30465a);
    kit.box([0.34, 0.34, 0.3], [x - 0.2, 0.67, -0.6], 0xa0522d);
  },
};

function buildUnit<P extends keyof Units>(
  kit: Kit,
  x: number,
  unit: Unit<P>,
  wall: number,
) {
  UNITS[unit.kind](kit, x, unit, wall);
}

const BOTTLES = [0xd0342c, 0x3d8a5a, 0xe0a020, 0x3d6b8f] as const;

function wires(kit: Kit) {
  const sag = (x: number) => 0.2 * Math.abs(Math.sin((x / 6) * Math.PI));
  for (const height of WIRE_HEIGHTS)
    for (let x = -STREET_END; x < STREET_END; x += 0.5) {
      const from = height - sag(x);
      const to = height - sag(x + 0.5);
      kit.solid(
        new THREE.BoxGeometry(Math.hypot(0.5, to - from) + 0.01, 0.018, 0.018)
          .rotateZ(Math.atan2(to - from, 0.5))
          .translate(x + 0.25, (from + to) / 2, 0.75),
        0x0b0c14,
      );
    }
}

const PROPS: Readonly<Record<Props, (kit: Kit, x: number) => void>> = {
  pole(kit, x) {
    const post = 0x4a4a4e;
    kit.box([0.12, 5, 0.12], [x, 2.5, 0.75], post);
    kit.box([0.9, 0.07, 0.07], [x, 3.4, 0.75], post);
    kit.box([0.5, 0.05, 0.05], [x + 0.25, 2.95, 0.75], post);
    kit.lamp([0.24, 0.08, 0.14], [x + 0.5, 2.9, 0.75], 0xfff0c8);
    wires(kit);
  },
  vending(kit, x) {
    kit.box([0.75, 1.6, 0.5], [x, 0.8, 0.3], 0xb8342c);
    kit.lamp([0.6, 0.75, 0.02], [x, 1.12, 0.56], 0xe8f4ff);
    for (let i = 0; i < 12; i++)
      kit.lamp(
        [0.07, 0.15, 0.03],
        [x - 0.22 + (i % 4) * 0.147, 0.92 + Math.floor(i / 4) * 0.21, 0.575],
        BOTTLES[(i + Math.floor(i / 4)) % 4] ?? BOTTLES[0],
      );
    kit.box([0.5, 0.14, 0.03], [x, 0.4, 0.56], 0x2c1c16);
  },
  boxes(kit, x) {
    kit.box([0.45, 0.3, 0.35], [x, 0.15, 0.4], 0xb8863c);
    kit.box([0.42, 0.28, 0.33], [x + 0.03, 0.44, 0.4], 0x8a6a3c);
    kit.box([0.3, 0.26, 0.3], [x + 0.45, 0.13, 0.4], 0x8a4a34);
  },
  plant(kit, x) {
    kit.solid(
      new THREE.CylinderGeometry(0.13, 0.09, 0.24, 7).translate(x, 0.12, 0.35),
      0x9a5a3a,
    );
    kit.solid(
      new THREE.IcosahedronGeometry(0.19, 0).translate(x, 0.4, 0.35),
      0x4a7a3a,
    );
    kit.solid(
      new THREE.IcosahedronGeometry(0.12, 0).translate(x + 0.06, 0.58, 0.33),
      0x5a8a42,
    );
  },
};

function buildSide({ units, props }: Side) {
  const kit = createKit();
  let left = -STREET_END;
  for (const [i, unit] of units.entries()) {
    const wall = WALLS[i % WALLS.length] ?? WALLS[0];
    buildUnit(kit, left + unit.width / 2, unit, wall);
    left += unit.width;
  }
  for (const { kind, x } of props) PROPS[kind](kit, x);
  kit.box([2 * STREET_END, 0.1, 0.9], [0, 0, 0.42], 0x55555c);
  return kit;
}

function vacantOf({ units }: Side) {
  let left = -STREET_END;
  for (const unit of units) {
    if (unit.kind === 'shutter' && unit.vacant) return left + unit.width / 2;
    left += unit.width;
  }
  return null;
}

export function createStreet(vacantShop: THREE.Object3D) {
  const puddleMaps = {
    plain: createPuddles(1, '#fff', 0.6),
    wet: createPuddles(1.35, '#ddd', 0.75),
  };
  const grounds: Readonly<
    Record<
      Ground,
      {
        readonly alphaMap: THREE.Texture;
        readonly color: number;
        readonly roughness: number;
        readonly puddles: (night: boolean) => boolean;
      }
    >
  > = {
    plain: {
      alphaMap: puddleMaps.plain,
      color: 0xffffff,
      roughness: 0.8,
      puddles: (night) => night,
    },
    wet: {
      alphaMap: puddleMaps.wet,
      color: 0xc4c6d2,
      roughness: 0.35,
      puddles: () => true,
    },
    snowy: {
      alphaMap: puddleMaps.plain,
      color: 0xffffff,
      roughness: 0.9,
      puddles: () => false,
    },
  };
  const root = new THREE.Group();
  const lit = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
  });
  const glow = new THREE.MeshBasicMaterial({
    map: createAtlas(),
    vertexColors: true,
  });
  const streak = new THREE.MeshBasicMaterial({
    map: createMist(),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_M, GROUND_M),
    new THREE.MeshStandardMaterial({
      map: createCobbles(),
      alphaMap: puddleMaps.plain,
      transparent: true,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.renderOrder = -1;
  const snow = createSnowCover();
  snow.renderOrder = -0.5;
  root.add(ground, snow);

  const sides = SIDES.map((side) => {
    const kit = buildSide(side);
    const group = new THREE.Group();
    group.position.z = side.z;
    group.rotation.y = side.turn;
    const reflection = new THREE.Mesh(mergeGeometries(kit.streaks), streak);
    reflection.renderOrder = -2;
    group.add(
      new THREE.Mesh(mergeGeometries(kit.lit), lit),
      new THREE.Mesh(mergeGeometries(kit.glow), glow),
      reflection,
    );
    const vacant = vacantOf(side);
    if (vacant) {
      vacantShop.position.x = vacant;
      group.add(vacantShop);
    }
    root.add(group);
    group.updateMatrixWorld(true);
    return {
      group,
      reflection,
      blocksCounter: side.blocksCounter,
      corners: [...kit.lit, ...kit.glow].flatMap((piece) => {
        const position = piece.getAttribute('position');
        return Array.from({ length: position.count }, (_, i) =>
          new THREE.Vector3()
            .fromBufferAttribute(position, i)
            .applyMatrix4(group.matrixWorld),
        );
      }),
    };
  });

  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();

  return {
    root,
    show({ lamps, puddleReflection, puddles }: StreetLook, cover: Ground) {
      const { alphaMap, color, roughness, ...under } = grounds[cover];
      const wet = under.puddles(puddles);
      ground.material.alphaMap = alphaMap;
      ground.material.color.set(color);
      ground.material.roughness = roughness;
      snow.visible = cover === 'snowy';
      glow.color.setScalar(lamps);
      streak.color.setScalar(puddleReflection);
      for (const { reflection } of sides) reflection.visible = wet;
      if (ground.material.transparent !== wet) {
        ground.material.transparent = wet;
        ground.material.needsUpdate = true;
      }
    },
    applyAfterView(camera: THREE.Camera) {
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(view);
      // 상자로 겹침을 보면 화면 밖의 긴 벽도 보인다고 해서 꼭짓점으로 본다.
      for (const { group, blocksCounter, corners } of sides)
        group.visible =
          !blocksCounter(camera.position) &&
          corners.some((corner) => frustum.containsPoint(corner));
    },
  };
}
