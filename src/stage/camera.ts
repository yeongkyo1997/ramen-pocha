import { Box3, MathUtils, type PerspectiveCamera, Vector3 } from 'three';

export type View = 'kitchen' | 'front' | 'board';

type Point = readonly [x: number, y: number, z: number];
type Box = readonly [min: Point, max: Point];
type Angle = {
  readonly pitch: number;
  readonly fov: number;
  /** 남는 높이 가운데 담을 곳 위에 두는 몫. 없으면 반이다. */
  readonly sky?: number;
};

type ViewSpec = {
  readonly frame: readonly Box[];
  readonly yaw: number;
  readonly tall: Angle;
  readonly wide: Angle;
  readonly hidden: readonly string[];
};

export const PADDING = { top: 80, bottom: 12, side: 10 };

const SEAT_TOPS: Box = [
  [-0.72, 0.4, 0.63],
  [0.72, 0.45, 0.93],
];
const SEATED_GUESTS: Box = [
  [-0.68, 0.8, 0.68],
  [0.68, 1.5, 0.92],
];
const POTS: Box = [
  [-0.73, 0.93, 0.08],
  [-0.04, 1.07, 0.38],
];
const BASKETS: Box = [
  [-0.67, 0.75, -0.29],
  [0.76, 1.02, -0.12],
];
const RACK: Box = [
  [0.02, 0.92, 0.15],
  [0.24, 1.14, 0.29],
];
const TUBS: Box = [
  [-0.36, 0.76, -0.33],
  [0.17, 0.89, -0.12],
];
const BOARD_AND_BOWLS: Box = [
  [-0.49, 0.75, -0.63],
  [0.31, 0.86, -0.39],
];

const KITCHEN_HIDDEN: readonly string[] = [
  'roof',
  'shelf',
  'tools',
  'signs',
  'lantern_fl',
  'lantern_fr',
  'lantern_rl',
  'lantern_rr',
];

export const views: Record<View, ViewSpec> = {
  kitchen: {
    frame: [
      SEAT_TOPS,
      SEATED_GUESTS,
      POTS,
      BASKETS,
      RACK,
      TUBS,
      BOARD_AND_BOWLS,
    ],
    yaw: -180,
    tall: { pitch: 50, fov: 40 },
    wide: { pitch: 33, fov: 50 },
    hidden: KITCHEN_HIDDEN,
  },
  board: {
    frame: [BOARD_AND_BOWLS],
    yaw: -180,
    tall: { pitch: 65, fov: 40 },
    wide: { pitch: 55, fov: 50 },
    hidden: KITCHEN_HIDDEN,
  },
  front: {
    frame: [
      [
        [-1.27, 0, -0.75],
        [1.07, 2.18, 0.93],
      ],
    ],
    yaw: -29,
    tall: { pitch: 13, fov: 35, sky: 0.8 },
    wide: { pitch: 13, fov: 35 },
    hidden: [],
  },
};

export type Pose = {
  readonly target: Vector3;
  readonly distance: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly fov: number;
};

const backward = (yaw: number, pitch: number) => {
  const [a, b] = [MathUtils.degToRad(yaw), MathUtils.degToRad(pitch)];
  return new Vector3(
    Math.sin(a) * Math.cos(b),
    Math.sin(b),
    Math.cos(a) * Math.cos(b),
  );
};

export function fitPose(view: View, width: number, height: number): Pose {
  const { frame, yaw, tall, wide } = views[view];
  const { pitch, fov, sky = 0.5 } = height > width ? tall : wide;
  const back = backward(yaw, pitch);
  const forward = back.clone().negate();
  const right = forward
    .clone()
    .cross(new Vector3(0, 1, 0))
    .normalize();
  const up = right.clone().cross(forward);

  const points = frame.flatMap(([min, max]) =>
    Array.from({ length: 8 }, (_, i) => {
      const p = new Vector3(
        i & 1 ? max[0] : min[0],
        i & 2 ? max[1] : min[1],
        i & 4 ? max[2] : min[2],
      );
      return { x: p.dot(right), y: p.dot(up), z: p.dot(forward) };
    }),
  );

  const half = Math.tan(MathUtils.degToRad(fov / 2));
  const solve = (axis: 'x' | 'y', low: number, high: number) => {
    const least = Math.max(...points.map((p) => p[axis] - high * p.z));
    const most = Math.min(...points.map((p) => p[axis] - low * p.z));
    return {
      depth: (most - least) / (high - low),
      at: (depth: number, share = 0.5) =>
        MathUtils.lerp(least + high * depth, most + low * depth, share),
    };
  };
  const side = half * (width / height) * (1 - (2 * PADDING.side) / width);
  const x = solve('x', -side, side);
  const y = solve(
    'y',
    -half * (1 - (2 * PADDING.bottom) / height),
    half * (1 - (2 * PADDING.top) / height),
  );
  const depth = Math.min(x.depth, y.depth);
  const position = right
    .clone()
    .multiplyScalar(x.at(depth))
    .addScaledVector(up, y.at(depth, sky))
    .addScaledVector(forward, depth);

  const center = new Box3()
    .setFromPoints(frame.flat().map((p) => new Vector3(...p)))
    .getCenter(new Vector3());
  const distance = center.sub(position).dot(forward);
  const target = position.addScaledVector(forward, distance);
  return { target, distance, yaw, pitch, fov };
}

export function mixPose(from: Pose, to: Pose, t: number): Pose {
  const lerp = (a: number, b: number) => MathUtils.lerp(a, b, t);
  return {
    target: from.target.clone().lerp(to.target, t),
    distance: lerp(from.distance, to.distance),
    yaw: lerp(from.yaw, to.yaw),
    pitch: lerp(from.pitch, to.pitch),
    fov: lerp(from.fov, to.fov),
  };
}

export function applyPose(
  camera: PerspectiveCamera,
  pose: Pose,
  aspect: number,
) {
  camera.position
    .copy(pose.target)
    .addScaledVector(backward(pose.yaw, pose.pitch), pose.distance);
  camera.lookAt(pose.target);
  camera.fov = pose.fov;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
