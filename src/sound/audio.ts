import type { SoundSettings } from '../sim/save';
import { type Chime, type Cue, type SoundName, VARIANT_COUNTS } from './cues';
import { BEDS, type BedName, type Soundscape, type Track } from './soundscape';

const NON_OVERLAPPING: ReadonlySet<SoundName> = new Set(['drum-table']);

type Note = readonly [hz: number, at: number, seconds: number];

const CHIMES: Readonly<
  Record<Chime, { readonly volume: number; readonly notes: readonly Note[] }>
> = {
  good: {
    volume: 0.16,
    notes: [
      [784, 0.05, 0.18],
      [1175, 0.13, 0.3],
    ],
  },
  bad: {
    volume: 0.22,
    notes: [
      [247, 0.05, 0.16],
      [196, 0.15, 0.26],
    ],
  },
};

const POUR_FADE_SECONDS = 0.05;
const CROSSFADE_TAU = 0.4;
const MUSIC_VOLUME = 0.5;

type Loop = { source: AudioBufferSourceNode; gain: GainNode; level: number };

/** 붓는 소리는 손을 따라 바로 나고 짧게 끊긴다. 돌려주는 값은 걸리는 초다. */
function fade(
  name: BedName | 'music',
  gain: AudioParam,
  to: number,
  at: number,
) {
  if (name !== 'pour') {
    gain.setTargetAtTime(to, at, CROSSFADE_TAU);
    return CROSSFADE_TAU * 5;
  }
  if (to > 0) {
    gain.setValueAtTime(to, at);
    return 0;
  }
  gain.setValueAtTime(gain.value, at);
  gain.linearRampToValueAtTime(0, at + POUR_FADE_SECONDS);
  return POUR_FADE_SECONDS;
}

export function createAudio(base: string) {
  let context: AudioContext | undefined;
  let bus: GainNode | undefined;
  let musicBus: GainNode | undefined;
  let enabled: SoundSettings = { music: true, sfx: true };
  let running = true;
  let wanted: Soundscape = { music: null, beds: {} };
  let track: Track | null = null;
  let music: Loop | undefined;
  let musicTurn = 0;
  const beds = new Map<BedName, Loop>();
  const buffers = new Map<string, AudioBuffer>();
  const turns = new Map<SoundName, number>();
  const busyUntil = new Map<SoundName, number>();

  /** 파일이 없거나 풀 수 없으면 undefined다. */
  async function decode(
    into: AudioContext,
    path: string,
    stillWanted = () => true,
  ) {
    try {
      const response = await fetch(`${base}${path}.mp3`);
      if (!response.ok) return;
      const data = await response.arrayBuffer();
      if (stillWanted()) return await into.decodeAudioData(data);
    } catch {}
  }

  async function load(into: AudioContext, key: string) {
    const buffer = await decode(into, `sfx/${key}`);
    if (!buffer) return;
    buffers.set(key, buffer);
    syncBeds();
  }

  function sync() {
    if (!context) return;
    void (running ? context.resume() : context.suspend());
  }

  function source(
    into: AudioContext,
    buffer: AudioBuffer,
    volume: number,
    to = bus as GainNode,
  ) {
    const node = into.createBufferSource();
    const gain = into.createGain();
    node.buffer = buffer;
    gain.gain.value = volume;
    node.connect(gain).connect(to);
    return { source: node, gain };
  }

  function playSound(
    into: AudioContext,
    name: SoundName,
    at: number,
    volume: number,
  ) {
    if (NON_OVERLAPPING.has(name) && at < (busyUntil.get(name) ?? 0)) return;
    const turn = turns.get(name) ?? 0;
    const buffer = buffers.get(`${name}_${turn}`);
    if (!buffer) return;
    turns.set(name, (turn + 1) % VARIANT_COUNTS[name]);
    busyUntil.set(name, at + buffer.duration);
    source(into, buffer, volume).source.start(at);
  }

  function playChime(into: AudioContext, chime: Chime, at: number) {
    const { volume, notes } = CHIMES[chime];
    for (const [hz, offset, seconds] of notes) {
      const start = at + offset;
      const oscillator = into.createOscillator();
      const gain = into.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
      oscillator.connect(gain).connect(bus as GainNode);
      oscillator.start(start);
      oscillator.stop(start + seconds);
    }
  }

  function startLoop(into: AudioContext, buffer: AudioBuffer, to?: GainNode) {
    const loop = { ...source(into, buffer, 0, to), level: 0 };
    loop.source.loop = true;
    loop.source.start();
    return loop;
  }

  function setLevel(name: BedName | 'music', loop: Loop, level: number) {
    if (!context || loop.level === level) return;
    loop.level = level;
    fade(name, loop.gain.gain, level, context.currentTime);
  }

  function stopLoop(name: BedName | 'music', { source, gain }: Loop) {
    if (!context) return;
    const at = context.currentTime;
    source.stop(at + fade(name, gain.gain, 0, at));
  }

  function syncBeds() {
    if (!context) return;
    for (const [name, loop] of beds)
      if (wanted.beds[name] === undefined) {
        stopLoop(name, loop);
        beds.delete(name);
      }
    for (const name of BEDS) {
      const level = wanted.beds[name];
      if (level === undefined) continue;
      let loop = beds.get(name);
      if (!loop) {
        const buffer = buffers.get(`${name}_0`);
        if (!buffer) continue;
        loop = startLoop(context, buffer);
        beds.set(name, loop);
      }
      setLevel(name, loop, level);
    }
  }

  // 곡 하나를 풀면 45MB쯤이라 지금 곡만 들고 있는다.
  function syncMusic() {
    if (!context || wanted.music === track) return;
    if (music) stopLoop('music', music);
    music = undefined;
    track = wanted.music;
    musicTurn += 1;
    if (track) void playTrack(context, track, musicTurn);
  }

  async function playTrack(into: AudioContext, name: Track, turn: number) {
    const stillWanted = () => turn === musicTurn;
    const buffer = await decode(into, `music/${name}`, stillWanted);
    if (!buffer || !stillWanted()) return;
    music = startLoop(into, buffer, musicBus);
    setLevel('music', music, MUSIC_VOLUME);
  }

  function applySettings() {
    if (bus) bus.gain.value = enabled.sfx ? 1 : 0;
    if (musicBus) musicBus.gain.value = enabled.music ? 1 : 0;
  }

  return {
    /** 브라우저는 누른 뒤에만 소리를 허락하므로 누를 때마다 부른다. */
    unlock() {
      if (!context) {
        const made = new AudioContext();
        context = made;
        bus = made.createGain();
        bus.connect(made.destination);
        musicBus = made.createGain();
        musicBus.connect(made.destination);
        applySettings();
        for (const [name, count] of Object.entries(VARIANT_COUNTS))
          for (let index = 0; index < count; index += 1)
            void load(made, `${name}_${index}`);
        for (const name of BEDS) void load(made, `${name}_0`);
        syncMusic();
      }
      sync();
    },
    setEnabled(next: SoundSettings) {
      enabled = next;
      applySettings();
    },
    setRunning(next: boolean) {
      if (next === running) return;
      running = next;
      sync();
    },
    play(cue: Cue) {
      // 멈춘 동안 예약하면 이어질 때 한꺼번에 난다.
      if (!context || !running) return;
      const at = context.currentTime + (cue.delayMs ?? 0) / 1_000;
      if ('chime' in cue) playChime(context, cue.chime, at);
      else playSound(context, cue.sound, at, cue.volume ?? 1);
    },
    setSoundscape(next: Soundscape) {
      wanted = next;
      syncBeds();
      syncMusic();
    },
  };
}
