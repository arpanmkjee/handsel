import { type Editor, Extension } from '@tiptap/core';
import type { ResolvedPos } from '@tiptap/pm/model';
import { Selection } from '@tiptap/pm/state';
import { en } from '../../i18n/en';
import { ENTRIES } from '../schema';
import { announce } from './dom';

const MOVABLE = [...ENTRIES, 'listItem'];

/** The depth of what moves: the item, the line of a list, or else the part on the page. */
function movingDepth($from: ResolvedPos): number {
  for (let depth = $from.depth; depth > 1; depth--) {
    if (MOVABLE.includes($from.node(depth).type.name)) return depth;
  }
  return 1;
}

/** Moves the selected line one place up or down. It keeps its id. */
export function moveLine(editor: Editor, direction: -1 | 1): boolean {
  const { state, view } = editor;
  const { $from } = state.selection;
  const depth = movingDepth($from);
  const parent = $from.node(depth - 1);
  const index = $from.index(depth - 1);
  const target = index + direction;
  const node = parent.maybeChild(index);
  if (!node || target < 0 || target >= parent.childCount) return true;
  const start = $from.posAtIndex(index, depth - 1);
  const place =
    direction < 0 ? start - parent.child(target).nodeSize : start + parent.child(target).nodeSize;
  const tr = state.tr.delete(start, start + node.nodeSize).insert(place, node);
  const cursor = Math.min(place + ($from.pos - start), tr.doc.content.size);
  tr.setSelection(Selection.near(tr.doc.resolve(cursor)));
  view.dispatch(tr.scrollIntoView());
  announce(en.editor.side.moved(target + 1, parent.childCount));
  return true;
}

export const MoveKeys = Extension.create({
  name: 'moveKeys',
  addKeyboardShortcuts() {
    return {
      'Alt-ArrowUp': () => moveLine(this.editor, -1),
      'Alt-ArrowDown': () => moveLine(this.editor, 1),
    };
  },
});
