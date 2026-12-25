import { en } from '../../i18n/en';
import { type Comment, isBlocking, type Result } from '../../sending/state';
import { button, make } from './dom';

const t = en.editor.comments;

/** The comments of the customer, and the replies to them. */
export function createComments(all: Comment[], sentNumber: number) {
  const listeners: (() => void)[] = [];

  const isPromised = (one: Comment) => one.result === 'accepted' && isBlocking(one, sentNumber);

  async function reply(comment: Comment, text: string, result: Result): Promise<boolean> {
    try {
      const response = await fetch(`/comments/${comment.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply: text, result }),
      });
      if (!response.ok) return false;
    } catch {
      return false;
    }
    comment.reply = text;
    comment.result = result;
    comment.repliedVersion = sentNumber;
    for (const listener of listeners) listener();
    return true;
  }

  const form = (comment: Comment) => {
    const error = make('p', { className: 'error', role: 'alert' });
    const input = make('textarea', { className: 'input', rows: 3, maxLength: 2000 });
    const send = (result: Result) => async () => {
      const text = input.value.trim();
      if (!text) {
        error.textContent = t.empty;
        input.focus();
      } else if (!(await reply(comment, text, result))) error.textContent = t.failed;
    };
    const buttons = comment.wantsChange
      ? [
          button(t.accept, 'button', send('accepted')),
          button(t.keep, 'button button-quiet', send('kept')),
        ]
      : [button(t.send, 'button', send('answered'))];
    return make(
      'div',
      { className: 'stack' },
      make(
        'div',
        { className: 'field' },
        make('label', {}, make('span', { textContent: t.reply }), input),
      ),
      error,
      ...buttons,
    );
  };

  return {
    open: () => all.filter(({ result }) => result === null),
    /** Changes that the freelancer promised and did not send yet. */
    promised: () => all.filter(isPromised),
    about: (lineIds: string[]) => all.filter(({ lineId }) => lineIds.includes(lineId)),
    onChange: (listener: () => void) => listeners.push(listener),
    show(comment: Comment, extra: Node[] = []): HTMLElement {
      const { wantsChange, personName, body, result, reply: answer } = comment;
      const who = wantsChange ? t.change(personName) : t.comment(personName);
      return make(
        'section',
        { className: 'side-comment stack' },
        make('p', {}, make('strong', { textContent: who })),
        make('blockquote', { textContent: body }),
        ...extra,
        ...(result
          ? [
              make(
                'p',
                {},
                make('strong', { textContent: isPromised(comment) ? t.promised : t.mine }),
              ),
              make('p', { textContent: answer ?? '' }),
            ]
          : [form(comment)]),
      );
    },
  };
}

export type Comments = ReturnType<typeof createComments>;
