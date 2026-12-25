import { Extension } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { Plugin } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { en } from '../../i18n/en';
import type { Comments } from './comments';
import { selectedItem } from './lines';
import type { Proofs } from './proofs';

const t = en.editor.placeholders;

/** The first words that help in the title and the details of each kind of line. */
const ENTRY_HINTS: Record<string, { title: string; details: string }> = {
  scopeItem: { title: t.itemTitle, details: t.itemDetails },
  question: en.editor.questions,
  option: en.editor.options,
  task: en.editor.checklist,
};

const headingBefore = (doc: Node, index: number) => {
  const before = doc.maybeChild(index - 1);
  return before?.type.name === 'heading' ? before : null;
};

/** Marks the selected item and lines with open comments, and shows a hint in empty lines. */
export const hintsWith = (comments: Comments, proofs: Proofs) =>
  Extension.create({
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
            const asked = new Set(comments.open().map(({ lineId }) => lineId));
            state.doc.descendants((node, position, parent, index) => {
              if (asked.has(node.attrs.id)) {
                marks.push(
                  Decoration.node(position, position + node.nodeSize, { class: 'is-asked' }),
                );
              }
              const mark = node.attrs.needsCheck
                ? en.editor.source.check
                : node.type.name === 'scopeItem' &&
                    proofs.hasSources() &&
                    proofs.of([node.attrs.id]).length === 0
                  ? en.editor.source.mark
                  : '';
              if (mark) {
                marks.push(
                  Decoration.node(position, position + node.nodeSize, {
                    'data-mark': mark,
                    class: node.attrs.needsCheck ? 'has-mark needs-check' : 'has-mark',
                  }),
                );
              }
              if (!node.isTextblock || node.content.size > 0) return;
              if (node.type.name === 'itemTitle')
                hint(position, node.nodeSize, ENTRY_HINTS[parent?.type.name ?? '']?.title ?? '');
              else if (parent?.type.name === 'itemDetails') {
                {
                  const entry = state.doc.resolve(position).node(-1).type.name;
                  if (parent.childCount === 1)
                    hint(position, node.nodeSize, ENTRY_HINTS[entry]?.details ?? '');
                }
              } else if (parent === state.doc && node.type.name === 'paragraph') {
                const heading = headingBefore(state.doc, index);
                if (heading && proofs.emptyHeadings.has(heading.attrs.id))
                  hint(position, node.nodeSize, en.editor.draft.nothing);
                else if (index === 0) hint(position, node.nodeSize, t.intro);
                else if (heading || (empty && $from.parent === node))
                  hint(position, node.nodeSize, t.line);
              }
            });
            return DecorationSet.create(state.doc, marks);
          },
        },
      }),
    ],
  });
