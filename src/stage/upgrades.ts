import * as THREE from 'three';
import type { Kitchen } from '../sim/kitchen';
import { BASKETS } from '../sim/rules';
import type { Gear } from '../sim/shop';

function createFridge() {
  const white = new THREE.MeshStandardMaterial({ color: 0xeef4f4 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x6a7a80 });
  const fridge = new THREE.Group();
  const part = (
    [width, height, depth]: readonly [number, number, number],
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      material,
    );
    mesh.position.set(x, y, z);
    fridge.add(mesh);
  };
  part([0.3, 0.92, 0.32], white, 0, 0.46, 0);
  part([0.304, 0.012, 0.324], grey, 0, 0.61, 0);
  part([0.02, 0.18, 0.02], grey, -0.09, 0.47, 0.17);
  part([0.02, 0.12, 0.02], grey, -0.09, 0.73, 0.17);
  return fridge;
}

/** 개수대가 있던 자리. 수도꼭지가 새 건지개를 뚫고 나오지 않게 상판 위를 지운다. */
const SINK = new THREE.Box3(
  new THREE.Vector3(-0.78, 0.778, -0.34),
  new THREE.Vector3(-0.36, 1, 0),
);
export const THIRD_BASKET_X = -0.55;
export const RACK_SPOT = [0.13, 0.925, 0.22] as const;

function withoutSink(mesh: THREE.Mesh) {
  const { geometry, matrixWorld } = mesh;
  const index = geometry.getIndex();
  const position = geometry.getAttribute('position');
  if (!index) throw new Error('포차 몸체에 꼭짓점 번호가 없습니다.');
  const center = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map((k) => index.getX(i + k));
    center.set(0, 0, 0);
    for (const vertex of corners)
      center.add(corner.fromBufferAttribute(position, vertex));
    center.divideScalar(3).applyMatrix4(matrixWorld);
    if (!SINK.containsPoint(center)) kept.push(...corners);
  }
  const carved = geometry.clone();
  carved.setIndex(kept);
  return carved;
}

function box(
  [width, height, depth]: readonly [number, number, number],
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    material,
  );
  mesh.position.set(x, y, z);
  return mesh;
}

function createRack(noodles: THREE.Object3D) {
  const wood = new THREE.MeshStandardMaterial({ color: 0xb87838 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x7a4a24 });
  const hung = noodles.clone();
  hung.position.set(0, 0.185, 0);
  const rack = new THREE.Group();
  rack.position.set(...RACK_SPOT);
  rack.add(
    box([0.22, 0.015, 0.13], wood, 0, 0.008, 0),
    box([0.015, 0.18, 0.02], wood, -0.095, 0.09, 0),
    box([0.015, 0.18, 0.02], wood, 0.095, 0.09, 0),
    box([0.22, 0.016, 0.016], dark, 0, 0.175, 0),
    hung,
  );
  return { rack, hung };
}

function createStove() {
  const red = new THREE.MeshStandardMaterial({ color: 0xc22d1f });
  const dark = new THREE.MeshStandardMaterial({ color: 0x33262a });
  const fire = new THREE.MeshBasicMaterial({ color: 0xff7a2a });
  const stove = new THREE.Group();
  stove.position.set(0.88, 0, 0.84);
  stove.add(
    box([0.2, 0.05, 0.18], dark, 0, 0.025, 0),
    box([0.22, 0.3, 0.2], red, 0, 0.2, 0),
    box([0.24, 0.03, 0.22], dark, 0, 0.365, 0),
    box([0.14, 0.14, 0.01], fire, 0, 0.2, 0.101),
    box([0.01, 0.14, 0.12], fire, -0.111, 0.2, 0),
  );
  return stove;
}

export function createUpgrades(pocha: THREE.Object3D) {
  const part = (name: string) => {
    const node = pocha.getObjectByName(name);
    if (!node) throw new Error(`모델에 ${name} 노드가 없습니다.`);
    return node;
  };
  const smallBoard = part('board');
  const wood = new THREE.MeshStandardMaterial({ color: 0xe8c48a });
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.022, 0.23), wood);
  board.position.set(-0.08, 0.765, -0.51);
  const root = new THREE.Group();
  const stool = part('stool_d');
  const fridge = createFridge();
  fridge.position.set(1.16, 0, 0.06);

  pocha.updateMatrixWorld(true);
  const cart: { mesh: THREE.Mesh; full: THREE.BufferGeometry }[] = [];
  part('cart').traverse((node) => {
    if (node instanceof THREE.Mesh)
      cart.push({ mesh: node, full: node.geometry });
  });
  const carved = cart.map(({ mesh }) => withoutSink(mesh));

  const steel = new THREE.MeshStandardMaterial({ color: 0x55565c });
  const cover = new THREE.MeshStandardMaterial({ color: 0x8c8a88 });
  const well = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.02, 18),
    steel,
  );
  well.position.set(THIRD_BASKET_X, 0.772, -0.2);
  const third = {
    basket: part('basket_right').clone(),
    noodles: part('noodles_right').clone(),
  };
  const shift = THIRD_BASKET_X - third.basket.position.x;
  third.basket.position.x += shift;
  third.noodles.position.x += shift;
  const extra = new THREE.Group();
  extra.add(
    box([0.33, 0.012, 0.25], cover, THIRD_BASKET_X, 0.775, -0.2),
    well,
    third.basket,
    third.noodles,
  );

  const { rack, hung } = createRack(part('noodles_right'));
  const stove = createStove();
  const heat = new THREE.PointLight(0xff1800, 0, 1.6);
  heat.position.set(0.85, 1, 0.5);
  root.add(board, fridge, extra, rack, stove, heat);
  let bigBoard = false;
  let cold = false;

  return {
    root,
    third,
    show(gear: Gear, kitchen: Kitchen | undefined, glow: number) {
      bigBoard = gear.cutBundles > 1;
      cold = gear.solidNightLossTimes < 1;
      extra.visible = gear.baskets > BASKETS;
      for (const [index, { mesh, full }] of cart.entries())
        mesh.geometry = extra.visible ? (carved[index] ?? full) : full;
      rack.visible = gear.noodleStand;
      hung.visible = Boolean(kitchen?.rack);
      stove.visible = gear.patienceBonusMs > 0;
      heat.intensity = stove.visible ? 9 * glow : 0;
    },
    applyAfterView() {
      board.visible = bigBoard;
      smallBoard.visible &&= !bigBoard;
      fridge.visible = cold;
      stool.visible &&= !cold;
    },
  };
}
