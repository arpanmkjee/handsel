/**
 * Amounts and dates in a text of the AI. They become a promise when the customer
 * reads them, so the freelancer must look at each one. It is better to find too
 * much than too little.
 */
const NUMBER_WORDS =
  'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|a few|a couple of|several|half an?|an?|' +
  'ein|eine|einen|einem|einer|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwölf|einige|paar';
const UNITS =
  'minutes?|hours?|days?|weeks?|weekends?|months?|quarters?|years?|sprints?|' +
  'minuten?|stunden?|tagen?|tage?|wochen?|monate?n?|jahre?n?';
const MONTHS =
  'january|february|march|april|june|july|august|september|october|november|december|' +
  'januar|februar|märz|mai|juni|juli|oktober|dezember';
const DAYS =
  'monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|tonight|' +
  'montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|morgen';
const MONEY =
  'eur|euros?|usd|dollars?|gbp|pounds?|chf|francs?|inr|rupees?|aed|dirhams?|sar|riyals?|bucks|cents?|grand|thousand|hundred|million|' +
  'tausend|hundert';

const PATTERNS = [
  /[€$£¥₹%]/,
  // All digits, also Arabic ones, except in words such as "web3" and "B2B".
  /(?<![\p{L}\p{N}])[\p{Nd}][\p{Nd}.,:/\s-]*(?:k\b|x\b)?(?!\p{L})/u,
  new RegExp(`(?<![\\p{L}])(?:${MONTHS}|${DAYS}|${MONEY})(?![\\p{L}])`, 'iu'),
  /(?<!\p{L})May\s+(?:the\s+)?\p{N}/u,
  new RegExp(
    `(?<![\\p{L}])(?:${NUMBER_WORDS})[\\s-]+(?:\\p{L}+[\\s-]+)?(?:${UNITS})(?![\\p{L}])`,
    'iu',
  ),
  new RegExp(
    `(?<![\\p{L}])(?:next|this|last|within|nächste[rn]?|diese[rn]?)\\s+(?:${UNITS})(?![\\p{L}])`,
    'iu',
  ),
  /(?<!\p{L})(?:يوم|أيام|أسبوع|أسابيع|شهر|أشهر|سنة|درهم|ريال|دولار|يورو)(?!\p{L})/u,
];

export const hasFact = (text: string): boolean => PATTERNS.some((pattern) => pattern.test(text));

const numbersIn = (text: string) => new Set(text.match(/\p{Nd}+/gu) ?? []);

/** True when a new wording has an amount or a date that the old wording did not have. */
export function addsFact(text: string, original: string): boolean {
  if (!hasFact(text)) return false;
  if (!hasFact(original)) return true;
  const known = numbersIn(original);
  return [...numbersIn(text)].some((number) => !known.has(number));
}
