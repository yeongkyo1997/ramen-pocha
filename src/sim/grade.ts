import type { Toppings } from './guests';
import { cookedMs, type ReadyBowl } from './kitchen';
import { withoutFloatError } from './round';
import {
  BROTH_FADE_MS,
  BROTH_GOOD_MS,
  COOK_FADE_MS,
  COOK_SHARE_OF_NOODLE,
  CUT,
  GRADE_LEAST,
  NOODLE_GOOD_MS,
  PART_POINTS,
  type Quality,
  SKILL_SHARE,
  SUPPLIERS,
  TOPPINGS,
  WATER_GOOD_MS,
  WATER_OVER_FADE_MS,
  WATER_OVER_LOSS,
  WRONG_TOPPING_LOSS,
} from './rules';

export type Grade = 'poor' | 'good' | 'best';

export type Reason =
  | 'noodleUnder'
  | 'noodleOver'
  | 'waterUnder'
  | 'waterOver'
  | 'brothUnder'
  | 'brothOver'
  | 'topping';

export type Graded = { readonly grade: Grade; readonly reason: Reason | null };

type Cause = {
  readonly reason: Reason;
  readonly skill: number;
  readonly points: number;
  readonly quality: number;
};

const unit = (value: number) => Math.min(Math.max(value, 0), 1);

function cookCause(ms: number, quality: number): Cause {
  const [least, most] = NOODLE_GOOD_MS;
  const points = PART_POINTS.noodle * COOK_SHARE_OF_NOODLE;
  return ms < least
    ? {
        reason: 'noodleUnder',
        skill: unit(1 - (least - ms) / COOK_FADE_MS.under),
        points,
        quality,
      }
    : {
        reason: 'noodleOver',
        skill: unit(1 - Math.max(ms - most, 0) / COOK_FADE_MS.over),
        points,
        quality,
      };
}

function waterCause(ms: number, quality: number): Cause {
  const [least, most] = WATER_GOOD_MS;
  const points = PART_POINTS.noodle * (1 - COOK_SHARE_OF_NOODLE);
  return ms < least
    ? { reason: 'waterUnder', skill: unit(ms / least), points, quality }
    : {
        reason: 'waterOver',
        skill: unit(
          1 - (Math.max(ms - most, 0) * WATER_OVER_LOSS) / WATER_OVER_FADE_MS,
        ),
        points,
        quality,
      };
}

function brothCause(ms: number, quality: number): Cause {
  const [least, most] = BROTH_GOOD_MS;
  const outside = Math.max(least - ms, ms - most, 0);
  return {
    reason: ms < least ? 'brothUnder' : 'brothOver',
    skill: unit(1 - outside / BROTH_FADE_MS),
    points: PART_POINTS.broth,
    quality,
  };
}

function toppingQuality({ toppings }: ReadyBowl, quality: Quality) {
  const count = TOPPINGS.reduce((sum, topping) => sum + toppings[topping], 0);
  return count === 0
    ? SUPPLIERS.wholesale.quality
    : TOPPINGS.reduce(
        (sum, topping) => sum + toppings[topping] * quality[CUT[topping]],
        0,
      ) / count;
}

function toppingCause(
  bowl: ReadyBowl,
  quality: Quality,
  order: Toppings,
): Cause {
  const { toppings } = bowl;
  const wrong = TOPPINGS.reduce(
    (sum, topping) => sum + Math.abs(toppings[topping] - order[topping]),
    0,
  );
  return {
    reason: 'topping',
    skill: unit(1 - WRONG_TOPPING_LOSS * wrong),
    points: PART_POINTS.topping,
    quality: toppingQuality(bowl, quality),
  };
}

const lost = ({ skill, points }: Cause) => points * SKILL_SHARE * (1 - skill);

export function gradeBowl(
  bowl: ReadyBowl,
  quality: Quality,
  order: Toppings,
): Graded {
  const causes = [
    cookCause(cookedMs(bowl.noodle), quality.noodle),
    waterCause(bowl.noodle.drainMs, quality.noodle),
    brothCause(bowl.broth.ms, bowl.broth.quality),
    toppingCause(bowl, quality, order),
  ];
  const score = withoutFloatError(
    causes.reduce(
      (sum, cause) =>
        sum +
        cause.points *
          (SKILL_SHARE + (1 - SKILL_SHARE) * (cause.quality / 100)) -
        lost(cause),
      0,
    ),
  );
  const [worst] = causes
    .filter((cause) => withoutFloatError(lost(cause)) > 0)
    .sort((a, b) => lost(b) - lost(a));
  return {
    grade:
      score >= GRADE_LEAST.best
        ? 'best'
        : score >= GRADE_LEAST.good
          ? 'good'
          : 'poor',
    reason: worst?.reason ?? null,
  };
}
