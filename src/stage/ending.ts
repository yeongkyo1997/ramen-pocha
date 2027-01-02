import type { Ending } from '../sim/debt';
import { stageOf } from '../sim/reputation';
import type { GuestType } from '../sim/rules';
import { type Animal, animalOf, type Point, SEAT_SPOTS, walkOf } from './cast';
import type { PoseName } from './poses';
import type { Ground } from './street';

export const MOMENT_MS = 6_000;
export const RECORD_MOMENT = 3;

export type Crowd = 'quiet' | 'known' | 'famous';

const CROWD_OF_STAGE: readonly Crowd[] = [
  'quiet',
  'quiet',
  'known',
  'known',
  'famous',
];

export const crowdOf = (reputation: number): Crowd =>
  CROWD_OF_STAGE[stageOf(reputation)] ?? 'quiet';

export type Place = 'pocha' | 'emptyLot' | 'shop';

export type Visitor = {
  readonly animal: Animal;
  readonly x: number;
  readonly z: number;
  readonly y: number;
  readonly heading: Point | null;
  readonly pose: PoseName;
};

export type EndingFrame = {
  readonly place: Place;
  readonly ground: Ground;
  readonly brightness: number;
  readonly litShare: number;
  readonly shutterRaised: number;
  readonly showsCaughtUpDecor: boolean;
  readonly visitors: readonly Visitor[];
};

/** 소리를 낼 때 보는, 화면에 지금 보이는 것. */
export type EndingSight = {
  readonly ending: Ending;
  readonly litLanterns: number;
  readonly shutterRaised: number;
  readonly brightness: number;
};

type Track = readonly (readonly [seconds: number, value: number])[];

type Script = {
  readonly brightness: Track;
  readonly lanterns: Track;
  readonly shutter: Track;
  readonly moved: { readonly at: number; readonly to: Place; ground: Ground };
  readonly catchUpAt: number;
};

const CLOSED: Track = [[0, 0]];
const STAYS = {
  at: Number.POSITIVE_INFINITY,
  to: 'pocha',
  ground: 'plain',
} as const;

const SCRIPTS: Readonly<Record<Ending, Script>> = {
  unpaid: {
    brightness: [
      [6, 1],
      [10.5, 0.6],
      [11.8, 0],
      [12.2, 0],
      [13.8, 0.9],
    ],
    lanterns: [
      [6.3, 1],
      [10.5, 0],
    ],
    shutter: CLOSED,
    moved: { at: 12, to: 'emptyLot', ground: 'wet' },
    catchUpAt: 0.5,
  },
  paid: {
    brightness: [
      [0, 0.55],
      [4, 1],
    ],
    lanterns: [
      [0.8, 0],
      [4.4, 1],
    ],
    shutter: CLOSED,
    moved: STAYS,
    catchUpAt: 4.4,
  },
  shop: {
    brightness: [
      [6.3, 1],
      [7.5, 0],
      [8, 0],
      [9.2, 1],
    ],
    lanterns: [
      [7.9, 1],
      [8, 0],
      [12.4, 0],
      [15, 1],
    ],
    shutter: [
      [9, 0],
      [11.4, 1],
    ],
    moved: { at: 8, to: 'shop', ground: 'plain' },
    catchUpAt: 0.5,
  },
};

function valueAt(track: Track, seconds: number) {
  let [before, from] = track[0] ?? [0, 0];
  for (const [at, value] of track) {
    if (seconds < at)
      return at === before
        ? value
        : from +
            (value - from) * Math.max(0, (seconds - before) / (at - before));
    [before, from] = [at, value];
  }
  return from;
}

const SIT_Y = 0.5;
const STAND_Y = 0.62;
const WALK_M_PER_MS = 0.0012;

type Visit = {
  readonly type: GuestType;
  readonly from: Point;
  readonly spot: Point;
  readonly at: number;
  readonly seated?: boolean;
  readonly reacts?: readonly (readonly [seconds: number, pose: PoseName])[];
  readonly leaves?: number;
};

const mourner = (
  type: GuestType,
  spot: Point,
  at: number,
  droops: number,
): Visit => ({
  type,
  from: [3.2, spot[1] + 0.35],
  spot,
  at,
  reacts: [[droops, 'dejected']],
  leaves: droops + 1.6,
});

const MOURNERS: readonly Visit[] = [
  mourner('normal', [0.1, 0.9], 12.3, 15.4),
  mourner('hurry', [0.7, 1.15], 13, 15.9),
  mourner('gourmet', [-0.55, 1.1], 12.6, 16.2),
];

const seatedAt = (
  type: GuestType,
  spot: Point,
  from: Point,
  at: number,
  eats: number,
): Visit => ({ type, from, spot, at, seated: true, reacts: [[eats, 'eat']] });

const queued = (
  type: GuestType,
  spot: Point,
  from: Point,
  at: number,
): Visit => ({
  type,
  from,
  spot,
  at,
});

type Types = {
  readonly seats: readonly GuestType[];
  readonly line: readonly GuestType[];
};

