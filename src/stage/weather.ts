import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { specialOn } from '../sim/calendar';
import type { GameState, Phase } from '../sim/game';
import type { SpecialDay } from '../sim/rules';
import type { Outfit } from './animals';
import type { Steam } from './cookware';
import { createMist, type Ground, painted, seeded } from './street';

export type Weather = 'clear' | 'rain' | 'snow' | 'festival';

const WEATHER_OF: Readonly<Record<SpecialDay, Weather>> = {
  rain: 'rain',
  cold: 'snow',
  festival: 'festival',
  gourmets: 'clear',
  sale: 'clear',
};

type WeatherLook = {
  readonly outfit: Outfit;
  /** 하늘을 덮는 구름의 색. 낮 준비는 day, 나머지는 night이다. */
  readonly overcast: { readonly day: number; readonly night: number } | null;
  readonly sun: number;
  readonly ground: Ground;
  readonly steam: Steam;
  /** 정면 시점에서 먼 곳이 흐려진다. */
  readonly haze: boolean;
  readonly falls: 'rain' | 'snow' | null;
  /** 바닥의 색색 불빛과 정면 시점의 등불 줄. */
  readonly festive: boolean;
};

const FAIR = {
  outfit: 'none',
  overcast: null,
  sun: 1,
  ground: 'plain',
  steam: 'thin',
  haze: false,
  falls: null,
  festive: false,
} as const satisfies WeatherLook;

export const WEATHERS: Readonly<Record<Weather, WeatherLook>> = {
  clear: FAIR,
  rain: {
    ...FAIR,
    outfit: 'raincoat',
    overcast: { day: 0x6a7080, night: 0x141a26 },
    sun: 0.3,
    ground: 'wet',
    falls: 'rain',
  },
  snow: {
    ...FAIR,
    outfit: 'scarf',
    overcast: { day: 0xb8bcc8, night: 0x1c2436 },
    sun: 0.3,
    ground: 'snowy',
    steam: 'thick',
    haze: true,
    falls: 'snow',
  },
  festival: { ...FAIR, festive: true },
};

const OUTDOORS: Readonly<Record<Phase, boolean>> = {
  prep: true,
  service: true,
  closing: true,
  ending: false,
};

/** 시작 화면(state 없음)과 엔딩은 늘 맑다. */
export function weatherOf(state: GameState | undefined): Weather {
  if (!state || !OUTDOORS[state.phase]) return 'clear';
  const special = specialOn(state);
  return special ? WEATHER_OF[special] : 'clear';
}

/** 천막 아래, 조리하는 곳과 앉은 손님 자리에는 비도 눈도 닿지 않는다. */
export const underRoof = (x: number, z: number) =>
  Math.abs(x) < 1.05 && z > -0.85 && z < 0.95;

type Street = 'kitchen' | 'front';

// 주방 시점의 카메라와 포차 사이에는 내리지 않는다.
const SPANS: Readonly<Record<Street, { x: number; from: number; to: number }>> =
  {
    kitchen: { x: 2.2, from: 0.98, to: 3.6 },
    front: { x: 4, from: -1.9, to: 4 },
  };

const DROPS = 420;
const RINGS = 70;

const hash = (seed: number) => {
  const value = Math.sin(seed) * 43758.5;
  return value - Math.floor(value);
};

const dynamic = (items: number) =>
  new THREE.BufferAttribute(new Float32Array(items * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );

function createPrecipitation() {
  const noise = seeded(31);
  const drops = Array.from({ length: DROPS }, () => ({
    across: noise(),
    deep: noise(),
    offset: noise(),
    speed: 0.7 + noise() * 0.6,
  }));
  const ripples = Array.from({ length: RINGS }, () => noise());

  const rain = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', dynamic(DROPS * 2)),
    new THREE.LineBasicMaterial({
      color: 0xb8cce8,
      transparent: true,
      opacity: 0.42,
    }),
  );
  const rings = new THREE.InstancedMesh(
    new THREE.RingGeometry(0.8, 1, 14).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xc8dcf4,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
    RINGS,
  );
  const snow = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', dynamic(DROPS)),
    new THREE.PointsMaterial({
      map: createMist(),
      size: 0.06,
      transparent: true,
      depthWrite: false,
    }),
  );
  rain.frustumCulled = rings.frustumCulled = snow.frustumCulled = false;
  const ripple = new THREE.Matrix4();

  function pour(view: Street, seconds: number) {
    const { x: half, from, to } = SPANS[view];
    const position = rain.geometry.getAttribute('position');
    let count = 0;
    for (const { across, deep, offset, speed } of drops) {
      const x = (across * 2 - 1) * half;
      const z = from + deep * (to - from);
      if (underRoof(x, z)) continue;
      const y = 3.8 - ((offset * 3.8 + seconds * 6.5 * speed) % 3.8);
      position.setXYZ(count * 2, x, y, z);
      position.setXYZ(count * 2 + 1, x + 0.012, y + 0.2, z);
      count += 1;
    }
    position.needsUpdate = true;
    rain.geometry.setDrawRange(0, count * 2);

    let shown = 0;
    for (const [i, offset] of ripples.entries()) {
      const age = seconds * 1.5 + offset;
      const turn = i + Math.floor(age) * 71.3;
      const x = (hash(turn * 12.9) * 2 - 1) * half;
      const z = from + hash(turn * 78.2) * (to - from);
      if (underRoof(x, z)) continue;
      const size = (age % 1) * 0.09;
      ripple.makeScale(size, 1, size).setPosition(x, 0.006, z);
      rings.setMatrixAt(shown, ripple);
      shown += 1;
    }
    rings.count = shown;
    rings.instanceMatrix.needsUpdate = true;
  }

  function flurry(view: Street, seconds: number) {
    const { x: half, from, to } = SPANS[view];
    const position = snow.geometry.getAttribute('position');
    let count = 0;
    for (const [i, { across, deep, offset, speed }] of drops.entries()) {
      const x = (across * 2 - 1) * half + Math.sin(seconds * speed + i) * 0.12;
      const z = from + deep * (to - from);
      if (underRoof(x, z)) continue;
      const y = 3.6 - ((offset * 3.6 + seconds * 0.55 * speed) % 3.6);
      position.setXYZ(count, x, y, z);
      count += 1;
    }
    position.needsUpdate = true;
    snow.geometry.setDrawRange(0, count);
  }

  return { objects: [rain, rings, snow], rain, rings, snow, pour, flurry };
}

