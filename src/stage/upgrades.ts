import * as THREE from 'three';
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

/** 산 업그레이드 가운데 모델의 물건을 치우고 놓는 것. */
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
  root.add(board, fridge);
  let bigBoard = false;
  let cold = false;

  return {
    root,
    show(gear: Gear) {
      bigBoard = gear.cutBundles > 1;
      cold = gear.solidNightLossTimes < 1;
    },
    applyAfterView() {
      board.visible = bigBoard;
      smallBoard.visible &&= !bigBoard;
      fridge.visible = cold;
      stool.visible &&= !cold;
    },
  };
}
