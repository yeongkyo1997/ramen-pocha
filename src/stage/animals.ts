import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Animal } from './cast';

const BONES = [
  'torso',
  'head',
  'earL',
  'earR',
  'armL',
  'armR',
  'sticks',
  'bowl',
] as const;
export type BoneName = (typeof BONES)[number];

type Vec = readonly [x: number, y: number, z: number];

type Part = {
  readonly bone: BoneName;
  readonly shape: () => THREE.BufferGeometry;
  readonly color: number;
  readonly at: Vec;
  readonly scale?: Vec;
  readonly turn?: Vec;
};

const ball = (r: number) => () => new THREE.IcosahedronGeometry(r, 1);
const box = (w: number, h: number, d: number) => () =>
  new THREE.BoxGeometry(w, h, d);
const capsule = (r: number, length: number) => () =>
  new THREE.CapsuleGeometry(r, length, 3, 7);
const cone = (r: number, h: number, sides: number) => () =>
  new THREE.ConeGeometry(r, h, sides);
const tube = (top: number, bottom: number, h: number) => () =>
  new THREE.CylinderGeometry(top, bottom, h, 12);

const torus = (radius: number, thick: number) => () =>
  new THREE.TorusGeometry(radius, thick, 6, 14);
const pushTorsoPiecesForward = (pieces: readonly Part[], by: number) =>
  pieces.map((piece): Part => {
    if (piece.bone !== 'torso') return piece;
    const [x, y, z] = piece.at;
    return { ...piece, at: [x, y, z - by] };
  });

const part = (
  bone: BoneName,
  shape: Part['shape'],
  color: number,
  at: Vec,
  more: Pick<Part, 'scale' | 'turn'> = {},
): Part => ({ bone, shape, color, at, ...more });

type Side = 1 | -1;
const SIDES: readonly Side[] = [1, -1];

type Look = {
  readonly fur: number;
  readonly cloth: number;
  readonly hand: number;
  readonly head: number;
  readonly body: readonly [radius: number, length: number];
  readonly ears: {
    readonly x: number;
    readonly y: number;
    readonly tilt: number;
    readonly droopScale: number;
    readonly parts: (ear: 'earL' | 'earR', side: Side) => Part[];
  };
  readonly face: readonly Part[];
};

export const NECK = 0.6;
const HAND_Y = -0.21;
const DARK = 0x1a1210;
const NAPKIN = 0xfaf6ec;
const GOLD = 0xffd76a;

const eyes = (y: number, gap: number, r: number, size = 0.015) =>
  SIDES.map((side) =>
    part('head', ball(size), DARK, [side * gap, y, -r * 0.96]),
  );

const snout = (color: number) => [
  part('head', ball(0.05), color, [0, 0.075, -0.105], {
    scale: [1.1, 0.8, 0.9],
  }),
  part('head', ball(0.018), DARK, [0, 0.1, -0.148], { scale: [1.2, 0.8, 1] }),
];

const roundEar = (outer: number, inner: number) => (ear: 'earL' | 'earR') => [
  part(ear, ball(0.05), outer, [0, 0.015, 0], { scale: [1, 1, 0.6] }),
  part(ear, ball(0.03), inner, [0, 0.015, -0.022], { scale: [1, 1, 0.5] }),
];

