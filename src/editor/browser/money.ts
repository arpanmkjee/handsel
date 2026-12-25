import { decimalsOf, formatPrice } from '../../lib/money';

/** The currency of the project, with everything that the editor needs from it. */
export const moneyIn = (currency: string) => ({
  currency,
  hasDecimals: decimalsOf(currency) > 0,
  format: (amount: number) => formatPrice(amount, currency),
});

export type Money = ReturnType<typeof moneyIn>;
