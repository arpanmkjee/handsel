/** What the customer does with a document. Each document has exactly one. */
export const ACTIONS = ['sign', 'agree', 'answers', 'complete'] as const;
export type Action = (typeof ACTIONS)[number];
