import { type CustomerWords, en } from './en';

export type { CustomerWords } from './en';

const WORDS: Record<string, CustomerWords> = { en };

export const customerWords = (language: string | undefined): CustomerWords =>
  WORDS[language ?? 'en'] ?? en;
