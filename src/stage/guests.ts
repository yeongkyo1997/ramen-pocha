import * as THREE from 'three';
import type { Seats } from '../sim/game';

/** 화면 왼쪽부터. 주방 시점에서는 +X가 왼쪽이다. */
const SEAT_X = [0.54, 0, -0.54] as const;
const SEAT_Z = 0.8;
const COLORS = [0x5b7fa6, 0x7a9a5c, 0xa66a8f] as const;

export function createGuests() {
  const root = new THREE.Group();
  const body = new THREE.CapsuleGeometry(0.15, 0.3, 4, 12);
  const head = new THREE.SphereGeometry(0.13, 16, 12);
  const bowl = new THREE.CylinderGeometry(0.11, 0.07, 0.08, 16);
  const skin = new THREE.MeshStandardMaterial({ color: 0xf0c9a0 });
  const china = new THREE.MeshStandardMaterial({ color: 0xf5efe0 });

  const seats = SEAT_X.map((x, index) => {
    const guest = new THREE.Group();
    const torso = new THREE.Mesh(
      body,
      new THREE.MeshStandardMaterial({ color: COLORS[index] ?? 0 }),
    );
    torso.position.y = 0.75;
    const face = new THREE.Mesh(head, skin);
    face.position.y = 1.15;
    guest.add(torso, face);
    guest.position.set(x, 0, SEAT_Z);

    const served = new THREE.Mesh(bowl, china);
    served.position.set(x, 0.99, 0.52);
    root.add(guest, served);
    return { guest, served };
  });

  return {
    root,
    show(next: Seats | undefined) {
      seats.forEach(({ guest, served }, index) => {
        const seat = next?.[index];
        guest.visible = Boolean(seat);
        served.visible = seat?.kind === 'eating';
      });
    },
    /** 손님 머리 위의 자리. 버튼을 얹는다. */
    anchors: SEAT_X.map((x) => new THREE.Vector3(x, 1.3, SEAT_Z)),
  };
}
