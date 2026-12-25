import type { Editor } from '@tiptap/core';
import type { Way } from '../../ai/events';
import type { EditorData } from '../../documents/document';
import { en } from '../../i18n/en';
import { isSafeLink } from '../schema';
import { ask } from './ask';
import { button, make } from './dom';
import { improve } from './improve';
import { selectedItem } from './lines';

const t = en.editor.format;

/** Accepts an address without "https://", and an email address or phone number without a prefix. */
export function readLink(text: string): string | null {
  const isNamed = /^[a-z][a-z\d+.-]*:/i.test(text) && !/^[^:/]+:\d/.test(text);
  const link = isNamed
    ? text
    : /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(text)
      ? `mailto:${text}`
      : /^\+?[\d ()-]{6,}$/.test(text)
        ? `tel:${text.replace(/[ ()-]/g, '')}`
        : /^[^\s/]+\.[^\s/]+/.test(text)
          ? `https://${text}`
          : '';
  return isSafeLink(link) ? link : null;
}

async function askLink(editor: Editor) {
  const current = editor.getAttributes('link').href as string | undefined;
  const link = await ask({
    title: en.editor.link.title,
    label: en.editor.link.text,
    save: en.editor.link.save,
    wrong: en.editor.link.wrong,
    value: current,
    read: readLink,
    remove: current && en.editor.link.remove,
  });
  const chain = editor.chain().focus().extendMarkRange('link');
  if (link) chain.setLink({ href: link }).run();
  else if (link === '') chain.unsetLink().run();
  else editor.commands.focus();
}

/** The buttons for selected text. They show only while text is selected. */
export function addFormatBar(editor: Editor, { id, ai, mode }: EditorData) {
  const marks = {
    bold: button(t.bold, 'format-button', () => editor.chain().focus().toggleBold().run()),
    italic: button(t.italic, 'format-button', () => editor.chain().focus().toggleItalic().run()),
    link: button(t.link, 'format-button', () => void askLink(editor)),
  };
  const way = (name: Way) =>
    button(en.editor.improve.ways[name], 'format-button', () => void improve(editor, id, name));
  const ways = { shorter: way('shorter'), clearer: way('clearer') };
  const two = way('split');
  const bar = make(
    'div',
    { className: 'format-bar', role: 'toolbar', ariaLabel: t.label, hidden: true },
    ...Object.values(marks),
    ...(ai && mode === 'document' ? [...Object.values(ways), two] : []),
  );
  // Without this, a click takes the selection away before the button acts.
  bar.addEventListener('mousedown', (event) => event.preventDefault());
  document.querySelector('main')?.append(bar);

  const show = () => {
    const { state, view } = editor;
    const { $from, $to, empty, from, to } = state.selection;
    const canFormat =
      editor.isEditable &&
      !empty &&
      $from.parent.isTextblock &&
      $to.parent.isTextblock &&
      $from.parent.type.name !== 'itemTitle' &&
      state.doc.textBetween(from, to).trim() !== '';
    bar.hidden = !canFormat || !(view.hasFocus() || bar.contains(document.activeElement));
    if (bar.hidden) return;
    // Several lines would become one, so the AI changes only one at a time.
    for (const control of Object.values(ways)) control.hidden = !$from.sameParent($to);
    two.hidden = selectedItem(state)?.node.type.name !== 'scopeItem';
    for (const [name, control] of Object.entries(marks)) {
      control.ariaPressed = String(editor.isActive(name));
    }
    const start = view.coordsAtPos(from);
    const end = view.coordsAtPos(to);
    // Below the text, because phones show their own menu above it.
    const left = Math.min(start.left, document.documentElement.clientWidth - bar.offsetWidth - 12);
    bar.style.left = `${Math.max(12, left) + window.scrollX}px`;
    bar.style.top = `${end.bottom + 8 + window.scrollY}px`;
  };
  editor.on('selectionUpdate', show);
  editor.on('update', show);
  editor.on('focus', show);
  editor.on('blur', () => setTimeout(show));
  window.addEventListener('resize', show);
}

/** Ctrl+K or Cmd+K, as in most editors. */
export const linkKey = (editor: Editor, event: KeyboardEvent) => {
  if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return false;
  if (editor.state.selection.empty && !editor.isActive('link')) return false;
  event.preventDefault();
  void askLink(editor);
  return true;
};
