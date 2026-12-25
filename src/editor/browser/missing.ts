import type { Editor } from '@tiptap/core';
import { type Missing, missingIn } from '../../documents/missing';
import { en } from '../../i18n/en';
import type { DocJson } from '../schema';
import { byId } from './dom';
import { findLine, findScope, selectedItem } from './lines';

const FIELD = { price: '.item-price', date: 'input[type="date"]' };

/** The button that goes to each empty price or date. */
export function addMissing(editor: Editor, template: string) {
  const control = byId<HTMLButtonElement>('missing');
  let missing: Missing[] = [];

  const goTo = ({ kind, lineId }: Missing) => {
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
    missing = missingIn(editor.getJSON() as DocJson, template);
    control.textContent = missing.length ? en.editor.missing(missing.length) : en.editor.ready;
    control.disabled = missing.length === 0;
  };
  control.addEventListener('click', () => step(1));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'F8') return;
    event.preventDefault();
    step(event.shiftKey ? -1 : 1);
  });
  editor.on('update', show);
  show();
}
