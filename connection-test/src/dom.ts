export type Child = Node | string | null | false;

/** 화면 요소를 코드로 만든다. 글은 항상 글자로만 들어간다. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c): c is Node | string => c !== null && c !== false));
  return node;
}

export function button(text: string, className: string, onclick: () => void) {
  return el("button", { type: "button", className, onclick }, text);
}
