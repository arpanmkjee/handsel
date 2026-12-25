import type { Child } from 'hono/jsx';
import { needsName } from '../documents/actions';
import type { DocJson } from '../editor/schema';
import { type CustomerWords, customerWords } from '../i18n/customer';
import { dateIn, formatDate } from '../lib/days';
import { fieldsIn } from '../sending/answers';
import { type Changes, compare, linesIn, textOf } from '../sending/compare';
import type { ProjectThreads } from '../sending/repository';
import {
  type Comment,
  isBlocking,
  isExpired,
  type State,
  stateOf,
  type Thread,
  type Version,
} from '../sending/state';
import { Document } from '../ui/layout';
import { type Step, Steps } from '../ui/thread';
import { DocumentText } from './document';

/** Something about the last step of one version, such as a wrong name. */
export interface Notice {
  versionId: string;
  name?: string;
  error?: string;
  /** An email with a code is on its way to this address. */
  codeFor?: string;
}

export interface CustomerPageProps {
  project: ProjectThreads;
  seller: string;
  hasLogo?: boolean;
  timeZone: string;
  /** The address of the page, for its forms. Null shows the page without any form. */
  address: string | null;
  /** The document that shows its earlier words. */
  showsChangesOf?: string;
  notice?: Notice;
  /** A line above the page, for the freelancer only. */
  banner?: Child;
}

const MAX_STEPS = 5;
const answerForm = ({ id }: Thread) => `answers-${id}`;
const short = (text: string) => (text.length > 60 ? `${text.slice(0, 57)}…` : text);

interface Sent {
  thread: Thread;
  newest: Version;
  state: State;
  changes: Changes | null;
}

function stepsOf(sent: Sent[], words: CustomerWords, timeZone: string): Step[] {
  const day = (seconds: number) => formatDate(dateIn(timeZone, seconds), words.locale);
  const isOnly = sent.length === 1;
  const past = sent.flatMap(({ thread: { versions, comments, agreement, action } }) => [
    ...versions.map(({ number, sentAt, body }) => ({
      at: sentAt,
      name: isOnly ? words.version(number) : `${short(body.title)}, ${words.version(number)}`,
    })),
    ...versions.flatMap(({ closed }) =>
      closed?.reason === 'declined' ? [{ at: closed.at, name: words.steps.declined }] : [],
    ),
    // Several comments on one version are one step.
    ...[...new Map(comments.map((comment) => [comment.versionNumber, comment])).values()].map(
      (comment) => ({
        at: comment.createdAt,
        name: comments.some((c) => c.versionNumber === comment.versionNumber && c.wantsChange)
          ? words.steps.asked
          : words.steps.commented,
      }),
    ),
    ...(agreement ? [{ at: agreement.agreedAt, name: words.actions[action].done }] : []),
  ]);
  const steps = past
    .sort((a, b) => a.at - b.at)
    .map(({ at, name }) => ({ name, when: day(at), isDone: true }));
  const next = sent.find(({ state }) => state === 'customer');
  if (next) {
    const { expiresOn, action } = next.newest.body;
    steps.push({
      name: words.actions[action].waits,
      when: expiresOn ? words.expires(formatDate(expiresOn, words.locale)) : '',
      isDone: false,
    });
  }
  return steps.slice(-MAX_STEPS);
}

/** One sentence that says what to do now. */
function sentenceOf(sent: Sent[], words: CustomerWords, seller: string, today: string): string {
  const next = sent.find(({ state }) => state === 'customer');
  if (next) {
    const { number, body } = next.newest;
    const action = words.actions[body.action];
    const please = body.expiresOn
      ? action.pleaseBy(body.title, formatDate(body.expiresOn, words.locale))
      : action.please(body.title);
    const { lines, removed } = next.changes ?? { lines: new Map(), removed: [] };
    return number > 1
      ? `${words.newVersion(number, lines.size + removed.length)} ${please}`
      : please;
  }
  if (sent.some(({ state }) => state === 'freelancer')) return `${words.waitsForSeller(seller)}.`;
  if (sent.some(({ state }) => state === 'agreed')) return words.allDone(seller);
  const [first] = sent;
  if (first?.newest.closed?.reason === 'declined') return `${words.declined}.`;
  if (first && isExpired(first.newest, today)) return `${words.expired}.`;
  return `${words.withdrawn}.`;
}

/** What the reply means now. A new version keeps a promise only when the line is different. */
function replyTitle(comment: Comment, { versions }: Thread, words: CustomerWords, seller: string) {
  const [newest] = versions;
  const before = versions.find(({ number }) => number === comment.repliedVersion);
  if (comment.result !== 'accepted' || !newest || !before) return words.replied(seller);
  if (isBlocking(comment, newest.number)) return words.willChange(seller);
  const { lines, removed } = compare(before.body.content, newest.body.content);
  const isDifferent =
    lines.has(comment.lineId) || removed.some(({ attrs }) => attrs?.id === comment.lineId);
  return isDifferent ? words.hasChanged(seller) : words.replied(seller);
}

