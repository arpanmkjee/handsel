import type { Editor } from '@tiptap/core';
import { en } from '../../i18n/en';
import type { ItemAttrs } from '../schema';
import { button, byId, make } from './dom';
import { selectedItem, setItem, valueWriter } from './lines';
import { moveLine } from './move';

const t = en.editor.side;

const check = (label: string, onchange: (isOn: boolean) => void) => {
  const input = make('input', { type: 'checkbox' });
  input.addEventListener('change', () => onchange(input.checked));
  return { input, label: make('label', { className: 'check' }, input, label) };
};

/** The narrow area beside the page. It shows only what belongs to the selected line. */
export function addSide(editor: Editor) {
  const side = byId('side');
  let itemId = '';

  const textField = (name: 'effort' | 'assumptions', rows: number, maxLength: number) => {
    const input = make('textarea', { className: 'input', rows, maxLength });
    const writer = valueWriter(editor, name);
    input.addEventListener('focus', () => writer.start(itemId));
    input.addEventListener('input', () => writer.write(input.value));
    input.addEventListener('blur', () => writer.end());
    const label = make('label', {}, make('span', { textContent: t[name] }), input);
    return { input, field: make('div', { className: 'field' }, label) };
  };

  const heading = make('h2');
  const included = check(t.included, (isIncluded) =>
    setItem(editor, itemId, { isIncluded, price: null }),
  );
  const undated = check(t.undated, (isUndated) =>
    setItem(editor, itemId, { isUndated, dueOn: null }),
  );
  const effort = textField('effort', 1, 200);
  const assumptions = textField('assumptions', 3, 2000);
  const move = (direction: -1 | 1) => () => {
    moveLine(editor, direction);
  };
  const itemPart = make(
    'div',
    { className: 'stack' },
    make('div', {}, included.label, undated.label),
    effort.field,
    assumptions.field,
    make('p', { className: 'soft', textContent: t.private }),
  );
  const actions = make(
    'div',
    { className: 'choices' },
    button(t.up, 'button button-quiet', move(-1)),
    button(t.down, 'button button-quiet', move(1)),
    button(t.remove, 'button button-quiet', () => {
      const item = selectedItem(editor.state);
      const { $from } = editor.state.selection;
      const from = item?.position ?? $from.before(1);
      const size = item?.node.nodeSize ?? $from.node(1).nodeSize;
      editor
        .chain()
        .deleteRange({ from, to: from + size })
        .focus()
        .run();
    }),
  );
  const panel = make('div', { className: 'stack' }, heading, itemPart, actions);
  const hint = make(
    'div',
    { className: 'stack' },
    make('h2', { textContent: t.hint }),
    make('p', { className: 'soft', textContent: t.hintText }),
  );
  side.append(hint, panel);

  const setValue = (input: HTMLTextAreaElement, value: string) => {
    if (input.value !== value) input.value = value;
  };
  let hasStarted = false;
  const show = () => {
    const item = selectedItem(editor.state);
    const hasLine = hasStarted && editor.state.selection.$from.depth > 0;
    hint.hidden = hasLine;
    panel.hidden = !hasLine;
    itemPart.hidden = !item;
    side.classList.toggle('is-open', hasLine && item !== null);
    if (!item) {
      heading.textContent = t.line;
      return;
    }
    const attrs = item.node.attrs as ItemAttrs;
    itemId = attrs.id;
    heading.textContent = item.node.child(0).textContent || t.newItem;
    included.input.checked = attrs.isIncluded;
    undated.input.checked = attrs.isUndated;
    setValue(effort.input, attrs.effort);
    setValue(assumptions.input, attrs.assumptions);
  };
  let shownId = '';
  /** On a phone, the side area covers the end of the screen. */
  const uncoverItem = () => {
    const openId = side.classList.contains('is-open') ? itemId : '';
    if (shownId === openId) return;
    shownId = openId;
    side.scrollTop = 0;
    // After the tap has ended, so that it still reaches the field below the finger.
    setTimeout(() => {
      document.querySelector('.item.is-selected')?.scrollIntoView({ block: 'nearest' });
    }, 100);
  };
  const start = () => {
    hasStarted = true;
    show();
    uncoverItem();
  };
  editor.on('focus', start);
  editor.on('selectionUpdate', start);
  editor.on('update', show);
  show();
}
