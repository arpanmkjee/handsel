import {
  AlignmentType,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  type IParagraphOptions,
  type IRunOptions,
  LevelFormat,
  Packer,
  Paragraph,
  type ParagraphChild,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { itemFacts } from '../customer/document';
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
import type { Picture } from '../images/repository';
import { formatDate } from '../lib/days';
import { formatPrice } from '../lib/money';
import type { Answers } from '../sending/answers';
import type { SentBody } from '../sending/state';

const GREEN = '12382F';
/** In pixels, between the margins of a page. */
const PAGE_WIDTH = 600;

const children = (part: DocJson | undefined) => (part?.content ?? []) as DocJson[];

/** Makes the small pieces. Word needs the direction on each line and on each word. */
function piecesFor(isRtl: boolean) {
  const line = (content: string | IParagraphOptions) => {
    const options = typeof content === 'string' ? { children: [run(content)] } : content;
    return new Paragraph(isRtl ? { ...options, bidirectional: true } : options);
  };
  const run = (content: string | IRunOptions) => {
    const options = typeof content === 'string' ? { text: content } : content;
    return new TextRun(isRtl ? { ...options, rightToLeft: true } : options);
  };
  const runs = (part: DocJson | undefined): ParagraphChild[] =>
    children(part).map((child) => {
      if (child.type === 'hardBreak') return new TextRun({ break: 1 });
      const marks = child.marks ?? [];
      const has = (type: string) => marks.some((mark) => mark.type === type);
      const link = marks.find((mark) => mark.type === 'link')?.attrs?.href;
      const words = run({
        text: child.text ?? '',
        bold: has('bold'),
        italics: has('italic'),
        ...(link ? { style: 'Hyperlink' } : {}),
      });
      return link ? new ExternalHyperlink({ link, children: [words] }) : words;
    });
  const cell = (content: Paragraph[], width: number) =>
    new TableCell({
      children: content.length ? content : [line('')],
      width: { size: width, type: WidthType.PERCENTAGE },
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
    });
  return { line, run, runs, cell };
}

interface Extras {
  answers?: Answers;
  pictures?: ReadonlyMap<string, Picture>;
}

/** A copy for Word. It has the words, the tables and the prices, with a simple layout. */
export async function toDocx(
  { title, seller, customer, currency, expiresOn, content }: SentBody,
  words: CustomerWords,
  { answers = {}, pictures = new Map() }: Extras = {},
): Promise<ArrayBuffer> {
  const isRtl = words.locale.startsWith('ar');
  const { line, run, runs, cell } = piecesFor(isRtl);
  const right = (text: string, bold = false) =>
    line({ alignment: AlignmentType.END, children: [run({ text, bold })] });
  // Each numbered list starts at one again.
  let lists = 0;

  const items = (scope: DocJson) =>
    new Table({
      visuallyRightToLeft: isRtl,
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        ...children(scope).map((item) => {
          const [name, details] = children(item);
          const { date, price } = itemFacts(item, currency, words);
          const { effort, assumptions } = item.attrs as ItemAttrs;
          const notes = [
            effort && `${words.effort}: ${effort}`,
            assumptions && `${words.assumptions}: ${assumptions}`,
          ].filter(Boolean) as string[];
          return new TableRow({
            cantSplit: true,
            children: [
              cell(
                [
                  line({ heading: HeadingLevel.HEADING_3, children: runs(name) }),
                  ...children(details).map((part) => line({ children: runs(part) })),
                  ...notes.map((note) => line(note)),
                ],
                60,
              ),
              cell([line(date)], 20),
              cell([right(price, true)], 20),
            ],
          });
        }),
        new TableRow({
          children: [
            cell([line({ children: [run({ text: words.total, bold: true })] })], 60),
            cell([], 20),
            cell([right(formatPrice(totalOf(scope), currency, words.locale), true)], 20),
          ],
        }),
      ],
    });

  const note = (text: string) => line({ children: [run({ text, italics: true })] });
  const entry = (entryLine: DocJson) => [
    line({ heading: HeadingLevel.HEADING_3, children: runs(children(entryLine)[0]) }),
    ...children(children(entryLine)[1])
      .filter((inner) => inner.content?.length)
      .map((inner) => line({ children: runs(inner) })),
  ];
  const question = (entryLine: DocJson) => {
    const { id, choices } = entryLine.attrs as QuestionAttrs;
    const answer = answers[id]?.split('\n').map((text) => line(text));
    const open = choicesIn(choices).map((choice) => line(`☐ ${choice}`));
    return [...entry(entryLine), ...(answer ?? open), line('')];
  };
  const option = (entryLine: DocJson, isChosen: boolean) => {
    const { price, checkedOn, link, effort, account, limits } = entryLine.attrs as OptionAttrs;
    const cost = price === null ? words.noPrice : formatPrice(price, currency, words.locale);
    const facts = [
      price === null ? cost : `${cost} ${words.eachMonth}`,
      checkedOn && words.checkedOn(formatDate(checkedOn, words.locale)),
      link,
      effort && `${words.setUp}: ${effort}`,
      account && `${words.account}: ${account}`,
      limits && `${words.limits}: ${limits}`,
    ].filter(Boolean) as string[];
    return [
      ...entry(entryLine),
      ...facts.map((fact) => line(fact)),
      ...(isChosen ? [note(words.chosen)] : []),
      line(''),
    ];
  };
  const task = (entryLine: DocJson) => {
    const { id, owner, dueOn } = entryLine.attrs as TaskAttrs;
    const facts = [
      owner === 'customer' ? customer : seller,
      dueOn && words.readyBy(formatDate(dueOn, words.locale)),
      answers[id] === 'yes' && words.done,
    ];
    return [...entry(entryLine), line(facts.filter(Boolean).join(' · ')), line('')];
  };

  const blocks = (part: DocJson, list?: { reference: string; instance: number }, level = 0) => {
    const found: (Paragraph | Table)[] = [];
    const numbering = list && { ...list, level: Math.min(level, 3) };
    for (const child of children(part)) {
      if (child.type === 'heading') {
        const heading = child.attrs?.level === 3 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_1;
        found.push(line({ heading, children: runs(child) }));
      } else if (child.type === 'paragraph') {
        found.push(
          line({
            children: runs(child),
            spacing: { after: list ? 40 : 160 },
            ...(numbering ? { numbering } : {}),
          }),
        );
      } else if (child.type === 'bulletList' || child.type === 'orderedList') {
        lists += 1;
        const reference = child.type === 'orderedList' ? 'numbers' : 'points';
        for (const entry of children(child)) {
          found.push(...blocks(entry, { reference, instance: lists }, list ? level + 1 : 0));
        }
      } else if (child.type === 'scope') {
        found.push(items(child), line(''));
      } else if (child.type === 'questions') {
        found.push(...children(child).flatMap(question));
      } else if (child.type === 'options') {
        const chosen = answers[child.attrs?.id];
        found.push(...children(child).flatMap((one) => option(one, one.attrs?.id === chosen)));
      } else if (child.type === 'checklist') {
        found.push(...children(child).flatMap(task));
      } else if (child.type === 'image') {
        const { file, alt, width, height } = child.attrs as ImageAttrs;
        const picture = pictures.get(file);
        if (!picture) continue;
        const scale = Math.min(1, PAGE_WIDTH / width);
        const image = new ImageRun({
          type: picture.type === 'image/png' ? 'png' : 'jpg',
          data: picture.bytes,
          transformation: {
            width: Math.round(width * scale),
            height: Math.round(height * scale),
          },
          altText: { name: alt, title: alt, description: alt },
        });
        found.push(line({ children: [image], spacing: { after: 160 } }));
      } else if (child.type === 'video') {
        const link = String(child.attrs?.url);
        found.push(
          line({
            children: [
              new ExternalHyperlink({
                link,
                children: [run({ text: `${words.watch}: ${link}`, style: 'Hyperlink' })],
              }),
            ],
          }),
        );
      }
    }
    return found;
  };

  const levels = (
    format: (typeof LevelFormat)[keyof typeof LevelFormat],
    text: (n: number) => string,
  ) =>
    [0, 1, 2, 3].map((level) => ({
      level,
      format,
      text: text(level + 1),
      style: { paragraph: { indent: { left: 480 * (level + 1), hanging: 280 } } },
    }));

  const file = new Document({
    title,
    creator: seller,
    styles: {
      default: {
        document: { run: { font: isRtl ? 'Arial' : 'Calibri', size: 22 } },
        title: { run: { size: 52, color: GREEN }, paragraph: { spacing: { after: 80 } } },
        heading1: {
          run: { size: 34, color: GREEN },
          paragraph: { spacing: { before: 320, after: 100 } },
        },
        heading2: {
          run: { size: 26, color: GREEN },
          paragraph: { spacing: { before: 200, after: 60 } },
        },
        heading3: { run: { size: 24, bold: true, color: GREEN } },
      },
    },
    numbering: {
      config: [
        { reference: 'points', levels: levels(LevelFormat.BULLET, () => '•') },
        { reference: 'numbers', levels: levels(LevelFormat.DECIMAL, (n) => `%${n}.`) },
      ],
    },
    sections: [
      {
        children: [
          line({ heading: HeadingLevel.TITLE, children: [run(title)] }),
          line(`${seller} ${words.forCustomer} ${customer}`),
          ...(expiresOn ? [line(words.expires(formatDate(expiresOn, words.locale)))] : []),
          line(''),
          ...blocks(content),
        ],
      },
    ],
  });
  return Packer.toArrayBuffer(file);
}
