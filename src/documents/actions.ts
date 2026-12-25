/** What the customer does with a document. Each document has exactly one. */
export const ACTIONS = ['sign', 'agree', 'answers', 'complete'] as const;
export type Action = (typeof ACTIONS)[number];

/** An agreement needs the full name of a person. Answers and a list do not. */
export const needsName = (action: Action) => action === 'sign' || action === 'agree';
