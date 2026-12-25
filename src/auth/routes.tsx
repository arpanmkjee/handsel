import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { en } from '../i18n/en';
import { hashToken, keyedHash, sameHash } from '../lib/crypto';
import { readFields } from '../lib/form';
import { networkOf } from '../lib/network';
import { render } from '../ui/render';
import { countAttempt, forgetAttempts } from './attempts';
import { clearSessionCookie, readSessionCookie, writeSessionCookie } from './cookies';
import { createSession, deleteSession, isSession, SESSION_LIFETIME } from './sessions';
import { SignInPage } from './views';

export const authRoutes = new Hono<AppEnv>();

authRoutes.get('/sign-in', async (c) => {
  const token = readSessionCookie(c);
  if (token && (await isSession(c.env.DB, token))) return c.redirect('/projects', 303);
  return render(c, <SignInPage />);
});

authRoutes.post('/sign-in', async (c) => {
  const { key } = await readFields(c, ['key']);
  const network = await keyedHash(c.env.AUTH_SECRET, `network:${networkOf(c)}`);
  if (!(await countAttempt(c.env.DB, network))) {
    return render(c, <SignInPage error={en.signIn.tooMany} />, 429);
  }
  if (!sameHash(await hashToken(key), await hashToken(c.env.ACCESS_KEY))) {
    return render(c, <SignInPage error={en.signIn.wrongKey} />, 422);
  }
  await forgetAttempts(c.env.DB, network);
  writeSessionCookie(c, await createSession(c.env.DB), SESSION_LIFETIME);
  return c.redirect('/projects', 303);
});

authRoutes.post('/sign-out', async (c) => {
  const token = readSessionCookie(c);
  if (token) await deleteSession(c.env.DB, token);
  clearSessionCookie(c);
  return c.redirect('/sign-in', 303);
});
