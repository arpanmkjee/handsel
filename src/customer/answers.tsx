import type { Child } from 'hono/jsx';
import { choicesIn } from '../documents/missing';
import type { DocJson, OptionAttrs, QuestionAttrs, TaskAttrs } from '../editor/schema';
import type { CustomerWords } from '../i18n/customer';
import { formatDate } from '../lib/days';
import { formatPrice } from '../lib/money';
import { type Answers, fieldOf, MAX_LONG } from '../sending/answers';

export interface AnswerProps {
  words: CustomerWords;
  answers: Answers;
  /** The id of the form that sends the answers. Null shows them only. */
  form: string | null;
  seller: string;
  currency: string;
  /** Title, details, mark and comments of a line are the same for all kinds. */
  title: (line: DocJson) => Child;
  details: (line: DocJson) => Child;
  after: (line: DocJson) => Child;
  lineProps: (line: DocJson, name: string) => { id: string; class: string };
}

const lines = (part: DocJson) => (part.content ?? []) as DocJson[];

const Given = ({ value, words }: { value: string; words: CustomerWords }) => (
  <p class={value ? 'given' : 'given soft'}>{value || words.noAnswer}</p>
);

const QuestionField = ({ line, words, answers, form }: AnswerProps & { line: DocJson }) => {
  const { id, kind, choices } = line.attrs as QuestionAttrs;
  const value = answers[id] ?? '';
  const name = fieldOf(id);
  const label = `title-${id}`;
  if (!form) return <Given value={value.replaceAll('\n', ', ')} words={words} />;
  if (kind === 'short') {
    return (
      <input
        class="input"
        name={name}
        form={form}
        value={value}
        maxlength={500}
        aria-labelledby={label}
      />
    );
  }
  if (kind === 'long') {
    return (
      <textarea
        class="input"
        name={name}
        form={form}
        rows={4}
        maxlength={MAX_LONG}
        aria-labelledby={label}
      >
        {value}
      </textarea>
    );
  }
  const chosen = value.split('\n');
  return (
    <fieldset aria-labelledby={label}>
      <p class="soft">{kind === 'one' ? words.chooseOne : words.chooseMany}</p>
      {choicesIn(choices).map((choice) => (
        <label class="check">
          <input
            type={kind === 'one' ? 'radio' : 'checkbox'}
            name={name}
            form={form}
            value={choice}
            checked={chosen.includes(choice)}
          />
          {choice}
        </label>
      ))}
    </fieldset>
  );
};

export const Questions = (props: AnswerProps & { part: DocJson }) => (
  <ol class="questions">
    {lines(props.part).map((line) => (
      <li {...props.lineProps(line, 'question')}>
        <h3 id={`title-${line.attrs?.id}`}>{props.title(line)}</h3>
        {props.details(line)}
        <QuestionField {...props} line={line} />
        {props.after(line)}
      </li>
    ))}
  </ol>
);

/** Two or three choices side by side. The customer takes one of them. */
export const Options = (props: AnswerProps & { part: DocJson }) => {
  const { part, words, answers, form, currency } = props;
  const chosen = answers[part.attrs?.id];
  return (
    <div class="options">
      {lines(part).map((line) => {
        const { id, price, checkedOn, link, effort, account, limits } = line.attrs as OptionAttrs;
        const facts = [
          [words.setUp, effort],
          [words.account, account],
          [words.limits, limits],
        ].filter(([, value]) => value);
        return (
          <section {...props.lineProps(line, chosen === id ? 'option is-chosen' : 'option')}>
            <h3 id={`title-${id}`}>{props.title(line)}</h3>
            <p class="option-price">
              <strong>
                {price === null ? words.noPrice : formatPrice(price, currency, words.locale)}
              </strong>{' '}
              {price !== null && words.eachMonth}
            </p>
            {(checkedOn || link) && (
              <p class="soft">
                {checkedOn && words.checkedOn(formatDate(checkedOn, words.locale))}
                {checkedOn && link && '. '}
                {link && (
                  <a href={link} rel="noopener noreferrer nofollow" target="_blank">
                    {words.pricePage}
                  </a>
                )}
              </p>
            )}
            {props.details(line)}
            {facts.length > 0 && (
              <dl>
                {facts.map(([name, value]) => (
                  <div>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {form ? (
              <label class="check">
                <input
                  type="radio"
                  name={fieldOf(part.attrs?.id)}
                  form={form}
                  value={id}
                  checked={chosen === id}
                  aria-describedby={`title-${id}`}
                />
                {words.choose}
              </label>
            ) : (
              chosen === id && (
                <p>
                  <strong>{words.chosen}</strong>
                </p>
              )
            )}
            {props.after(line)}
          </section>
        );
      })}
    </div>
  );
};

export const Checklist = (props: AnswerProps & { part: DocJson }) => {
  const { part, words, answers, form, seller } = props;
  return (
    <div>
      <p class="soft">{words.noPasswords(seller)}</p>
      <ul class="tasks">
        {lines(part).map((line) => {
          const { id, owner, dueOn } = line.attrs as TaskAttrs;
          const isDone = answers[id] === 'yes';
          const isTheirs = owner === 'customer';
          return (
            <li {...props.lineProps(line, 'task')}>
              {isTheirs && form ? (
                <input
                  type="checkbox"
                  name={fieldOf(id)}
                  form={form}
                  value="yes"
                  checked={isDone}
                  aria-labelledby={`title-${id}`}
                />
              ) : (
                <span class="task-mark" aria-hidden="true">
                  {isDone ? '✓' : ''}
                </span>
              )}
              <div>
                <h3 id={`title-${id}`}>{props.title(line)}</h3>
                <p class="soft">
                  {[
                    isTheirs ? words.you : seller,
                    dueOn && words.readyBy(formatDate(dueOn, words.locale)),
                    isTheirs && !form && (isDone ? words.done : words.notDone),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {props.details(line)}
                {props.after(line)}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
