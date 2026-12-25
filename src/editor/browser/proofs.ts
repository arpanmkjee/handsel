import type { EditorData } from '../../documents/document';

/** What proves each line, and the sections for which the call has nothing. */
export function createProofs({ quotes, sources }: Pick<EditorData, 'quotes' | 'sources'>) {
  let hasSources = sources.length > 0;
  let all = quotes;
  const empty = new Set<string>();
  return {
    of: (ids: string[]) => ids.flatMap((id) => all[id] ?? []),
    add(id: string, words: string) {
      all = { ...all, [id]: [...(all[id] ?? []), words] };
    },
    /** Without any source, a mark on each item would say nothing. */
    hasSources: () => hasSources,
    setSources(count: number) {
      hasSources = count > 0;
    },
    forget() {
      all = {};
    },
    emptyHeadings: empty,
  };
}

export type Proofs = ReturnType<typeof createProofs>;
