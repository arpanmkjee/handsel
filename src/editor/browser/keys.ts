import { type Editor, Extension } from '@tiptap/core';
import type { ResolvedPos } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import { ENTRY_OF } from '../schema';
import { type Line, selectedItem } from './lines';

/** An empty line for the part at this position, such as a question in a list of questions. */
const blankAt = (editor: Editor, position: number) => ({
  type: ENTRY_OF[editor.state.doc.resolve(position).parent.type.name] ?? 'scopeItem',
  content: [{ type: 'itemTitle' }, { type: 'itemDetails', content: [{ type: 'paragraph' }] }],
});

/**
 * Tiptap waits one frame before it moves the focus.
 * A fast writer loses the first letters in that time.
 */
export const focusNow = (editor: Editor) => editor.view.focus();

/** Adds an empty line at this position, and puts the cursor in its title. */
export function insertItem(editor: Editor, position: number): boolean {
  const isDone = editor
    .chain()
    .insertContentAt(position, blankAt(editor, position), { updateSelection: false })
    .setTextSelection(position + 2)
    .scrollIntoView()
    .run();
  focusNow(editor);
  return isDone;
}

const endOf = ({ node, position }: Line) => position + node.nodeSize;
const isBlank = ({ node }: Line) => node.textContent.trim() === '';

function removeItem(editor: Editor, item: Line): boolean {
  const { state, view } = editor;
  const tr = state.tr.delete(item.position, endOf(item));
  tr.setSelection(TextSelection.near(tr.doc.resolve(item.position), -1));
  view.dispatch(tr.scrollIntoView());
  return true;
}

/** Leaves the part from an empty line at its end, like Enter in an empty list. */
function leavePart(editor: Editor, item: Line): boolean {
  const $item = editor.state.doc.resolve(item.position);
  const end = $item.after();
  if (endOf(item) !== end - 1) return false;
  const { tr } = editor.state;
  tr.delete(item.position, endOf(item));
  const after = tr.mapping.map(end);
  if (tr.doc.nodeAt(after)?.type.name !== 'paragraph') {
    tr.insert(after, editor.schema.nodes.paragraph?.create() ?? []);
  }
  tr.setSelection(TextSelection.create(tr.doc, after + 1));
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

function enterInTitle(editor: Editor, item: Line, $from: ResolvedPos): boolean {
  if (isBlank(item) && leavePart(editor, item)) return true;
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
  if (isBlank(item)) return leavePart(editor, item);
  if (details.childCount === 1) return insertItem(editor, endOf(item));
  const end = endOf(item);
  const size = $from.parent.nodeSize;
  return editor
    .chain()
    .deleteRange({ from: $from.before(), to: $from.after() })
    .insertContentAt(end - size, blankAt(editor, item.position), { updateSelection: false })
    .setTextSelection(end - size + 2)
    .scrollIntoView()
    .run();
}

/** What Enter and Backspace do in an item, a question, an option and a task. */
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
