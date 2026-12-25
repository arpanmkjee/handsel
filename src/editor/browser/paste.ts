import { type Editor, Extension } from '@tiptap/core';
import { Fragment, type Node, Slice } from '@tiptap/pm/model';
import { Plugin } from '@tiptap/pm/state';
import { ENTRIES } from '../schema';
import { findScope, selectedItem } from './lines';

const rename = (element: Element, tag: string) => {
  const next = element.ownerDocument.createElement(tag);
  next.append(...element.childNodes);
  element.replaceWith(next);
  return next;
};

const wrapContent = (element: Element, tag: string) => {
  const inner = element.ownerDocument.createElement(tag);
  inner.append(...element.childNodes);
  element.append(inner);
};

/** Word marks a list only with styles: "mso-list: l0 level2 lfo1". */
const wordLevel = (element: Element) =>
  Number(element.getAttribute('style')?.match(/mso-list:[^;]*level(\d)/)?.[1] ?? 0);

function rebuildWordLists(body: HTMLElement) {
  for (const first of body.querySelectorAll('p')) {
    // A line that an earlier round moved into a list has no level any more.
    if (!wordLevel(first)) continue;
    const root = body.ownerDocument.createElement('div');
    first.before(root);
    const open: { list: Element; level: number }[] = [];
    let line: Element | null = first;
    while (line && wordLevel(line)) {
      const next: Element | null = line.nextElementSibling;
      const level = wordLevel(line);
      const marker = line.querySelector(
        '[style*="mso-list:Ignore" i], [style*="mso-list: Ignore" i]',
      );
      const tag = /^\s*\w+[.)]/.test(marker?.textContent ?? '') ? 'ol' : 'ul';
      marker?.remove();
      line.removeAttribute('style');
      while ((open.at(-1)?.level ?? 0) > level) open.pop();
      if (open.at(-1)?.level !== level) {
        const list = body.ownerDocument.createElement(tag);
        (open.at(-1)?.list.lastElementChild ?? root).append(list);
        open.push({ list, level });
      }
      const entry = body.ownerDocument.createElement('li');
      entry.append(line);
      open.at(-1)?.list.append(entry);
      line = next;
    }
    root.replaceWith(...root.childNodes);
  }
}

/**
 * Prepares HTML from other programs. The schema of the editor then drops
 * everything that a document cannot have, such as colors, pictures from other sites and scripts.
 */
export function cleanPaste(html: string): string {
  // A document from DOMParser does not run scripts and does not load images.
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  for (const element of body.querySelectorAll(
    'script, style, img:not([data-image]), title, meta, link',
  )) {
    element.remove();
  }
  // Google Docs puts everything in a <b> that is not bold, and shows bold text with a style.
  // The content policy of the page empties "element.style", so this reads the attribute.
  for (const element of body.querySelectorAll('b[style], span[style]')) {
    const style = element.getAttribute('style') ?? '';
    if (element.localName === 'b') {
      if (/font-weight:\s*(normal|400)/.test(style)) rename(element, 'span');
      continue;
    }
    if (/font-weight:\s*(bold|[6-9]00)/.test(style)) wrapContent(element, 'strong');
    if (/font-style:\s*italic/.test(style)) wrapContent(element, 'em');
  }
  rebuildWordLists(body);
  for (const element of body.querySelectorAll('h1')) rename(element, 'h2');
  for (const element of body.querySelectorAll('h4, h5, h6')) rename(element, 'h3');
  return body.innerHTML;
}

function nodesIn(slice: Slice, isWanted: (node: Node) => boolean): Node[] {
  const found: Node[] = [];
  slice.content.descendants((node) => {
    if (isWanted(node)) found.push(node);
    return !isWanted(node);
  });
  return found;
}

/** Fits pasted content into the place where the cursor is. True means "done". */
function handlePaste(editor: Editor, slice: Slice): boolean {
  const { state, view, schema } = editor;
  const { tr } = state;
  const item = selectedItem(state);
  const pastedItems = nodesIn(slice, (node) => ENTRIES.includes(node.type.name));
  const isSameKind = pastedItems.every(({ type }) => type === item?.node.type);

  if (item && pastedItems.length > 0 && isSameKind) {
    view.dispatch(tr.insert(item.position + item.node.nodeSize, pastedItems).scrollIntoView());
    return true;
  }
  const lines = nodesIn(slice, (node) => node.isTextblock);
  if (state.selection.$from.parent.type.name === 'itemTitle') {
    const text = lines
      .map((line) => line.textContent.trim())
      .filter(Boolean)
      .join(' ');
    // Text without a block, from the middle of a line.
    const only = slice.content.textBetween(0, slice.content.size, ' ');
    view.dispatch(
      tr.insertText((lines.length ? text : only).replace(/\s+/g, ' ')).scrollIntoView(),
    );
    return true;
  }
  // One document has one scope, so items become text when they are pasted beside it.
  const isBesideScope =
    pastedItems.some(({ type }) => type.name === 'scopeItem') && findScope(state) !== null;
  const hasOnlyParagraphs = lines.every((line) => line.type.name === 'paragraph');
  const hasLists = nodesIn(slice, (node) => node.type.name === 'listItem').length > 0;
  const mustFlatten = item && (!hasOnlyParagraphs || hasLists);
  if ((!isBesideScope && !mustFlatten) || lines.length === 0) return false;
  const paragraphs = lines
    .filter((line) => line.content.size > 0)
    .map((line) => schema.nodes.paragraph?.create(null, line.content) as Node);
  view.dispatch(tr.replaceSelection(new Slice(Fragment.from(paragraphs), 1, 1)).scrollIntoView());
  return true;
}

export const Paste = Extension.create({
  name: 'paste',
  addProseMirrorPlugins() {
    const { editor } = this;
    return [
      new Plugin({
        props: {
          transformPastedHTML: cleanPaste,
          handlePaste: (_view, _event, slice) => handlePaste(editor, slice),
        },
        // A second scope can also come from a drop. The server would refuse it.
        filterTransaction(tr) {
          if (!tr.docChanged) return true;
          let scopes = 0;
          tr.doc.forEach((node) => {
            if (node.type.name === 'scope') scopes++;
          });
          return scopes <= 1;
        },
      }),
    ];
  },
});
