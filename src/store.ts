import type { Ending } from './sim/debt';
import type { GameState } from './sim/game';
import {
  decode,
  decodeEndings,
  decodeSound,
  encode,
  encodeEndings,
  encodeSound,
  type Loaded,
  type SoundSettings,
} from './sim/save';

export type Backing = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const PREFIX = 'ramen-pocha:';
export const KEYS = {
  campaign: `${PREFIX}campaign`,
  endings: `${PREFIX}endings`,
  sound: `${PREFIX}sound`,
  owner: `${PREFIX}owner`,
};

/** 저장소를 열고 써 본다. 막혀 있거나 쓸 수 없으면 null이다. */
export function probe(open: () => Backing): Backing | null {
  try {
    const backing = open();
    backing.setItem(`${PREFIX}probe`, '');
    backing.removeItem(`${PREFIX}probe`);
    return backing;
  } catch {
    return null;
  }
}

function memory(): Backing {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

export function createStore(shared: Backing | null, tab: string) {
  const backing = shared ?? memory();
  let failed = !shared;
  let claimed = false;

  const owns = () => {
    const owner = backing.getItem(KEYS.owner);
    return !claimed || owner === null || owner === tab;
  };

  function writeIfOwner(write: () => void) {
    if (!owns()) return false;
    try {
      write();
    } catch {
      failed = true;
    }
    return true;
  }

  const endings = (): readonly Ending[] =>
    decodeEndings(backing.getItem(KEYS.endings) ?? '[]');

  return {
    owns,
    saves: () => !failed,
    claim() {
      try {
        backing.setItem(KEYS.owner, tab);
        claimed = true;
      } catch {
        failed = true;
      }
    },
    load(): Loaded | null {
      const text = backing.getItem(KEYS.campaign);
      return text === null ? null : decode(text);
    },
    save: (state: GameState) =>
      writeIfOwner(() => backing.setItem(KEYS.campaign, encode(state))),
    clear: () => writeIfOwner(() => backing.removeItem(KEYS.campaign)),
    endings,
    sound: (): SoundSettings => decodeSound(backing.getItem(KEYS.sound) ?? ''),
    saveSound(settings: SoundSettings) {
      writeIfOwner(() => backing.setItem(KEYS.sound, encodeSound(settings)));
    },
    seeEnding(ending: Ending) {
      writeIfOwner(() =>
        backing.setItem(KEYS.endings, encodeEndings([...endings(), ending])),
      );
    },
  };
}
