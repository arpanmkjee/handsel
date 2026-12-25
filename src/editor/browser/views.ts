import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import type { NodeView } from '@tiptap/pm/view';
import { en } from '../../i18n/en';
import { extensions } from '../schema';
import type { ViewProps } from './entry-view';
import { ItemView, OptionView, QuestionView, TaskView } from './item-view';
import type { Money } from './money';
import { PartView, ScopeView } from './part-view';

const t = en.editor;

const VIEWS: Record<string, (props: ViewProps) => NodeView> = {
  scope: (props) => new ScopeView(props),
  scopeItem: (props) => new ItemView(props),
  questions: (props) => new PartView(props, t.questions.add),
  question: (props) => new QuestionView(props),
  options: (props) => new PartView(props, t.options.add, t.options.note),
  option: (props) => new OptionView(props),
  checklist: (props) => new PartView(props, t.checklist.add, t.checklist.note),
  task: (props) => new TaskView(props),
};

interface FromTiptap {
  node: unknown;
  editor: Editor;
  getPos: () => number | undefined;
}

/** The rules of a document, together with how each part looks in the editor. */
export const extensionsWith = (money: Money) =>
  extensions.map((extension) => {
    const view = VIEWS[extension.name];
    if (!view) return extension;
    return extension.extend({
      addNodeView:
        () =>
        ({ node, editor, getPos }: FromTiptap) =>
          view({ node: node as Node, editor, getPos, money }),
    } as object);
  });
