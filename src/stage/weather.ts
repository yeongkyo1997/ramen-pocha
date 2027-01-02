import { specialOn } from '../sim/calendar';
import type { GameState, Phase } from '../sim/game';
import type { SpecialDay } from '../sim/rules';
import type { Outfit } from './animals';
import type { Steam } from './cookware';
import type { Ground } from './street';

export type Weather = 'clear' | 'rain' | 'snow' | 'festival';

const WEATHER_OF: Readonly<Record<SpecialDay, Weather>> = {
  rain: 'rain',
  cold: 'snow',
  festival: 'festival',
  gourmets: 'clear',
  sale: 'clear',
};

type WeatherLook = {
  readonly outfit: Outfit;
  /** 하늘을 덮는 구름의 색. 낮 준비는 day, 나머지는 night이다. */
  readonly overcast: { readonly day: number; readonly night: number } | null;
  readonly sun: number;
  readonly ground: Ground;
  readonly steam: Steam;
  /** 정면 시점에서 먼 곳이 흐려진다. */
  readonly haze: boolean;
};

const FAIR = {
  outfit: 'none',
  overcast: null,
  sun: 1,
  ground: 'plain',
  steam: 'thin',
  haze: false,
} as const satisfies WeatherLook;

export const WEATHERS: Readonly<Record<Weather, WeatherLook>> = {
  clear: FAIR,
  rain: {
    ...FAIR,
    outfit: 'raincoat',
    overcast: { day: 0x6a7080, night: 0x141a26 },
    sun: 0.3,
    ground: 'wet',
  },
  snow: {
    ...FAIR,
    outfit: 'scarf',
    overcast: { day: 0xb8bcc8, night: 0x1c2436 },
    sun: 0.3,
    ground: 'snowy',
    steam: 'thick',
    haze: true,
  },
  festival: FAIR,
};

const OUTDOORS: Readonly<Record<Phase, boolean>> = {
  prep: true,
  service: true,
  closing: true,
  ending: false,
};

/** 시작 화면(state 없음)과 엔딩은 늘 맑다. */
export function weatherOf(state: GameState | undefined): Weather {
  if (!state || !OUTDOORS[state.phase]) return 'clear';
  const special = specialOn(state);
  return special ? WEATHER_OF[special] : 'clear';
}
