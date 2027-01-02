import * as THREE from 'three';
import type { Night } from '../sim/game';
import { brothIncludingPour } from '../sim/kitchen';
import {
  BROTH_MAX_MS,
  type BrothId,
  SIMMER,
  TOPPINGS,
  type Topping,
} from '../sim/rules';

type Point = readonly [x: number, y: number, z: number];
export type Box = readonly [min: Point, max: Point];

const BOWL_X = [0.24, -0.08, -0.4] as const;
const BOWL_Y = [0.754, 0.776, 0.754] as const;
const BOWL_Z = -0.51;
const LIFT = 0.09;
const TOPPING_SPOTS: Readonly<
  Record<Topping, readonly (readonly [number, number])[]>
> = {
  negi: [
    [-0.035, -0.015],
    [-0.02, 0.035],
    [-0.06, 0.025],
  ],
  egg: [
    [0.035, -0.015],
    [0.025, 0.04],
    [0.065, 0.02],
  ],
  chashu: [
    [0, -0.055],
    [-0.045, -0.045],
    [0.045, -0.045],
  ],
};
const TOPPING_MIN_Y = 0.058;
const SCREEN_LEFT_TO_RIGHT = ['right', 'left'] as const;

const basketBox = (x: number): Box => [
  [x - 0.116, 0.752, -0.283],
  [x + 0.116, 0.93, -0.127],
];

export const HIT_BOXES = {
  baskets: [basketBox(0.639), basketBox(0.324)],
  tubs: {
    negi: [
      [-0.022, 0.766, -0.31],
      [0.166, 0.874, -0.12],
    ],
    egg: [
      [-0.355, 0.766, -0.31],
      [-0.209, 0.878, -0.12],
    ],
    chashu: [
      [-0.2, 0.766, -0.31],
      [-0.034, 0.874, -0.12],
    ],
  } satisfies Record<Topping, Box>,
  bowls: BOWL_X.map(
    (x): Box => [
      [x - 0.11, 0.754, BOWL_Z - 0.11],
      [x + 0.11, 0.85, BOWL_Z + 0.11],
    ],
  ),
  pots: {
    soy: [
      [-0.382, 0.93, 0.08],
      [-0.044, 1.07, 0.38],
    ],
    pork: [
      [-0.73, 0.93, 0.08],
      [-0.392, 1.07, 0.38],
    ],
  } satisfies Record<BrothId, Box>,
};

const SOUP_TOP: Readonly<Record<BrothId, Point>> = {
  soy: [-0.213, 1.06, 0.23],
  pork: [-0.56, 1.06, 0.23],
};
/** 간장은 갈색, 돼지뼈는 뽀얗다. */
const SOUP_COLOR: Readonly<Record<BrothId, number>> = {
  soy: 0x8a4a1c,
  pork: 0xf2e4c8,
};
const PORK_SOUP_RADIUS = 0.118;
const BUBBLES = 12;
const PUFFS = 9;
const PUFF_RISE_MS = 2_400;

/** 끓은 칸이 많을수록 김과 거품이 늘고, 밤에는 흐른 시간에 따라 움직인다. */
export function createBoiling(broth: BrothId) {
  const root = new THREE.Group();
  root.position.set(...SOUP_TOP[broth]);
  const froth = new THREE.MeshBasicMaterial({ color: 0xfffaec });
  const ball = new THREE.SphereGeometry(1, 8, 6);
  const bubbles = Array.from({ length: BUBBLES }, (_, i) => {
    const bubble = new THREE.Mesh(ball, froth);
    const angle = i * 2.4;
    const far = 0.095 * Math.sqrt((i + 0.5) / BUBBLES);
    bubble.position.set(Math.cos(angle) * far, 0, Math.sin(angle) * far);
    root.add(bubble);
    return bubble;
  });
  const puffs = Array.from({ length: PUFFS }, () => {
    const puff = new THREE.Mesh(
      ball,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
      }),
    );
    root.add(puff);
    return puff;
  });
  root.visible = false;

  return {
    root,
    show(level: number, ms: number) {
      root.visible = level > 0;
      const amount = level / SIMMER.length;
      bubbles.forEach((bubble, i) => {
        bubble.visible = i < Math.ceil(BUBBLES * amount);
        const swell = 0.7 + 0.3 * Math.sin(ms / 130 + i * 1.7);
        bubble.scale.setScalar((0.012 + 0.014 * amount) * swell);
      });
      puffs.forEach((puff, i) => {
        puff.visible = i < Math.ceil(PUFFS * amount);
        const rise = (ms / PUFF_RISE_MS + i * 0.38) % 1;
        puff.position.set(
          Math.sin(i * 2.1 + rise * 3) * 0.06,
          0.04 + rise * 0.28,
          Math.cos(i * 1.3) * 0.05,
        );
        puff.scale.setScalar(0.03 + 0.045 * rise);
        puff.material.opacity = (0.35 + 0.35 * amount) * (1 - rise);
      });
    },
  };
}

