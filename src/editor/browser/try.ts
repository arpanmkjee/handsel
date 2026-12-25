import type { Editor } from '@tiptap/core';
import { ACTIONS } from '../../documents/actions';
import type { EditorData } from '../../documents/document';
import { plainText } from '../../documents/text';
import { en } from '../../i18n/en';
import { SAMPLE_CALL } from '../../sample/call';
import { button, make } from './dom';
import { eventsIn } from './draft';
import { findLine } from './lines';
import { post } from './requests';

const t = en.template;
const d = en.editor.draft;

/** What belongs to a template and not to one of its lines. */
export function tryPanel(
  editor: Editor,
  { address, action, ai }: EditorData,
  save: () => Promise<void>,
): HTMLElement {
  const failed = make('p', { className: 'error', role: 'alert' });
  const actions = make(
    'select',
    { className: 'input' },
    ...ACTIONS.map((one) =>
      make('option', { value: one, textContent: t.actions[one], selected: one === action }),
    ),
  );
  actions.addEventListener('change', async () => {
    const answer = await post(`${address}/action`, { action: actions.value });
    failed.textContent = answer?.ok ? '' : t.notSaved;
  });

  const input = make('textarea', { className: 'input', rows: 7, maxLength: 300_000 });
  const status = make('p', { role: 'status', className: 'soft' });
  const error = make('p', { className: 'error', role: 'alert' });
  const result = make('div', { className: 'stack' });

  const start = button(t.tryIt, 'button', async () => {
    error.textContent = '';
    if (!input.value.trim()) {
      error.textContent = d.errors['no-source'] ?? '';
      return input.focus();
    }
    start.disabled = true;
    status.textContent = d.writing;
    result.replaceChildren(make('h3', { textContent: t.result }));
    await save();
    const response = await post(`${address}/try`, { text: input.value.trim() });
    let isComplete = false;
    if (response?.ok && response.body) {
      try {
        await showEvents(response.body);
      } catch {
        // The connection ended. The lines that are here stay.
      }
    } else {
      const reason = (await response?.json().catch(() => null))?.error;
      error.textContent = d.errors[reason] ?? d.failed;
    }
    start.disabled = false;
    status.textContent = '';
    if (!isComplete) error.textContent ||= d.failed;

    async function showEvents(body: ReadableStream<Uint8Array<ArrayBuffer>>) {
      let shown = '';
      for await (const event of eventsIn(body)) {
        if (event.type === 'end') isComplete = true;
        if (event.type !== 'line' && event.type !== 'nothing') continue;
        if (event.headingId !== shown) {
          shown = event.headingId;
          const title = findLine(editor.state, shown)?.node.textContent ?? '';
          result.append(make('h4', { textContent: title }));
        }
        if (event.type === 'nothing') {
          result.append(make('p', { className: 'soft', textContent: d.nothing }));
          continue;
        }
        const words = plainText('', { type: 'doc', content: [event.line] }, String);
        result.append(make('p', { className: 'tried', textContent: words }));
        if (event.quote) result.append(make('blockquote', { textContent: event.quote }));
      }
    }
  });

  const field = (label: string, control: HTMLElement) =>
    make(
      'div',
      { className: 'field' },
      make('label', {}, make('span', { textContent: label }), control),
    );
  return make(
    'section',
    { className: 'stack' },
    field(t.action, actions),
    failed,
    make('p', { className: 'soft', textContent: t.hint }),
    make('h2', { textContent: t.tryTitle }),
    ...(ai === null
      ? [make('p', { className: 'soft', textContent: d.noAi })]
      : [
          make('p', { className: 'soft', textContent: `${t.tryHint} ${d.goesTo(ai)}` }),
          field(d.text, input),
          button(t.useSample, 'button button-quiet', () => {
            input.value = SAMPLE_CALL;
            input.focus();
          }),
          start,
          status,
          error,
          result,
        ]),
  );
}
