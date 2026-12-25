import { type Editor, Extension } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { Suggestion, type SuggestionProps } from '@tiptap/suggestion';
import { en } from '../../i18n/en';
import { videoIn } from '../../lib/video';
import type { DocJson } from '../schema';
import { ask } from './ask';
import { make } from './dom';
import { chooseImage } from './image';
import { insertItem } from './keys';
import { findScope, selectedItem } from './lines';

export interface Insert {
  id: string;
  label: string;
  /** Other words that find it. */
  words: string[];
  isPossible(editor: Editor): boolean;
  run(editor: Editor): void;
}

const t = en.editor;
const isOutsideScope = (editor: Editor) => !selectedItem(editor.state);

async function addVideo(editor: Editor) {
  const url = await ask({
    title: t.video.title,
    label: t.video.text,
    save: t.video.save,
    wrong: t.video.wrong,
    read: (text) => (videoIn(text) ? text : null),
  });
  const chain = editor.chain().focus();
  if (url) chain.insertContent({ type: 'video', attrs: { url } });
  chain.run();
}

const PART_WORDS = {
  questions: ['answers', 'form'],
  options: ['hosting', 'choice'],
  checklist: ['tasks', 'start'],
};

/** A new part has one empty line, and the cursor is in it. */
function insertPart(editor: Editor, part: keyof typeof PART_WORDS) {
  const known = new Set<Node>();
  editor.state.doc.forEach((node) => {
    known.add(node);
  });
  editor.chain().focus().insertContent({ type: part }).run();
  editor.state.doc.forEach((node, position) => {
    if (node.type.name === part && !known.has(node)) insertItem(editor, position + 1);
  });
}

/** Everything that "/" can add. "projectScope" gives the items that the project has. */
export const insertsWith = (projectScope: () => DocJson, canSave: boolean): Insert[] => [
  {
    id: 'item',
    label: t.insert.item,
    words: ['scope', 'price'],
    isPossible: (editor) => selectedItem(editor.state) !== null,
    run(editor) {
      const item = selectedItem(editor.state);
      if (item) insertItem(editor, item.position + item.node.nodeSize);
    },
  },
  {
    id: 'heading',
    label: t.insert.heading,
    words: ['title'],
    isPossible: isOutsideScope,
    run: (editor) => editor.chain().focus().setNode('heading', { level: 2 }).run(),
  },
  {
    id: 'list',
    label: t.insert.list,
    words: ['bullet', 'points'],
    isPossible: isOutsideScope,
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'scope',
    label: t.insert.scope,
    words: ['price', 'items'],
    isPossible: (editor) => findScope(editor.state) === null,
    run: (editor) => editor.chain().focus().insertContent(projectScope()).run(),
  },
  ...(['questions', 'options', 'checklist'] as const).map((part) => ({
    id: part,
    label: t.insert[part],
    words: PART_WORDS[part],
    isPossible: isOutsideScope,
    run: (editor: Editor) => insertPart(editor, part),
  })),
  {
    id: 'video',
    label: t.insert.video,
    words: ['youtube', 'loom'],
    isPossible: isOutsideScope,
    run: (editor) => void addVideo(editor),
  },
  // The sample saves nothing, so it has no place for a file.
  ...(canSave
    ? [
        {
          id: 'image',
          label: t.insert.image,
          words: ['image', 'photo', 'logo'],
          isPossible: isOutsideScope,
          run: chooseImage,
        },
      ]
    : []),
];

const matches = (insert: Insert, query: string) =>
  [insert.label, ...insert.words].some((word) =>
    word.toLowerCase().startsWith(query.toLowerCase()),
  );

/** The list that opens after "/". The cursor stays in the text. */
function insertList(editor: Editor) {
  const list = make('ul', {
    className: 'insert-list',
    role: 'listbox',
    id: 'insert-list',
    ariaLabel: t.insert.label,
  });
  let current: SuggestionProps<Insert>;
  let active = 0;

  const show = (props: SuggestionProps<Insert>) => {
    current = props;
    active = Math.min(active, Math.max(0, props.items.length - 1));
    list.hidden = props.items.length === 0;
    list.replaceChildren(
      ...props.items.map((insert, index) => {
        const option = make('li', {
          role: 'option',
          id: `insert-${insert.id}`,
          ariaSelected: String(index === active),
          textContent: insert.label,
        });
        option.addEventListener('mousedown', (event) => event.preventDefault());
        option.addEventListener('click', () => current.command(insert));
        return option;
      }),
    );
    const { dom } = editor.view;
    const chosen = props.items[active];
    if (chosen) dom.setAttribute('aria-activedescendant', `insert-${chosen.id}`);
    else dom.removeAttribute('aria-activedescendant');
    const place = props.clientRect?.();
    if (!place) return;
    const isLow =
      place.bottom + list.offsetHeight + 16 > window.innerHeight && place.top > list.offsetHeight;
    const left = Math.min(place.left, document.documentElement.clientWidth - list.offsetWidth - 12);
    list.style.left = `${Math.max(12, left) + window.scrollX}px`;
    list.style.top = `${(isLow ? place.top - list.offsetHeight - 6 : place.bottom + 6) + window.scrollY}px`;
  };

  return {
    onStart(props: SuggestionProps<Insert>) {
      active = 0;
      document.querySelector('main')?.append(list);
      editor.view.dom.setAttribute('aria-controls', list.id);
      show(props);
    },
    onUpdate(props: SuggestionProps<Insert>) {
      active = 0;
      show(props);
    },
    onKeyDown({ event }: { event: KeyboardEvent }) {
      const { items } = current;
      if (items.length === 0) return false;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        active = (active + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
        show(current);
        return true;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        current.command(items[active] as Insert);
        return true;
      }
      return false;
    },
    onExit() {
      list.remove();
      editor.view.dom.removeAttribute('aria-activedescendant');
      editor.view.dom.removeAttribute('aria-controls');
    },
  };
}

export const slashWith = (inserts: () => Insert[]) =>
  Extension.create({
    name: 'slash',
    // Before the keys of the items, so that Enter chooses from the list.
    priority: 300,
    addProseMirrorPlugins() {
      const { editor } = this;
      return [
        Suggestion<Insert, Insert>({
          editor,
          char: '/',
          items: ({ query }) =>
            inserts().filter((insert) => insert.isPossible(editor) && matches(insert, query)),
          command: ({ range, props }) => {
            editor.chain().focus().deleteRange(range).run();
            props.run(editor);
          },
          render: () => insertList(editor),
        }),
      ];
    },
  });
