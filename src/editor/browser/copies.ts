import type { SaveBody } from '../save';

interface Copy {
  key: string;
  body: SaveBody;
}

/**
 * Copies of unsaved text in this browser. Each open page has its own copy, so
 * two tabs never replace the text of each other.
 */
export function copiesOf(documentId: string) {
  const prefix = `handsel:${documentId}:`;
  const mine = `${prefix}${Date.now()}:${crypto.randomUUID()}`;
  return {
    keep(body: SaveBody | null) {
      try {
        if (body) localStorage.setItem(mine, JSON.stringify(body));
        else localStorage.removeItem(mine);
      } catch (cause) {
        // The browser is full or does not allow it. The text still goes to the server.
        console.error('The copy in this browser was not made.', cause);
      }
    },
    /** What earlier pages left behind. The newest is first. */
    left(): Copy[] {
      return Object.keys(localStorage)
        .filter((key) => key.startsWith(prefix) && key !== mine)
        .sort()
        .reverse()
        .flatMap((key) => {
          try {
            return [{ key, body: JSON.parse(localStorage.getItem(key) ?? '') as SaveBody }];
          } catch {
            return [];
          }
        });
    },
    remove: (key: string) => localStorage.removeItem(key),
  };
}
