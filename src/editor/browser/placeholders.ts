import { Extension } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { Plugin } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { en } from '../../i18n/en';
import { selectedItem } from './lines';

const t = en.editor.placeholders;

const isAfterHeading = (doc: Node, index: number) =>
  doc.maybeChild(index - 1)?.type.name === 'heading';

/** Marks the selected item, and shows a hint in empty lines. */
export const Hints = Extension.create({
  name: 'hints',
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        decorations(state) {
          const marks: Decoration[] = [];
          const hint = (position: number, size: number, text: string) =>
            marks.push(Decoration.node(position, position + size, { 'data-hint': text }));
          const item = selectedItem(state);
          if (item) {
            const end = item.position + item.node.nodeSize;
            marks.push(Decoration.node(item.position, end, { class: 'is-selected' }));
          }
          const { $from, empty } = state.selection;
          state.doc.descendants((node, position, parent, index) => {
            if (!node.isTextblock || node.content.size > 0) return;
            if (node.type.name === 'itemTitle') hint(position, node.nodeSize, t.itemTitle);
            else if (parent?.type.name === 'itemDetails') {
              if (parent.childCount === 1) hint(position, node.nodeSize, t.itemDetails);
            } else if (parent === state.doc && node.type.name === 'paragraph') {
              if (index === 0) hint(position, node.nodeSize, t.intro);
              else if (isAfterHeading(state.doc, index) || (empty && $from.parent === node))
                hint(position, node.nodeSize, t.line);
            }
          });
          return DecorationSet.create(state.doc, marks);
        },
      },
    }),
  ],
});
