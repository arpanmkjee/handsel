import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import type { NodeView, ViewMutationRecord } from '@tiptap/pm/view';
import { totalOf } from '../../documents/scope';
import { en } from '../../i18n/en';
import type { DocJson } from '../schema';
import { button, check, make } from './dom';
import { insertItem } from './keys';
import type { Money } from './money';

const t = en.editor.scope;

/** The scope part, with its total and a button for the next item. */
export class ScopeView implements NodeView {
  readonly dom: HTMLElement;
  readonly contentDOM = make('div');
  private readonly total = make('strong');
  private readonly effort: ReturnType<typeof check>;

  constructor(
    private node: Node,
    editor: Editor,
    getPos: () => number | undefined,
    private readonly money: Money,
  ) {
    const add = button(t.add, 'button button-quiet', () => {
      const position = getPos();
      if (position !== undefined) insertItem(editor, position + this.node.nodeSize - 1);
    });
    this.effort = check(t.showEffort, (showsEffort) => {
      const position = getPos();
      if (position === undefined) return;
      const { tr } = editor.state;
      editor.view.dispatch(tr.setNodeAttribute(position, 'showsEffort', showsEffort));
    });
    const end = make(
      'div',
      { className: 'scope-end', contentEditable: 'false' },
      make('p', { className: 'scope-total' }, make('span', { textContent: t.total }), this.total),
      add,
      this.effort.label,
    );
    this.dom = make('div', { className: 'scope' }, this.contentDOM, end);
    this.show();
  }

  private show() {
    this.effort.input.checked = this.node.attrs.showsEffort;
    this.total.textContent = this.money.format(totalOf(this.node.toJSON() as DocJson));
  }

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
