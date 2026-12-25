import type { DocJson } from '../editor/schema';

export type SectionKind = 'text' | 'scope' | 'questions' | 'options' | 'checklist';

/** An empty place in a document that the AI can fill. */
export interface Target {
  /** The id of the heading above it. */
  headingId: string;
  title: string;
  instruction: string;
  kind: SectionKind;
}

const PARTS: readonly string[] = ['scope', 'questions', 'options', 'checklist'];

const textIn = (part: DocJson): string =>
  part.text ?? (part.content ?? []).map((child) => textIn(child as DocJson)).join('');
const isBlank = (part: DocJson) =>
  part.type !== 'video' && part.type !== 'image' && textIn(part).trim() === '';

/**
 * Finds what the AI can write. A section is a heading and everything until the
 * next heading of the same size. Text that is already there is never replaced.
 */
export function targetsIn({ content = [] }: DocJson): Target[] {
  const parts = content as DocJson[];
  const targets: Target[] = [];
  parts.forEach((heading, index) => {
    if (heading.type !== 'heading' || heading.attrs?.level !== 2) return;
    const end = parts.findIndex(
      (part, other) => other > index && part.type === 'heading' && part.attrs?.level === 2,
    );
    const inside = parts.slice(index + 1, end < 0 ? undefined : end);
    const instruction = String(heading.attrs?.instruction ?? '').trim();
    const part = inside.find(({ type }) => PARTS.includes(type));
    // A part says what belongs in it. Text needs an instruction.
    const canFill = part ? isBlank(part) : instruction !== '' && inside.every(isBlank);
    if (!canFill) return;
    targets.push({
      headingId: heading.attrs?.id,
      title: textIn(heading),
      instruction,
      kind: (part?.type ?? 'text') as SectionKind,
    });
  });
  return targets;
}