const LOOKS: Readonly<Record<Animal, Look>> = {
  bear: {
    fur: 0x9a6a44,
    cloth: 0x3d6b8f,
    hand: 0x9a6a44,
    head: 0.13,
    body: [0.145, 0.28],
    ears: {
      x: 0.095,
      y: 0.2,
      tilt: 0,
      droopScale: 1,
      parts: roundEar(0x9a6a44, 0xf0b8a0),
    },
    face: [...eyes(0.14, 0.055, 0.13), ...snout(0xf3dfc0)],
  },
  dog: {
    fur: 0xe0c49a,
    cloth: 0x5b7a5e,
    hand: 0xe0c49a,
    head: 0.13,
    body: [0.145, 0.28],
    ears: {
      x: 0.115,
      y: 0.205,
      tilt: -0.35,
      droopScale: -0.3,
      parts: (ear, side) => [
        part(ear, ball(0.05), 0x8a5a34, [side * 0.012, -0.055, -0.01], {
          scale: [0.6, 1.5, 0.9],
        }),
      ],
    },
    face: [...eyes(0.14, 0.055, 0.13), ...snout(0xfff4e4)],
  },
  panda: {
    fur: 0xf4f1ea,
    cloth: 0x8c6a55,
    hand: 0x2a2628,
    head: 0.13,
    body: [0.145, 0.28],
    ears: {
      x: 0.095,
      y: 0.2,
      tilt: 0,
      droopScale: 1,
      parts: roundEar(0x2a2628, 0x4a4448),
    },
    face: [
      ...SIDES.flatMap((side) => [
        part('head', ball(0.034), 0x2a2628, [side * 0.055, 0.137, -0.108], {
          scale: [0.9, 1.2, 0.5],
        }),
        part('head', ball(0.013), 0xffffff, [side * 0.055, 0.143, -0.13]),
      ]),
      ...snout(0xffffff),
    ],
  },
  hamster: {
    fur: 0xe8a552,
    cloth: 0x7a6a8c,
    hand: 0xe8a552,
    head: 0.13,
    body: [0.145, 0.28],
    ears: {
      x: 0.08,
      y: 0.225,
      tilt: 0.2,
      droopScale: 1,
      parts: (ear) => [
        part(ear, ball(0.036), 0xe8a552, [0, 0.008, 0], {
          scale: [1, 1, 0.6],
        }),
        part(ear, ball(0.02), 0xf0a0a0, [0, 0.008, -0.018], {
          scale: [1, 1, 0.5],
        }),
      ],
    },
    face: [
      ...eyes(0.14, 0.055, 0.13),
      ...SIDES.map((side) =>
        part('head', ball(0.062), 0xfff4e4, [side * 0.06, 0.065, -0.085]),
      ),
      part('head', ball(0.014), 0xe86a7a, [0, 0.1, -0.135]),
      part('head', box(0.022, 0.022, 0.012), 0xffffff, [0, 0.05, -0.142]),
    ],
  },
  rabbit: {
    fur: 0xf6f1ea,
    cloth: 0xffb400,
    hand: 0xf6f1ea,
    head: 0.12,
    body: [0.115, 0.32],
    ears: {
      x: 0.05,
      y: 0.2,
      tilt: 0.16,
      droopScale: 1,
      parts: (ear) => [
        part(ear, capsule(0.034, 0.18), 0xf6f1ea, [0, 0.11, 0]),
        part(ear, capsule(0.018, 0.15), 0xf08a9a, [0, 0.11, -0.024]),
      ],
    },
    face: [
      ...eyes(0.13, 0.055, 0.12),
      part('head', ball(0.016), 0xe86a7a, [0, 0.095, -0.125]),
    ],
  },
  fox: {
    fur: 0xe8702a,
    cloth: 0x3a2450,
    hand: 0x3a2018,
    head: 0.125,
    body: [0.14, 0.28],
    ears: {
      x: 0.085,
      y: 0.185,
      tilt: 0.2,
      droopScale: 1,
      parts: (ear) => [
        part(ear, cone(0.06, 0.15, 4), 0xe8702a, [0, 0.055, 0]),
        part(ear, cone(0.03, 0.09, 4), 0x3a2018, [0, 0.05, -0.035]),
      ],
    },
    face: [
      ...eyes(0.14, 0.055, 0.125),
      part('head', cone(0.065, 0.13, 7), 0xfff4e4, [0, 0.08, -0.135], {
        turn: [-Math.PI / 2, 0, 0],
      }),
      part('head', ball(0.018), DARK, [0, 0.08, -0.2]),
      part(
        'head',
        () => new THREE.TorusGeometry(0.032, 0.006, 5, 14),
        GOLD,
        [0.057, 0.142, -0.125],
      ),
      part('torso', cone(0.13, 0.26, 4), NAPKIN, [0, 0.42, -0.1]),
      part('torso', tube(0.09, 0.11, 0.05), NAPKIN, [0, 0.58, 0]),
    ],
  },
};

export type Outfit = 'none' | 'raincoat' | 'scarf';

const TEAL = 0x4fb3c8;
const RED = 0xc9302c;
const RAINCOAT_COLOR_OVERRIDES: Partial<Record<Animal, number>> = {
  rabbit: 0xffc814,
};

