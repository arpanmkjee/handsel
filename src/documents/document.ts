import type { SourceNote } from '../ai/events';
import type { DocJson } from '../editor/schema';
import type { Comment, State } from '../sending/state';
import type { Action } from './actions';

/** Which text a change started from. */
export interface Revisions {
  revision: number;
  /** The scope is on the project, so another document can change it. */
  scopeRevision: number;
}

export interface OpenDocument extends Revisions {
  id: string;
  projectId: string;
  template: string;
  action: Action;
  title: string;
  customer: string;
  currency: string;
  content: DocJson;
  /** The scope of the project, also when this document does not show it. */
  scope: DocJson;
}

/** What the editor page gets. */
export interface EditorData extends OpenDocument {
  state: State;
  /** The newest number that the customer has, or 0. */
  sentNumber: number;
  /** True when the draft is still the text that the customer has. */
  isSent: boolean;
  comments: Comment[];
  sources: SourceNote[];
  /** The words that prove a line, by the id of the line. */
  quotes: Record<string, string[]>;
  /** The name of the AI service, or null without a key. */
  ai: string | null;
}

export interface SaveInput extends Revisions {
  title: string;
  content: DocJson;
}
