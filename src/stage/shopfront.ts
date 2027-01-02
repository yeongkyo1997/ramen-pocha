import * as THREE from 'three';
import { SHOP_SEATS } from './ending';
import { paintPaper, separatePaper } from './pocha';

const WIDTH = 2.4;
const SHUTTER_TOP = 2.05;
const RED = 0xc8301e;
const CREAM = 0xf2e6d0;
const WOOD = 0x8a5a34;

function box(
  [width, height, depth]: readonly [number, number, number],
  color: number,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
  );
  mesh.position.set(x, y, z);
  return mesh;
}

/** 포차 뒤 빈 가게의 앞면. 셔터가 올라가면 포차의 초롱과 천막 색을 단 가게가 된다. */
export function createShopfront(pocha: THREE.Object3D) {
  const part = (name: string) => {
    const node = pocha.getObjectByName(name);
    if (!node) throw new Error(`모델에 ${name} 노드가 없습니다.`);
    return node;
  };

  const front = new THREE.Group();

  const shutter = new THREE.Group();
  shutter.position.y = SHUTTER_TOP;
  for (let i = 0; i < 15; i++)
    shutter.add(
      box([WIDTH - 0.5, 0.11, 0.05], 0x6a6e74, 0, i * 0.13 - 1.95, 0.08),
    );
  front.add(box([WIDTH - 0.4, 0.2, 0.18], 0x3a3c42, 0, SHUTTER_TOP, 0.06));

  const inside = new THREE.MeshBasicMaterial();
  const room = new THREE.Mesh(
    new THREE.PlaneGeometry(WIDTH - 0.4, 1.9),
    inside,
  );
  room.position.set(0, 0.98, 0.01);

  const open = new THREE.Group();
  const stripe = (WIDTH - 0.1) / 7;
  for (let i = 0; i < 7; i++) {
    const cloth = box(
      [stripe, 0.04, 0.62],
      i % 2 ? CREAM : RED,
      stripe * (i - 3),
      1.98,
      0.34,
    );
    cloth.rotation.x = 0.42;
    open.add(cloth);
  }
  open.add(
    box([WIDTH - 0.5, 0.08, 0.36], WOOD, 0, 0.78, 0.22),
    box([WIDTH - 0.6, 0.74, 0.1], 0x4a2a18, 0, 0.37, 0.12),
    box([WIDTH - 0.8, 0.04, 0.1], WOOD, 0, 1.4, 0.08),
    ...[-0.5, -0.25, 0.15, 0.55].map((x) =>
      box([0.14, 0.1, 0.08], CREAM, x, 1.47, 0.08),
    ),
  );

  const lanterns = [-0.98, -0.66, 0.66, 0.98].map((x) => {
    const copy = part('lantern_fl').clone();
    copy.position.set(x, 1.55, 0.62);
    copy.scale.multiplyScalar(0.8);
    const papers = separatePaper(copy);
    open.add(copy);
    return papers;
  });
  front.add(room, open, shutter);

  // 가게 안의 빛은 늘 두고 세기만 바꾼다. 빛의 수가 바뀌면 재질을 다시 컴파일한다.
  const lamp = new THREE.PointLight(0xffb45c, 0, 4);

  // 의자는 골목 바닥에 있어서 가게 앞면과 따로 둔다.
  const stools = new THREE.Group();
  const stool = (x: number, z: number) => {
    const copy = part('stool_d').clone();
    copy.visible = true;
    const center = new THREE.Box3()
      .setFromObject(copy)
      .getCenter(new THREE.Vector3());
    copy.position.x += x - center.x;
    copy.position.z += z - center.z;
    stools.add(copy);
    return copy;
  };
  pocha.updateMatrixWorld(true);
  const seats = SHOP_SEATS.map(([x, z]) => stool(x, z));
  const remaining = stool(0.15, 0.35);

  return {
    front,
    stools,
    lamp,
    show({
      shutter: raised,
      lanterns: lit,
      place,
    }: {
      readonly shutter: number;
      readonly lanterns: number;
      readonly place: 'pocha' | 'emptyLot' | 'shop';
    }) {
      shutter.scale.y = 1 - 0.94 * raised;
      open.visible = room.visible = raised > 0;
      const shop = place === 'shop';
      const on = shop ? lit : 0;
      inside.color.set(0x241a18).lerp(new THREE.Color(0xffc878), on);
      for (const [i, papers] of lanterns.entries())
        paintPaper(
          papers,
          THREE.MathUtils.clamp(on * lanterns.length - i, 0, 1),
        );
      lamp.intensity = 4 * on;
      for (const seat of seats) seat.visible = shop;
      remaining.visible = place === 'emptyLot';
    },
  };
}
