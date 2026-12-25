type Props<Tag extends keyof HTMLElementTagNameMap> = Partial<
  Omit<HTMLElementTagNameMap[Tag], 'dataset' | 'style'>
> & { attrs?: Record<string, string> };

/** Makes an element. Text goes in as text and never as HTML. */
export function make<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  { attrs = {}, ...props }: Props<Tag> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const element = Object.assign(document.createElement(tag), props);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

export const button = (label: string, className: string, onclick: () => void) =>
  make('button', { type: 'button', className, textContent: label, onclick });

/** A checkbox with its label. */
export const check = (label: string, onchange: (isOn: boolean) => void) => {
  const input = make('input', { type: 'checkbox' });
  input.addEventListener('change', () => onchange(input.checked));
  return { input, label: make('label', { className: 'check' }, input, label) };
};

export function byId<Type extends HTMLElement>(id: string): Type {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no element ${id}.`);
  return element as Type;
}

export const announce = (text: string) => {
  byId('announce').textContent = text;
};