/** 돼지뼈 솥을 사기 전에는 모델의 오른쪽 화구 그대로이고, 산 뒤에는 그 자리에 솥이 놓인다. */
export function createPorkPot(pocha: THREE.Object3D) {
  const node = (name: string) => {
    const found = pocha.getObjectByName(name);
    if (!found) throw new Error(`모델에 ${name} 노드가 없습니다.`);
    return found;
  };
  const before = node('pot_left');
  const center = (object: THREE.Object3D) =>
    new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3()).x;
  const source = node('pot_right');
  const pot = source.clone();
  pot.position.x += center(before) - center(source);
  const soup = new THREE.Mesh(
    new THREE.CircleGeometry(PORK_SOUP_RADIUS, 24).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: SOUP_COLOR.pork }),
  );
  soup.position.set(...SOUP_TOP.pork);
  const root = new THREE.Group();
  root.add(pot, soup);
  let owned = false;

  return {
    root,
    show(next: boolean) {
      owned = next;
    },
    applyAfterView() {
      root.visible = owned;
      before.visible &&= !owned;
    },
  };
}

export function createCookware(pocha: THREE.Object3D) {
  const root = new THREE.Group();
  const china = new THREE.MeshStandardMaterial({
    color: 0xf5efe0,
    side: THREE.DoubleSide,
  });
  const dough = new THREE.MeshStandardMaterial({ color: 0xf2cf6b });
  const soups = {
    soy: new THREE.MeshStandardMaterial({
      color: SOUP_COLOR.soy,
      transparent: true,
      opacity: 0.8,
    }),
    pork: new THREE.MeshStandardMaterial({
      color: SOUP_COLOR.pork,
      transparent: true,
      opacity: 0.92,
    }),
  };
  const shell = new THREE.LatheGeometry(
    [
      [0, 0.004],
      [0.06, 0.004],
      [0.09, 0.035],
      [0.108, 0.085],
    ].map(([x = 0, y = 0]) => new THREE.Vector2(x, y)),
    20,
  );
  const nest = new THREE.TorusKnotGeometry(0.038, 0.012, 64, 5, 3, 7);
  const disc = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);

  const green = new THREE.MeshStandardMaterial({ color: 0x4f9a3a });
  const white = new THREE.MeshStandardMaterial({ color: 0xfbf6e6 });
  const yolk = new THREE.MeshStandardMaterial({ color: 0xf29a1f });
  const ringCut = new THREE.TorusGeometry(0.011, 0.005, 5, 10).rotateX(
    Math.PI / 2,
  );
  const halfEgg = new THREE.SphereGeometry(
    0.027,
    14,
    8,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  ).scale(1, 0.6, 1.25);
  const yolkTop = new THREE.SphereGeometry(0.014, 10, 6).scale(1, 0.4, 1);
  const meat = new THREE.MeshStandardMaterial({ color: 0xb06a45 });
  const fat = new THREE.MeshStandardMaterial({ color: 0xf6d9c0 });
  const slab = new THREE.CylinderGeometry(0.03, 0.03, 0.008, 14);
  const marble = new THREE.TorusGeometry(0.016, 0.003, 4, 14).rotateX(
    Math.PI / 2,
  );
  const serving: Readonly<Record<Topping, () => THREE.Object3D>> = {
    negi: () => {
      const pile = new THREE.Group();
      for (const [x, y, z] of [
        [0, 0.004, 0],
        [0.018, 0.005, 0.01],
        [-0.004, 0.006, 0.02],
        [0.012, 0.01, 0.006],
      ] as const) {
        const piece = new THREE.Mesh(ringCut, green);
        piece.position.set(x, y, z);
        pile.add(piece);
      }
      return pile;
    },
    egg: () => {
      const half = new THREE.Group();
      const center = new THREE.Mesh(yolkTop, yolk);
      center.position.y = 0.016;
      half.add(new THREE.Mesh(halfEgg, white), center);
      return half;
    },
    chashu: () => {
      const slice = new THREE.Group();
      const ring = new THREE.Mesh(marble, fat);
      ring.position.y = 0.009;
      const base = new THREE.Mesh(slab, meat);
      base.position.y = 0.005;
      slice.add(base, ring);
      return slice;
    },
  };

  const bowls = BOWL_X.map((x, seat) => {
    const group = new THREE.Group();
    group.position.set(x, BOWL_Y[seat] ?? 0, BOWL_Z);
    const noodle = new THREE.Mesh(nest, dough);
    noodle.rotation.x = Math.PI / 2;
    noodle.position.y = 0.032;
    noodle.scale.z = 0.6;
    const broth = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(
      disc,
      soups.soy,
    );
    group.add(new THREE.Mesh(shell, china), noodle, broth);
    const toppings = TOPPINGS.map((topping) => ({
      topping,
      pieces: TOPPING_SPOTS[topping].map(([dx, dz]) => {
        const piece = serving[topping]();
        piece.position.set(dx, 0, dz);
        group.add(piece);
        return piece;
      }),
    }));
    root.add(group);
    return { noodle, broth, toppings };
  });

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.008, 6, 32).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffd36b }),
  );
  root.add(ring);

  const part = (name: string) => {
    const node = pocha.getObjectByName(name);
    if (!node) throw new Error(`모델에 ${name} 노드가 없습니다.`);
    return { node, rest: node.position.y };
  };
  const baskets = SCREEN_LEFT_TO_RIGHT.map((side) => ({
    basket: part(`basket_${side}`),
    noodles: part(`noodles_${side}`),
  }));

  let night: Night | undefined;

  return {
    root,
    show(next: Night | undefined) {
      night = next;
    },
    applyAfterView() {
      root.visible = Boolean(night);
      const kitchen = night?.kitchen;
      baskets.forEach(({ basket, noodles }, index) => {
        const hold = kitchen?.hold;
        const lift = hold?.kind === 'drain' && hold.basket === index ? LIFT : 0;
        for (const { node, rest } of [basket, noodles])
          node.position.y = rest + lift;
        noodles.node.visible = !kitchen || Boolean(kitchen.baskets[index]);
      });
      if (!night || !kitchen) return;
      const { elapsed } = night;
      for (const [seat, { noodle, broth, toppings }] of bowls.entries()) {
        const index = seat as 0 | 1 | 2;
        noodle.visible = Boolean(kitchen.bowls[index].noodle);
        const full = brothIncludingPour(kitchen, index, elapsed) / BROTH_MAX_MS;
        broth.visible = full > 0;
        const { hold, bowls: filled } = kitchen;
        const kind =
          filled[index].broth?.kind ??
          (hold?.kind === 'pour' && hold.seat === index ? hold.broth : 'soy');
        broth.material = soups[kind];
        broth.position.y = 0.012 + 0.068 * full;
        broth.scale.setScalar(0.064 + 0.041 * full);
        const surface = Math.max(broth.position.y, TOPPING_MIN_Y);
        for (const { topping, pieces } of toppings)
          for (const [count, piece] of pieces.entries()) {
            piece.visible = count < kitchen.bowls[index].toppings[topping];
            piece.position.y = surface;
          }
      }
      const { selected } = kitchen;
      ring.visible = selected !== null;
      if (selected !== null)
        ring.position.set(BOWL_X[selected], BOWL_Y[selected] + 0.008, BOWL_Z);
    },
  };
}
