import type { Child } from 'hono/jsx';
import { choicesIn } from '../documents/missing';
import { totalOf } from '../documents/scope';
import type {
  DocJson,
  ImageAttrs,
  ItemAttrs,
  OptionAttrs,
  QuestionAttrs,
  TaskAttrs,
} from '../editor/schema';
import type { CustomerWords } from '../i18n/customer';
import { formatDate } from '../lib/days';
import { formatPrice } from '../lib/money';
import { videoIn } from '../lib/video';
import type { Answers } from '../sending/answers';
import { type Changes, textOf } from '../sending/compare';
import { Checklist, Options, Questions } from './answers';

interface DocumentProps {
  content: DocJson;
  currency: string;
  words: CustomerWords;
  /** Makes ids that are different for each document on the page. */
  prefix: string;
  changes?: Changes | null;
  /** Shows the words of the earlier version too. */
  showsOld?: boolean;
  seller: string;
  /** Where the pictures are, such as "/images". */
  images: string;
  answers: Answers;
  /** The id of the form for answers. Null shows them only. */
  form: string | null;
  /** What stands below a line, such as its comments. */
  below?: (line: DocJson) => Child;
}

const children = (part: DocJson) => (part.content ?? []) as DocJson[];

const Inline = ({ part }: { part: DocJson }) => (
  <>
    {children(part).map((child) => {
      if (child.type === 'hardBreak') return <br />;
      return (child.marks ?? []).reduce<Child>((inner, { type, attrs }) => {
        if (type === 'bold') return <strong>{inner}</strong>;
        if (type === 'italic') return <em>{inner}</em>;
        if (type !== 'link') return inner;
        return (
          <a href={attrs?.href} rel="noopener noreferrer nofollow" target="_blank">
            {inner}
          </a>
        );
      }, child.text);
    })}
  </>
);

const isEmpty = (part: DocJson) => part.type === 'paragraph' && !part.content?.length;

/** The date and the price of an item, as words. */
export function itemFacts(item: DocJson, currency: string, words: CustomerWords) {
  const { price, isIncluded, dueOn, isUndated } = item.attrs as ItemAttrs;
  return {
    date: isUndated ? words.noDate : dueOn ? formatDate(dueOn, words.locale) : '',
    price: isIncluded
      ? words.included
      : price === null
        ? words.noPrice
        : formatPrice(price, currency, words.locale),
  };
}

