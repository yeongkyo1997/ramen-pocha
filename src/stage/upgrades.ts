import * as THREE from 'three';
import type { Gear } from '../sim/shop';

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
  root.add(board);
  let bigBoard = false;

  return {
    root,
    show(gear: Gear) {
      bigBoard = gear.cutBundles > 1;
    },
    applyAfterView() {
      board.visible = bigBoard;
      smallBoard.visible &&= !bigBoard;
    },
  };
}
