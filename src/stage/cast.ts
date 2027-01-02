import type { Night } from '../sim/game';
import type { Guest, Visitor } from '../sim/guests';
import type { GuestType } from '../sim/rules';

export type Animal = 'bear' | 'dog' | 'panda' | 'hamster' | 'rabbit' | 'fox';

const ANIMALS: Readonly<Record<GuestType, readonly Animal[]>> = {
  normal: ['bear', 'dog', 'panda', 'hamster'],
  hurry: ['rabbit'],
  gourmet: ['fox'],
};

export function animalOf(type: GuestType, day: number, id: number): Animal {
  const animals = ANIMALS[type];
  return animals[(day + id) % animals.length] as Animal;
}

export type Point = readonly [x: number, z: number];

export const SEAT_SPOTS = [
  [0.54, 0.8],
  [0, 0.8],
  [-0.54, 0.8],
] as const satisfies readonly Point[];
/** 줄 선 손님의 귀가 쪽지에 가리지 않게, 가로 화면에서는 자리에 더 붙어 낮게 선다. */
export const LINE = {
  tall: { x: 0.32, z: 1.32, y: 0.62 },
  wide: { x: 0.3, z: 1, y: 0.48 },
} as const;
export type LinePlace = (typeof LINE)[keyof typeof LINE];
const STREET: Point = [1.9, 1.5];
const AISLE_Z = 1.06;

export type Spot = {
  readonly row: 'seat' | 'line';
  readonly index: number;
};

const pointOf = ({ row, index }: Spot, line: LinePlace): Point =>
  row === 'seat'
    ? (SEAT_SPOTS[index] as Point)
    : [index ? -line.x : line.x, line.z];

/** 자리와 줄 사이는 의자 뒤의 통로로 드나든다. */
const aisleBehind = (x: number): Point => [x, AISLE_Z];

export type Mood = 'fed' | 'angry' | 'giveup' | 'quiet';

const exitPath: Readonly<Record<Spot['row'], (from: Point) => Point[]>> = {
  seat: (from) => {
    const side = from[0] < 0 ? -1 : 1;
    return [from, aisleBehind(from[0]), [side * 2.2, AISLE_Z]];
  },
  line: (from) => {
    const side = from[0] < 0 ? -1 : 1;
    return [from, [from[0], 1.7], [side * 2.2, 1.7]];
  },
};

/** 속도는 m/ms, delay는 걷기 전에 제자리에서 보내는 시간이다. */
const EXITS: Readonly<Record<Mood, { delay: number; speed: number }>> = {
  fed: { delay: 300, speed: 0.0009 },
  angry: { delay: 1_100, speed: 0.0017 },
  giveup: { delay: 0, speed: 0.0007 },
  quiet: { delay: 300, speed: 0.0009 },
};

const ENTRY_SPEED: Readonly<Record<GuestType, number>> = {
  normal: 0.001,
  hurry: 0.0016,
  gourmet: 0.001,
};

export type Actor = {
  readonly id: number;
  readonly type: GuestType;
  readonly animal: Animal;
  readonly spot: Spot;
  readonly leavesAt: number;
  readonly eating: boolean;
  readonly mood: Mood | null;
  /** 지금 움직임이 시작한 밤의 시각 */
  readonly since: number;
  readonly delay: number;
  readonly speed: number;
  readonly path: readonly Point[];
};

export type Cast = readonly Actor[];

const lengthOf = (path: readonly Point[]) =>
  path.reduce((sum, [x, z], index) => {
    const [fromX, fromZ] = path[index - 1] ?? [x, z];
    return sum + Math.hypot(x - fromX, z - fromZ);
  }, 0);

export function walkOf({ path, since, delay, speed }: Actor, elapsed: number) {
  let walked = Math.max(0, elapsed - since - delay) * speed;
  const rest = lengthOf(path) - walked;
  for (let index = 1; index < path.length; index += 1) {
    const [fromX, fromZ] = path[index - 1] as Point;
    const [toX, toZ] = path[index] as Point;
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    if (walked < length) {
      const t = walked / length;
      return {
        x: fromX + (toX - fromX) * t,
        z: fromZ + (toZ - fromZ) * t,
        heading: [toX - fromX, toZ - fromZ] as Point,
        rest,
      };
    }
    walked -= length;
  }
  const [x, z] = path.at(-1) as Point;
  return { x, z, heading: null, rest: 0 };
}

const hereOf = (actor: Actor, elapsed: number): Point => {
  const { x, z } = walkOf(actor, elapsed);
  return [x, z];
};

type Present = {
  readonly guest: Guest | Visitor;
  readonly leavesAt: number;
  readonly spot: Spot;
  readonly eating: boolean;
};

type Floor = Pick<Night, 'elapsed' | 'seats' | 'line'>;

const presentOn = ({ seats, line }: Floor): Present[] => [
  ...seats.flatMap((seat, index) =>
    seat
      ? [
          {
            guest: seat.guest,
            leavesAt: seat.leavesAt,
            spot: { row: 'seat', index } as const,
            eating: seat.kind === 'eating',
          },
        ]
      : [],
  ),
  ...line.map(({ guest, leavesAt }, index) => ({
    guest,
    leavesAt,
    spot: { row: 'line', index } as const,
    eating: false,
  })),
];

const sameSpot = (a: Spot, b: Spot) => a.row === b.row && a.index === b.index;

function leave(actor: Actor, elapsed: number): Actor {
  const { spot, leavesAt, eating } = actor;
  const gone = spot.row === 'line' ? 'giveup' : eating ? 'fed' : 'angry';
  const mood: Mood = elapsed >= leavesAt ? gone : 'quiet';
  return {
    ...actor,
    ...EXITS[mood],
    mood,
    since: elapsed,
    path: exitPath[spot.row](hereOf(actor, elapsed)),
  };
}

/** previous가 없으면(이어하기, 새 화면) 걸어 들어오지 않고 바로 자리에 둔다. */
export function nextCast(
  previous: Cast | null,
  day: number,
  night: Floor,
  place: LinePlace = LINE.tall,
): Cast {
  const { elapsed } = night;
  const present = presentOn(night);
  const here = new Set(present.map(({ guest }) => guest.id));
  const before = previous ?? [];
  const leaving = before
    .filter((actor) => actor.mood || !here.has(actor.id))
    .map((actor) => (actor.mood ? actor : leave(actor, elapsed)))
    .filter((actor) => walkOf(actor, elapsed).rest > 0);
  const staying = present.map(({ guest, leavesAt, spot, eating }): Actor => {
    const { id, type } = guest;
    const old = before.find((actor) => actor.id === id && !actor.mood);
    if (old && sameSpot(old.spot, spot)) return { ...old, leavesAt, eating };
    const to = pointOf(spot, place);
    const from = old ? hereOf(old, elapsed) : STREET;
    const via = spot.row === 'seat' ? [aisleBehind(to[0])] : [];
    const occupant = leaving.find(
      (actor) => actor.since === elapsed && sameSpot(actor.spot, spot),
    );
    return {
      id,
      type,
      animal: animalOf(type, day, id),
      spot,
      leavesAt,
      eating,
      mood: null,
      since: elapsed,
      delay: occupant ? occupant.delay + 200 : 0,
      speed: ENTRY_SPEED[type],
      path: previous ? [from, ...via, to] : [to],
    };
  });
  return [...staying, ...leaving];
}
