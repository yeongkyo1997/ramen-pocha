import type { Gesture } from './gesture';

export type Pose = {
  readonly lift: number;
  readonly lean: number;
  readonly roll: number;
  readonly nod: number;
  readonly shake: number;
  readonly cock: number;
  readonly armL: number;
  readonly armR: number;
  readonly splay: number;
  readonly earDroop: number;
  readonly lookUp: number;
  readonly bowl: boolean;
  readonly sticks: boolean;
};

const REST: Pose = {
  lift: 0,
  lean: 0,
  roll: 0,
  nod: 0,
  shake: 0,
  cock: 0,
  armL: 0.5,
  armR: 0.5,
  splay: 0,
  earDroop: 0,
  lookUp: 1,
  bowl: false,
  sticks: false,
};

export type PoseName = Gesture | 'walk' | 'stomp' | 'march' | 'dejected';

const { sin, abs } = Math;
const hop = (phase: number) => abs(sin(phase));

const POSES: Readonly<Record<PoseName, (seconds: number) => Partial<Pose>>> = {
  wait: (seconds) => ({
    lift: sin(seconds * 2) * 0.004,
    shake: sin(seconds * 0.7) * 0.3,
  }),
  fidget: (seconds) => ({
    lift: hop(seconds * 9) * 0.025,
    roll: sin(seconds * 9) * 0.13,
    lean: -0.14,
    shake: sin(seconds * 3.2) * 0.5,
    armL: 0.9,
    armR: 1 + hop(seconds * 11) * 0.45,
    earDroop: sin(seconds * 14) * 0.25,
  }),
  peek: (seconds) => ({
    cock: sin(seconds * 2) * 0.15,
    roll: sin(seconds * 2) * 0.06,
    armL: 0.1,
    armR: 0.1,
  }),
  eat: (seconds) => ({
    lean: -0.22,
    nod: -0.25 + sin(seconds * 6) * 0.13,
    armL: 1,
    armR: 1.7 + sin(seconds * 6) * 0.35,
    lookUp: 0.35,
    bowl: true,
    sticks: true,
  }),
  poor: (seconds) => ({
    lift: -0.02,
    lean: -0.1,
    nod: -0.5,
    shake: sin(seconds * 5) * 0.35,
    armL: 0.9,
    armR: 0.15,
    earDroop: 1.3,
    lookUp: 0.35,
    bowl: true,
  }),
  good: (seconds) => ({
    nod: -0.1 + sin(seconds * 8) * 0.22,
    armL: 1,
    armR: 1.9,
    splay: 0.3,
    bowl: true,
  }),
  best: (seconds) => ({
    lift: hop(seconds * 7) * 0.05,
    roll: sin(seconds * 7) * 0.09,
    nod: 0.25,
    armL: 2.75 + sin(seconds * 14) * 0.2,
    armR: 2.75 + sin(seconds * 14) * 0.2,
    splay: 0.45,
    earDroop: -0.15,
  }),
  walk: (seconds) => ({
    lift: hop(seconds * 6) * 0.02,
    armL: sin(seconds * 6) * 0.5,
    armR: -sin(seconds * 6) * 0.5,
  }),
  stomp: (seconds) => ({
    lift: hop(seconds * 12) * 0.04,
    lean: -0.25,
    armL: 1.5 + sin(seconds * 26) * 0.5,
    armR: 1.5 + sin(seconds * 26) * 0.5,
    earDroop: 0.5,
  }),
  march: (seconds) => ({
    lift: hop(seconds * 11) * 0.05,
    lean: -0.2,
    armL: sin(seconds * 11) * 0.9,
    armR: -sin(seconds * 11) * 0.9,
    earDroop: 0.5,
  }),
  dejected: (seconds) => ({
    lift: hop(seconds * 5) * 0.015,
    nod: -0.3,
    armL: 0.1,
    armR: 0.1,
    earDroop: 1.1,
    lookUp: 0.35,
  }),
};

export const poseOf = (name: PoseName, seconds: number): Pose => ({
  ...REST,
  ...POSES[name](seconds),
});
