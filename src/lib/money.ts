/** The Worker and the editor both use this file, so it uses nothing from either. */

export const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'INR', 'AED', 'SAR', 'KWD', 'JPY'] as const;

/** In the smallest unit of a currency. */
export const MAX_PRICE = 1_000_000_000;

const formats = new Map<string, Intl.NumberFormat>();

/** Making a format is slow, and the editor needs one for each letter. */
function formatOf(currency: string, locale: string): Intl.NumberFormat {
  const key = `${locale} ${currency}`;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      trailingZeroDisplay: 'stripIfInteger',
    });
    formats.set(key, format);
  }
  return format;
}

export const decimalsOf = (currency: string): number =>
  formatOf(currency, 'en').resolvedOptions().maximumFractionDigits ?? 2;

/**
 * Reads a typed price into the smallest unit of the currency. "1,200" and
 * "1.200" mean different amounts in different countries, so neither is accepted.
 */
export function parsePrice(text: string, currency: string): number | null {
  const [, whole, decimals = ''] = text.trim().match(/^(\d{1,10})(?:\.(\d{1,3}))?$/) ?? [];
  if (whole === undefined) return null;
  const places = decimalsOf(currency);
  if (decimals && decimals.length !== places) return null;
  const amount = Number(whole + decimals.padEnd(places, '0'));
  return amount <= MAX_PRICE ? amount : null;
}

/** The price as it is typed, without the currency. */
export function priceText(amount: number, currency: string): string {
  const places = decimalsOf(currency);
  const digits = String(amount).padStart(places + 1, '0');
  const whole = digits.slice(0, digits.length - places);
  const decimals = digits.slice(digits.length - places);
  return Number(decimals) ? `${whole}.${decimals}` : whole;
}

export const formatPrice = (amount: number, currency: string, locale = 'en') =>
  formatOf(currency, locale).format(amount / 10 ** decimalsOf(currency));
