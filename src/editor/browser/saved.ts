import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { copyOf } from '../../documents/copy';
import type { EditorData } from '../../documents/document';
import { en } from '../../i18n/en';
import type { SavedPart } from '../../library/parts';
import type { DocJson } from '../schema';
import { ask } from './ask';
import { focusNow } from './keys';
import { findScope, selectedItem, selectedNode } from './lines';
import { post } from './requests';
import type { Insert } from './slash';

const t = en.editor.side;
const MAX_NAME = 120;

/** The line with the cursor, or the complete section when the cursor is in its heading. */
function selectedPiece(editor: Editor): Pick<SavedPart, 'kind' | 'name' | 'content'> | null {
  const { state } = editor;
  const item = selectedItem(state);
  if (item) {
    const list = state.doc.resolve(item.position).parent.toJSON();
    const content = [{ ...list, content: [item.node.toJSON()] }];
    return {
      kind: 'item',
      name: item.node.child(0).textContent,
      content: { type: 'doc', content },
    };
  }
  const { $from } = state.selection;
  const first = $from.depth > 0 ? $from.node(1) : selectedNode(state)?.node;
  if (!first) return null;
  const isSection = (node: Node) => node.type.name === 'heading' && node.attrs.level === 2;
  const nodes = [first];
  for (let index = $from.index(0) + 1; isSection(first) && index < state.doc.childCount; index++) {
    const next = state.doc.child(index);
    if (isSection(next)) break;
    nodes.push(next);
  }
  const content = nodes.map((node) => node.toJSON());
  return {
    kind: 'part',
    name: first.textContent || String(first.attrs.alt ?? ''),
    content: { type: 'doc', content },
  };
}

/** Asks for a name, and keeps the selected piece. The result is a message, or nothing. */
export async function keepSelected(
  editor: Editor,
  { currency, parts }: Pick<EditorData, 'currency' | 'parts'>,
): Promise<string> {
  const piece = selectedPiece(editor);
  if (!piece) return '';
  const name = await ask({
    title: t.keepTitle,
    label: t.keepName,
    save: t.keepSave,
    wrong: t.keepWrong,
    value: piece.name.slice(0, MAX_NAME),
    read: (text) => text.slice(0, MAX_NAME) || null,
  });
  if (!name) return '';
  const answer = await post('/library', { ...piece, name, currency });
  if (!answer?.ok) return t.notKept;
  parts.push(await answer.json());
  return t.kept;
}

function insertSaved(editor: Editor, { kind, content, currency }: SavedPart, usual: string) {
  const pieces = (copyOf(content, currency === usual).content ?? []) as DocJson[];
  const { state, schema, view } = editor;
  const [list] = pieces;
  const near = selectedItem(state);
  if (kind === 'item' && near && list?.content) {
    const nodes = list.content.map((line) => schema.nodeFromJSON(line));
    view.dispatch(state.tr.insert(near.position + near.node.nodeSize, nodes).scrollIntoView());
    return;
  }
  // A document has one scope, so its items join the scope that is there.
  const scope = findScope(state);
  const items = scope ? pieces.filter(({ type }) => type === 'scope') : [];
  const others = pieces.filter((piece) => !items.includes(piece));
  const chain = editor.chain();
  if (scope) {
    const end = scope.position + scope.node.nodeSize - 1;
    const lines = items.flatMap((piece) => piece.content ?? []);
    if (lines.length) chain.insertContentAt(end, lines, { updateSelection: false });
  }
  if (others.length) chain.insertContent(others);
  chain.scrollIntoView().run();
  focusNow(editor);
}

/** What "/" offers from other projects. The list grows when somebody keeps a new piece. */
export const savedInserts = ({
  parts,
  currency,
}: Pick<EditorData, 'parts' | 'currency'>): Insert[] =>
  parts.map((part) => ({
    id: `saved-${part.id}`,
    label: part.name,
    words: part.name.split(/\s+/),
    isPossible(editor) {
      const line = selectedItem(editor.state);
      const first = part.content.content?.[0]?.content?.[0];
      return line === null || (part.kind === 'item' && first?.type === line.node.type.name);
    },
    run: (editor) => insertSaved(editor, part, currency),
  }));
