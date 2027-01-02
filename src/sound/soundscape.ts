import type { App } from '../app';
import { type Ending, endingOf } from '../sim/debt';
import type { Phase } from '../sim/game';
import { type Weather, weatherOf } from '../stage/weather';

export const BEDS = [
  'alley-day',
  'alley-night',
  'simmer',
  'rain',
  'wind',
  'festival',
  'pour',
] as const;

export type BedName = (typeof BEDS)[number];
export type Beds = Readonly<Partial<Record<BedName, number>>>;
export type Track = 'day' | 'closing' | 'warm';

export type Soundscape = {
  readonly music: Track | null;
  readonly beds: Beds;
};

type Scene = 'title' | 'takenOver' | Exclude<Phase, 'ending'> | Ending;

type SceneSound = Soundscape & {
  readonly alley: 'alley-day' | 'alley-night' | null;
};

const WARM: SceneSound = { music: 'warm', alley: null, beds: {} };

const SCENES: Readonly<Record<Scene, SceneSound>> = {
  title: { music: null, alley: 'alley-night', beds: {} },
  prep: { music: 'day', alley: 'alley-day', beds: {} },
  service: { music: null, alley: 'alley-night', beds: { simmer: 0.18 } },
  closing: { music: 'closing', alley: 'alley-night', beds: {} },
  unpaid: { music: null, alley: null, beds: { wind: 0.5 } },
  paid: WARM,
  shop: WARM,
  takenOver: { music: null, alley: null, beds: {} },
};

type WeatherSound = {
  readonly alley: number;
  readonly beds: Readonly<Partial<Record<Phase, Beds>>>;
};

const allDay = (beds: Beds) => ({ prep: beds, service: beds, closing: beds });

const WEATHER_SOUNDS: Readonly<Record<Weather, WeatherSound>> = {
  clear: { alley: 0.5, beds: {} },
  rain: { alley: 0.15, beds: allDay({ rain: 0.6 }) },
  snow: { alley: 0.5, beds: allDay({ wind: 0.5 }) },
  festival: { alley: 0.5, beds: { service: { festival: 0.5 } } },
};

function sceneOf(app: App): Scene {
  if (app.screen !== 'game') return app.screen;
  const { state } = app;
  return state.phase === 'ending' ? endingOf(state) : state.phase;
}

export function soundscapeOf(app: App): Soundscape {
  const state = app.screen === 'game' ? app.state : undefined;
  const { music, alley, beds } = SCENES[sceneOf(app)];
  const weather = WEATHER_SOUNDS[weatherOf(state)];
  const pouring =
    state?.phase === 'service' && state.night.kitchen.hold?.kind === 'pour';
  return {
    music,
    beds: {
      ...beds,
      ...(alley && { [alley]: weather.alley }),
      ...(state && weather.beds[state.phase]),
      ...(pouring && { pour: 1 }),
    },
  };
}
