import { cookedMs, type ReadyBowl } from './kitchen';
import {
  BROTH_FADE_MS,
  BROTH_GOOD_MS,
  COOK_FADE_MS,
  COOK_SHARE_OF_NOODLE,
  CUT,
  GRADE_LEAST,
  INGREDIENT_QUALITY,
  NOODLE_GOOD_MS,
  PART_POINTS,
  SKILL_SHARE,
  SOY_RAMEN,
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
};

const unit = (value: number) => Math.min(Math.max(value, 0), 1);

function cookCause(ms: number): Cause {
  const [least, most] = NOODLE_GOOD_MS;
  const points = PART_POINTS.noodle * COOK_SHARE_OF_NOODLE;
  return ms < least
    ? {
        reason: 'noodleUnder',
        skill: unit(1 - (least - ms) / COOK_FADE_MS.under),
        points,
      }
    : {
        reason: 'noodleOver',
        skill: unit(1 - Math.max(ms - most, 0) / COOK_FADE_MS.over),
        points,
      };
}

function waterCause(ms: number): Cause {
  const [least, most] = WATER_GOOD_MS;
  const points = PART_POINTS.noodle * (1 - COOK_SHARE_OF_NOODLE);
  return ms < least
    ? { reason: 'waterUnder', skill: unit(ms / least), points }
    : {
        reason: 'waterOver',
        skill: unit(
          1 - (Math.max(ms - most, 0) * WATER_OVER_LOSS) / WATER_OVER_FADE_MS,
        ),
        points,
      };
}

function brothCause(ms: number): Cause {
  const [least, most] = BROTH_GOOD_MS;
  const outside = Math.max(least - ms, ms - most, 0);
  return {
    reason: ms < least ? 'brothUnder' : 'brothOver',
    skill: unit(1 - outside / BROTH_FADE_MS),
    points: PART_POINTS.broth,
  };
}

function toppingCause({ toppings }: ReadyBowl): Cause {
  const wrong = TOPPINGS.reduce(
    (sum, topping) =>
      sum + Math.abs(toppings[topping] - (SOY_RAMEN[CUT[topping]] ?? 0)),
    0,
  );
  return {
    reason: 'topping',
    skill: unit(1 - WRONG_TOPPING_LOSS * wrong),
    points: PART_POINTS.topping,
  };
}

const lost = ({ skill, points }: Cause) => points * SKILL_SHARE * (1 - skill);

const withoutFloatError = (points: number) => Math.round(points * 1e6) / 1e6;

export function gradeBowl(bowl: ReadyBowl): Graded {
  const causes = [
    cookCause(cookedMs(bowl.noodle)),
    waterCause(bowl.noodle.drainMs),
    brothCause(bowl.brothMs),
    toppingCause(bowl),
  ];
  const full = causes.reduce((sum, { points }) => sum + points, 0);
  const quality = (1 - SKILL_SHARE) * (INGREDIENT_QUALITY / 100);
  const score = withoutFloatError(
    full * (SKILL_SHARE + quality) -
      causes.reduce((sum, cause) => sum + lost(cause), 0),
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