export const DocumentText = (props: DocumentProps) => {
  const { content, currency, words, prefix, changes, showsOld, below } = props;
  const { seller, answers, form, images } = props;

  const Tag = ({ line }: { line: DocJson }) => {
    const change = changes?.lines.get(line.attrs?.id);
    return change ? (
      <span class="mark-changed">{change.kind === 'new' ? words.isNew : words.isChanged}</span>
    ) : null;
  };
  const Before = ({ line }: { line: DocJson }) => {
    const change = changes?.lines.get(line.attrs?.id);
    if (!showsOld || change?.kind !== 'changed') return null;
    return (
      <p class="before">
        <span class="visually-hidden">{words.before}: </span>
        <del>{describe(change.before)}</del>
      </p>
    );
  };
  const describe = (line: DocJson) => {
    if (line.type === 'question') {
      return [textOf(line), ...choicesIn((line.attrs as QuestionAttrs).choices)].join(' · ');
    }
    if (line.type === 'option') {
      const { price, effort, account, limits } = line.attrs as OptionAttrs;
      const cost = price === null ? '' : formatPrice(price, currency, words.locale);
      return [textOf(line), cost, effort, account, limits].filter(Boolean).join(' · ');
    }
    if (line.type === 'task') {
      const { owner, dueOn } = line.attrs as TaskAttrs;
      const who = owner === 'customer' ? words.you : seller;
      const date = dueOn ? formatDate(dueOn, words.locale) : '';
      return [textOf(line), who, date].filter(Boolean).join(' · ');
    }
    if (line.type !== 'scopeItem') return textOf(line);
    const { date, price } = itemFacts(line, currency, words);
    return [textOf(line), date, price].filter(Boolean).join(' · ');
  };
  const lineProps = (line: DocJson, name = 'line') => ({
    id: `${prefix}-${line.attrs?.id}`,
    class: changes?.lines.has(line.attrs?.id) ? `${name} is-changed` : name,
  });

  const Item = ({ item }: { item: DocJson }) => {
    const [title] = children(item);
    const { date, price } = itemFacts(item, currency, words);
    const { effort, assumptions } = item.attrs as ItemAttrs;
    return (
      <li {...lineProps(item, 'offer')}>
        <div class="offer-text">
          <h3>
            {title && <Inline part={title} />} <Tag line={item} />
          </h3>
          <Details line={item} />
          {effort && (
            <p class="soft">
              {words.effort}: {effort}
            </p>
          )}
          {assumptions && (
            <p class="soft">
              {words.assumptions}: {assumptions}
            </p>
          )}
          <Before line={item} />
        </div>
        <span class="offer-date">{date}</span>
        <strong class="offer-price">{price}</strong>
        {below && <div class="offer-below">{below(item)}</div>}
      </li>
    );
  };

  const Details = ({ line }: { line: DocJson }) => (
    <>
      {children(children(line)[1] ?? { type: 'itemDetails' })
        .filter((part) => !isEmpty(part))
        .map((part) => (
          <p class="soft">
            <Inline part={part} />
          </p>
        ))}
    </>
  );
  const answerProps = {
    words,
    answers,
    form,
    seller,
    currency,
    lineProps,
    title: (line: DocJson) => (
      <>
        <Inline part={children(line)[0] ?? { type: 'itemTitle' }} /> <Tag line={line} />
      </>
    ),
    details: (line: DocJson) => <Details line={line} />,
    after: (line: DocJson) => (
      <>
        <Before line={line} />
        {below?.(line)}
      </>
    ),
  };

  const Part = ({ part }: { part: DocJson }): Child => {
    switch (part.type) {
      case 'scope':
        return (
          <div class="offers">
            <ul>
              {children(part).map((item) => (
                <Item item={item} />
              ))}
            </ul>
            <p class="offers-total">
              <span>{words.total}</span>
              <strong>{formatPrice(totalOf(part), currency, words.locale)}</strong>
            </p>
          </div>
        );
      case 'questions':
        return <Questions {...answerProps} part={part} />;
      case 'options':
        return <Options {...answerProps} part={part} />;
      case 'checklist':
        return <Checklist {...answerProps} part={part} />;
      case 'heading': {
        const Heading = part.attrs?.level === 3 ? 'h3' : 'h2';
        return (
          <div {...lineProps(part)}>
            <Heading>
              <Inline part={part} /> <Tag line={part} />
            </Heading>
            <Before line={part} />
          </div>
        );
      }
      case 'paragraph':
        return isEmpty(part) ? null : (
          <div {...lineProps(part)}>
            <p>
              <Inline part={part} /> <Tag line={part} />
            </p>
            <Before line={part} />
            {below?.(part)}
          </div>
        );
      case 'bulletList':
      case 'orderedList': {
        const List = part.type === 'orderedList' ? 'ol' : 'ul';
        return (
          <List>
            {children(part).map((entry) => (
              <li {...lineProps(entry)}>
                {children(entry).map((inner) =>
                  inner.type === 'paragraph' ? (
                    <p>
                      <Inline part={inner} />
                    </p>
                  ) : (
                    <Part part={inner} />
                  ),
                )}
                <Tag line={entry} />
                <Before line={entry} />
                {below?.(entry)}
              </li>
            ))}
          </List>
        );
      }
      case 'video': {
        const video = videoIn(part.attrs?.url);
        return video ? (
          <div {...lineProps(part)}>
            <a
              class="button button-quiet"
              href={part.attrs?.url}
              rel="noopener noreferrer nofollow"
              target="_blank"
            >
              {words.watch}
            </a>
            {below?.(part)}
          </div>
        ) : null;
      }
      case 'image': {
        const { file, alt, width, height } = part.attrs as ImageAttrs;
        return (
          <div {...lineProps(part)}>
            <img src={`${images}/${file}`} alt={alt} width={width} height={height} />
            <Tag line={part} />
            <Before line={part} />
            {below?.(part)}
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div class="text">
      {children(content).map((part) => (
        <Part part={part} />
      ))}
      {showsOld && !!changes?.removed.length && (
        <section class="removed">
          <h3>{words.removed}</h3>
          {changes.removed.map((line) => (
            <p class="before">
              <del>{describe(line)}</del>
            </p>
          ))}
        </section>
      )}
    </div>
  );
};
