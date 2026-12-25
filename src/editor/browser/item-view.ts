import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import type { NodeView, ViewMutationRecord } from '@tiptap/pm/view';
import { en } from '../../i18n/en';
import { isDate } from '../../lib/dates';
import { parsePrice, priceText } from '../../lib/money';
import type { ItemAttrs } from '../schema';
import { make } from './dom';
import { valueWriter } from './lines';
import type { Money } from './money';

const t = en.editor.scope;

/**
 * One scope item on the page. The editor owns the title and the details.
 * The price and the date are normal fields beside them.
 */
export class ItemView implements NodeView {
  readonly dom: HTMLElement;
  readonly contentDOM: HTMLElement;
  private readonly fields: HTMLElement;
  private readonly date: HTMLInputElement;
  private readonly noDate = make('span', { textContent: t.noDate, className: 'soft' });
  private readonly price: HTMLInputElement;
  private readonly included = make('strong', { textContent: t.included });
  private readonly error: HTMLElement;

  constructor(
    private node: Node,
    private readonly editor: Editor,
    private readonly getPos: () => number | undefined,
    private readonly money: Money,
  ) {
    const errorId = `error-${crypto.randomUUID()}`;
    this.contentDOM = make('div', { className: 'item-text' });
    this.date = make('input', { type: 'date', className: 'item-field', ariaLabel: t.date });
    this.price = make('input', {
      type: 'text',
      inputMode: 'decimal',
      autocomplete: 'off',
      className: 'item-field item-price',
      ariaLabel: `${t.price} (${money.currency})`,
      placeholder: t.addPrice,
      attrs: { 'aria-describedby': errorId },
    });
    this.error = make('p', { id: errorId, className: 'error item-error', role: 'alert' });
    this.fields = make(
      'div',
      { className: 'item-fields', contentEditable: 'false' },
      this.date,
      this.noDate,
      this.price,
      this.included,
      this.error,
    );
    this.dom = make('section', { className: 'item' }, this.handle(), this.contentDOM, this.fields);
    this.connectDate();
    this.connectPrice();
    // The side area follows the line in which somebody works.
    this.fields.addEventListener('focusin', () => this.select());
    this.show();
  }

  private get attrs() {
    return this.node.attrs as ItemAttrs;
  }

  private select() {
    const position = this.getPos();
    if (position === undefined) return;
    const { state, view } = this.editor;
    const { from } = state.selection;
    if (from > position && from < position + this.node.nodeSize) return;
    view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(position + 2))));
  }

  private connectDate() {
    const writer = valueWriter(this.editor, 'dueOn');
    this.date.addEventListener('focus', () => writer.start(this.attrs.id));
    this.date.addEventListener('input', () => {
      const { value } = this.date;
      if (!value || isDate(value)) writer.write(value || null);
    });
    this.date.addEventListener('blur', () => writer.end());
  }

  private connectPrice() {
    const { currency } = this.money;
    const writer = valueWriter(this.editor, 'price');
    let before: number | null = null;
    this.price.addEventListener('focus', () => {
      writer.start(this.attrs.id);
      before = this.attrs.price;
      if (this.isWrong) return;
      this.price.value = before === null ? '' : priceText(before, currency);
      this.price.select();
    });
    this.price.addEventListener('input', () => {
      const text = this.price.value.trim();
      const amount = parsePrice(text, currency);
      this.showError(false);
      // A text that is not a price never replaces the price.
      writer.write(text ? (amount ?? before) : null);
    });
    const leave = () => {
      const text = this.price.value.trim();
      this.showError(text !== '' && parsePrice(text, currency) === null);
      writer.end();
      this.show();
    };
    this.price.addEventListener('blur', leave);
    this.price.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') leave();
    });
  }

  private get isWrong() {
    return this.price.ariaInvalid === 'true';
  }

  private showError(isWrong: boolean) {
    this.price.ariaInvalid = String(isWrong);
    this.error.textContent = isWrong ? t.wrongPrice(this.money.hasDecimals) : '';
  }

  private handle() {
    const handle = make('span', {
      className: 'item-handle',
      contentEditable: 'false',
      draggable: true,
      title: t.move,
      ariaHidden: 'true',
      textContent: '⠿',
    });
    handle.addEventListener('dragstart', (event) => {
      const position = this.getPos();
      if (position === undefined || !event.dataTransfer) return;
      const { view, state } = this.editor;
      const selection = NodeSelection.create(state.doc, position);
      view.dispatch(state.tr.setSelection(selection));
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', this.node.textContent);
      event.dataTransfer.setDragImage(this.dom, 0, 0);
      view.dragging = { slice: selection.content(), move: true };
    });
    handle.addEventListener('dragend', () => {
      this.editor.view.dragging = null;
    });
    return handle;
  }

  private show() {
    const { id, price, isIncluded, dueOn, isUndated } = this.attrs;
    this.dom.dataset.line = id;
    this.date.hidden = isUndated;
    this.noDate.hidden = !isUndated;
    this.price.hidden = isIncluded;
    this.included.hidden = !isIncluded;
    if (isIncluded) this.showError(false);
    if (this.date.value !== (dueOn ?? '') && document.activeElement !== this.date) {
      this.date.value = dueOn ?? '';
    }
    this.date.classList.toggle('is-missing', !dueOn);
    this.price.classList.toggle('is-missing', price === null);
    if (document.activeElement !== this.price && !this.isWrong) {
      this.price.value = price === null ? '' : this.money.format(price);
    }
  }

  update(node: Node) {
    if (node.type !== this.node.type) return false;
    // Another price from outside, such as from undo, is newer than a wrong text in the field.
    if (this.isWrong && node.attrs.price !== this.attrs.price) this.showError(false);
    this.node = node;
    this.show();
    return true;
  }

  stopEvent(event: Event) {
    // Somebody can also drop an item on the fields of another item.
    if (event.type === 'drop' || event.type === 'dragover' || event.type === 'dragenter')
      return false;
    return !this.contentDOM.contains(event.target as globalThis.Node);
  }

  ignoreMutation(mutation: ViewMutationRecord) {
    return mutation.type !== 'selection' && !this.contentDOM.contains(mutation.target);
  }
}
