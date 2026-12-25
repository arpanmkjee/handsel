import { ar } from './ar';
import { de } from './de';
import { type CustomerWords, en } from './en';

export type { CustomerWords } from './en';

/** Each language with its own name. The page of the customer can have any of them. */
export const LANGUAGES = { en: 'English', de: 'Deutsch', ar: 'العربية' } as const;
export type Language = keyof typeof LANGUAGES;

export const isLanguage = (text: string): text is Language => Object.hasOwn(LANGUAGES, text);

/** The direction in which people read. */
export const directionOf = (language: Language) => (language === 'ar' ? 'rtl' : 'ltr');

const WORDS: Record<Language, CustomerWords> = { en, de, ar };
export const customerWords = (language: Language): CustomerWords => WORDS[language];
