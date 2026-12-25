import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import type { DraftEvent, SourceNote } from '../../ai/events';
import type { EditorData } from '../../documents/document';
import { en } from '../../i18n/en';
import { dateIn, formatDate } from '../../lib/days';
import { SAMPLE_CALL } from '../../sample/call';
import type { DocJson } from '../schema';
import { announce, button, make } from './dom';
import { findLine } from './lines';
import type { Proofs } from './proofs';
import { post } from './requests';

const t = en.editor.draft;

/** The part, or the end of the section, in which a new line belongs. */
function placeFor(doc: Node, headingId: string, line: Node) {
  let isInside = false;
  let end = -1;
  let blank: { from: number; to: number } | null = null;
  let part = -1;
  let list = -1;
  doc.forEach((node, position) => {
    if (node.type.name === 'heading' && node.attrs.level === 2) {
      isInside = node.attrs.id === headingId;
      if (isInside) end = position + node.nodeSize;
      return;
    }
    if (!isInside) return;
    end = position + node.nodeSize;
    if (node.type.contentMatch.matchType(line.type) && !node.isTextblock) {
      if (node.type.name === 'bulletList') list = end - 1;
      else part = end - 1;
    } else list = -1;
    const isBlank = node.type.name === 'paragraph' && node.content.size === 0;
    if (isBlank && !blank) blank = { from: position, to: end };
  });
  // TypeScript does not see that the function above sets it.
  return { end, blank: blank as { from: number; to: number } | null, part, list };
}

/** Puts one line of the AI into the document. Undo takes it back. */
export function insertLine(editor: Editor, headingId: string, json: DocJson): boolean {
  const { state, schema, view } = editor;
  const line = schema.nodeFromJSON(json);
  const { end, blank, part, list } = placeFor(state.doc, headingId, line);
  // Somebody removed the section while the AI was writing.
  if (end < 0) return false;
  const { tr } = state;
  if (line.type.name === 'listItem') {
    if (list >= 0) tr.insert(list, line);
    else {
      const points = schema.nodes.bulletList?.create(null, line) as Node;
      if (blank) tr.replaceWith(blank.from, blank.to, points);
      else tr.insert(end, points);
    }
  } else if (line.type.name === 'paragraph') {
    if (blank) tr.replaceWith(blank.from, blank.to, line);
    else tr.insert(end, line);
  } else {
    if (part < 0) return false;
    tr.insert(part, line);
  }
  view.dispatch(tr);
  return true;
}

export async function* eventsIn(
  body: ReadableStream<Uint8Array<ArrayBuffer>>,
): AsyncIterable<DraftEvent> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    const lines = (rest + value).split('\n');
    rest = lines.pop() ?? '';
    for (const line of lines) yield JSON.parse(line);
  }
}

interface Options {
  data: EditorData;
  proofs: Proofs;
  /** Saves the text, so that the server sees which sections are empty. */
  save(): Promise<void>;
  /** Shows the marks of the lines again. */
  refresh(): void;
}

