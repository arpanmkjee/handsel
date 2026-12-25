import type { SaveBody } from '../save';
import { whenIdle } from './idle';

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
  let waiting: SaveBody | null = null;
  const write = () => {
    if (!waiting) return;
    try {
      localStorage.setItem(mine, JSON.stringify(waiting));
    } catch (cause) {
      // The browser is full or does not allow it. The text still goes to the server.
      console.error('The copy in this browser was not made.', cause);
    }
    waiting = null;
  };
  const writeSoon = whenIdle(write);
  // The last moment in which a page can still write something.
  addEventListener('pagehide', write);
  document.addEventListener('visibilitychange', write);
  return {
    /** Null removes the copy. */
    keep(body: SaveBody | null) {
      waiting = body;
      // One copy for some letters, because each one contains the complete document.
      if (body) writeSoon();
      else localStorage.removeItem(mine);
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
