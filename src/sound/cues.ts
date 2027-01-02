import type { CutWord } from '../sim/cutting';
import type { Ending } from '../sim/debt';
import { bowlTotal, type GameState } from '../sim/game';
import {
  BASKET_INDEXES,
  type Bowl,
  brothVerdict,
  type Kitchen,
  noodleVerdict,
  waterVerdict,
} from '../sim/kitchen';
import {
  CUT,
  GAME_HOUR_MS,
  NOODLE_GOOD_MS,
  nightMs,
  TOPPINGS,
  type Topping,
} from '../sim/rules';
import type { EndingSight } from '../stage/ending';
import { FIDGET_MS } from '../stage/gesture';

export const VARIANT_COUNTS = {
  'noodle-in': 2,
  shake: 3,
  'noodle-bowl': 2,
  boil: 2,
  'topping-pa': 3,
  'topping-egg': 2,
  'topping-chashu': 2,
  bones: 2,
  trash: 2,
  'chop-good': 4,
  'chop-bad': 3,
  'slice-good': 3,
  'slice-bad': 2,
  'egg-tap': 3,
  'egg-peel': 4,
  'egg-bad': 2,
  serve: 3,
  slurp: 2,
  seat: 2,
  'drum-table': 2,
  huff: 2,
  coin: 3,
  stamp: 2,
  hour: 1,
  tap: 2,
  page: 3,
  'lantern-on': 2,
  'lantern-off': 2,
  shutter: 2,
} as const;

export type SoundName = keyof typeof VARIANT_COUNTS;
export type Chime = 'good' | 'bad';

export type Cue =
  | {
      readonly sound: SoundName;
      readonly delayMs?: number;
      readonly volume?: number;
    }
  | { readonly chime: Chime; readonly delayMs?: number };

type Prep = Extract<GameState, { phase: 'prep' }>;
type Service = Extract<GameState, { phase: 'service' }>;
type Closing = Extract<GameState, { phase: 'closing' }>;

const SHAKE_EVERY_MS = 330;
const SHAKE_FADE_MS = 2_300;
const SHAKE_FADE = 0.7;
const SLURP_AFTER_MS = 450;
const SECOND_COIN_MS = 160;

const chimeOf = (good: boolean): Chime => (good ? 'good' : 'bad');

const CUT_CUE: Readonly<
  Record<CutWord, { readonly sound: SoundName; readonly chime?: Chime }>
> = {
  perfect: { sound: 'chop-good', chime: 'good' },
  thick: { sound: 'chop-bad', chime: 'bad' },
  thin: { sound: 'chop-bad', chime: 'bad' },
  straight: { sound: 'slice-good', chime: 'good' },
  crooked: { sound: 'slice-bad', chime: 'bad' },
  tap: { sound: 'egg-tap' },
  peeled: { sound: 'egg-peel', chime: 'good' },
  torn: { sound: 'egg-bad', chime: 'bad' },
};

const DELEGATED: Readonly<Record<Topping, SoundName>> = {
  negi: 'chop-good',
  egg: 'egg-peel',
  chashu: 'slice-good',
};

const TOPPING_SOUND: Readonly<Record<Topping, SoundName>> = {
  negi: 'topping-pa',
  egg: 'topping-egg',
  chashu: 'topping-chashu',
};

const bonesCues = (prev: GameState, next: GameState): Cue[] =>
  next.stock.bone < prev.stock.bone ? [{ sound: 'bones' }] : [];

// 초롱은 결말이 향하는 쪽으로 바뀔 때만 소리가 난다. 장면을 처음부터 다시 볼 때는 조용하다.
const LANTERN_CUE: Readonly<
  Record<Ending, { readonly sound: SoundName; readonly toward: 1 | -1 }>
> = {
  unpaid: { sound: 'lantern-off', toward: -1 },
  paid: { sound: 'lantern-on', toward: 1 },
  shop: { sound: 'lantern-on', toward: 1 },
};

export function endingCues(prev: EndingSight, next: EndingSight): Cue[] {
  const { sound, toward } = LANTERN_CUE[next.ending];
  const cues: Cue[] = [];
  const changed = (next.litLanterns - prev.litLanterns) * toward > 0;
  if (changed && next.brightness > 0) cues.push({ sound });
  if (prev.shutterRaised === 0 && next.shutterRaised > 0)
    cues.push({ sound: 'shutter' });
  return cues;
}

const sameDay = (prev: GameState, next: GameState) =>
  prev.morning === next.morning;

export function cuesBetween(prev: GameState, next: GameState): Cue[] {
  if (prev === next || !sameDay(prev, next)) return [];
  if (prev.phase === 'prep' && next.phase === 'prep')
    return [...cutCues(prev, next), ...bonesCues(prev, next)];
  if (prev.phase !== 'service') return [];
  if (next.phase === 'service') return nightCues(prev, next);
  return next.phase === 'closing' ? leavingCues(prev, next) : [];
}

function cutCues(prev: Prep, next: Prep): Cue[] {
  const { said } = next;
  if (!said || said === prev.said) return [];
  if (said.word === null)
    return TOPPINGS.filter(
      (topping) => next.stock[CUT[topping]] > prev.stock[CUT[topping]],
    ).map((topping) => ({ sound: DELEGATED[topping] }));
  const { sound, chime } = CUT_CUE[said.word];
  return chime ? [{ sound }, { chime }] : [{ sound }];
}