/** The place where a call becomes a draft. It is beside the page when no line is selected. */
export function draftPanel(editor: Editor, { data, proofs, save, refresh }: Options) {
  const isSample = data.mode === 'sample';
  let sources: SourceNote[] = data.sources;
  const input = make('textarea', {
    className: 'input',
    rows: 7,
    maxLength: 300_000,
    disabled: data.ai === null,
  });
  if (isSample) input.value = SAMPLE_CALL;
  const status = make('p', { role: 'status', className: 'soft' });
  const error = make('p', { className: 'error', role: 'alert' });
  const list = make('ul', { className: 'rows' });
  const savedTitle = make('h3', { textContent: t.saved });

  const start = button(t.write, 'button', () => void write());
  const showSources = () => {
    savedTitle.hidden = sources.length === 0;
    list.replaceChildren(
      ...sources.map(({ id, kind, createdAt, words }) => {
        const day = formatDate(dateIn(undefined, createdAt), 'en');
        const remove = button(t.remove, 'button button-quiet', async () => {
          if (!(await post(`/sources/${id}/delete`))?.ok) return;
          sources = sources.filter((source) => source.id !== id);
          if (sources.length === 0) proofs.forget();
          proofs.setSources(sources.length);
          showSources();
          refresh();
          announce(t.removed);
        });
        remove.ariaLabel = `${t.remove}: ${t.kinds[kind]}, ${day}`;
        const text = make(
          'span',
          {},
          make('strong', { textContent: t.kinds[kind] }),
          make('br'),
          make('span', { className: 'soft', textContent: `${day}, ${t.words(words)}` }),
        );
        return make('li', {}, text, remove);
      }),
    );
    start.textContent = input.value.trim() || sources.length === 0 ? t.write : t.again;
  };
  input.addEventListener('input', () => {
    error.textContent = '';
    showSources();
  });

  const busy = (isBusy: boolean) => {
    start.disabled = isBusy;
    input.readOnly = isBusy;
    status.textContent = isBusy ? t.writing : '';
  };

  async function write() {
    const text = input.value.trim();
    error.textContent = '';
    if (!text && sources.length === 0) {
      error.textContent = t.errors['no-source'] ?? '';
      input.focus();
      return;
    }
    busy(true);
    await save();
    const response = await post(`${data.address}/draft`, { text });
    if (!response?.ok || !response.body) {
      const reason = (await response?.json().catch(() => null))?.error;
      busy(false);
      error.textContent = t.errors[reason] ?? t.failed;
      if (text && response && reason !== 'long') await reload();
      return;
    }
    let count = 0;
    let checks = 0;
    let isComplete = false;
    proofs.setSources(1);
    try {
      for await (const event of eventsIn(response.body)) {
        if (event.type === 'end') isComplete = true;
        if (event.type === 'nothing') proofs.emptyHeadings.add(event.headingId);
        if (event.type !== 'line') continue;
        const { headingId, line, quote } = event;
        if (quote) proofs.add(line.attrs?.id, quote);
        if (!insertLine(editor, headingId, line)) continue;
        count++;
        if (JSON.stringify(line).includes('"needsCheck":true')) checks++;
      }
    } catch {
      // The connection ended. The lines that are here stay.
    }
    busy(false);
    refresh();
    if (isComplete) status.textContent = count ? t.done(count, checks) : t.none;
    else error.textContent = t.failed;
    await reload();
  }

  /** The text is a saved source now, so the field is free for another call. */
  async function reload() {
    if (isSample) return;
    try {
      const answer = await fetch(`/projects/${data.projectId}/sources`);
      if (!answer.ok) return;
      sources = await answer.json();
      input.value = '';
      proofs.setSources(sources.length);
      showSources();
    } catch {
      // Without a connection, the text stays in the field.
    }
  }

  showSources();
  if (data.ai === null) {
    return make(
      'section',
      { className: 'stack' },
      make('h2', { textContent: t.title }),
      make('p', { className: 'soft', textContent: t.noAi }),
      savedTitle,
      list,
    );
  }
  return make(
    'section',
    { className: 'stack' },
    make('h2', { textContent: t.title }),
    make('p', { className: 'soft', textContent: t.hint }),
    make(
      'div',
      { className: 'field' },
      make('label', {}, make('span', { textContent: t.text }), input),
    ),
    make('p', {
      className: 'soft',
      textContent: isSample ? en.sample.ai : `${t.goesTo(data.ai)} ${t.stays}`,
    }),
    start,
    status,
    error,
    savedTitle,
    list,
  );
}

/** Says that a line from the AI is right, or takes that back with undo. */
export function confirmLine(editor: Editor, id: string) {
  const line = findLine(editor.state, id);
  if (line)
    editor.view.dispatch(editor.state.tr.setNodeAttribute(line.position, 'needsCheck', false));
}
