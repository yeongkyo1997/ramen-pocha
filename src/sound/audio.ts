import { type Chime, type Cue, SOUNDS, type SoundName } from './cues';

/** 겹쳐 내지 않는 소리. 앞의 것이 끝나기 전에는 새로 내지 않는다. */
const ALONE: ReadonlySet<SoundName> = new Set(['drum-table']);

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

const FADE_SECONDS = 0.05;

export function createAudio(base: string) {
  let context: AudioContext | undefined;
  let bus: GainNode | undefined;
  let enabled = true;
  let running = true;
  let wanted: SoundName | null = null;
  let loop: { source: AudioBufferSourceNode; gain: GainNode } | undefined;
  const buffers = new Map<string, AudioBuffer>();
  const turns = new Map<SoundName, number>();
  const busyUntil = new Map<SoundName, number>();

  async function load(into: AudioContext, key: string) {
    try {
      const response = await fetch(`${base}sfx/${key}.mp3`);
      if (!response.ok) return;
      const data = await response.arrayBuffer();
      buffers.set(key, await into.decodeAudioData(data));
    } catch {
      // 파일이 없거나 읽지 못한 소리는 내지 않는다.
    }
  }

  function sync() {
    if (!context) return;
    void (running ? context.resume() : context.suspend());
  }

  function source(into: AudioContext, buffer: AudioBuffer, volume: number) {
    const node = into.createBufferSource();
    const gain = into.createGain();
    node.buffer = buffer;
    gain.gain.value = volume;
    node.connect(gain).connect(bus as GainNode);
    return { source: node, gain };
  }

  function playSound(
    into: AudioContext,
    name: SoundName,
    at: number,
    volume: number,
  ) {
    if (ALONE.has(name) && at < (busyUntil.get(name) ?? 0)) return;
    const turn = turns.get(name) ?? 0;
    const buffer = buffers.get(`${name}_${turn}`);
    if (!buffer) return;
    turns.set(name, (turn + 1) % SOUNDS[name]);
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

  function stopLoop() {
    if (!context || !loop) return;
    const end = context.currentTime + FADE_SECONDS;
    loop.gain.gain.linearRampToValueAtTime(0, end);
    loop.source.stop(end);
    loop = undefined;
  }

  function startLoop() {
    if (!context || loop || !wanted) return;
    const buffer = buffers.get(`${wanted}_0`);
    if (!buffer) return;
    loop = source(context, buffer, 1);
    loop.source.loop = true;
    loop.source.start();
  }

  return {
    /** 브라우저는 누른 뒤에만 소리를 허락하므로 누를 때마다 부른다. */
    unlock() {
      if (!context) {
        const made = new AudioContext();
        context = made;
        bus = made.createGain();
        bus.gain.value = enabled ? 1 : 0;
        bus.connect(made.destination);
        for (const [name, count] of Object.entries(SOUNDS))
          for (let index = 0; index < count; index += 1)
            void load(made, `${name}_${index}`);
      }
      sync();
    },
    setEnabled(next: boolean) {
      enabled = next;
      if (bus) bus.gain.value = next ? 1 : 0;
    },
    /** 멈춘 동안에는 나던 소리가 그 자리에 멎었다가 이어진다. */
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
    loop(name: SoundName | null) {
      if (name !== wanted) stopLoop();
      wanted = name;
      startLoop();
    },
  };
}
