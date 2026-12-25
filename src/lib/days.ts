import { nowInSeconds } from './time';

const DAY = 24 * 60 * 60;

/** The date in this time zone, or else in the one of the computer, as YYYY-MM-DD. */
export const dateIn = (timeZone: string | undefined, seconds = nowInSeconds()): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(seconds * 1000);

export const addDays = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY * 1000).toISOString().slice(0, 10);

/** A date without a time, such as a delivery date. */
export const formatDate = (date: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(Date.parse(`${date}T00:00:00Z`));

export const formatMoment = (seconds: number, locale: string, timeZone: string): string =>
  new Intl.DateTimeFormat(locale, { timeZone, dateStyle: 'long', timeStyle: 'short' }).format(
    seconds * 1000,
  );
