import {
  AlignmentType,
  Document,
  ExternalHyperlink,
  HeadingLevel,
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
import { totalOf } from '../documents/scope';
import type { DocJson, ItemAttrs } from '../editor/schema';
import type { CustomerWords } from '../i18n/customer';
import { formatDate } from '../lib/days';
import { formatPrice } from '../lib/money';
import type { SentBody } from '../sending/state';

const GREEN = '12382F';

const children = (part: DocJson | undefined) => (part?.content ?? []) as DocJson[];

function runs(part: DocJson | undefined): ParagraphChild[] {
  return children(part).map((child) => {
    if (child.type === 'hardBreak') return new TextRun({ break: 1 });
    const marks = child.marks ?? [];
    const has = (type: string) => marks.some((mark) => mark.type === type);
    const link = marks.find((mark) => mark.type === 'link')?.attrs?.href;
    const run = new TextRun({
      text: child.text ?? '',
      bold: has('bold'),
      italics: has('italic'),
      ...(link ? { style: 'Hyperlink' } : {}),
    });
    return link ? new ExternalHyperlink({ link, children: [run] }) : run;
  });
}

const cell = (content: Paragraph[], width: number) =>
  new TableCell({
    children: content.length ? content : [new Paragraph('')],
    width: { size: width, type: WidthType.PERCENTAGE },
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
  });

/** A copy for Word. It has the words, the tables and the prices, with a simple layout. */
export async function toDocx(
  { title, seller, customer, currency, expiresOn, content }: SentBody,
  words: CustomerWords,
): Promise<ArrayBuffer> {
  const right = (text: string, bold = false) =>
    new Paragraph({ alignment: AlignmentType.END, children: [new TextRun({ text, bold })] });
  // Each numbered list starts at one again.
  let lists = 0;

  const items = (scope: DocJson) =>
    new Table({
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
                  new Paragraph({ heading: HeadingLevel.HEADING_3, children: runs(name) }),
                  ...children(details).map((part) => new Paragraph({ children: runs(part) })),
                  ...notes.map((note) => new Paragraph(note)),
                ],
                60,
              ),
              cell([new Paragraph(date)], 20),
              cell([right(price, true)], 20),
            ],
          });
        }),
        new TableRow({
          children: [
            cell(
              [new Paragraph({ children: [new TextRun({ text: words.total, bold: true })] })],
              60,
            ),
            cell([], 20),
            cell([right(formatPrice(totalOf(scope), currency, words.locale), true)], 20),
          ],
        }),
      ],
    });

  const blocks = (part: DocJson, list?: { reference: string; instance: number }, level = 0) => {
    const found: (Paragraph | Table)[] = [];
    const numbering = list && { ...list, level: Math.min(level, 3) };
    for (const child of children(part)) {
      if (child.type === 'heading') {
        const heading = child.attrs?.level === 3 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_1;
        found.push(new Paragraph({ heading, children: runs(child) }));
      } else if (child.type === 'paragraph') {
        found.push(
          new Paragraph({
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
        found.push(items(child), new Paragraph(''));
      } else if (child.type === 'video') {
        const link = String(child.attrs?.url);
        found.push(
          new Paragraph({
            children: [
              new ExternalHyperlink({
                link,
                children: [new TextRun({ text: `${words.watch}: ${link}`, style: 'Hyperlink' })],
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
        document: { run: { font: 'Calibri', size: 22 } },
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
          new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(title)] }),
          new Paragraph(`${seller} ${words.forCustomer} ${customer}`),
          ...(expiresOn ? [new Paragraph(words.expires(formatDate(expiresOn, words.locale)))] : []),
          new Paragraph(''),
          ...blocks(content),
        ],
      },
    ],
  });
  return Packer.toArrayBuffer(file);
}
