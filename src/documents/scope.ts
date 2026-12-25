import type { DocJson } from '../editor/schema';

export const EMPTY_SCOPE: DocJson = { type: 'scope', attrs: { showsEffort: false } };

const isScope = (part: { type?: string }) => part.type === 'scope';

/** Puts the scope of the project into a document that has the mark for it. */
export const joinScope = (draft: DocJson, scope: DocJson): DocJson => ({
  ...draft,
  content: draft.content?.map((part) => (isScope(part) ? scope : part)),
});

/** Takes the scope out. It is null when the document does not show the scope. */
export function splitScope(full: DocJson): { draft: DocJson; scope: DocJson | null } {
  const scope = (full.content?.find(isScope) as DocJson | undefined) ?? null;
  return { draft: joinScope(full, { type: 'scope' }), scope };
}

/** The sum of all prices. Items without a price count as nothing. */
export const totalOf = (scope: DocJson): number =>
  (scope.content ?? []).reduce((sum, item) => sum + ((item.attrs?.price as number | null) ?? 0), 0);
