import { getSchema } from '@tiptap/core';
import { history, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { extensions, LINES } from '../src/editor/schema';
import { identityPlugin } from '../src/editor/schema/identity';
import { doc, item, paragraph, scope } from './documents';

const schema = getSchema(extensions);
const start = () =>
  EditorState.create({
    doc: schema.nodeFromJSON(
      doc(paragraph('p1', 'Hello'), scope(item('a'), item('b')), paragraph('p2')),
    ),
    plugins: [history(), identityPlugin()],
  });
const change = (state: EditorState, edit: (tr: Transaction) => void) => {
  const { tr } = state;
  edit(tr);
  return state.applyTransaction(tr).state;
};
const place = (state: EditorState, id: string) => {
  let found = -1;
  state.doc.descendants((node, position) => {
    if (node.attrs.id === id) found = position;
  });
  const node = state.doc.nodeAt(found);
  if (!node) throw new Error(`There is no line ${id}.`);
  return { node, position: found, end: found + node.nodeSize };
};
const items = (state: EditorState) => {
  const ids: string[] = [];
  state.doc.descendants((node) => {
    if (node.type.name === 'scopeItem') ids.push(node.attrs.id);
  });
  return ids;
};
const expectUnique = (state: EditorState) => {
  const ids: unknown[] = [];
  state.doc.descendants((node) => {
    if (LINES.includes(node.type.name)) ids.push(node.attrs.id);
  });
  expect(ids.every((id) => typeof id === 'string' && id)).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
};

describe('the identity of a line', () => {
  it('gives a copy after the original a new id', () => {
    const state = start();
    const { node, end } = place(state, 'a');
    const next = change(state, (tr) => tr.insert(end, node));
    expect(items(next)).toEqual(['a', expect.any(String), 'b']);
    expectUnique(next);
  });

  it('gives a copy before the original a new id', () => {
    const state = start();
    const { node, position } = place(state, 'a');
    const next = change(state, (tr) => tr.insert(position, node));
    expect(items(next)).toEqual([expect.any(String), 'a', 'b']);
    expectUnique(next);
  });

  it('keeps the id of an item that moves, also after undo', () => {
    const state = start();
    const { node, position, end } = place(state, 'b');
    const moved = change(state, (tr) =>
      tr.delete(position, end).insert(place(state, 'a').position, node),
    );
    expect(items(moved)).toEqual(['b', 'a']);
    expectUnique(moved);
    let undone = moved;
    undo(moved, (tr) => {
      undone = moved.applyTransaction(tr).state;
    });
    expect(items(undone)).toEqual(['a', 'b']);
    expectUnique(undone);
  });

  it('gives one half of a split paragraph a new id', () => {
    const state = start();
    const next = change(state, (tr) => tr.split(place(state, 'p1').position + 3));
    expect(next.doc.child(0).attrs.id).toBe('p1');
    expect(next.doc.child(1).textContent).toBe('llo');
    expectUnique(next);
  });

  it('gives a line without an id one', () => {
    const next = change(start(), (tr) => tr.insert(0, schema.nodes.paragraph?.create() ?? []));
    expectUnique(next);
  });
});
