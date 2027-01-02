import { specialOn } from '../sim/calendar';
import type { GameState } from '../sim/game';
import {
  GUESTS,
  SPECIAL_EFFECTS,
  type SpecialDay,
  type Topping,
} from '../sim/rules';
import { won } from './dom';

const { rain, cold, festival, gourmets } = SPECIAL_EFFECTS;

const percent = (share = 0) => `${Math.round(share * 100)}%`;

const SALE_SUBJECT: Readonly<Record<Topping, string>> = {
  negi: '파가',
  egg: '달걀이',
  chashu: '차슈가',
};

const fastTimes = (type: 'normal' | 'hurry') =>
  GUESTS[type].fastTipTimes + (cold.extraFastTipTimes ?? 0);

const FORECAST: Readonly<
  Record<
    SpecialDay,
    {
      readonly name: string;
      readonly changes: (sale: Topping | null) => string;
    }
  >
> = {
  rain: {
    name: '비',
    changes: () =>
      `손님이 ${-(rain.extraGuests ?? 0)}명 줄어요. 싱싱한 육수로 좋음 이상을 내면 ${won(rain.brothTip ?? 0)}을 더 받아요.`,
  },
  cold: {
    name: '한파',
    changes: () =>
      `앉은 손님이 ${-(cold.patienceMs ?? 0) / 1_000}초 덜 기다려요. 빠른 팁이 ${fastTimes('normal')}배, 급한 손님은 ${fastTimes('hurry')}배예요.`,
  },
  festival: {
    name: '축제',
    changes: () =>
      `손님이 ${festival.extraGuests}명 늘고, 급한 손님이 ${percent(festival.hurryShare)}예요.`,
  },
  gourmets: {
    name: '미식가 모임',
    changes: () =>
      `손님의 ${percent(gourmets.gourmetShare ?? 0)}가 미식가예요.`,
  },
  sale: {
    name: '할인',
    changes: (sale) =>
      sale ? `모든 거래처에서 ${SALE_SUBJECT[sale]} 반값이에요.` : '',
  },
};

/** `day`의 예보. 평범한 날이면 null이다. */
export function forecastText(
  { calendar, sale }: Pick<GameState, 'calendar' | 'sale'>,
  day: number,
  when: '오늘은' | '내일은',
) {
  const special = specialOn({ calendar, day });
  if (!special) return null;
  const { name, changes } = FORECAST[special];
  return `${when} ${name}. ${changes(sale)}`;
}
