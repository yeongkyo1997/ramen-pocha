import type { Gesture } from './gesture';

export type Pose = {
  /** 몸 전체의 높이 */
  readonly y: number;
  readonly lean: number;
  readonly roll: number;
  readonly nod: number;
  readonly shake: number;
  readonly cock: number;
  readonly armL: number;
  readonly armR: number;
  readonly splay: number;
  /** 귀가 처진 정도 */
  readonly ears: number;
  /** 고개를 들어 요리사를 보는 정도 */
  readonly look: number;
  readonly bowl: boolean;
  readonly sticks: boolean;
};

const REST: Pose = {
  y: 0,
  lean: 0,
  roll: 0,
  nod: 0,
  shake: 0,
  cock: 0,
  armL: 0.5,
  armR: 0.5,
  splay: 0,
  ears: 0,
  look: 1,
  bowl: false,
  sticks: false,
};

export type PoseName = Gesture | 'walk' | 'stomp' | 'march' | 'dejected';

const { sin, abs } = Math;
const hop = (phase: number) => abs(sin(phase));

/** a는 손님마다 어긋난 초다. */
const POSES: Readonly<Record<PoseName, (a: number) => Partial<Pose>>> = {
  wait: (a) => ({ y: sin(a * 2) * 0.004, shake: sin(a * 0.7) * 0.3 }),
  fidget: (a) => ({
    y: hop(a * 9) * 0.025,
    roll: sin(a * 9) * 0.13,
    lean: -0.14,
    shake: sin(a * 3.2) * 0.5,
    armL: 0.9,
    armR: 1 + hop(a * 11) * 0.45,
    ears: sin(a * 14) * 0.25,
  }),
  peek: (a) => ({
    cock: sin(a * 2) * 0.15,
    roll: sin(a * 2) * 0.06,
    armL: 0.1,
    armR: 0.1,
  }),
  eat: (a) => ({
    lean: -0.22,
    nod: -0.25 + sin(a * 6) * 0.13,
    armL: 1,
    armR: 1.7 + sin(a * 6) * 0.35,
    look: 0.35,
    bowl: true,
    sticks: true,
  }),
  poor: (a) => ({
    y: -0.02,
    lean: -0.1,
    nod: -0.5,
    shake: sin(a * 5) * 0.35,
    armL: 0.9,
    armR: 0.15,
    ears: 1.3,
    look: 0.35,
    bowl: true,
  }),
  good: (a) => ({
    nod: -0.1 + sin(a * 8) * 0.22,
    armL: 1,
    armR: 1.9,
    splay: 0.3,
    bowl: true,
  }),
  best: (a) => ({
    y: hop(a * 7) * 0.05,
    roll: sin(a * 7) * 0.09,
    nod: 0.25,
    armL: 2.75 + sin(a * 14) * 0.2,
    armR: 2.75 + sin(a * 14) * 0.2,
    splay: 0.45,
    ears: -0.15,
  }),
  walk: (a) => ({
    y: hop(a * 6) * 0.02,
    armL: sin(a * 6) * 0.5,
    armR: -sin(a * 6) * 0.5,
  }),
  stomp: (a) => ({
    y: hop(a * 12) * 0.04,
    lean: -0.25,
    armL: 1.5 + sin(a * 26) * 0.5,
    armR: 1.5 + sin(a * 26) * 0.5,
    ears: 0.5,
  }),
  march: (a) => ({
    y: hop(a * 11) * 0.05,
    lean: -0.2,
    armL: sin(a * 11) * 0.9,
    armR: -sin(a * 11) * 0.9,
    ears: 0.5,
  }),
  dejected: (a) => ({
    y: hop(a * 5) * 0.015,
    nod: -0.3,
    armL: 0.1,
    armR: 0.1,
    ears: 1.1,
    look: 0.35,
  }),
};

export const poseOf = (name: PoseName, a: number): Pose => ({
  ...REST,
  ...POSES[name](a),
});
