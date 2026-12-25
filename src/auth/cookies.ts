import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { CookieOptions } from 'hono/utils/cookie';
import type { AppEnv } from '../env';

const NAME = 'handsel_session';

/**
 * On HTTPS the cookie gets the strict __Host- prefix. Plain HTTP happens only
 * in local work, where some browsers refuse secure cookies.
 */
const optionsFor = (c: Context<AppEnv>): CookieOptions => {
  const secure = new URL(c.req.url).protocol === 'https:';
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure,
    ...(secure ? { prefix: 'host' as const } : {}),
  };
};

export const readSessionCookie = (c: Context<AppEnv>) => getCookie(c, NAME, optionsFor(c).prefix);

export const writeSessionCookie = (c: Context<AppEnv>, token: string, maxAge: number) =>
  setCookie(c, NAME, token, { ...optionsFor(c), maxAge });

export const clearSessionCookie = (c: Context<AppEnv>) => deleteCookie(c, NAME, optionsFor(c));
