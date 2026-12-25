import type { Editor } from '@tiptap/core';
import { en } from '../../i18n/en';
import type { ItemAttrs } from '../schema';
import type { Comments } from './comments';
import { button, byId, check, make } from './dom';
import { findLine, findScope, selectedIds, selectedItem, setItem, valueWriter } from './lines';
import { moveLine } from './move';

const t = en.editor.side;

/** The narrow area beside the page. It shows only what belongs to the selected line. */
export function addSide(editor: Editor, comments: Comments) {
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
  const whoSees = make('p', { className: 'soft' });
  const itemPart = make(
    'div',
    { className: 'stack' },
    make('div', {}, included.label, undated.label),
    effort.field,
    assumptions.field,
    whoSees,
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
  const said = make('div', { className: 'stack' });
  const panel = make('div', { className: 'stack' }, heading, said, itemPart, actions);
  const open = make('div', { className: 'stack' });
  const hint = make(
    'div',
    { className: 'stack' },
    open,
    make('h2', { textContent: t.hint }),
    make('p', { className: 'soft', textContent: t.hintText }),
  );
  side.append(hint, panel);

  const setValue = (input: HTMLTextAreaElement, value: string) => {
    if (input.value !== value) input.value = value;
  };
  /** Without a selected line, all comments that wait for a reply are here. */
  const showOpen = () => {
    const waiting = comments.open();
    open.replaceChildren(
      ...(waiting.length ? [make('h2', { textContent: en.editor.comments.open })] : []),
      ...waiting.map((comment) => {
        if (!findLine(editor.state, comment.lineId)) {
          const gone = `${en.editor.comments.gone} “${comment.lineText}”`;
          return comments.show(comment, [make('p', { className: 'soft', textContent: gone })]);
        }
        const go = button(en.editor.comments.go, 'button button-quiet', () => goTo(comment.lineId));
        const text = make('blockquote', { textContent: comment.body });
        return make('section', { className: 'side-comment stack' }, text, go);
      }),
    );
  };
  const goTo = (lineId: string) => {
    const line = findLine(editor.state, lineId);
    if (line) {
      editor
        .chain()
        .setTextSelection(line.position + 1)
        .focus()
        .scrollIntoView()
        .run();
      return;
    }
    // The line is gone, so its comment is in the list of all open comments.
    hasStarted = false;
    show();
    side.classList.add('is-open');
    side.querySelector<HTMLElement>('textarea')?.focus();
  };
  let shownComments = '';
  /** Builds the comments again only for another line, so that a half-written reply stays. */
  const showSaid = (ids: string[]) => {
    const about = comments.about(ids);
    const key = about.map(({ id, result }) => `${id}:${result}`).join();
    if (key === shownComments) return about.length > 0;
    shownComments = key;
    said.replaceChildren(...about.map((comment) => comments.show(comment)));
    return about.length > 0;
  };
  let hasStarted = false;
  const show = () => {
    const item = selectedItem(editor.state);
    const hasLine = hasStarted && editor.state.selection.$from.depth > 0;
    hint.hidden = hasLine;
    panel.hidden = !hasLine;
    itemPart.hidden = !item;
    const hasComments = showSaid(hasLine ? selectedIds(editor.state) : []);
    side.classList.toggle('is-open', hasLine && (item !== null || hasComments));
    if (!item) {
      heading.textContent = t.line;
      return;
    }
    const attrs = item.node.attrs as ItemAttrs;
    itemId = attrs.id;
    heading.textContent = item.node.child(0).textContent || t.newItem;
    included.input.checked = attrs.isIncluded;
    undated.input.checked = attrs.isUndated;
    const isOpen = findScope(editor.state)?.node.attrs.showsEffort;
    whoSees.textContent = isOpen ? t.open : t.private;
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
  comments.onChange(() => {
    showOpen();
    show();
  });
  showOpen();
  show();
  return { goTo };
}