function leavingCues(prev: Service, next: Service | Closing): Cue[] {
  const before = prev.night;
  const after = next.phase === 'service' ? next.night : next;
  const cues: Cue[] = [];
  if (after.reviews.left.people > before.reviews.left.people)
    cues.push({ sound: 'huff' });
  if (bowlTotal(after.sales) > bowlTotal(before.sales)) {
    cues.push({ sound: 'coin' });
    if (after.sales.fastTips > before.sales.fastTips)
      cues.push({ sound: 'coin', delayMs: SECOND_COIN_MS });
  }
  return cues;
}

function nightCues(prev: Service, next: Service): Cue[] {
  return [
    ...leavingCues(prev, next),
    ...seatCues(prev, next),
    ...bowlCues(prev, next),
    ...noodleCues(prev, next),
    ...brothCues(prev.night.kitchen, next.night.kitchen),
    ...bonesCues(prev, next),
    ...hourCues(prev, next),
  ];
}

function seatCues({ night: prev }: Service, { night: next }: Service): Cue[] {
  let sat = false;
  let fidgets = false;
  const served: Cue[] = [];
  next.seats.forEach((seat, index) => {
    if (!seat) return;
    const before = prev.seats[index];
    const same = before?.guest.arrivalIndex === seat.guest.arrivalIndex;
    if (seat.kind === 'waiting') {
      if (!same) sat = true;
      else if (
        seat.leavesAt - prev.elapsed > FIDGET_MS &&
        seat.leavesAt - next.elapsed <= FIDGET_MS
      )
        fidgets = true;
      return;
    }
    if (!same || before.kind !== 'waiting') return;
    served.push(
      { sound: 'serve' },
      { sound: 'slurp', delayMs: SLURP_AFTER_MS },
    );
    if (seat.grade !== 'good')
      served.push({
        chime: chimeOf(seat.grade === 'best'),
        delayMs: SLURP_AFTER_MS,
      });
  });
  return [
    ...served,
    ...(sat ? [{ sound: 'seat' } as const] : []),
    ...(fidgets ? [{ sound: 'drum-table' } as const] : []),
  ];
}

const filled = ({ noodle, broth }: Bowl) => noodle !== null || broth !== null;

function bowlCues({ night: prev }: Service, { night: next }: Service): Cue[] {
  return next.kitchen.bowls.flatMap((bowl, index): Cue[] => {
    const before = prev.kitchen.bowls[index] as Bowl;
    const served =
      next.seats[index]?.kind === 'eating' &&
      prev.seats[index]?.kind === 'waiting';
    if (served) return [];
    const emptied = filled(before) && !filled(bowl);
    const removed = TOPPINGS.some(
      (topping) => bowl.toppings[topping] < before.toppings[topping],
    );
    if (emptied || removed) return [{ sound: 'trash' }];
    return TOPPINGS.filter(
      (topping) => bowl.toppings[topping] > before.toppings[topping],
    ).map((topping) => ({ sound: TOPPING_SOUND[topping] }));
  });
}

function noodleCues({ night: prev }: Service, { night: next }: Service): Cue[] {
  const { kitchen, elapsed } = next;
  const cues: Cue[] = [];
  for (const index of BASKET_INDEXES) {
    const basket = kitchen.baskets[index];
    const before = prev.kitchen.baskets[index];
    const { hold } = kitchen;
    if (!basket || (hold?.kind === 'drain' && hold.basket === index && before))
      continue;
    if (!before) cues.push({ sound: 'noodle-in' });
    else if (
      prev.elapsed - basket.droppedAt < NOODLE_GOOD_MS[0] &&
      elapsed - basket.droppedAt >= NOODLE_GOOD_MS[0]
    )
      cues.push({ sound: 'boil' });
  }

  const { hold, said, rack } = kitchen;
  if (hold?.kind === 'drain') {
    const held = elapsed - hold.since;
    const beat = (ms: number) => Math.floor(ms / SHAKE_EVERY_MS);
    if (
      prev.kitchen.hold?.kind !== 'drain' ||
      beat(held) > beat(prev.elapsed - hold.since)
    )
      cues.push({
        sound: 'shake',
        volume: 1 - Math.min(held / SHAKE_FADE_MS, 1) * SHAKE_FADE,
      });
  }

  if (said && said !== prev.kitchen.said && said.part !== 'broth') {
    const noodle =
      said.part === 'rack' ? rack?.noodle : kitchen.bowls[said.seat].noodle;
    if (noodle)
      cues.push(
        { sound: 'noodle-bowl' },
        {
          chime: chimeOf(
            noodleVerdict(noodle) === 'good' && waterVerdict(noodle) === 'good',
          ),
        },
      );
  }
  if (prev.kitchen.rack && !rack) cues.push({ sound: 'noodle-bowl' });
  return cues;
}

function brothCues(prev: Kitchen, { said, bowls }: Kitchen): Cue[] {
  if (said === prev.said || said?.part !== 'broth') return [];
  const { broth } = bowls[said.seat];
  return broth ? [{ chime: chimeOf(brothVerdict(broth.ms) === 'good') }] : [];
}

function hourCues({ night: prev }: Service, { day, night }: Service): Cue[] {
  const at = nightMs(day) - GAME_HOUR_MS;
  return !night.lastCall && prev.elapsed < at && night.elapsed >= at
    ? [{ sound: 'hour' }]
    : [];
}
