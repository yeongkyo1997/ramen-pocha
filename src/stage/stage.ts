import * as THREE from 'three';
import type { App } from '../app';
import { type Ending, endingOf } from '../sim/debt';
import { type GameState, isRunning, type Phase } from '../sim/game';
import { BROTHS, type BrothId, SIMMER, type Topping } from '../sim/rules';
import { brothsOf, gearOf } from '../sim/shop';
import { applyPose, fitPose, mixPose, type View, views } from './camera';
import {
  type Box,
  createBoiling,
  createBurners,
  createCookware,
  HIT_BOXES,
  potBox,
  potRise,
} from './cookware';
import { createDecor } from './decor';
import {
  type Crowd,
  crowdOf,
  type EndingSoundState,
  endingFrame,
  MOMENT_MS,
  RECORD_MOMENT,
} from './ending';
import { createEndingGuests, createGuests } from './guests';
import type { Pocha } from './pocha';
import { createShopfront } from './shopfront';
import { createStreet, type StreetLook } from './street';
import { createUpgrades } from './upgrades';
import { createWeatherEffects, WEATHERS, weatherOf } from './weather';

type Light = StreetLook & {
  readonly time: 'day' | 'night';
  readonly sky: number;
  readonly ambient: number;
  readonly sun: number;
  readonly glow: number;
};

type Scene = Phase | 'title';

const lighting: Record<Scene, Light> = {
  title: {
    time: 'night',
    sky: 0x12141f,
    ambient: 0.7,
    sun: 0.25,
    glow: 1,
    lamps: 1,
    puddleReflection: 1,
    puddles: true,
  },
  prep: {
    time: 'day',
    sky: 0xd98a5b,
    ambient: 2.2,
    sun: 2.4,
    glow: 0,
    lamps: 0.6,
    puddleReflection: 0.1,
    puddles: false,
  },
  service: {
    time: 'night',
    sky: 0x12141f,
    ambient: 0.7,
    sun: 0.25,
    glow: 1,
    lamps: 1,
    puddleReflection: 1,
    puddles: true,
  },
  closing: {
    time: 'night',
    sky: 0x0b0c14,
    ambient: 0.5,
    sun: 0.15,
    glow: 0.35,
    lamps: 0.4,
    puddleReflection: 0.4,
    puddles: true,
  },
  ending: {
    time: 'night',
    sky: 0x12141f,
    ambient: 0.7,
    sun: 0.25,
    glow: 1,
    lamps: 1,
    puddleReflection: 1,
    puddles: true,
  },
};

type Street = Exclude<View, 'board'>;

const sceneView: Record<Scene, Street> = {
  title: 'front',
  prep: 'kitchen',
  service: 'kitchen',
  closing: 'front',
  ending: 'front',
};

const FIT_BESIDE_PANEL: Record<Scene, boolean> = {
  title: true,
  prep: false,
  service: false,
  closing: true,
  ending: false,
};

type Leg = { readonly to: number; readonly ms: number };

const BLEND: Record<Street, number> = { front: 0, kitchen: 1 };
const MOVE_MS = 800;
const ZOOM_MS = 300;

const OPENING: readonly Leg[] = [
  { to: BLEND.front, ms: MOVE_MS },
  { to: BLEND.front, ms: 600 },
  { to: BLEND.kitchen, ms: 900 },
];

const MAX_STEP_MS = 250;
const OVERCAST = 0.7;
// 안개를 안 쓸 때도 scene.fog는 두어야 재질을 다시 컴파일하지 않는다.
const NO_FOG = 1_000;
const HAZE_M = { from: 0.8, to: 7 };

export type ScreenPoint = { readonly x: number; readonly y: number };

export type ScreenRect = ScreenPoint & {
  readonly width: number;
  readonly height: number;
};

export type Placement = {
  readonly seats: readonly ScreenPoint[];
  readonly shouts: readonly ScreenPoint[];
  readonly baskets: readonly ScreenRect[];
  readonly rack: ScreenRect;
  readonly bowls: readonly ScreenRect[];
  readonly pots: Readonly<Record<BrothId, ScreenRect>>;
  readonly tubs: Readonly<Record<Topping, ScreenRect>>;
};

