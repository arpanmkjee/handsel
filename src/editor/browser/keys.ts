import { type Editor, Extension } from '@tiptap/core';
import type { ResolvedPos } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import { findScope, type Line, selectedItem } from './lines';

const BLANK = {
  type: 'scopeItem',
  content: [{ type: 'itemTitle' }, { type: 'itemDetails', content: [{ type: 'paragraph' }] }],
};

/** Adds an empty item at this position, and puts the cursor in its title. */
export const insertItem = (editor: Editor, position: number) =>
  editor
    .chain()
    .insertContentAt(position, BLANK, { updateSelection: false })
    .setTextSelection(position + 2)
    .focus()
    .scrollIntoView()
    .run();

const endOf = ({ node, position }: Line) => position + node.nodeSize;
const isBlank = ({ node }: Line) => node.textContent.trim() === '';

function removeItem(editor: Editor, item: Line): boolean {
  const { state, view } = editor;
  const tr = state.tr.delete(item.position, endOf(item));
  tr.setSelection(TextSelection.near(tr.doc.resolve(item.position), -1));
  view.dispatch(tr.scrollIntoView());
  return true;
}

/** Leaves the scope from an empty item at its end, like Enter in an empty list line. */
function leaveScope(editor: Editor, item: Line): boolean {
  const scope = findScope(editor.state);
  if (!scope || endOf(item) !== endOf(scope) - 1) return false;
  const { tr } = editor.state;
  tr.delete(item.position, endOf(item));
  const after = tr.mapping.map(endOf(scope));
  if (tr.doc.nodeAt(after)?.type.name !== 'paragraph') {
    tr.insert(after, editor.schema.nodes.paragraph?.create() ?? []);
  }
  tr.setSelection(TextSelection.create(tr.doc, after + 1));
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

function enterInTitle(editor: Editor, item: Line, $from: ResolvedPos): boolean {
  if (isBlank(item) && leaveScope(editor, item)) return true;
  const details = item.node.child(1);
  const isAtEnd = $from.parentOffset === $from.parent.content.size;
  if (isAtEnd && details.textContent) return insertItem(editor, endOf(item));
  return editor.commands.setTextSelection($from.after() + 2);
}

/** Enter in an empty last line of the details starts the next item. */
function enterInDetails(editor: Editor, item: Line, $from: ResolvedPos): boolean {
  const details = $from.node(-1);
  const isLast = $from.index(-1) === details.childCount - 1;
  if ($from.parent.content.size > 0 || !isLast) return false;
  if (isBlank(item)) return leaveScope(editor, item);
  if (details.childCount === 1) return insertItem(editor, endOf(item));
  const end = endOf(item);
  const size = $from.parent.nodeSize;
  return editor
    .chain()
    .deleteRange({ from: $from.before(), to: $from.after() })
    .insertContentAt(end - size, BLANK, { updateSelection: false })
    .setTextSelection(end - size + 2)
    .scrollIntoView()
    .run();
}

/** What Enter and Backspace do in a scope item. */
export const ItemKeys = Extension.create({
  name: 'itemKeys',
  priority: 200,
  addKeyboardShortcuts() {
    const { editor } = this;
    return {
      Enter: () => {
        const item = selectedItem(editor.state);
        const { $from, empty } = editor.state.selection;
        if (!item) return false;
        if ($from.parent.type.name === 'itemTitle') {
          return empty ? enterInTitle(editor, item, $from) : editor.commands.deleteSelection();
        }
        return empty && enterInDetails(editor, item, $from);
      },
      Backspace: () => {
        const item = selectedItem(editor.state);
        const { $from, empty } = editor.state.selection;
        if (!item || !empty || $from.parentOffset > 0) return false;
        if ($from.parent.type.name === 'itemTitle')
          return isBlank(item) && removeItem(editor, item);
        // At the start of the details, go back to the end of the title.
        if ($from.index(-1) > 0) return false;
        return editor.commands.setTextSelection(item.position + item.node.child(0).nodeSize);
      },
    };
  },
});
