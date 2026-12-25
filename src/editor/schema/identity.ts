import { Extension } from '@tiptap/core';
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

/** Gives each new line an id. A copy gets a new one, and the original keeps its own. */
export const identityPlugin = () =>
  new Plugin({
    appendTransaction(transactions, before, state) {
      if (!transactions.some((transaction) => transaction.docChanged)) return null;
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
