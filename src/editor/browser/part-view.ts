import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import type { NodeView, ViewMutationRecord } from '@tiptap/pm/view';
import { en } from '../../i18n/en';
import { button, check, make } from './dom';
import type { ViewProps } from './entry-view';
import { insertItem } from './keys';

const t = en.editor;

/** A part with lines, and a button for the next line. */
export class PartView implements NodeView {
  readonly dom: HTMLElement;
  readonly contentDOM = make('div');
  protected readonly end: HTMLElement;
  protected node: Node;
  protected readonly editor: Editor;
  protected readonly getPos: () => number | undefined;

  constructor({ node, editor, getPos }: ViewProps, addLabel: string, note = '') {
    this.node = node;
    this.editor = editor;
    this.getPos = getPos;
    const add = button(addLabel, 'button button-quiet', () => {
      const position = getPos();
      if (position !== undefined) insertItem(editor, position + this.node.nodeSize - 1);
    });
    this.end = make('div', { className: 'scope-end', contentEditable: 'false' }, add);
    if (note) this.end.append(make('p', { className: 'soft', textContent: note }));
    this.dom = make(
      'div',
      { className: `scope part-${node.type.name}` },
      this.contentDOM,
      this.end,
    );
  }

  protected show() {}

  update(node: Node) {
    if (node.type !== this.node.type) return false;
    this.node = node;
    this.show();
    return true;
  }

  stopEvent(event: Event) {
    return !this.contentDOM.contains(event.target as globalThis.Node);
  }

  ignoreMutation(mutation: ViewMutationRecord) {
    return mutation.type !== 'selection' && !this.contentDOM.contains(mutation.target);
  }
}

/** The scope, with its total and the switch for the notes about effort. */
export class ScopeView extends PartView {
  private readonly total = make('strong');
  private readonly effort = check(t.scope.showEffort, (showsEffort) => {
    const position = this.getPos();
    if (position === undefined) return;
    const { tr } = this.editor.state;
    this.editor.view.dispatch(tr.setNodeAttribute(position, 'showsEffort', showsEffort));
  });
  private readonly format: (price: number) => string;

  constructor(props: ViewProps) {
    super(props, t.scope.add);
    this.format = props.money.format;
    const total = make('span', { textContent: t.scope.total });
    this.end.prepend(make('p', { className: 'scope-total' }, total, this.total));
    this.end.append(this.effort.label);
    this.show();
  }

  protected show() {
    this.effort.input.checked = this.node.attrs.showsEffort;
    let sum = 0;
    this.node.forEach(({ attrs }) => {
      sum += attrs.price ?? 0;
    });
    const total = this.format(sum);
    if (this.total.textContent !== total) this.total.textContent = total;
  }
}
