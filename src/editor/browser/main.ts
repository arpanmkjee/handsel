import { Editor } from '@tiptap/core';
import { undoDepth } from '@tiptap/pm/history';
import type { EditorData } from '../../documents/document';
import { plainText } from '../../documents/text';
import { en } from '../../i18n/en';
import { createSaver, type SaveBody, type SaveResult, type SaveState } from '../save';
import type { DocJson } from '../schema';
import { showChoice } from './choice';
import { createComments } from './comments';
import { copiesOf } from './copies';
import { byId, make } from './dom';
import { draftPanel } from './draft';
import { addFormatBar, linkKey } from './format';
import { ImageFiles } from './image';
import { focusNow, ItemKeys } from './keys';
import { findScope } from './lines';
import { addMissing } from './missing';
import { moneyIn } from './money';
import { MoveKeys } from './move';
import { Paste } from './paste';
import { hintsWith } from './placeholders';
import { createProofs } from './proofs';
import { showSample } from './sample';
import { savedInserts } from './saved';
import { addSide } from './side';
import { insertsWith, slashWith } from './slash';
import { tryPanel } from './try';
import { extensionsWith } from './views';

const t = en.editor;
const start: EditorData = JSON.parse(byId('document').textContent ?? '');
const money = moneyIn(start.currency);
const copies = copiesOf(start.id);
const titleField = byId<HTMLTextAreaElement>('title');
const state = byId('state');
const undo = byId<HTMLButtonElement>('undo');

/** The items of the project, also after somebody removes the scope part from the page. */
let projectScope = () => start.scope;

async function send(body: SaveBody): Promise<SaveResult> {
  if (start.mode === 'sample') return { ...body, revision: body.revision + 1 };
  let response: Response;
  try {
    response = await fetch(`${start.address}/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    if (response.ok) return await response.json();
    if (response.status === 409) return { conflict: await response.json() };
  } catch {
    return 'offline';
  }
  if (response.status === 401) return 'signed-out';
  return response.status === 422 || response.status === 404 ? 'refused' : 'offline';
}

const inserts = insertsWith(() => projectScope(), start.mode !== 'sample');
const comments = createComments(start.comments, start.sentNumber);
const proofs = createProofs(start);

const editor = new Editor({
  element: byId('text'),
  injectCSS: false,
  extensions: [
    ...extensionsWith(money),
    ItemKeys,
    MoveKeys,
    hintsWith(comments, proofs),
    Paste,
    ...(start.mode === 'sample' ? [] : [ImageFiles]),
    slashWith(() => [...inserts, ...savedInserts(start)]),
  ],
  content: start.content,
  editorProps: {
    attributes: { 'aria-label': t.text, role: 'textbox', 'aria-multiline': 'true' },
    handleKeyDown: (_view, event) => linkKey(editor, event),
  },
});

const content = () => editor.getJSON() as DocJson;
const title = () => titleField.value.replace(/\s+/g, ' ').trim();
const myText = () => plainText(title(), content(), money.format);

let isSaved = true;

function showState(next: SaveState) {
  isSaved = next === 'saved';
  // Each letter reports a state, and writing the same words again costs a new layout.
  if (state.textContent !== t.states[next]) state.textContent = t.states[next];
  if (next === 'signed-out') {
    state.append(
      ' ',
      make('a', { href: '/sign-in', target: '_blank', rel: 'opener', textContent: t.signInAgain }),
    );
  }
  if (next !== 'conflict') return;
  editor.setEditable(false);
  titleField.readOnly = true;
  showChoice({
    ...t.conflict,
    mine: myText(),
    onNewer() {
      copies.keep(null);
      location.reload();
    },
  });
}

const saver = createSaver({
  from: start,
  send,
  keep: start.mode === 'sample' ? () => {} : copies.keep,
  onState: showState,
});
const changed = () => saver.changed(content(), title());

editor.on('update', () => {
  const scope = findScope(editor.state);
  if (scope) projectScope = () => scope.node.toJSON() as DocJson;
  undo.disabled = undoDepth(editor.state) === 0;
  changed();
});
undo.addEventListener('click', () => editor.commands.undo());

titleField.addEventListener('input', changed);
titleField.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  editor.commands.focus('start');
});

byId('insert').addEventListener('click', () => {
  const { doc } = editor.state;
  const isEmptyLine = doc.lastChild?.type.name === 'paragraph' && doc.lastChild.childCount === 0;
  const chain = editor.chain();
  if (!isEmptyLine) chain.insertContentAt(doc.content.size, { type: 'paragraph' });
  chain.focus('end').insertContent('/').scrollIntoView().run();
  focusNow(editor);
});

window.addEventListener('online', () => void saver.flush());
document.addEventListener('visibilitychange', () => void saver.flush());

/** Goes to another page only after the text is saved. */
async function leaveTo(path: string) {
  await saver.flush();
  if (isSaved) location.assign(path);
}
byId(start.mode === 'template' ? 'done' : 'view').addEventListener('click', (event) => {
  event.preventDefault();
  if (start.mode === 'sample') showSample(start.address, title(), content());
  else void leaveTo((event.currentTarget as HTMLAnchorElement).href);
});

// The marks of the lines follow the comments.
const refresh = () => editor.view.dispatch(editor.state.tr);
comments.onChange(refresh);
const save = () => saver.flush();
const draft =
  start.mode === 'template'
    ? tryPanel(editor, start, save)
    : draftPanel(editor, {
        data: start,
        proofs,
        save,
        refresh() {
          refresh();
          side.refresh();
        },
      });
const side = addSide(editor, { data: start, comments, proofs, draft });
byId('draft').addEventListener('click', side.showDraft);
if (start.mode !== 'template') addMissing(editor, start, comments, side, leaveTo);
addFormatBar(editor, start);

/** Uses text that an earlier page could not save, or lets the person choose. */
function recover() {
  const [newest] = copies.left();
  if (!newest) return;
  const { key, body } = newest;
  const isSaved =
    body.title === start.title && JSON.stringify(body.content) === JSON.stringify(start.content);
  if (isSaved) return copies.remove(key);
  if (body.revision === start.revision && body.scopeRevision === start.scopeRevision) {
    titleField.value = body.title;
    editor.commands.setContent(body.content);
    changed();
    return copies.remove(key);
  }
  const box = showChoice({
    ...t.recovered,
    mine: plainText(body.title, body.content, money.format),
    onNewer() {
      copies.remove(key);
      box.remove();
    },
  });
}
recover();
document.documentElement.dataset.ready = 'true';