const ONLY_NORMAL: Types = { seats: [], line: [] };
const MIXED: Types = {
  seats: ['normal', 'hurry', 'gourmet'],
  line: ['normal', 'normal', 'hurry', 'normal', 'gourmet'],
};

export type Shape = 'tall' | 'wide';

type Counter = {
  readonly seats: readonly Point[];
  readonly line: Readonly<Record<Shape, readonly Point[]>>;
  readonly opens: number;
};

const POCHA_COUNTER: Counter = {
  seats: SEAT_SPOTS,
  line: {
    tall: [
      [0.15, 1.9],
      [0.5, 2.1],
      [0.85, 2.3],
      [1.2, 2.5],
      [1.55, 2.7],
    ],
    wide: [
      [1.05, 1.35],
      [1.7, 1.4],
      [2.35, 1.45],
      [3, 1.5],
      [3.65, 1.55],
    ],
  },
  opens: 6.2,
};

export const SHOP_SEATS: readonly Point[] = [
  [1.25, -1.7],
  [0.7, -1.7],
  [0.15, -1.7],
];

const SHOP_COUNTER: Counter = {
  seats: SHOP_SEATS,
  line: {
    tall: [
      [1.75, -1.3],
      [1.45, -0.75],
      [1.15, -0.2],
      [0.85, 0.35],
      [0.55, 0.9],
    ],
    wide: [
      [1.8, -1.35],
      [2.4, -1.25],
      [3.05, -1.15],
      [3.7, -1.05],
      [4.35, -0.95],
    ],
  },
  opens: 12,
};

function guestsAt(
  { seats, line, opens }: Counter,
  shape: Shape,
  seated: number,
  queue: number,
  types: Types,
): readonly Visit[] {
  const taken = seated === 1 ? seats.slice(1, 2) : seats.slice(0, seated);
  return [
    ...taken.map((spot, i) =>
      seatedAt(
        types.seats[i] ?? 'normal',
        spot,
        [3.4, spot[1] + 0.45],
        opens + i * 0.6,
        opens + 4 + i * 0.4,
      ),
    ),
    ...line[shape]
      .slice(0, queue)
      .map((spot, i) =>
        queued(
          types.line[i] ?? 'normal',
          spot,
          [spot[0] + 2.6, spot[1] + 0.2],
          opens + 1.4 + i * 0.35,
        ),
      ),
  ];
}

type Visits = Readonly<Record<Crowd, readonly Visit[]>>;

const welcomed = (counter: Counter, shape: Shape): Visits => ({
  quiet: guestsAt(counter, shape, 1, 0, ONLY_NORMAL),
  known: guestsAt(counter, shape, 3, 0, ONLY_NORMAL),
  famous: guestsAt(counter, shape, 3, 5, MIXED),
});

const visitsFor = (shape: Shape): Readonly<Record<Ending, Visits>> => ({
  unpaid: { quiet: [], known: MOURNERS.slice(0, 1), famous: MOURNERS },
  paid: welcomed(POCHA_COUNTER, shape),
  shop: welcomed(SHOP_COUNTER, shape),
});

const VISITS: Readonly<Record<Shape, Readonly<Record<Ending, Visits>>>> = {
  tall: visitsFor('tall'),
  wide: visitsFor('wide'),
};

function visitorOf(
  { type, from, spot, at, seated, reacts = [], leaves }: Visit,
  index: number,
  seconds: number,
): Visitor | null {
  if (seconds < at) return null;
  const left = leaves !== undefined && seconds >= leaves;
  const walk = walkOf(
    {
      path: left ? [spot, from] : [from, spot],
      moveStartedAt: (left ? leaves : at) * 1000,
      delayMs: 0,
      metersPerMs: WALK_M_PER_MS,
    },
    seconds * 1000,
  );
  if (left && walk.rest <= 0) return null;
  const arrived = reacts.findLast(([since]) => seconds >= since)?.[1] ?? 'wait';
  const moving = walk.heading !== null;
  return {
    animal: animalOf(type, 0, index),
    x: walk.x,
    z: walk.z,
    y: seated && !moving ? SIT_Y : STAND_Y,
    heading: walk.heading,
    pose: moving ? (left ? 'dejected' : 'walk') : arrived,
  };
}

export function endingFrame(
  ending: Ending,
  crowd: Crowd,
  ms: number,
  shape: Shape = 'tall',
): EndingFrame {
  const seconds = ms / 1000;
  const { brightness, lanterns, shutter, moved, catchUpAt } = SCRIPTS[ending];
  const there = seconds >= moved.at;
  return {
    place: there ? moved.to : 'pocha',
    ground: there ? moved.ground : 'plain',
    brightness: valueAt(brightness, seconds),
    litShare: valueAt(lanterns, seconds),
    shutterRaised: valueAt(shutter, seconds),
    showsCaughtUpDecor: seconds >= catchUpAt,
    visitors: VISITS[shape][ending][crowd].flatMap(
      (visit, index) => visitorOf(visit, index, seconds) ?? [],
    ),
  };
}
