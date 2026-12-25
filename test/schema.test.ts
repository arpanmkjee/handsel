import { describe, expect, it } from 'vitest';
import { checkDocument } from '../src/editor/schema';
import { doc, item, paragraph, scope, withItem, withLink } from './documents';

describe('checkDocument', () => {
  it('returns a correct document without changes', () => {
    expect(checkDocument(withItem())).toEqual(withItem());
  });

  it.each([{ price: -5 }, { price: 1.5 }, { price: '5' }, { price: 1e12 }])(
    'refuses the price in %o',
    (attrs) => expect(checkDocument(withItem(attrs as never))).toBeNull(),
  );

  it.each([
    { price: 5, isIncluded: true },
    { dueOn: '2027-01-29', isUndated: true },
    { dueOn: '2027-02-30' },
    { isIncluded: 'yes' },
    { effort: 'x'.repeat(201) },
  ])('refuses an item with %o', (attrs) => {
    expect(checkDocument(withItem(attrs as never))).toBeNull();
  });

  it('accepts an item without a price or a date', () => {
    expect(checkDocument(withItem({ price: null, dueOn: null }))).not.toBeNull();
    expect(
      checkDocument(withItem({ price: null, isIncluded: true, dueOn: null, isUndated: true })),
    ).not.toBeNull();
  });

  it.each([
    'javascript:alert(1)',
    ' JaVaScRiPt:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,x',
    '//evil.example',
    '',
    7,
  ])('refuses the link %j', (href) => expect(checkDocument(withLink(href as string))).toBeNull());

  it.each(['https://example.com', 'http://example.com/a?b=c', 'mailto:lina@fern.test', 'tel:+491'])(
    'accepts the link %s',
    (href) => expect(checkDocument(withLink(href))).not.toBeNull(),
  );

  it('accepts only video links that it knows', () => {
    const video = (url: string) => doc({ type: 'video', attrs: { id: 'v1', url } });
    expect(checkDocument(video('https://youtu.be/dQw4w9WgXcQ'))).not.toBeNull();
    expect(checkDocument(video('https://evil.example/v'))).toBeNull();
  });

  it.each([
    ['an unknown part', doc({ type: 'script' })],
    ['two scope parts', doc(scope(item('i1')), scope(item('i2')))],
    [
      'a scope in a list',
      doc({
        type: 'bulletList',
        content: [{ type: 'listItem', attrs: { id: 'l' }, content: [paragraph('p'), scope()] }],
      }),
    ],
    ['one id two times', doc(paragraph('p1'), paragraph('p1'))],
    ['a line without an id', doc({ type: 'paragraph' })],
    ['an id with other characters', doc(paragraph('"><script>'))],
    ['a very large text', doc(paragraph('p1', 'x'.repeat(300_000)))],
    ['too many items', doc(scope(...Array.from({ length: 201 }, (_, n) => item(`i${n}`))))],
    [
      'bold text in an item title',
      doc(
        scope({
          ...item('i1'),
          content: [
            {
              type: 'itemTitle',
              content: [{ type: 'text', text: 'x', marks: [{ type: 'bold' }] }],
            },
            { type: 'itemDetails', content: [paragraph('p')] },
          ],
        }),
      ),
    ],
    ['only a paragraph', paragraph('p1')],
    ['no object', 'text'],
    ['nothing', null],
  ])('refuses %s', (_, json) => expect(checkDocument(json)).toBeNull());

  it('does not keep what it does not know', () => {
    const clean = JSON.stringify(checkDocument(withItem({ evil: 'yes' })));
    expect(clean).toContain('Checkout');
    expect(clean).not.toContain('evil');
  });
});
