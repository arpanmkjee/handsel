import { choicesIn } from '../documents/missing';
import type { DocJson, QuestionAttrs, TaskAttrs } from '../editor/schema';
import { textOf } from './compare';
import type { SentBody } from './state';

/** Answers of the customer, by the id of the line. An empty text means "no answer". */
export type Answers = Record<string, string>;

/** The name of the form field for a line. */
export const fieldOf = (lineId: string) => `a:${lineId}`;

const MAX_SHORT = 500;
export const MAX_LONG = 5000;

type Check = (values: string[]) => string | null;

const text =
  (max: number): Check =>
  ([value = '']) =>
    value.trim().slice(0, max);
const oneOf =
  (allowed: string[]): Check =>
  ([value = '']) =>
    value === '' || allowed.includes(value) ? value : null;
const someOf =
  (allowed: string[]): Check =>
  (values) =>
    values.every((value) => allowed.includes(value))
      ? allowed.filter((choice) => values.includes(choice)).join('\n')
      : null;

const children = (part: DocJson) => (part.content ?? []) as DocJson[];

/** Everything that the customer can answer, choose or tick in this text. */
export function fieldsIn(content: DocJson): Map<string, Check> {
  const fields = new Map<string, Check>();
  for (const part of children(content)) {
    if (part.type === 'options') {
      fields.set(part.attrs?.id, oneOf(children(part).map(({ attrs }) => attrs?.id)));
    }
    for (const line of children(part)) {
      if (line.type === 'question') {
        const { id, kind, choices } = line.attrs as QuestionAttrs;
        const allowed = choicesIn(choices);
        fields.set(
          id,
          kind === 'one'
            ? oneOf(allowed)
            : kind === 'many'
              ? someOf(allowed)
              : text(kind === 'short' ? MAX_SHORT : MAX_LONG),
        );
      }
      if (line.type === 'task' && (line.attrs as TaskAttrs).owner === 'customer') {
        fields.set(line.attrs?.id, oneOf(['yes']));
      }
    }
  }
  return fields;
}

/** Reads the answers from a form. "only" names the lines that changed. Null means a wrong answer. */
export function readAnswers(content: DocJson, form: FormData, only: string[] = []): Answers | null {
  const answers: Answers = {};
  for (const [lineId, check] of fieldsIn(content)) {
    if (only.length && !only.includes(lineId)) continue;
    const values = form.getAll(fieldOf(lineId)).filter((value) => typeof value === 'string');
    // Browsers send "\r\n" for a new line.
    const value = check(values.map((one) => one.replaceAll('\r\n', '\n')));
    if (value === null) return null;
    answers[lineId] = value;
  }
  return answers;
}

/** What the customer must still do before the last step, or null. */
export function openChoice({ content, action }: SentBody, answers: Answers) {
  for (const part of children(content)) {
    if (part.type === 'options' && part.content?.length && !answers[part.attrs?.id])
      return 'option';
    if (part.type !== 'checklist' || action !== 'complete') continue;
    const isOpen = children(part).some(
      ({ attrs }) => attrs?.owner === 'customer' && answers[attrs.id] !== 'yes',
    );
    if (isOpen) return 'task';
  }
  return null;
}

/** Questions with their answers, as the freelancer and the AI read them. */
export const answersAsText = (content: DocJson, answers: Answers): string =>
  children(content)
    .flatMap(children)
    .filter(({ type, attrs }) => type === 'question' && answers[attrs?.id])
    .map((line) => {
      const [title] = children(line);
      return `${title ? textOf(title) : ''}\n${answers[line.attrs?.id]?.replaceAll('\n', ', ')}`;
    })
    .join('\n\n');
