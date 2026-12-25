import type { DocJson } from '../editor/schema';

/** A piece of a document that the freelancer keeps for other projects. */
export interface SavedPart {
  id: string;
  kind: 'part' | 'item';
  name: string;
  currency: string;
  /** A small document, so that the same rules check it. */
  content: DocJson;
}
