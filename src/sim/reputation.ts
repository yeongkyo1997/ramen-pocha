import { type Calendar, effectsOn } from './calendar';
import { extraGuests } from './debt';
import type { Grade } from './grade';
import {
  FIRST_NIGHT_GUESTS,
  GUESTS,
  type GuestType,
  LEAST_GUESTS,
  REPUTATION,
  REPUTATION_STAGES,
} from './rules';

export type Outcome = Grade | 'left';

export type Reviews = Readonly<
  Record<Outcome, { readonly people: number; readonly points: number }>
>;

const NONE = { people: 0, points: 0 };

export const NO_REVIEWS: Reviews = {
  best: NONE,
  good: NONE,
  poor: NONE,
  left: NONE,
};

export function review(
  reviews: Reviews,
  type: GuestType,
  outcome: Outcome,
): Reviews {
  const { people, points } = reviews[outcome];
  const added = REPUTATION.points[outcome] * GUESTS[type].reputationTimes;
  return {
    ...reviews,
    [outcome]: { people: people + 1, points: points + added },
  };
}

const clamp = (value: number, least: number, most: number) =>
  Math.min(Math.max(value, least), most);

export function reputationAfter(before: number, reviews: Reviews) {
  const sum = Object.values(reviews).reduce(
    (total, { points }) => total + points,
    0,
  );
  const moved = clamp(sum, -REPUTATION.daily, REPUTATION.daily);
  return clamp(before + moved, 0, REPUTATION.max);
}

export const stageOf = (reputation: number) =>
  Math.min(
    Math.floor(reputation / REPUTATION.stage),
    REPUTATION_STAGES.length - 1,
  );

const nightOf = (reputation: number) => {
  const stage = REPUTATION_STAGES[stageOf(reputation)];
  if (!stage) throw new Error(`평판 범위 밖: ${reputation}`);
  return stage;
};

export const stageGuests = (reputation: number) => nightOf(reputation).guests;

export const guestsPerNight = ({
  day,
  reputation,
  repaid,
  calendar,
}: {
  readonly day: number;
  readonly reputation: number;
  readonly repaid: number;
  readonly calendar: Calendar;
}) =>
  day === 1
    ? FIRST_NIGHT_GUESTS
    : Math.max(
        LEAST_GUESTS,
        nightOf(reputation).guests +
          extraGuests(repaid) +
          effectsOn({ calendar, day }).extraGuests,
      );

export const gourmetShare = (reputation: number) =>
  nightOf(reputation).gourmetShare;
