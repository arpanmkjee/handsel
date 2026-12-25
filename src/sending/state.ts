import type { Action } from '../documents/actions';
import type { DocJson } from '../editor/schema';
import type { Answers } from './answers';

/** Everything that the customer reads and agrees to. */
export interface SentBody {
  title: string;
  action: Action;
  seller: string;
  customer: string;
  currency: string;
  expiresOn: string | null;
  content: DocJson;
}

export type State = 'draft' | 'customer' | 'freelancer' | 'agreed' | 'closed';

export interface Version {
  id: string;
  number: number;
  body: SentBody;
  hash: string;
  revision: number;
  scopeRevision: number;
  sentAt: number;
  closed: { reason: 'declined' | 'withdrawn'; note: string; at: number } | null;
}

export type Result = 'accepted' | 'kept' | 'answered';

export interface Comment {
  id: string;
  versionNumber: number;
  personName: string;
  lineId: string;
  lineText: string;
  body: string;
  wantsChange: boolean;
  createdAt: number;
  reply: string | null;
  result: Result | null;
  repliedVersion: number | null;
}

export interface Agreement {
  versionNumber: number;
  name: string;
  email: string;
  /** What showed that it was this person: the personal link, or also a code from an email. */
  proof: 'link' | 'code';
  agreedAt: number;
  hash: string;
  /** The answers at that moment. */
  answers: Answers;
}

/** One document with everything that happened to it. */
export interface Thread {
  id: string;
  template: string;
  title: string;
  action: Action;
  revision: number;
  scopeRevision: number;
  hasScope: boolean;
  /** The newest version is first. */
  versions: Version[];
  comments: Comment[];
  agreement: Agreement | null;
  answers: Answers;
}

/** A requested change blocks the agreement until it has a reply, and a promise until it is sent. */
export const isBlocking = (comment: Comment, newest: number) =>
  comment.wantsChange &&
  (comment.result === null ||
    (comment.result === 'accepted' && (comment.repliedVersion ?? 0) >= newest));

export const isExpired = (version: Version, today: string) =>
  version.body.expiresOn !== null && version.body.expiresOn < today;

export interface Facts {
  isAgreed: boolean;
  /** True when a comment or a promised change waits for the freelancer. */
  isWaiting: boolean;
  newest: { expiresOn: string | null; isClosed: boolean } | null;
}

export function stateFrom({ isAgreed, isWaiting, newest }: Facts, today: string): State {
  if (isAgreed) return 'agreed';
  if (!newest) return 'draft';
  if (newest.isClosed) return 'closed';
  if (isWaiting) return 'freelancer';
  return newest.expiresOn !== null && newest.expiresOn < today ? 'closed' : 'customer';
}

export function stateOf({ versions: [newest], comments, agreement }: Thread, today: string): State {
  return stateFrom(
    {
      isAgreed: agreement !== null,
      isWaiting:
        !!newest &&
        comments.some((comment) => comment.result === null || isBlocking(comment, newest.number)),
      newest: newest
        ? { expiresOn: newest.body.expiresOn, isClosed: newest.closed !== null }
        : null,
    },
    today,
  );
}

/** True when the draft is still the text that the customer has. */
export function isSent({ versions, revision, scopeRevision, hasScope }: Thread): boolean {
  const [newest] = versions;
  if (!newest || newest.revision !== revision) return false;
  return !hasScope || newest.scopeRevision === scopeRevision;
}

/** Another document changed the scope after this one was sent. */
export const hasOldScope = ({ versions: [newest], revision, scopeRevision, hasScope }: Thread) =>
  !!newest && hasScope && newest.revision === revision && newest.scopeRevision !== scopeRevision;
