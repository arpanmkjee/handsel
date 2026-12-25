import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { type EditorState, NodeSelection } from '@tiptap/pm/state';
import {
  ENTRIES,
  type ImageAttrs,
  type ItemAttrs,
  type OptionAttrs,
  type QuestionAttrs,
  type TaskAttrs,
} from '../schema';

/** Every value that a line on the page can have beside its text. */
export type LineAttrs = ItemAttrs &
  OptionAttrs &
  QuestionAttrs &
  TaskAttrs &
  Pick<ImageAttrs, 'alt'> & {
    needsCheck: boolean;
    /** Only headings have it. */
    instruction: string;
  };

export interface Line {
  node: Node;
  position: number;
}

/** The item, question, option or task that has the cursor, or null. */
export function selectedItem({ selection }: EditorState): Line | null {
  const { $from } = selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (ENTRIES.includes(node.type.name)) return { node, position: $from.before(depth) };
  }
  return null;
}

/** A picture or a video that is selected as one piece. */
export const selectedNode = ({ selection }: EditorState): Line | null =>
  selection instanceof NodeSelection ? { node: selection.node, position: selection.from } : null;

/** The ids of everything around the cursor, such as a paragraph in a list. */
export function selectedIds(state: EditorState): string[] {
  const { $from } = state.selection;
  const ids: string[] = [];
  const single = selectedNode(state);
  if (single?.node.attrs.id) ids.push(single.node.attrs.id);
  for (let depth = $from.depth; depth > 0; depth--) {
    const { id } = $from.node(depth).attrs;
    if (id) ids.push(id);
  }
  return ids;
}

export function findLine(state: EditorState, id: string): Line | null {
  let found: Line | null = null;
  state.doc.descendants((node, position) => {
    if (node.attrs.id === id) found = { node, position };
    return !found;
  });
  return found;
}

export function findScope(state: EditorState): Line | null {
  let found: Line | null = null;
  state.doc.forEach((node, position) => {
    if (node.type.name === 'scope') found = { node, position };
  });
  return found;
}

export function setItem(editor: Editor, id: string, attrs: Partial<LineAttrs>) {
  const line = findLine(editor.state, id);
  if (!line) return;
  const { tr } = editor.state;
  for (const [name, value] of Object.entries(attrs)) {
    tr.setNodeAttribute(line.position, name, value);
  }
  editor.view.dispatch(tr);
}

/**
 * Writes one value of an item while somebody types it, so that nothing is lost.
 * Undo then goes back over the complete change, and not over each key.
 */
export function valueWriter<Name extends keyof LineAttrs>(editor: Editor, name: Name) {
  let id = '';
  let before: LineAttrs[Name] | undefined;
  const write = (value: LineAttrs[Name], isUndoStep: boolean) => {
    const line = findLine(editor.state, id);
    if (!line || line.node.attrs[name] === value) return;
    const tr = editor.state.tr.setNodeAttribute(line.position, name, value);
    editor.view.dispatch(tr.setMeta('addToHistory', isUndoStep));
  };
  return {
    start(itemId: string) {
      id = itemId;
      before = findLine(editor.state, id)?.node.attrs[name];
    },
    write: (value: LineAttrs[Name]) => write(value, false),
    end() {
      const after = findLine(editor.state, id)?.node.attrs[name];
      if (before === undefined || after === undefined || after === before) return;
      write(before, false);
      write(after, true);
      before = after;
    },
  };
}
