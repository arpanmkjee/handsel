import { describe, expect, it } from 'vitest';
import { missingIn } from '../src/documents/missing';
import { doc, item, paragraph, scope, withItem } from './documents';

describe('what is missing before sending', () => {
  it('finds nothing in a complete proposal', () => {
    expect(missingIn(withItem(), 'proposal')).toEqual([]);
  });

  it('finds an empty price, and accepts "included"', () => {
    expect(missingIn(withItem({ price: null }), 'proposal')).toEqual([
      { kind: 'price', lineId: 'i1' },
    ]);
    expect(missingIn(withItem({ price: null, isIncluded: true }), 'proposal')).toEqual([]);
    expect(missingIn(withItem({ price: 0 }), 'proposal')).toEqual([]);
  });

  it('finds an empty date, and accepts "no date"', () => {
    expect(missingIn(withItem({ dueOn: null }), 'proposal')).toEqual([
      { kind: 'date', lineId: 'i1' },
    ]);
    expect(missingIn(withItem({ dueOn: null, isUndated: true }), 'proposal')).toEqual([]);
  });

  it('does not need prices in a scope that is sent alone', () => {
    expect(missingIn(withItem({ price: null }), 'scope')).toEqual([]);
  });

  it('finds an item without a title', () => {
    expect(missingIn(doc(scope(item('i1', {}, ' '))), 'proposal')).toEqual([
      { kind: 'title', lineId: 'i1' },
    ]);
  });

  it('needs items in a proposal, and not in a technical document', () => {
    const none = [{ kind: 'no-items', lineId: null }];
    expect(missingIn(doc(paragraph('p1')), 'proposal')).toEqual(none);
    expect(missingIn(doc(scope()), 'proposal')).toEqual(none);
    expect(missingIn(doc(paragraph('p1')), 'technical')).toEqual([]);
  });

  it('names them in the order of the page', () => {
    const page = doc(scope(item('a', { price: null, dueOn: null }), item('b', { price: null })));
    expect(missingIn(page, 'proposal').map(({ kind, lineId }) => `${lineId} ${kind}`)).toEqual([
      'a date',
      'a price',
      'b price',
    ]);
  });
});
