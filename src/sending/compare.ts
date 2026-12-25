import { type DocJson, ENTRIES } from '../editor/schema';

/** The parts that the customer can comment on. Text inside an item belongs to the item. */
const LINES = ['heading', 'paragraph', 'listItem', ...ENTRIES, 'video', 'image'];

export interface Changes {
  /** Lines that are new, and lines that changed with their old content. */
  lines: Map<string, { kind: 'new' } | { kind: 'changed'; before: DocJson }>;
  removed: DocJson[];
}

export const textOf = (part: DocJson): string => {
  if (part.type === 'text') return part.text ?? '';
  if (part.type === 'video') return String(part.attrs?.url ?? '');
  if (part.type === 'image') return String(part.attrs?.alt || '🖼');
  const isBlock = part.type !== 'paragraph' && part.type !== 'heading' && part.type !== 'itemTitle';
  return (part.content ?? [])
    .map((child) => textOf(child as DocJson))
    .filter(Boolean)
    .join(isBlock ? ' · ' : '');
};

/** All lines with their id, in the order of the page. */
export function linesIn(content: DocJson): Map<string, DocJson> {
  const lines = new Map<string, DocJson>();
  const visit = (part: DocJson) => {
    if (LINES.includes(part.type) && part.attrs?.id) lines.set(part.attrs.id, part);
    else for (const child of part.content ?? []) visit(child as DocJson);
  };
  visit(content);
  return lines;
}

/** Two lines are the same when a reader sees no difference. */
function visible(part: DocJson): unknown {
  const { id: _, ...attrs } = part.attrs ?? {};
  return [part.type, attrs, part.text, part.marks, part.content?.map((c) => visible(c as DocJson))];
}

export function compare(before: DocJson, now: DocJson): Changes {
  const old = linesIn(before);
  const lines: Changes['lines'] = new Map();
  const current = linesIn(now);
  for (const [id, part] of current) {
    const previous = old.get(id);
    if (!previous) {
      if (textOf(part)) lines.set(id, { kind: 'new' });
    } else if (JSON.stringify(visible(previous)) !== JSON.stringify(visible(part))) {
      lines.set(id, { kind: 'changed', before: previous });
    }
  }
  const removed = [...old].filter(([id, part]) => !current.has(id) && textOf(part));
  return { lines, removed: removed.map(([, part]) => part) };
}
