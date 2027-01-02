export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent: HTMLElement,
  text = '',
) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
}

export function button(
  label: string,
  onClick: () => void,
  parent: HTMLElement,
  className = '',
) {
  const node = element('button', className, parent, label);
  node.type = 'button';
  node.onclick = onClick;
  return node;
}

export const setText = (node: HTMLElement, text: string) => {
  if (node.textContent !== text) node.textContent = text;
};

export const won = (amount: number) => `${amount.toLocaleString('ko-KR')}원`;
