import type { Editor } from '@tiptap/core';
import type { EditorData } from '../../documents/document';
import { type Missing, missingIn } from '../../documents/missing';
import { en } from '../../i18n/en';
import type { DocJson } from '../schema';
import type { Comments } from './comments';
import { byId } from './dom';
import { whenIdle } from './idle';
import { findLine, selectedIds } from './lines';

const FIELD = { price: '.item-price', date: 'input[type="date"]', choices: '.item-choices' };

/** The main button. It goes to each missing thing, and then it sends. */
export function addMissing(
  editor: Editor,
  { mode, address, action, sentNumber, isSent }: EditorData,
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
      const empty = [...document.querySelectorAll('.scope')].find(
        (part) => !part.querySelector('.item'),
      );
      (empty?.querySelector<HTMLElement>('.scope-end button') ?? byId('insert')).focus();
      return;
    }
    if (kind === 'title' || kind === 'check') {
      const line = findLine(editor.state, lineId);
      if (line)
        editor
          .chain()
          .setTextSelection(line.position + (line.node.isTextblock ? 1 : 2))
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
    const ids: (string | null)[] = selectedIds(editor.state);
    const kind = focused?.matches(FIELD.price)
      ? 'price'
      : focused?.matches(FIELD.date)
        ? 'date'
        : focused?.matches(FIELD.choices)
          ? 'choices'
          : 'text';
    return missing.findIndex(
      (one) =>
        ids.includes(one.lineId) &&
        (one.kind === kind || (kind === 'text' && (one.kind === 'title' || one.kind === 'check'))),
    );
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
      : mode === 'sample'
        ? en.editor.view
        : isUnchanged
          ? en.editor.share(sentNumber)
          : en.editor.send(sentNumber + 1);
  };
  control.addEventListener('click', () => {
    show();
    if (missing.length) step(1);
    else if (mode === 'sample') byId('view').click();
    else leaveTo(`${address}/${isUnchanged ? 'share' : 'send'}`);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'F8') return;
    event.preventDefault();
    show();
    step(event.shiftKey ? -1 : 1);
  });
  const changed = () => {
    isUnchanged = false;
    show();
  };
  // Reading the complete document takes time, so the letters come first.
  const showSoon = whenIdle(show);
  editor.on('update', () => {
    isUnchanged = false;
    showSoon();
  });
  byId('title').addEventListener('input', changed);
  comments.onChange(show);
  show();
}
