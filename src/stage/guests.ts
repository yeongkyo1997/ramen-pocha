import * as THREE from 'three';
import type { Seats } from '../sim/game';
import type { GuestType } from '../sim/rules';

const SEAT_X = [0.54, 0, -0.54] as const;
const SEAT_Z = 0.8;
const COLORS = [0x5b7fa6, 0x7a9a5c, 0xa66a8f] as const;
const HURRY_YELLOW = 0xf2c230;
const FOX = 0xd9692b;

export function createGuests() {
  const root = new THREE.Group();
  const body = new THREE.CapsuleGeometry(0.15, 0.3, 4, 12);
  const head = new THREE.SphereGeometry(0.13, 16, 12);
  const bowl = new THREE.CylinderGeometry(0.11, 0.07, 0.08, 16);
  const napkin = new THREE.BoxGeometry(0.16, 0.18, 0.02);
  const skin = new THREE.MeshStandardMaterial({ color: 0xf0c9a0 });
  const china = new THREE.MeshStandardMaterial({ color: 0xf5efe0 });
  const fox = new THREE.MeshStandardMaterial({ color: FOX });

  const EARS: Readonly<
    Record<
      GuestType,
      {
        readonly shape: THREE.BufferGeometry;
        readonly material: THREE.Material;
        readonly x: number;
        readonly y: number;
      }
    >
  > = {
    normal: {
      shape: new THREE.SphereGeometry(0.055, 12, 8),
      material: skin,
      x: 0.1,
      y: 1.25,
    },
    hurry: {
      shape: new THREE.CapsuleGeometry(0.035, 0.2, 4, 8),
      material: china,
      x: 0.06,
      y: 1.38,
    },
    gourmet: {
      shape: new THREE.ConeGeometry(0.07, 0.17, 4),
      material: fox,
      x: 0.09,
      y: 1.32,
    },
  };

  const seats = SEAT_X.map((x, index) => {
    const guest = new THREE.Group();
    const coat = new THREE.MeshStandardMaterial();
    const torso = new THREE.Mesh(body, coat);
    torso.position.y = 0.75;
    const face = new THREE.Mesh(head, skin);
    face.position.y = 1.15;
    const ears = [-1, 1].map((side) => {
      const ear = new THREE.Mesh();
      guest.add(ear);
      return { ear, side };
    });
    const bib = new THREE.Mesh(napkin, china);
    bib.position.set(0, 0.86, -0.16);
    guest.add(torso, face, bib);
    guest.position.set(x, 0, SEAT_Z);

    const served = new THREE.Mesh(bowl, china);
    served.position.set(x, 0.99, 0.52);
    root.add(guest, served);

    const dress = (type: GuestType) => {
      const look = EARS[type];
      for (const { ear, side } of ears) {
        ear.geometry = look.shape;
        ear.material = look.material;
        ear.position.set(side * look.x, look.y, 0);
      }
      coat.color.set(
        type === 'hurry'
          ? HURRY_YELLOW
          : type === 'gourmet'
            ? FOX
            : (COLORS[index] ?? 0),
      );
      bib.visible = type === 'gourmet';
    };
    return { guest, served, dress };
  });

  return {
    root,
    show(next: Seats | undefined) {
      seats.forEach(({ guest, served, dress }, index) => {
        const seat = next?.[index];
        guest.visible = Boolean(seat);
        served.visible = seat?.kind === 'eating';
        if (seat) dress(seat.guest.type);
      });
    },
    headAnchors: SEAT_X.map((x) => new THREE.Vector3(x, 1.5, SEAT_Z)),
  };
}