interface CommentsProps {
  comments: Comment[];
  thread: Thread;
  words: CustomerWords;
  seller: string;
}

const Comments = ({ comments, thread, words, seller }: CommentsProps) => (
  <>
    {comments.map((comment) => (
      <div class="said">
        <p>
          <strong>
            {comment.wantsChange
              ? words.wantedChange(comment.personName)
              : words.wrote(comment.personName)}
          </strong>
        </p>
        <p class="said-words">{comment.body}</p>
        {comment.result && (
          <>
            <p>
              <strong>{replyTitle(comment, thread, words, seller)}</strong>
            </p>
            <p class="said-words">{comment.reply}</p>
          </>
        )}
      </div>
    ))}
  </>
);

interface CommentFormProps {
  address: string;
  versionId: string;
  line: DocJson;
  words: CustomerWords;
}

const CommentForm = ({ address, versionId, line, words }: CommentFormProps) => (
  <details class="comment">
    <summary aria-label={words.commentOn(short(textOf(line)))}>{words.comment}</summary>
    <form method="post" action={`${address}/comments`} class="stack">
      <input type="hidden" name="version" value={versionId} />
      <input type="hidden" name="line" value={line.attrs?.id} />
      <div class="field">
        <label>
          <span>{words.yourComment}</span>
          <textarea name="text" class="input" rows={3} maxlength={2000} required />
        </label>
      </div>
      <label class="check">
        <input type="checkbox" name="change" value="yes" />
        {words.wantsChange}
      </label>
      <button type="submit" class="button">
        {words.send}
      </button>
    </form>
  </details>
);

interface ActionProps extends CustomerPageProps {
  words: CustomerWords;
  sent: Sent;
  today: string;
}

/** True when the customer can do their one action now. The card below then shows its form. */
const isOpenFor = ({ thread, newest }: Sent, today: string) =>
  !thread.agreement &&
  !newest.closed &&
  !isExpired(newest, today) &&
  !thread.comments.some((comment) => isBlocking(comment, newest.number));

/** The one action of a document, or the reason why there is none now. */
const ActionCard = (props: ActionProps) => {
  const { sent, today, words, seller, address, timeZone, project } = props;
  const { thread, newest, state } = sent;
  const action = words.actions[newest.body.action];
  const notice = props.notice?.versionId === newest.id ? props.notice : null;
  const day = (seconds: number) => formatDate(dateIn(timeZone, seconds), words.locale);
  if (thread.agreement) {
    const { name, versionNumber, agreedAt } = thread.agreement;
    return (
      <>
        <h2>{action.done}</h2>
        <p>{action.doneBy(name, versionNumber, day(agreedAt))}</p>
        <p class="screen-only">{words.print}</p>
      </>
    );
  }
  if (newest.closed) {
    const isDeclined = newest.closed.reason === 'declined';
    return (
      <>
        <h2>{isDeclined ? words.declined : words.withdrawn}</h2>
        <p>{isDeclined ? words.declinedText(seller) : words.withdrawnText(seller)}</p>
        {isDeclined && address && (
          <form method="post" action={`${address}/reopen`}>
            <input type="hidden" name="version" value={newest.id} />
            <button type="submit" class="button button-quiet">
              {words.changeMind}
            </button>
          </form>
        )}
      </>
    );
  }
  if (isExpired(newest, today)) {
    return (
      <>
        <h2>{words.expired}</h2>
        <p>{words.expiredText(seller)}</p>
      </>
    );
  }
  if (thread.comments.some((comment) => isBlocking(comment, newest.number))) {
    return (
      <>
        <h2>{words.waitsForSeller(seller)}</h2>
        <p>{words.waitsChange}</p>
      </>
    );
  }
  return (
    <>
      <h2>{action.heading}</h2>
      {/* A normal comment does not stop the agreement. */}
      {state === 'freelancer' && <p>{words.waitsText}</p>}
      <p>{action.text(newest.number)}</p>
      {address && (
        <>
          <form
            method="post"
            action={`${address}/agree`}
            class="stack"
            id={answerForm(thread)}
            {...(fieldsIn(newest.body.content).size > 0
              ? { 'data-answers': `${address}/answers` }
              : {})}
          >
            <input type="hidden" name="version" value={newest.id} />
            {needsName(newest.body.action) && (
              <div class="field">
                <label>
                  <span>{words.fullName}</span>
                  <input
                    class="input"
                    name="name"
                    autocomplete="name"
                    maxlength={120}
                    value={notice?.name}
                    required
                  />
                </label>
              </div>
            )}
            {notice?.codeFor && (
              <div class="field">
                <p role="status">{words.code.sent(notice.codeFor)}</p>
                <label>
                  <span>{words.code.label}</span>
                  <input
                    class="input"
                    name="code"
                    inputmode="numeric"
                    autocomplete="one-time-code"
                    maxlength={12}
                    required
                  />
                </label>
              </div>
            )}
            {project.asksCode && needsName(newest.body.action) && !notice?.codeFor && (
              <p class="soft">{words.code.first}</p>
            )}
            {notice?.error && (
              <p class="error" role="alert">
                {notice.error}
              </p>
            )}
            <p
              class="soft"
              role="status"
              data-saving={words.saving}
              data-saved={words.saved}
              data-failed={words.notSaved}
              hidden
            />
            <button type="submit" class="button">
              {action.button}
            </button>
            {notice?.codeFor && (
              <button
                type="submit"
                class="button button-quiet"
                name="again"
                value="yes"
                formnovalidate
              >
                {words.code.again}
              </button>
            )}
          </form>
          <details class="decline">
            <summary>{words.no}</summary>
            <form method="post" action={`${address}/decline`} class="stack">
              <input type="hidden" name="version" value={newest.id} />
              <div class="field">
                <label>
                  <span>{words.noReason}</span>
                  <textarea class="input" name="note" rows={3} maxlength={2000} />
                </label>
              </div>
              <button type="submit" class="button button-quiet">
                {words.noSend}
              </button>
            </form>
          </details>
        </>
      )}
    </>
  );
};

