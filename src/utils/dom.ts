/** Shorthand for document.createElement with className and optional textContent. */
export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  textContent?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  if (textContent !== undefined) {
    el.textContent = textContent;
  }
  return el;
}

/** Append multiple children to a parent element. */
export function appendChildren(parent: HTMLElement, ...children: HTMLElement[]): void {
  for (const child of children) {
    parent.appendChild(child);
  }
}
