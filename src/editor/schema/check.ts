import { getSchema, type JSONContent } from '@tiptap/core';
import type { Node, Schema } from '@tiptap/pm/model';
import { extensions } from './extensions';
import { isLineId, LINES } from './identity';
import { ENTRIES, type ItemAttrs } from './nodes';

export type DocJson = JSONContent & { type: string };

const MAX_SIZE = 256 * 1024;
const MAX_ITEMS = 200;

let schema: Schema | undefined;

function followsRules(doc: Node): boolean {
  const ids = new Set<string>();
  let scopes = 0;
  let items = 0;
  let isRight = true;
  doc.descendants((node) => {
    if (LINES.includes(node.type.name)) {
      if (!isLineId(node.attrs.id) || ids.has(node.attrs.id)) isRight = false;
      ids.add(node.attrs.id);
    }
    if (node.type.name === 'scope') scopes++;
    if (node.type.name === 'video' && !node.attrs.url) isRight = false;
    if (node.type.name === 'image' && !(node.attrs.file && node.attrs.width && node.attrs.height)) {
      isRight = false;
    }
    if (ENTRIES.includes(node.type.name)) items++;
    if (node.type.name === 'scopeItem') {
      const { price, isIncluded, dueOn, isUndated } = node.attrs as ItemAttrs;
      if ((isIncluded && price !== null) || (isUndated && dueOn !== null)) isRight = false;
    }
  });
  return isRight && scopes <= 1 && items <= MAX_ITEMS;
}

/**
 * Accepts only what the editor can make. Save the result and not the input:
 * the result has no unknown attributes.
 */
export function checkDocument(json: unknown): DocJson | null {
  if (!json || typeof json !== 'object' || JSON.stringify(json).length > MAX_SIZE) return null;
  schema ??= getSchema(extensions);
  try {
    const doc = schema.nodeFromJSON(json);
    if (doc.type !== schema.topNodeType) return null;
    doc.check();
    return followsRules(doc) ? (doc.toJSON() as DocJson) : null;
  } catch {
    // ProseMirror throws for each document that does not follow the schema.
    return null;
  }
}