type Listeners = {
  onTime(ms: number): void;
  onDraw(placement: Placement): void;
  coveredByPanel(): { readonly right: number; readonly bottom: number };
  onEndingChange(prev: EndingSoundState, next: EndingSoundState): void;
};

const POCHA_LANTERNS = 4;
const SHOP_LANTERNS = 4;

const lanternLevels = (share: number, count: number) =>
  Array.from({ length: count }, (_, i) =>
    THREE.MathUtils.clamp(share * count - i, 0, 1),
  );

const litIn = (levels: readonly number[]) =>
  levels.filter((level) => level >= 0.5).length;

function boilingOf(
  state: GameState | undefined,
  broth: BrothId,
): [level: number, ms: number] {
  if (state?.phase === 'prep') {
    const pot = state.pots[broth];
    return [pot?.lit ? pot.simmered : 0, 0];
  }
  if (state?.phase !== 'service') return [0, 0];
  const { reboils, elapsed } = state.night;
  return [
    reboils[broth] ? SIMMER.length : (state.pots[broth]?.simmered ?? 0),
    elapsed,
  ];
}

export function createStage(
  canvas: HTMLCanvasElement,
  pocha: Pocha,
  listeners: Listeners,
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const background = new THREE.Color();
  scene.background = background;
  const fog = new THREE.Fog(0, NO_FOG, NO_FOG + 1);
  scene.fog = fog;
  const clouds = new THREE.Color();

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);

  const ambient = new THREE.HemisphereLight(0xffe9d2, 0x5a5468);
  const sun = new THREE.DirectionalLight(0xffd0a0);
  sun.position.set(-3, 5, 4);
  const shopfront = createShopfront(pocha.root);
  const street = createStreet(shopfront.front);
  const effects = createWeatherEffects();
  const guests = createGuests();
  const upgrades = createUpgrades(pocha.root);
  const decor = createDecor(pocha.root);
  const cookware = createCookware(pocha.root, upgrades.third);
  const burners = createBurners(pocha.root);
  const boiling = BROTHS.map((broth) => ({ broth, ...createBoiling(broth) }));
  const visitors = createEndingGuests();
  const cart = [
    pocha.root,
    guests.root,
    cookware.root,
    burners.root,
    upgrades.root,
    decor.root,
    ...boiling.map(({ root }) => root),
  ];
  scene.add(ambient, sun, pocha.root, guests.root, cookware.root);
  scene.add(
    street.root,
    effects.root,
    burners.root,
    upgrades.root,
    decor.root,
    ...boiling.map(({ root }) => root),
    visitors.root,
    shopfront.alleyStools,
    shopfront.lamp,
  );
  shopfront.lamp.position.set(0.7, 1.4, -1.6);

  let ending: { outcome: Ending; crowd: Crowd } | undefined;
  let moment = 0;
  let endingMs = 0;
  let sight: EndingSoundState | undefined;
  let shown: Scene | undefined;
  let weather = WEATHERS.clear;
  let blend = 0;
  let legs: Leg[] = [];
  let from = 0;
  let elapsed = 0;
  let frame = 0;
  let last: number | undefined;
  let running = false;
  let precipitating = false;
  let weatherMs = 0;
  let clock: number | undefined;
  let carry = 0;
  let zoom = 0;
  let zoomTo = 0;
  let rise = 0;
  let room = 0;
  let roomTo = 0;
  let covered = { right: 0, bottom: 0 };

  function travel(next: readonly Leg[]) {
    legs = [...next];
    from = blend;
    elapsed = 0;
  }

  function advance(ms: number) {
    const until =
      moment < RECORD_MOMENT ? (moment + 1) * MOMENT_MS : Number.MAX_VALUE;
    if (ending) endingMs = Math.min(endingMs + ms, until);
    const cameraMoving = legs.length > 0;
    if (!cameraMoving) decor.advance(ms);
    const step = ms / ZOOM_MS;
    zoom = THREE.MathUtils.clamp(zoomTo, zoom - step, zoom + step);
    const slide = ms / MOVE_MS;
    room = THREE.MathUtils.clamp(roomTo, room - slide, room + slide);
    const leg = legs[0];
    if (!leg) return;
    elapsed += ms;
    const t = Math.min(elapsed / leg.ms, 1);
    blend = THREE.MathUtils.lerp(from, leg.to, t * t * (3 - 2 * t));
    if (t === 1) travel(legs.slice(1));
  }

  function report(next: EndingSoundState) {
    const prev = sight;
    sight = next;
    if (prev) listeners.onEndingChange(prev, next);
  }

  function drawEnding(wide: boolean) {
    if (!ending) {
      sight = undefined;
      canvas.style.filter = '';
      visitors.show([], 0);
      for (const node of cart) node.visible = true;
      shopfront.show({ place: 'pocha', shutterRaised: 0, litShare: 0 });
      return;
    }
    const shape = wide ? 'wide' : 'tall';
    const frame = endingFrame(ending.outcome, ending.crowd, endingMs, shape);
    canvas.style.filter = `brightness(${frame.brightness})`;
    for (const node of cart) node.visible = frame.place === 'pocha';
    shopfront.show(frame);
    street.show(lighting.ending, frame.ground);
    visitors.show(frame.visitors, endingMs / 1000);
    if (frame.showsCaughtUpDecor) decor.cue();
    const levels = lanternLevels(
      frame.litShare,
      POCHA_LANTERNS + decor.lanterns,
    );
    pocha.lightLanterns(levels.slice(0, POCHA_LANTERNS));
    decor.lightLanterns(
      levels.slice(POCHA_LANTERNS),
      lighting.ending.glow,
      frame.litShare,
    );
    const litLanterns = {
      pocha: litIn(levels),
      emptyLot: 0,
      shop: litIn(lanternLevels(frame.litShare, SHOP_LANTERNS)),
    }[frame.place];
    report({
      ending: ending.outcome,
      litLanterns,
      shutterRaised: frame.shutterRaised,
      brightness: frame.brightness,
    });
  }

  function draw() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (roomTo) covered = listeners.coveredByPanel();
    const share = THREE.MathUtils.smoothstep(room, 0, 1);
    const openWidth = width - covered.right * share;
    const openHeight = height - covered.bottom * share;
    const pose = mixPose(
      mixPose(
        fitPose('front', openWidth, openHeight),
        fitPose('kitchen', width, height),
        blend,
      ),
      fitPose('board', width, height),
      THREE.MathUtils.smoothstep(zoom, 0, 1),
    );
    applyPose(camera, pose, openWidth / openHeight);
    const hazy = weather.frontHaze && blend < 0.5;
    fog.near = hazy ? pose.distance + HAZE_M.from : NO_FOG;
    fog.far = hazy ? pose.distance + HAZE_M.to : NO_FOG + 1;
    camera.setViewOffset(openWidth, openHeight, 0, 0, width, height);
    street.applyAfterView(camera);
    const side: Street = blend > 0.5 ? 'kitchen' : 'front';
    effects.applyAfterView(side, weatherMs);
    const { hidden } = views[side];
    for (const node of pocha.root.children)
      node.visible = !hidden.includes(node.name);
    guests.restageFor(width > height);
    drawEnding(width > height);
    burners.applyAfterView();
    upgrades.applyAfterView();
    decor.applyAfterView(side === 'front');
    cookware.applyAfterView();
    renderer.render(scene, camera);

    const onScreen = (point: THREE.Vector3): ScreenPoint => {
      const { x, y } = point.clone().project(camera);
      return { x: ((x + 1) / 2) * width, y: ((1 - y) / 2) * height };
    };
    const around = ([min, max]: Box): ScreenRect => {
      const corners = Array.from({ length: 8 }, (_, i) =>
        onScreen(
          new THREE.Vector3(
            i & 1 ? max[0] : min[0],
            i & 2 ? max[1] : min[1],
            i & 4 ? max[2] : min[2],
          ),
        ),
      );
      const xs = corners.map((corner) => corner.x);
      const ys = corners.map((corner) => corner.y);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    };
    listeners.onDraw({
      seats: guests.headAnchors.map(onScreen),
      shouts: guests.shouts().map(onScreen),
      baskets: HIT_BOXES.baskets.map(around),
      rack: around(HIT_BOXES.rack),
      bowls: HIT_BOXES.bowls.map(around),
      pots: {
        soy: around(potBox('soy', rise)),
        pork: around(potBox('pork', rise)),
      },
      tubs: {
        negi: around(HIT_BOXES.tubs.negi),
        egg: around(HIT_BOXES.tubs.egg),
        chashu: around(HIT_BOXES.tubs.chashu),
      },
    });
  }

  function keepTime(now: number) {
    if (!running || legs.length) {
      clock = undefined;
      return;
    }
    if (clock !== undefined) carry += Math.min(now - clock, MAX_STEP_MS);
    clock = now;
    const ms = Math.floor(carry);
    carry -= ms;
    if (ms) listeners.onTime(ms);
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function tick(now: number) {
    frame = 0;
    const step = last === undefined ? 0 : Math.min(now - last, 100);
    advance(step);
    if (precipitating) weatherMs += step;
    keepTime(now);
    draw();
    const moving =
      legs.length > 0 || zoom !== zoomTo || room !== roomTo || decor.revealing;
    const playing = moving || precipitating || ending !== undefined;
    last = playing ? now : undefined;
    if (playing || running) wake();
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    renderer.setSize(clientWidth, clientHeight, false);
    wake();
  }

  resize();
  window.addEventListener('resize', resize);

  return {
    lightDecor() {
      decor.cue();
      wake();
    },
    playMoment(index: number) {
      moment = index;
      endingMs = index * MOMENT_MS;
      if (index === 0) {
        decor.hideCaughtUpDecor();
        sight = undefined;
      }
      wake();
    },
    render(app: App) {
      const state = app.screen === 'game' ? app.state : undefined;
      const scene: Scene = state?.phase ?? 'title';
      const light = lighting[scene];
      weather = WEATHERS[weatherOf(state)];
      background.set(light.sky);
      if (weather.cloudColor)
        background.lerp(clouds.set(weather.cloudColor[light.time]), OVERCAST);
      fog.color.copy(background);
      ambient.intensity = light.ambient;
      sun.intensity = light.sun * weather.sun;
      pocha.setGlow(light.glow);
      ending =
        state?.phase === 'ending'
          ? { outcome: endingOf(state), crowd: crowdOf(state.reputation) }
          : undefined;
      street.show(light, weather.ground);
      const night = state?.phase === 'service' ? state.night : undefined;
      guests.show(state?.day ?? 0, night, weather.outfit);
      const gear = gearOf(state?.owned ?? []);
      cookware.show(night, gear);
      upgrades.show(gear, night?.kitchen, light.glow);
      decor.show(state, light.glow);
      rise = potRise(gear);
      burners.show(
        state !== undefined && brothsOf(state.owned).includes('pork'),
        gear,
      );
      for (const { broth, show } of boiling)
        show(...boilingOf(state, broth), rise, weather.steam);
      running = state !== undefined && isRunning(state);
      if (!running) clock = undefined;
      effects.show(weather, light.lamps);
      const nightPaused = state?.phase === 'service' && !running;
      precipitating = weather.falls !== null && !nightPaused;

      const to = BLEND[sceneView[scene]];
      roomTo = FIT_BESIDE_PANEL[scene] ? 1 : 0;
      if (shown === undefined) {
        blend = to;
        room = roomTo;
      } else if (shown === 'prep' && scene === 'service') travel(OPENING);
      else if (shown !== scene) travel([{ to, ms: MOVE_MS }]);
      shown = scene;
      zoomTo = state?.phase === 'prep' && state.cutting ? 1 : 0;
      wake();
    },
  };
}
