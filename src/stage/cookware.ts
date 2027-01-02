import * as THREE from 'three';
import type { Night } from '../sim/game';
import { brothNow } from '../sim/kitchen';
import { BROTH_MAX_MS } from '../sim/rules';

type Point = readonly [x: number, y: number, z: number];
export type Box = readonly [min: Point, max: Point];

/** 자리 순서. 주방 시점에서는 +X가 화면 왼쪽이다. */
const BOWL_X = [0.24, -0.08, -0.4] as const;
const BOWL_Y = [0.754, 0.776, 0.754] as const;
const BOWL_Z = -0.51;
const LIFT = 0.09;
/** 화면 왼쪽부터의 건지개. 모델의 이름은 손님 쪽에서 본 좌우다. */
const BASKET_SIDE = ['right', 'left'] as const;

const basketBox = (x: number): Box => [
  [x - 0.116, 0.752, -0.283],
  [x + 0.116, 0.93, -0.127],
];

/** 누를 수 있는 물건이 차지하는 공간. */
export const HIT_BOXES = {
  baskets: [basketBox(0.639), basketBox(0.324)],
  bowls: BOWL_X.map(
    (x): Box => [
      [x - 0.11, 0.754, BOWL_Z - 0.11],
      [x + 0.11, 0.85, BOWL_Z + 0.11],
    ],
  ),
  pot: [
    [-0.382, 0.93, 0.08],
    [-0.044, 1.07, 0.38],
  ] satisfies Box,
};

export function createCookware(pocha: THREE.Object3D) {
  const root = new THREE.Group();
  const china = new THREE.MeshStandardMaterial({
    color: 0xf5efe0,
    side: THREE.DoubleSide,
  });
  const dough = new THREE.MeshStandardMaterial({ color: 0xf2cf6b });
  const soup = new THREE.MeshStandardMaterial({
    color: 0x8a4a1c,
    transparent: true,
    opacity: 0.8,
  });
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

  const bowls = BOWL_X.map((x, seat) => {
    const group = new THREE.Group();
    group.position.set(x, BOWL_Y[seat] ?? 0, BOWL_Z);
    const noodle = new THREE.Mesh(nest, dough);
    noodle.rotation.x = Math.PI / 2;
    noodle.position.y = 0.032;
    noodle.scale.z = 0.6;
    const broth = new THREE.Mesh(disc, soup);
    group.add(new THREE.Mesh(shell, china), noodle, broth);
    root.add(group);
    return { noodle, broth };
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
  const baskets = BASKET_SIDE.map((side) => ({
    basket: part(`basket_${side}`),
    noodles: part(`noodles_${side}`),
  }));

  let night: Night | undefined;

  return {
    root,
    /** 밤이 아니면 그릇을 치우고 모델을 원래대로 둔다. */
    show(next: Night | undefined) {
      night = next;
    },
    /** 시점이 노드의 보임을 다시 정한 뒤에 부른다. */
    apply() {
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
      for (const [seat, { noodle, broth }] of bowls.entries()) {
        const index = seat as 0 | 1 | 2;
        noodle.visible = Boolean(kitchen.bowls[index].noodle);
        const full = brothNow(kitchen, index, elapsed) / BROTH_MAX_MS;
        broth.visible = full > 0;
        broth.position.y = 0.012 + 0.068 * full;
        broth.scale.setScalar(0.064 + 0.041 * full);
      }
      const { selected } = kitchen;
      ring.visible = selected !== null;
      if (selected !== null)
        ring.position.set(BOWL_X[selected], BOWL_Y[selected] + 0.008, BOWL_Z);
    },
  };
}
