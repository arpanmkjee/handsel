import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import type { NodeView, ViewMutationRecord } from '@tiptap/pm/view';
import { en } from '../../i18n/en';
import { isDate } from '../../lib/dates';
import { parsePrice, priceText } from '../../lib/money';
import { make } from './dom';
import { type LineAttrs, setItem, valueWriter } from './lines';
import type { Money } from './money';

const t = en.editor.scope;

export interface ViewProps {
  node: Node;
  editor: Editor;
  getPos: () => number | undefined;
  money: Money;
}

/**
 * One line with a title, details and values. The editor owns the title and the
 * details. The values are normal fields beside them.
 */
export abstract class EntryView implements NodeView {
  readonly dom: HTMLElement;
  readonly contentDOM = make('div', { className: 'item-text' });
  protected readonly fields = make('div', { className: 'item-fields', contentEditable: 'false' });
  protected node: Node;
  protected readonly editor: Editor;
  protected readonly money: Money;
  private readonly getPos: () => number | undefined;

  constructor({ node, editor, getPos, money }: ViewProps) {
    this.node = node;
    this.editor = editor;
    this.getPos = getPos;
    this.money = money;
    this.dom = make('section', { className: 'item' }, this.handle(), this.contentDOM, this.fields);
    // The side area follows the line in which somebody works.
    this.fields.addEventListener('focusin', () => this.select());
  }

  protected abstract show(): void;

  protected get attrs() {
    return this.node.attrs as LineAttrs;
  }

  private select() {
    const position = this.getPos();
    if (position === undefined) return;
    const { state, view } = this.editor;
    const { from } = state.selection;
    if (from > position && from < position + this.node.nodeSize) return;
    view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(position + 2))));
  }

  /** A field that writes while somebody types, and that undo takes back in one step. */
  protected connect<Name extends keyof LineAttrs>(
    input: HTMLInputElement | HTMLTextAreaElement,
    name: Name,
    read: (text: string) => LineAttrs[Name] | undefined,
  ) {
    const writer = valueWriter(this.editor, name);
    input.addEventListener('focus', () => writer.start(this.attrs.id));
    input.addEventListener('input', () => {
      const value = read(input.value);
      if (value !== undefined) writer.write(value);
    });
    input.addEventListener('blur', () => writer.end());
  }

  /** A list writes once for each choice, and each choice is one undo step. */
  protected connectList<Name extends keyof LineAttrs>(
    list: HTMLSelectElement,
    name: Name,
    read: (text: string) => LineAttrs[Name] | undefined,
  ) {
    list.addEventListener('change', () => {
      const value = read(list.value);
      if (value !== undefined) setItem(this.editor, this.attrs.id, { [name]: value });
    });
  }

  protected dateField(name: 'dueOn' | 'checkedOn', label: string) {
    const input = make('input', { type: 'date', className: 'item-field', ariaLabel: label });
    this.connect(input, name, (text) => (!text ? null : isDate(text) ? text : undefined));
    return input;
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

  update(node: Node) {
    if (node.type !== this.node.type) return false;
    this.beforeUpdate(node.attrs as LineAttrs);
    this.node = node;
    this.show();
    return true;
  }

  protected beforeUpdate(_next: LineAttrs) {}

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

/** Sets a value that came from outside, but never below the hands of somebody. */
export function setField(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  if (input.value !== value && document.activeElement !== input) input.value = value;
}

/** A price as text. It keeps a wrong text in the field and never saves it. */
export class PriceField {
  readonly input: HTMLInputElement;
  readonly error: HTMLElement;

  constructor(
    editor: Editor,
    private readonly money: Money,
    private readonly attrs: () => LineAttrs,
    label: string,
    placeholder: string,
    /** What else changes together with the price. */
    onWrite: (price: number | null) => void = () => {},
  ) {
    const id = `error-${crypto.randomUUID()}`;
    this.input = make('input', {
      type: 'text',
      inputMode: 'decimal',
      autocomplete: 'off',
      className: 'item-field item-price',
      ariaLabel: `${label} (${money.currency})`,
      placeholder,
      attrs: { 'aria-describedby': id },
    });
    this.error = make('p', { id, className: 'error item-error', role: 'alert' });

    const { currency } = money;
    const writer = valueWriter(editor, 'price');
    let before: number | null = null;
    this.input.addEventListener('focus', () => {
      writer.start(attrs().id);
      before = attrs().price;
      if (this.isWrong) return;
      this.input.value = before === null ? '' : priceText(before, currency);
      this.input.select();
    });
    this.input.addEventListener('input', () => {
      const text = this.input.value.trim();
      const amount = parsePrice(text, currency);
      this.showError(false);
      // A text that is not a price never replaces the price.
      const price = text ? (amount ?? before) : null;
      writer.write(price);
      onWrite(price);
    });
    const leave = () => {
      const text = this.input.value.trim();
      this.showError(text !== '' && parsePrice(text, currency) === null);
      writer.end();
      this.show();
    };
    this.input.addEventListener('blur', leave);
    this.input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') leave();
    });
  }

  private get isWrong() {
    return this.input.ariaInvalid === 'true';
  }

  private showError(isWrong: boolean) {
    this.input.ariaInvalid = String(isWrong);
    this.error.textContent = isWrong ? t.wrongPrice(this.money.hasDecimals) : '';
  }

  /** Another price from outside, such as from undo, is newer than a wrong text in the field. */
  beforeUpdate({ price, isIncluded }: LineAttrs) {
    if (this.isWrong && (price !== this.attrs().price || isIncluded)) this.showError(false);
  }

  show() {
    const { price } = this.attrs();
    this.input.classList.toggle('is-missing', price === null);
    if (document.activeElement !== this.input && !this.isWrong) {
      this.input.value = price === null ? '' : this.money.format(price);
    }
  }
}
