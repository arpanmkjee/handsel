import type { Editor } from '@tiptap/core';
import type { Improved, Way } from '../../ai/events';
import { en } from '../../i18n/en';
import { button, make } from './dom';
import { selectedItem } from './lines';
import { post } from './requests';

const t = en.editor.improve;

const text = (value: string) => (value ? { content: [{ type: 'text', text: value }] } : {});

/** Two items from one. The first keeps the identity, the price and the proof. */
function split(editor: Editor, [first, second]: Improved[]) {
  const item = selectedItem(editor.state);
  if (!item || !first || !second) return;
  const lineOf = ({ title, text: words, needsCheck }: Improved, attrs = {}) => ({
    type: 'scopeItem',
    attrs: { ...attrs, needsCheck },
    content: [
      { type: 'itemTitle', ...text(title) },
      { type: 'itemDetails', content: [{ type: 'paragraph', ...text(words) }] },
    ],
  });
  const { schema, tr } = editor.state;
  const nodes = [lineOf(first, item.node.attrs), lineOf(second)].map((json) =>
    schema.nodeFromJSON(json),
  );
  editor.view.dispatch(tr.replaceWith(item.position, item.position + item.node.nodeSize, nodes));
}

/**
 * Asks the AI for other words. They are in a window beside the old ones, and
 * nothing changes until the person accepts them.
 */
export async function improve(editor: Editor, documentId: string, way: Way) {
  const { doc, selection } = editor.state;
  const { from, to, $from } = selection;
  const item = selectedItem(editor.state);
  const before =
    way === 'split' && item
      ? item.node.textBetween(0, item.node.content.size, '\n')
      : doc.textBetween(from, to, '\n');

  const dialog = make('dialog', { className: 'card wide', ariaLabel: t.title });
  const status = make('p', { role: 'status', textContent: t.waiting });
  const close = button(t.refuse, 'button button-quiet', () => dialog.close());
  const choices = make('div', { className: 'choices' }, close);
  const body = make('div', { className: 'stack' }, make('h2', { textContent: t.title }), status);
  dialog.append(make('div', { className: 'stack' }, body, choices));
  dialog.addEventListener('close', () => {
    dialog.remove();
    editor.commands.focus();
  });
  document.body.append(dialog);
  dialog.showModal();

  const response = await post(`/documents/${documentId}/improve`, { text: before, way });
  const found: Improved[] | null = response?.ok ? await response.json() : null;
  if (!dialog.isConnected) return;
  if (!found) {
    status.textContent = t.failed;
    return;
  }
  status.remove();
  const show = (label: string, words: string) =>
    make('div', {}, make('h3', { textContent: label }), make('blockquote', { textContent: words }));
  const after = found
    .map(({ title, text: words }) => (title ? `${title}\n${words}` : words))
    .join('\n\n');
  body.append(show(t.before, before), show(t.after, after));
  const accept = button(t.accept, 'button', () => {
    if (!editor.state.doc.eq(doc)) {
      body.append(make('p', { className: 'error', role: 'alert', textContent: t.changed }));
      return;
    }
    const [first] = found;
    if (way === 'split') split(editor, found);
    else if (first) {
      const { tr } = editor.state;
      tr.insertText(first.text, from, to);
      if (first.needsCheck) {
        // The nearest line that can have the mark.
        for (let depth = $from.depth; depth > 0; depth--) {
          if (!('needsCheck' in $from.node(depth).attrs)) continue;
          tr.setNodeAttribute($from.before(depth), 'needsCheck', true);
          break;
        }
      }
      editor.view.dispatch(tr);
    }
    dialog.close();
  });
  choices.prepend(accept);
  accept.focus();
}
