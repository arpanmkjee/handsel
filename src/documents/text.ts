import {
  type DocJson,
  ENTRIES,
  type ItemAttrs,
  type OptionAttrs,
  type QuestionAttrs,
  type TaskAttrs,
} from '../editor/schema';
import { en } from '../i18n/en';

const textIn = (part: DocJson): string =>
  part.text ?? (part.content ?? []).map((child) => textIn(child as DocJson)).join('');

/** The complete document as plain text, with prices and dates. */
export function plainText(title: string, content: DocJson, format: (price: number) => string) {
  const lines: string[] = [title];
  const add = (part: DocJson) => {
    if (part.type === 'scopeItem') {
      const { price, isIncluded, dueOn, isUndated } = part.attrs as ItemAttrs;
      const [itemTitle, details] = part.content as DocJson[];
      const cost = isIncluded ? 'Included' : price === null ? '' : format(price);
      const date = isUndated ? 'No date' : (dueOn ?? '');
      lines.push([textIn(itemTitle as DocJson), date, cost].filter(Boolean).join(' · '));
      details?.content?.forEach((line) => {
        add(line as DocJson);
      });
    } else if (ENTRIES.includes(part.type)) {
      const { price, choices, dueOn } = part.attrs as Partial<
        OptionAttrs & QuestionAttrs & TaskAttrs
      >;
      const [entryTitle, details] = part.content as DocJson[];
      const cost = typeof price === 'number' ? format(price) : '';
      lines.push([textIn(entryTitle as DocJson), dueOn, cost].filter(Boolean).join(' · '));
      add(details as DocJson);
      if (choices) lines.push(choices);
    } else if (part.type === 'video') lines.push(String(part.attrs?.url));
    else if (part.type === 'image') lines.push(`[${part.attrs?.alt || en.editor.insert.image}]`);
    else if (part.type === 'paragraph' || part.type === 'heading') lines.push(textIn(part));
    else
      part.content?.forEach((child) => {
        add(child as DocJson);
      });
  };
  add(content);
  return lines.filter(Boolean).join('\n');
}
