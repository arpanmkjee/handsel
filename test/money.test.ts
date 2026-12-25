import { describe, expect, it } from 'vitest';
import { isDate } from '../src/lib/dates';
import { formatPrice, parsePrice, priceText } from '../src/lib/money';

describe('prices', () => {
  it('reads a price in the smallest unit of its currency', () => {
    expect(parsePrice('1200.50', 'EUR')).toBe(120050);
    expect(parsePrice(' 1200 ', 'EUR')).toBe(120000);
    expect(parsePrice('0', 'EUR')).toBe(0);
    expect(parsePrice('1200', 'JPY')).toBe(1200);
    expect(parsePrice('1.234', 'KWD')).toBe(1234);
    expect(parsePrice('0.29', 'EUR')).toBe(29);
  });

  it.each(['1,200', '1.200', '-5', '1e3', '12.345', 'abc', '99999999999', '', '1.', '.5'])(
    'refuses "%s"',
    (text) => expect(parsePrice(text, 'EUR')).toBeNull(),
  );

  it('refuses decimals in a currency without them', () => {
    expect(parsePrice('10.5', 'JPY')).toBeNull();
  });

  it('writes a price for people and for the field', () => {
    expect(formatPrice(120000, 'EUR')).toBe('€1,200');
    expect(formatPrice(120050, 'EUR')).toBe('€1,200.50');
    expect(priceText(120050, 'EUR')).toBe('1200.50');
    expect(priceText(120000, 'EUR')).toBe('1200');
    expect(priceText(5, 'EUR')).toBe('0.05');
    expect(priceText(1200, 'JPY')).toBe('1200');
  });
});

describe('dates', () => {
  it('accepts only days that exist', () => {
    expect(isDate('2027-02-28')).toBe(true);
    for (const wrong of ['2027-02-30', '2027-2-3', '27-02-03', '', 'x']) {
      expect(isDate(wrong)).toBe(false);
    }
  });
});
