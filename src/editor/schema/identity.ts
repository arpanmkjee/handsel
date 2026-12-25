import { Extension } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { Plugin } from '@tiptap/pm/state';

/** The parts of a document that have a fixed id, for comments, sources and comparison. */
export const LINES = [
  'heading',
  'paragraph',
  'listItem',
  'scopeItem',
  'question',
  // The answer of the customer belongs to all options together.
  'options',
  'option',
  'task',
  'video',
  'image',
];

export const isLineId = (id: unknown): id is string =>
  typeof id === 'string' && /^[\w-]{1,64}$/.test(id);

/** Whether each line has an id of its own. Then a change made no new line and no copy. */
const hasOwnIds = (doc: Node) => {
  const seen = new Set<string>();
  let isRight = true;
  doc.descendants((node) => {
    if (!isRight || !LINES.includes(node.type.name)) return isRight;
    const { id } = node.attrs;
    isRight = isLineId(id) && !seen.has(id);
    seen.add(id);
    return isRight;
  });
  return isRight;
};

/** Gives each new line an id. A copy gets a new one, and the original keeps its own. */
export const identityPlugin = () =>
  new Plugin({
    appendTransaction(transactions, before, state) {
      if (!transactions.some((transaction) => transaction.docChanged)) return null;
      // Most changes are only letters, and they must show at once.
      if (hasOwnIds(state.doc)) return null;
      // Where each old line is now.
      const home = new Map<string, number>();
      before.doc.descendants((node, position) => {
        if (!node.attrs.id) return;
        let now = position;
        let isGone = false;
        for (const { mapping } of transactions) {
          const result = mapping.mapResult(now, 1);
          now = result.pos;
          isGone ||= result.deletedAfter;
        }
        if (!isGone) home.set(node.attrs.id, now);
      });
      const seen = new Set<string>();
      const change = state.tr;
      state.doc.descendants((node, position) => {
        if (!LINES.includes(node.type.name)) return;
        const { id } = node.attrs;
        const place = home.get(id);
        const isCopy =
          place !== undefined && place !== position && state.doc.nodeAt(place)?.attrs.id === id;
        if (!isLineId(id) || seen.has(id) || isCopy) {
          change.setNodeAttribute(position, 'id', crypto.randomUUID());
        } else {
          seen.add(id);
        }
      });
      return change.docChanged ? change : null;
    },
  });

export const Identity = Extension.create({
  name: 'identity',
  addGlobalAttributes: () => [
    {
      types: LINES,
      attributes: {
        id: {
          default: null,
          keepOnSplit: false,
          // In the clipboard, so that a line which is cut and pasted stays the same line.
          parseHTML: (element) => element.getAttribute('data-line'),
          renderHTML: ({ id }) => ({ 'data-line': id }),
        },
      },
    },
  ],
  addProseMirrorPlugins: () => [identityPlugin()],
});
