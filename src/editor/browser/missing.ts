import type { Editor } from '@tiptap/core';
import type { EditorData } from '../../documents/document';
import { type Missing, missingIn } from '../../documents/missing';
import { en } from '../../i18n/en';
import type { DocJson } from '../schema';
import type { Comments } from './comments';
import { byId } from './dom';
import { findLine, findScope, selectedItem } from './lines';

const FIELD = { price: '.item-price', date: 'input[type="date"]' };

/** The main button. It goes to each missing thing, and then it sends. */
export function addMissing(
  editor: Editor,
  { id, action, sentNumber, isSent }: EditorData,
  comments: Comments,
  side: { goTo(lineId: string): void },
  leaveTo: (path: string) => void,
) {
  const control = byId<HTMLButtonElement>('missing');
  let missing: Missing[] = [];
  let isUnchanged = isSent;

  const goTo = ({ kind, lineId }: Missing) => {
    if (kind === 'comment' && lineId) return side.goTo(lineId);
    if (kind === 'no-items' || !lineId) {
      const scope = findScope(editor.state);
      const add = document.querySelector<HTMLElement>('.scope-end button');
      if (scope && add) add.focus();
      else byId('insert').focus();
      return;
    }
    if (kind === 'title') {
      const line = findLine(editor.state, lineId);
      if (line)
        editor
          .chain()
          .setTextSelection(line.position + 2)
          .focus()
          .scrollIntoView()
          .run();
      return;
    }
    if (kind === 'comment') return;
    const field = document.querySelector<HTMLElement>(`[data-line="${lineId}"] ${FIELD[kind]}`);
    field?.focus();
    field?.scrollIntoView({ block: 'center' });
  };

  /** Where the person is now in the list of missing things, or -1. */
  const current = () => {
    const focused = document.activeElement;
    const lineId = selectedItem(editor.state)?.node.attrs.id;
    const kind = focused?.matches(FIELD.price)
      ? 'price'
      : focused?.matches(FIELD.date)
        ? 'date'
        : 'title';
    return missing.findIndex((one) => one.lineId === lineId && one.kind === kind);
  };
  const step = (direction: -1 | 1) => {
    const from = current();
    const start = from < 0 && direction < 0 ? 0 : from;
    const next = missing[(start + direction + missing.length) % missing.length];
    if (next) goTo(next);
  };

  const show = () => {
    missing = missingIn(editor.getJSON() as DocJson, action);
    for (const { wantsChange, lineId } of comments.open()) {
      if (wantsChange) missing.push({ kind: 'comment', lineId });
    }
    if (isUnchanged) {
      for (const { lineId } of comments.promised()) missing.push({ kind: 'comment', lineId });
    }
    control.textContent = missing.length
      ? en.editor.missing(missing.length)
      : isUnchanged
        ? en.editor.share(sentNumber)
        : en.editor.send(sentNumber + 1);
  };
  control.addEventListener('click', () => {
    if (missing.length) step(1);
    else leaveTo(`/documents/${id}/${isUnchanged ? 'share' : 'send'}`);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'F8') return;
    event.preventDefault();
    step(event.shiftKey ? -1 : 1);
  });
  const changed = () => {
    isUnchanged = false;
    show();
  };
  editor.on('update', changed);
  byId('title').addEventListener('input', changed);
  comments.onChange(show);
  show();
}
