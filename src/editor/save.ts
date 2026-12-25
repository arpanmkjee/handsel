import type { Revisions, SaveInput } from '../documents/document';
import type { DocJson } from './schema';

export type SaveBody = SaveInput;

/** "refused" means that the server does not accept the text, which is a mistake in Handsel. */
export type SaveResult = Revisions | { conflict: SaveBody } | 'offline' | 'signed-out' | 'refused';

export type SaveState = 'saved' | 'saving' | 'offline' | 'signed-out' | 'refused' | 'conflict';

interface Options {
  from: Revisions;
  send(body: SaveBody): Promise<SaveResult>;
  /** Keeps the text in the browser until the server has it. Null removes it. */
  keep(body: SaveBody | null): void;
  onState(state: SaveState): void;
}

const PAUSE = 1000;
/** Somebody who writes without a pause gets a save after this time. */
const LONGEST_WAIT = 5000;
const FIRST_RETRY = 2000;
const LONGEST_RETRY = 30_000;

const isSame = (a: SaveBody, b: SaveBody) =>
  a.title === b.title && JSON.stringify(a.content) === JSON.stringify(b.content);

/** Saves one document. It sends one request at a time, and it never overwrites newer text. */
export function createSaver({ from, send, keep, onState }: Options) {
  let { revision, scopeRevision } = from;
  let latest: Pick<SaveBody, 'title' | 'content'> | null = null;
  let waitingSince = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | null = null;
  let retry = FIRST_RETRY;
  let isStopped = false;
  /** Texts that were sent without an answer. The server can have one of them. */
  let unanswered: SaveBody[] = [];

  const later = (delay: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), delay);
  };

  async function run(): Promise<void> {
    if (!latest) return;
    const text = latest;
    const body = { revision, scopeRevision, ...text };
    waitingSince = 0;
    onState('saving');
    const result = await send(body);

    if (typeof result === 'string') {
      if (result === 'offline') unanswered.push(body);
      onState(result);
      later(retry);
      retry = Math.min(retry * 2, LONGEST_RETRY);
      return;
    }
    if ('conflict' in result) {
      if (unanswered.some((sent) => isSame(sent, result.conflict))) {
        ({ revision, scopeRevision } = result.conflict);
        unanswered = [];
        return run();
      }
      isStopped = true;
      onState('conflict');
      return;
    }
    ({ revision, scopeRevision } = result);
    unanswered = [];
    retry = FIRST_RETRY;
    if (latest === text) {
      latest = null;
      keep(null);
      onState('saved');
    } else {
      // The copy in the browser must name the text that it is based on now.
      keep({ revision, scopeRevision, ...(latest as typeof text) });
      later(PAUSE);
    }
  }

  function flush(): Promise<void> {
    if (isStopped) return Promise.resolve();
    clearTimeout(timer);
    running ??= run().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    changed(content: DocJson, title: string) {
      latest = { title, content };
      keep({ revision, scopeRevision, ...latest });
      if (isStopped) return;
      waitingSince ||= Date.now();
      // While the server does not answer, the next try is already planned.
      if (running || retry > FIRST_RETRY) return;
      onState('saving');
      later(Math.max(0, Math.min(PAUSE, waitingSince + LONGEST_WAIT - Date.now())));
    },
    /** Saves now. */
    flush,
  };
}
