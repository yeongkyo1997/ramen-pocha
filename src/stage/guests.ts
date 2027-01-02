import * as THREE from 'three';
import type { Night } from '../sim/game';
import { createAnimals } from './animals';
import {
  type Actor,
  type Cast,
  LINE,
  type LinePlace,
  nextCast,
  SEAT_SPOTS,
  walkOf,
} from './cast';
import { gestureOf } from './gesture';
import { type PoseName, poseOf } from './poses';

const SIT = 0.5;
const STAND = 0.62;
/** 앉은 토끼가 뛰어도 쪽지가 귀를 가리지 않는 높이. 가로 화면은 위가 좁다. */
const CARD_Y = { tall: 1.71, wide: 1.64 } as const;
const SHOUT_Y = 1.15;
const SHOUT_MS = 1_800;
const LOOK_UP = 0.35;

const LEAVING: Readonly<
  Record<NonNullable<Actor['mood']>, { still: PoseName; moving: PoseName }>
> = {
  fed: { still: 'wait', moving: 'walk' },
  angry: { still: 'stomp', moving: 'march' },
  giveup: { still: 'dejected', moving: 'dejected' },
  quiet: { still: 'wait', moving: 'walk' },
};

type Floor = Pick<Night, 'elapsed' | 'seats' | 'line'>;

export function createGuests() {
  const root = new THREE.Group();
  const spawn = createAnimals();
  const shown = new Map<number, ReturnType<typeof spawn>>();
  const headAnchors = SEAT_SPOTS.map(
    ([x, z]) => new THREE.Vector3(x, CARD_Y.tall, z),
  );
  let cast: Cast | null = null;
  let shouts: THREE.Vector3[] = [];
  let today = 0;
  let floor: Floor | undefined;
  let place: LinePlace = LINE.tall;

  function pose(actor: Actor, night: Floor) {
    const { id, spot, mood, since, animal } = actor;
    const { elapsed } = night;
    const guest = shown.get(id) ?? spawn(animal);
    if (!shown.has(id)) {
      shown.set(id, guest);
      root.add(guest.mesh);
    }
    const { x, z, heading, rest } = walkOf(actor, elapsed);
    const moving = heading !== null && elapsed - since > actor.delay;
    const entry =
      spot.row === 'seat' ? night.seats[spot.index] : night.line[spot.index];
    let name: PoseName = 'walk';
    if (mood) name = LEAVING[mood][moving ? 'moving' : 'still'];
    else if (!moving && entry) name = gestureOf(entry, elapsed);
    const a = elapsed / 1000 + id * 1.7;
    const p = poseOf(name, a);

    let height = STAND;
    if (!mood && spot.row === 'seat')
      height = THREE.MathUtils.lerp(SIT, STAND, Math.min(rest / 0.2, 1));
    else if (!mood && !moving) height = place.y;
    const { mesh, bones, ears } = guest;
    mesh.position.set(x, height, z);
    mesh.rotation.y = moving ? Math.atan2(-heading[0], -heading[1]) : 0;
    bones.torso.position.y = p.y;
    bones.torso.rotation.set(p.lean, 0, p.roll);
    bones.head.rotation.set(p.nod + LOOK_UP * p.look, p.shake, p.cock);
    bones.armL.rotation.set(p.armL, 0, p.splay);
    bones.armR.rotation.set(p.armR, 0, -p.splay);
    const droop = p.ears * ears.droop;
    bones.earL.rotation.z = -ears.tilt - droop;
    bones.earR.rotation.z = ears.tilt + droop;
    bones.bowl.scale.setScalar(p.bowl ? 1 : 0);
    bones.sticks.scale.setScalar(p.sticks ? 1 : 0);

    if (mood === 'angry' && elapsed - since < SHOUT_MS)
      shouts.push(new THREE.Vector3(x, height + SHOUT_Y, z));
  }

  function update() {
    cast = floor ? nextCast(cast, today, floor, place) : null;
    shouts = [];
    const here = new Set(cast?.map(({ id }) => id));
    for (const [id, { mesh }] of shown) {
      if (here.has(id)) continue;
      mesh.skeleton.dispose();
      mesh.removeFromParent();
      shown.delete(id);
    }
    if (floor) for (const actor of cast ?? []) pose(actor, floor);
  }

  return {
    root,
    show(day: number, night: Floor | undefined) {
      today = day;
      floor = night;
      update();
    },
    /** 화면 방향이 바뀌면 걷지 않고 새 자리에 다시 세운다. */
    frame(wide: boolean) {
      const next = wide ? LINE.wide : LINE.tall;
      if (next === place) return;
      place = next;
      for (const anchor of headAnchors)
        anchor.y = wide ? CARD_Y.wide : CARD_Y.tall;
      cast = null;
      update();
    },
    shouts: () => shouts,
    headAnchors,
  };
}
