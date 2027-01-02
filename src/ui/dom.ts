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

/** 다른 손가락이 무언가를 누르고 있어도 눌린다. 둘째 손가락에는 `click`이 오지 않을 수 있다. */
export function tapButton(
  label: string,
  onTap: () => void,
  parent: HTMLElement,
  className = '',
) {
  const node = element('button', className, parent, label);
  node.type = 'button';
  // 누른 결과가 제 소리를 내므로 버튼 소리를 내지 않는다.
  node.dataset.sound = 'none';
  node.addEventListener('pointerdown', (event) => {
    if (event.button === 0) onTap();
  });
  node.onclick = (event) => {
    if (event.detail === 0) onTap();
  };
  return node;
}

export const coveredBy = ({ offsetWidth, offsetHeight }: HTMLElement) =>
  offsetWidth < document.documentElement.clientWidth
    ? { right: offsetWidth, bottom: 0 }
    : { right: 0, bottom: offsetHeight };

export const setText = (node: HTMLElement, text: string) => {
  if (node.textContent !== text) node.textContent = text;
};

export const won = (amount: number) => `${amount.toLocaleString('ko-KR')}원`;
