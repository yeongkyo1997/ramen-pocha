import * as THREE from 'three';
import type { Night } from '../sim/game';
import { createAnimals, type Outfit } from './animals';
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
const CARD_ABOVE_EARS_Y = { tall: 1.71, wide: 1.64 } as const;
const SHOUT_Y = 0.45;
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
    ([x, z]) => new THREE.Vector3(x, CARD_ABOVE_EARS_Y.tall, z),
  );
  let cast: Cast | null = null;
  let shouts: THREE.Vector3[] = [];
  let today = 0;
  let wearing: Outfit = 'none';
  let floor: Floor | undefined;
  let place: LinePlace = LINE.tall;

  function pose(actor: Actor, night: Floor) {
    const { arrivalIndex, spot, mood, moveStartedAt, animal } = actor;
    const { elapsed } = night;
    const guest = shown.get(arrivalIndex) ?? spawn(animal, wearing);
    if (!shown.has(arrivalIndex)) {
      shown.set(arrivalIndex, guest);
      root.add(guest.mesh);
    }
    const { x, z, heading, rest } = walkOf(actor, elapsed);
    const moving = heading !== null && elapsed - moveStartedAt > actor.delayMs;
    const entry =
      spot.row === 'seat' ? night.seats[spot.index] : night.line[spot.index];
    let name: PoseName = 'walk';
    if (mood) name = LEAVING[mood][moving ? 'moving' : 'still'];
    else if (!moving && entry) name = gestureOf(entry, elapsed);
    const seconds = elapsed / 1000 + arrivalIndex * 1.7;
    const p = poseOf(name, seconds);

    let height = STAND;
    if (!mood && spot.row === 'seat')
      height = THREE.MathUtils.lerp(SIT, STAND, Math.min(rest / 0.2, 1));
    else if (!mood && !moving) height = place.y;
    const { mesh, bones, ears } = guest;
    mesh.position.set(x, height, z);
    mesh.rotation.y = moving ? Math.atan2(-heading[0], -heading[1]) : 0;
    bones.torso.position.y = p.lift;
    bones.torso.rotation.set(p.lean, 0, p.roll);
    bones.head.rotation.set(p.nod + LOOK_UP * p.lookUp, p.shake, p.cock);
    bones.armL.rotation.set(p.armL, 0, p.splay);
    bones.armR.rotation.set(p.armR, 0, -p.splay);
    const droop = p.earDroop * ears.droopScale;
    bones.earL.rotation.z = -ears.tilt - droop;
    bones.earR.rotation.z = ears.tilt + droop;
    bones.bowl.scale.setScalar(p.bowl ? 1 : 0);
    bones.sticks.scale.setScalar(p.sticks ? 1 : 0);

    if (mood === 'angry' && elapsed - moveStartedAt < SHOUT_MS)
      shouts.push(new THREE.Vector3(x, height + SHOUT_Y, z));
  }

  function update() {
    cast = floor ? nextCast(cast, today, floor, place) : null;
    shouts = [];
    const here = new Set(cast?.map(({ arrivalIndex }) => arrivalIndex));
    for (const [arrivalIndex, { mesh }] of shown) {
      if (here.has(arrivalIndex)) continue;
      mesh.skeleton.dispose();
      mesh.removeFromParent();
      shown.delete(arrivalIndex);
    }
    if (floor) for (const actor of cast ?? []) pose(actor, floor);
  }

  return {
    root,
    show(day: number, night: Floor | undefined, outfit: Outfit) {
      today = day;
      wearing = outfit;
      floor = night;
      update();
    },
    restageFor(wide: boolean) {
      const next = wide ? LINE.wide : LINE.tall;
      if (next === place) return;
      place = next;
      for (const anchor of headAnchors)
        anchor.y = wide ? CARD_ABOVE_EARS_Y.wide : CARD_ABOVE_EARS_Y.tall;
      cast = null;
      update();
    },
    shouts: () => shouts,
    headAnchors,
  };
}
