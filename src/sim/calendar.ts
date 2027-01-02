import { nextRandom } from './rng';
import {
  type DayEffects,
  FIRST_SPECIAL_DAY,
  LAST_DAY,
  MOST_SPECIAL_IN_ROW,
  ORDINARY_DAY,
  SPECIAL_EFFECTS,
  SPECIAL_LIMITS,
  SPECIALS,
  type SpecialDay,
} from './rules';

/** 날짜 - 1이 자리다. null은 평범한 날이다. */
export type Calendar = readonly (SpecialDay | null)[];

/** 손님을 뽑는 난수와 겹치지 않게 시드에 섞는다. */
const SALT = 0x5ec1a1da;

function fits(calendar: Calendar) {
  let row = 0;
  return calendar.every((special, index) => {
    row = special ? row + 1 : 0;
    if (!special) return true;
    const day = index + 1;
    const { first = 1, last = LAST_DAY } = SPECIAL_LIMITS[special] ?? {};
    return (
      row <= MOST_SPECIAL_IN_ROW &&
      special !== calendar[index - 1] &&
      day >= first &&
      day <= last
    );
  });
}

/** 조건에 맞는 순서가 나올 때까지 다시 섞는다. */
export function drawCalendar(seed: number): Calendar {
  let state = (seed ^ SALT) >>> 0;
  const open = LAST_DAY - FIRST_SPECIAL_DAY + 1;
  for (;;) {
    const days: (SpecialDay | null)[] = [
      ...SPECIALS,
      ...Array<null>(open - SPECIALS.length).fill(null),
    ];
    for (let last = days.length - 1; last > 0; last -= 1) {
      const [random, next] = nextRandom(state);
      state = next;
      const other = Math.floor(random * (last + 1));
      [days[last], days[other]] = [
        days[other] as SpecialDay | null,
        days[last] as SpecialDay | null,
      ];
    }
    const calendar = [
      ...Array<null>(FIRST_SPECIAL_DAY - 1).fill(null),
      ...days,
    ];
    if (fits(calendar)) return calendar;
  }
}

type Dated = { readonly calendar: Calendar; readonly day: number };

export const specialOn = ({ calendar, day }: Dated) =>
  calendar[day - 1] ?? null;

export function effectsOn(dated: Dated): DayEffects {
  const special = specialOn(dated);
  return special
    ? { ...ORDINARY_DAY, ...SPECIAL_EFFECTS[special] }
    : ORDINARY_DAY;
}