const FESTIVAL_COLORS = [0xff5a3c, 0xffc14a, 0xff7a9a, 0x5ad0b0] as const;
const colorAt = (index: number) =>
  FESTIVAL_COLORS[index % FESTIVAL_COLORS.length] ?? FESTIVAL_COLORS[0];

const STRINGS = [
  { y: 2.75, z: -1.25, shift: 0 },
  { y: 3.15, z: -0.95, shift: 2 },
];

function createLanterns() {
  const pieces = STRINGS.flatMap(({ y, z, shift }) =>
    Array.from({ length: 18 }, (_, i) => {
      const x = (i - 9) * 0.45;
      const drop = y - 0.22 * Math.sin(((i % 6) / 6) * Math.PI);
      return [
        painted(
          new THREE.BoxGeometry(0.47, 0.012, 0.012).translate(
            x + 0.22,
            drop + 0.13,
            z,
          ),
          0x1a1210,
        ),
        painted(
          new THREE.IcosahedronGeometry(0.1, 1)
            .scale(1, 1.2, 1)
            .translate(x, drop, z),
          colorAt(i + shift),
        ),
      ];
    }).flat(),
  );
  for (const piece of pieces) piece.deleteAttribute('uv');
  return new THREE.Mesh(
    mergeGeometries(pieces),
    new THREE.MeshBasicMaterial({ vertexColors: true }),
  );
}

const TINTS: readonly (readonly [x: number, z: number, radius: number])[] = [
  [-1.5, 1.5, 0.8],
  [-0.4, 1.9, 0.9],
  [0.8, 1.5, 0.8],
  [1.7, 2.3, 0.9],
  [-1.9, 0.2, 0.8],
  [1.8, 0.4, 0.8],
  [-1, 3, 1],
  [0.5, 3.2, 1],
  [2.2, -1, 0.8],
  [-2, -1.1, 0.8],
];

// 조명을 더하지 않고 바닥에 얇은 빛 원판을 더해 물들인다.
function createTints() {
  const pieces = TINTS.map(([x, z, radius], i) => {
    const disc = painted(
      new THREE.PlaneGeometry(radius * 2, radius * 2)
        .rotateX(-Math.PI / 2)
        .translate(x, 0.004 + i * 0.0001, z),
      colorAt(i),
    );
    return disc;
  });
  return new THREE.Mesh(
    mergeGeometries(pieces),
    new THREE.MeshBasicMaterial({
      map: createMist(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
}

export function createSky() {
  const precipitation = createPrecipitation();
  const root = new THREE.Group();
  const lanterns = createLanterns();
  const tints = createTints();
  root.add(...precipitation.objects, lanterns, tints);
  let festive = false;
  let falls: WeatherLook['falls'] = null;

  return {
    root,
    show(look: WeatherLook, lamps: number) {
      falls = look.falls;
      festive = look.festive;
      tints.visible = festive;
      tints.material.opacity = 0.35 * lamps;
      precipitation.rain.visible = precipitation.rings.visible =
        falls === 'rain';
      precipitation.snow.visible = falls === 'snow';
    },
    applyAfterView(view: Street, ms: number) {
      // 주방 시점을 가리지 않게 등불 줄은 정면에서만 건다.
      lanterns.visible = festive && view === 'front';
      if (falls === 'rain') precipitation.pour(view, ms / 1000);
      if (falls === 'snow') precipitation.flurry(view, ms / 1000);
    },
  };
}
