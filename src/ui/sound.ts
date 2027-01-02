import type { SoundSettings } from '../sim/save';
import { button, element, setText } from './dom';

export type SoundControl = {
  sound(): SoundSettings;
  onSound(key: keyof SoundSettings): void;
};

const LABEL: Readonly<Record<keyof SoundSettings, string>> = {
  music: '음악',
  sfx: '효과음',
};

export function createSoundSwitches(
  parent: HTMLElement,
  { sound, onSound }: SoundControl,
) {
  const row = element('div', 'sound', parent);
  const switches = (Object.keys(LABEL) as (keyof SoundSettings)[]).map(
    (key) => {
      const node = button(
        '',
        () => {
          onSound(key);
          render();
        },
        row,
      );
      return { key, node };
    },
  );
  function render() {
    const settings = sound();
    for (const { key, node } of switches) {
      const on = settings[key];
      setText(node, `${LABEL[key]} ${on ? '켬' : '끔'}`);
      node.setAttribute('aria-pressed', String(on));
      node.classList.toggle('ghost', !on);
    }
  }
  render();
  return { render };
}
