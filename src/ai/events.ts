import type { DocJson } from '../editor/schema';

/** What the editor gets while the AI writes, one JSON object on each line. */
export type DraftEvent =
  | { type: 'line'; headingId: string; line: DocJson; quote: string | null }
  /** The call has nothing for this section. */
  | { type: 'nothing'; headingId: string }
  /** The AI stopped before the end. The lines before this one stay. */
  | { type: 'failed' }
  | { type: 'end' };

export interface SourceNote {
  id: string;
  kind: 'call' | 'answers';
  createdAt: number;
  /** How many words it has. */
  words: number;
}

/** What the AI can do with selected text. */
export const WAYS = ['shorter', 'clearer', 'split'] as const;
export type Way = (typeof WAYS)[number];

export interface Improved {
  title: string;
  text: string;
  /** The new words have an amount or a date that the old words did not have. */
  needsCheck: boolean;
}
