import { specialOn } from '../sim/calendar';
import type { GameState, Phase } from '../sim/game';
import type { SpecialDay } from '../sim/rules';

export type Weather = 'clear' | 'rain' | 'snow' | 'festival';

const WEATHER_OF: Readonly<Record<SpecialDay, Weather>> = {
  rain: 'rain',
  cold: 'snow',
  festival: 'festival',
  gourmets: 'clear',
  sale: 'clear',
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