const SentDocument = (props: ActionProps & { isOnly: boolean }) => {
  const { sent, words, seller, address, showsChangesOf, isOnly, today } = props;
  const { thread, newest, changes, state } = sent;
  const { title, content, currency } = newest.body;
  const lines = linesIn(content);
  const showsOld = showsChangesOf === thread.id;
  const canAct = isOpenFor(sent, today) && address !== null;
  const canComment = address && !thread.agreement && state !== 'closed';
  const orphans = thread.comments.filter(({ lineId }) => !lines.has(lineId));
  const changed = changes && changes.lines.size + changes.removed.length > 0;
  return (
    <article class="sent" id={`document-${thread.id}`}>
      <div class="sent-text">
        <div class="sent-head">
          <div>
            {!isOnly && <h2 class="sent-title">{title}</h2>}
            <p class="soft">{words.version(newest.number)}</p>
          </div>
          {changed && address && (
            <a
              class="button button-quiet"
              href={showsOld ? address : `${address}?changes=${thread.id}`}
            >
              {showsOld ? words.hideChanges : words.showChanges}
            </a>
          )}
        </div>
        <DocumentText
          content={content}
          currency={currency}
          words={words}
          prefix={thread.id.slice(0, 8)}
          changes={changes}
          showsOld={showsOld}
          seller={seller}
          images={address ? `${address}/images` : '/images'}
          answers={thread.agreement?.answers ?? thread.answers}
          form={canAct ? answerForm(thread) : null}
          below={(line) => (
            <>
              <Comments
                comments={thread.comments.filter(({ lineId }) => lineId === line.attrs?.id)}
                thread={thread}
                words={words}
                seller={seller}
              />
              {canComment && (
                <CommentForm address={address} versionId={newest.id} line={line} words={words} />
              )}
            </>
          )}
        />
        {orphans.length > 0 && (
          <section class="removed">
            <h3>{words.oldLine}</h3>
            <Comments comments={orphans} thread={thread} words={words} seller={seller} />
          </section>
        )}
      </div>
      <section class="act card stack">
        <ActionCard {...props} />
      </section>
    </article>
  );
};

/** All documents that were sent to the customer. The newest one is first. */
export const CustomerPage = (props: CustomerPageProps) => {
  const { project, seller, hasLogo, timeZone, banner, address } = props;
  const words = customerWords(project.language);
  const today = dateIn(timeZone);
  const sent = project.threads
    .flatMap((thread): Sent[] => {
      const [newest, before] = thread.versions;
      if (!newest) return [];
      return [
        {
          thread,
          newest,
          state: stateOf(thread, today),
          changes: before ? compare(before.body.content, newest.body.content) : null,
        },
      ];
    })
    .sort((a, b) => b.newest.sentAt - a.newest.sentAt);
  const [first] = sent;
  const title = sent.length === 1 && first ? first.newest.body.title : project.title;
  return (
    <Document
      title={title}
      language={project.language}
      head={address && <script type="module" src="/customer.js" />}
    >
      <a href="#main" class="skip-link">
        {words.skip}
      </a>
      {banner}
      <header class="hero">
        <div class="hero-in">
          {hasLogo && <img class="hero-logo" src="/logo" alt="" />}
          <p>
            <strong>{seller}</strong> {words.forCustomer} {project.customer}
          </p>
          <h1>{title}</h1>
          <p class="hero-now" role="status">
            {sent.length ? sentenceOf(sent, words, seller, today) : words.withdrawnText(seller)}
          </p>
          <Steps steps={stepsOf(sent, words, timeZone)} label={words.steps.label} />
        </div>
      </header>
      <main id="main" class="hero-main">
        {sent.map((one) => (
          <SentDocument
            {...props}
            words={words}
            sent={one}
            today={today}
            isOnly={sent.length === 1}
          />
        ))}
        {address && <p class="soft footer">{words.footer}</p>}
      </main>
    </Document>
  );
};
