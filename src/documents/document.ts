import type { DocJson } from '../editor/schema';

/** Which text a change started from. */
export interface Revisions {
  revision: number;
  /** The scope is on the project, so another document can change it. */
  scopeRevision: number;
}

export interface OpenDocument extends Revisions {
  id: string;
  template: string;
  title: string;
  customer: string;
  currency: string;
  content: DocJson;
  /** The scope of the project, also when this document does not show it. */
  scope: DocJson;
}

export interface SaveInput extends Revisions {
  title: string;
  content: DocJson;
}