const OUTFITS: Readonly<Record<Outfit, (look: Look, animal: Animal) => Look>> =
  {
    none: (look) => look,
    raincoat: (look, animal) => {
      const color = RAINCOAT_COLOR_OVERRIDES[animal] ?? TEAL;
      return {
        ...look,
        cloth: color,
        face: [
          ...pushTorsoPiecesForward(look.face, 0.06),
          part('torso', tube(0.1, 0.22, 0.4), color, [0, 0.37, 0]),
        ],
      };
    },
    scarf: (look) => ({
      ...look,
      face: [
        ...look.face,
        part('torso', torus(0.105, 0.042), RED, [0, 0.565, 0], {
          turn: [Math.PI / 2, 0, 0],
        }),
        part('torso', box(0.065, 0.17, 0.03), RED, [-0.07, 0.48, -0.14], {
          turn: [0.1, 0, -0.12],
        }),
      ],
    }),
  };

const partsOf = ({ fur, cloth, hand, head, body, ears, face }: Look) => {
  const [radius, length] = body;
  return [
    part('torso', capsule(radius, length), cloth, [0, NECK / 2 - 0.03, 0]),
    part('head', ball(head), fur, [0, head * 0.9, 0]),
    ...face,
    ...ears.parts('earL', 1),
    ...ears.parts('earR', -1),
    ...(['armL', 'armR'] as const).flatMap((arm) => [
      part(arm, capsule(0.04, 0.17), cloth, [0, -0.09, 0]),
      part(arm, ball(0.044), hand, [0, HAND_Y, 0]),
    ]),
    ...[0.01, -0.01].map((x) =>
      part('sticks', box(0.006, 0.006, 0.17), 0xe8c48a, [x, -0.01, -0.07]),
    ),
    part('bowl', tube(0.095, 0.05, 0.07), 0xc23a2a, [0, 0, 0]),
    part('bowl', tube(0.082, 0.082, 0.006), 0xd9a050, [0, 0.036, 0]),
  ];
};

function skeletonOf({ body, ears }: Look) {
  const bones = Object.fromEntries(
    BONES.map((name) => [name, new THREE.Bone()]),
  ) as Record<BoneName, THREE.Bone>;
  const { torso, head, earL, earR, armL, armR, sticks, bowl } = bones;
  const shoulder = body[0] + 0.012;
  torso.add(head, armL, armR, bowl);
  head.position.y = NECK;
  head.add(earL, earR);
  for (const [ear, side] of [
    [earL, 1],
    [earR, -1],
  ] as const) {
    ear.position.set(side * ears.x, ears.y, 0.01);
    ear.rotation.z = -side * ears.tilt;
  }
  armL.position.set(shoulder, NECK - 0.12, 0);
  armR.position.set(-shoulder, NECK - 0.12, 0);
  armR.add(sticks);
  sticks.position.y = HAND_Y;
  bowl.position.set(0, 0.46, -0.21);
  return bones;
}

function geometryOf(look: Look, bones: Record<BoneName, THREE.Bone>) {
  const color = new THREE.Color();
  const pieces = partsOf(look).map(
    ({ bone, shape, color: hex, at, scale, turn }) => {
      const source = shape();
      const geometry = source.index ? source.toNonIndexed() : source;
      geometry.deleteAttribute('uv');
      geometry.applyMatrix4(
        new THREE.Matrix4().compose(
          new THREE.Vector3(...at),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(...(turn ?? []))),
          new THREE.Vector3(...(scale ?? [1, 1, 1])),
        ),
      );
      geometry.applyMatrix4(bones[bone].matrixWorld);
      const count = geometry.getAttribute('position').count;
      color.set(hex);
      const colors = new Float32Array(count * 3);
      const indices = new Uint16Array(count * 4);
      const weights = new Float32Array(count * 4);
      for (let i = 0; i < count; i += 1) {
        color.toArray(colors, i * 3);
        indices[i * 4] = BONES.indexOf(bone);
        weights[i * 4] = 1;
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
      geometry.setAttribute(
        'skinWeight',
        new THREE.BufferAttribute(weights, 4),
      );
      return geometry;
    },
  );
  return mergeGeometries(pieces);
}

export function createAnimals() {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    flatShading: true,
  });
  const geometries = new Map<`${Animal}:${Outfit}`, THREE.BufferGeometry>();

  return (animal: Animal, outfit: Outfit) => {
    const look = OUTFITS[outfit](LOOKS[animal], animal);
    const key = `${animal}:${outfit}` as const;
    const bones = skeletonOf(look);
    bones.torso.updateMatrixWorld(true);
    const geometry = geometries.get(key) ?? geometryOf(look, bones);
    geometries.set(key, geometry);
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.add(bones.torso);
    mesh.bind(new THREE.Skeleton(BONES.map((name) => bones[name])));
    mesh.frustumCulled = false;
    return { mesh, bones, ears: look.ears };
  };
}
