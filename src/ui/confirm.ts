import { button, element, setText } from './dom';

type Confirm = {
  readonly name: string;
  readonly back: string;
  readonly accept: string;
  onBack(): void;
  onAccept(): void;
};

/** 한 번 더 묻는 창. 물을 말이 있는 동안 보인다. */
export function createConfirm(
  root: HTMLElement,
  { name, back, accept, onBack, onAccept }: Confirm,
) {
  const shade = element('div', 'shade', root);
  shade.hidden = true;
  const box = element('div', 'confirm', shade);
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-label', name);
  const message = element('p', '', box);
  const choices = element('div', 'choices', box);
  const cancel = button(back, onBack, choices, 'ghost');
  button(accept, onAccept, choices);

  return {
    render(question: string | null) {
      const opening = shade.hidden && question !== null;
      shade.hidden = question === null;
      if (question !== null) setText(message, question);
      if (opening) cancel.focus();
    },
  };
}
