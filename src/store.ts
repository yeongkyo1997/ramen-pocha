import type { Ending } from './sim/debt';
import type { GameState } from './sim/game';
import {
  decode,
  decodeEndings,
  encode,
  encodeEndings,
  type Loaded,
} from './sim/save';

export type Backing = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const PREFIX = 'ramen-pocha:';
export const KEYS = {
  campaign: `${PREFIX}campaign`,
  endings: `${PREFIX}endings`,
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

/** 탭 하나의 저장. 나중에 `claim`한 탭만 쓸 수 있다. */
export function createStore(shared: Backing | null, tab: string) {
  const backing = shared ?? memory();
  let failed = !shared;
  let claimed = false;

  const owns = () => {
    const owner = backing.getItem(KEYS.owner);
    return !claimed || owner === null || owner === tab;
  };

  /** 다른 탭이 가져갔으면 쓰지 않고 false를 돌려준다. */
  function change(write: () => void) {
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
      change(() => backing.setItem(KEYS.campaign, encode(state))),
    clear: () => change(() => backing.removeItem(KEYS.campaign)),
    endings,
    seeEnding(ending: Ending) {
      change(() =>
        backing.setItem(KEYS.endings, encodeEndings([...endings(), ending])),
      );
    },
  };
}
