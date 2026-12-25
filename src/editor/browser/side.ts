import type { Editor } from '@tiptap/core';
import type { Node as TextNode } from '@tiptap/pm/model';
import type { EditorState } from '@tiptap/pm/state';
import type { EditorData } from '../../documents/document';
import { en } from '../../i18n/en';
import { isDate } from '../../lib/dates';
import { isSafeLink, MAX_ALT, MAX_INSTRUCTION } from '../schema';
import type { Comments } from './comments';
import { button, byId, check, make } from './dom';
import { confirmLine } from './draft';
import {
  findLine,
  findScope,
  type LineAttrs,
  selectedIds,
  selectedItem,
  selectedNode,
  setItem,
  valueWriter,
} from './lines';
import { moveLine } from './move';
import type { Proofs } from './proofs';
import { keepSelected } from './saved';

const t = en.editor.side;

interface ValueField {
  /** The line that has this value. */
  type: string;
  name: keyof LineAttrs;
  label: string;
  rows?: number;
  max?: number;
  kind?: 'date' | 'link';
}

/** The values that are not on the page itself, for each kind of line. */
const VALUES: ValueField[] = [
  { type: 'scopeItem', name: 'effort', label: t.effort, max: 200 },
  { type: 'scopeItem', name: 'assumptions', label: t.assumptions, rows: 3, max: 2000 },
  { type: 'image', name: 'alt', label: en.editor.image.alt, rows: 2, max: MAX_ALT },
  { type: 'option', name: 'effort', label: en.editor.options.effort, max: 200 },
  { type: 'option', name: 'account', label: en.editor.options.account, max: 200 },
  { type: 'option', name: 'limits', label: en.editor.options.limits, rows: 3, max: 2000 },
  { type: 'option', name: 'link', label: en.editor.options.link, max: 2000, kind: 'link' },
  { type: 'option', name: 'checkedOn', label: en.editor.options.checkedOn, kind: 'date' },
];

interface Parts {
  data: EditorData;
  comments: Comments;
  proofs: Proofs;
  draft: HTMLElement;
}

/** The heading that has the cursor, on the page itself. */
function selectedHeading(editor: Editor): TextNode | null {
  const { $from } = editor.state.selection;
  const node = $from.depth === 1 ? $from.parent : null;
  return node?.type.name === 'heading' && node.attrs.level === 2 ? node : null;
}

