/** The same words, without differences that a person does not hear. */
const plain = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();

/** Shorter quotes, such as "yes", are in every call and prove nothing. */
const FEWEST_LETTERS = 12;
export const MAX_QUOTE = 600;

/** Checks if the words of a quote are really in one of the texts. */
export function quoteFinder(texts: { id: string; body: string }[]) {
  const sources = texts.map(({ id, body }) => ({ id, body: ` ${plain(body)} ` }));
  return (quote: unknown): { sourceId: string; words: string } | null => {
    if (typeof quote !== 'string' || quote.length > MAX_QUOTE) return null;
    const words = plain(quote);
    if (words.length < FEWEST_LETTERS) return null;
    const source = sources.find(({ body }) => body.includes(` ${words} `));
    return source ? { sourceId: source.id, words: quote.trim() } : null;
  };
}