/** The narrow area beside the page. It shows only what belongs to the selected line. */
export function addSide(editor: Editor, { data, comments, proofs, draft }: Parts) {
  const side = byId('side');
  let itemId = '';

  const valueField = ({ type, name, label, rows = 1, max, kind }: ValueField) => {
    const error = make('p', { className: 'error', role: 'alert' });
    const input = kind
      ? make('input', { type: kind === 'date' ? 'date' : 'url', className: 'input' })
      : make('textarea', { className: 'input', rows });
    if (max) input.maxLength = max;
    const writer = valueWriter(editor, name);
    const isRight = (text: string) =>
      !kind ||
      !text ||
      (kind === 'date' ? isDate(text) : /^https?:/i.test(text) && isSafeLink(text));
    input.addEventListener('focus', () => writer.start(itemId));
    input.addEventListener('input', () => {
      error.textContent = '';
      const text = kind ? input.value.trim() : input.value;
      if (isRight(text)) writer.write((kind === 'date' ? text || null : text) as never);
    });
    input.addEventListener('blur', () => {
      if (kind === 'link' && !isRight(input.value.trim())) {
        error.textContent = en.editor.options.wrongLink;
      }
      writer.end();
    });
    return {
      type,
      field: make(
        'div',
        { className: 'field' },
        make('label', {}, make('span', { textContent: label }), input),
        error,
      ),
      show(attrs: LineAttrs) {
        const value = String(attrs[name] ?? '');
        if (document.activeElement === input || input.value === value) return;
        input.value = value;
        error.textContent = '';
      },
    };
  };

  const heading = make('h2');
  const included = check(t.included, (isIncluded) =>
    setItem(editor, itemId, { isIncluded, price: null }),
  );
  const undated = check(t.undated, (isUndated) =>
    setItem(editor, itemId, { isUndated, dueOn: null }),
  );
  const scopeChecks = make('div', {}, included.label, undated.label);
  const values = VALUES.map(valueField);
  const whoSees = make('p', { className: 'soft' });
  const itemPart = make(
    'div',
    { className: 'stack' },
    scopeChecks,
    ...values.map(({ field }) => field),
    whoSees,
  );

  const move = (direction: -1 | 1) => () => {
    moveLine(editor, direction);
  };
  const actions = make(
    'div',
    { className: 'choices' },
    button(t.up, 'button button-quiet', move(-1)),
    button(t.down, 'button button-quiet', move(1)),
    button(t.remove, 'button button-quiet', () => {
      const { state } = editor;
      const { $from } = state.selection;
      const line = selectedItem(state) ??
        selectedNode(state) ?? { node: $from.node(1), position: $from.before(1) };
      const { position: from } = line;
      const size = line.node.nodeSize;
      editor
        .chain()
        .deleteRange({ from, to: from + size })
        .focus()
        .run();
    }),
    ...(data.mode === 'sample'
      ? []
      : [
          button(t.keep, 'button button-quiet', async () => {
            kept.textContent = await keepSelected(editor, data);
          }),
        ]),
  );
  const kept = make('p', { role: 'status', className: 'soft' });

  // What the AI writes below a heading. It belongs to the document, and no customer sees it.
  let headingId = '';
  const instruction = make('textarea', {
    className: 'input',
    rows: 5,
    maxLength: MAX_INSTRUCTION,
  });
  const instructionWriter = valueWriter(editor, 'instruction');
  instruction.addEventListener('focus', () => instructionWriter.start(headingId));
  instruction.addEventListener('input', () => instructionWriter.write(instruction.value));
  instruction.addEventListener('blur', () => instructionWriter.end());
  const instructionPart = make(
    'div',
    { className: 'stack' },
    make(
      'div',
      { className: 'field' },
      make('label', {}, make('span', { textContent: en.editor.draft.instruction }), instruction),
    ),
    make('p', { className: 'soft', textContent: en.editor.draft.instructionText }),
  );

  const checkPart = make('div', { className: 'stack' });
  const sourcePart = make('div', { className: 'stack' });
  const said = make('div', { className: 'stack' });
  const panel = make(
    'div',
    { className: 'stack' },
    heading,
    checkPart,
    sourcePart,
    said,
    itemPart,
    instructionPart,
    actions,
    kept,
  );
  const open = make('div', { className: 'stack' });
  const hint = make('div', { className: 'stack' }, open, draft);
  side.append(hint, panel);

  /** Without a selected line, all comments that wait for a reply are here. */
  const showOpen = () => {
    const waiting = comments.open();
    open.replaceChildren(
      ...(waiting.length ? [make('h2', { textContent: en.editor.comments.open })] : []),
      ...waiting.map((comment) => {
        if (!findLine(editor.state, comment.lineId)) {
          const gone = `${en.editor.comments.gone} “${comment.lineText}”`;
          return comments.show(comment, [make('p', { className: 'soft', textContent: gone })]);
        }
        const go = button(en.editor.comments.go, 'button button-quiet', () => goTo(comment.lineId));
        const text = make('blockquote', { textContent: comment.body });
        return make('section', { className: 'side-comment stack' }, text, go);
      }),
    );
  };
  const goTo = (lineId: string) => {
    const line = findLine(editor.state, lineId);
    if (line) {
      editor
        .chain()
        .setTextSelection(line.position + 1)
        .focus()
        .scrollIntoView()
        .run();
      return;
    }
    // The line is gone, so its comment is in the list of all open comments.
    showStart();
    side.classList.add('is-open');
    side.querySelector<HTMLElement>('textarea')?.focus();
  };
  let shownComments = '';
  /** Builds the comments again only for another line, so that a half-written reply stays. */
  const showSaid = (ids: string[]) => {
    const about = comments.about(ids);
    const key = about.map(({ id, result }) => `${id}:${result}`).join();
    if (key === shownComments) return about.length > 0;
    shownComments = key;
    said.replaceChildren(...about.map((comment) => comments.show(comment)));
    return about.length > 0;
  };

  const st = en.editor.source;
  /** Shows what proves the line, and asks for a look at a line that the AI is not sure about. */
  const showProof = (ids: string[], isEntry: boolean) => {
    const unchecked = ids.find((id) => findLine(editor.state, id)?.node.attrs.needsCheck);
    checkPart.replaceChildren(
      ...(unchecked
        ? [
            make('p', {}, make('strong', { textContent: st.check })),
            make('p', { textContent: st.checkText }),
            button(st.right, 'button', () => {
              confirmLine(editor, unchecked);
              editor.commands.focus();
            }),
          ]
        : []),
    );
    const words = proofs.of(ids);
    const hasNone = words.length === 0 && isEntry && proofs.hasSources();
    sourcePart.replaceChildren(
      ...(words.length || hasNone ? [make('h3', { textContent: st.title })] : []),
      ...words.map((quote) => make('blockquote', { textContent: quote })),
      ...(hasNone ? [make('p', { className: 'soft', textContent: st.none })] : []),
    );
    return unchecked !== undefined || words.length > 0;
  };

  let hasStarted = false;
  const showStart = () => {
    hasStarted = false;
    show();
  };
  let shownState: EditorState | null = null;
  const show = () => {
    shownState = editor.state;
    const single = selectedNode(editor.state);
    const image = single?.node.type.name === 'image' ? single : null;
    const item = selectedItem(editor.state) ?? image;
    const hasLine = hasStarted && (single !== null || editor.state.selection.$from.depth > 0);
    hint.hidden = hasLine;
    panel.hidden = !hasLine;
    itemPart.hidden = !item;
    const ids = hasLine ? selectedIds(editor.state) : [];
    const hasComments = showSaid(ids);
    const type = item?.node.type.name ?? '';
    const hasProof = showProof(ids, type === 'scopeItem');
    const section = hasLine && !item ? selectedHeading(editor) : null;
    instructionPart.hidden = !section;
    side.classList.toggle('is-open', hasLine && (item !== null || hasComments || hasProof));
    if (section) {
      headingId = section.attrs.id;
      if (document.activeElement !== instruction && instruction.value !== section.attrs.instruction)
        instruction.value = section.attrs.instruction;
    }
    if (!item) {
      heading.textContent = section ? section.textContent || t.section : t.line;
      return;
    }
    const attrs = item.node.attrs as LineAttrs;
    itemId = attrs.id;
    heading.textContent =
      (image ? '' : item.node.child(0).textContent) || t.newLine[type] || t.newItem;
    scopeChecks.hidden = type !== 'scopeItem';
    included.input.checked = attrs.isIncluded;
    undated.input.checked = attrs.isUndated;
    whoSees.hidden = type !== 'scopeItem' && !image;
    const isOpen = findScope(editor.state)?.node.attrs.showsEffort;
    const seenBy = image ? en.editor.image.altText : isOpen ? t.open : t.private;
    // The same words again would cost a new layout for each letter.
    if (whoSees.textContent !== seenBy) whoSees.textContent = seenBy;
    for (const value of values) {
      value.field.hidden = value.type !== type;
      if (value.type === type) value.show(attrs);
    }
  };
  let shownId = '';
  /** On a phone, the side area covers the end of the screen. */
  const uncoverItem = () => {
    const openId = side.classList.contains('is-open') ? itemId : '';
    if (shownId === openId) return;
    shownId = openId;
    side.scrollTop = 0;
    // After the tap has ended, so that it still reaches the field below the finger.
    setTimeout(() => {
      document.querySelector('.item.is-selected')?.scrollIntoView({ block: 'nearest' });
    }, 100);
  };
  const start = () => {
    hasStarted = true;
    show();
    uncoverItem();
  };
  editor.on('focus', start);
  editor.on('selectionUpdate', start);
  editor.on('update', () => {
    // A letter also moves the cursor, so this text is often shown already.
    if (editor.state !== shownState) show();
  });
  comments.onChange(() => {
    showOpen();
    show();
  });
  showOpen();
  show();
  /** Opens the place for a call, also while a line is selected. */
  const showDraft = () => {
    showStart();
    side.classList.add('is-open');
    draft.scrollIntoView({ block: 'nearest' });
    draft.querySelector<HTMLElement>('textarea')?.focus();
  };
  return { goTo, showDraft, refresh: show };
}
