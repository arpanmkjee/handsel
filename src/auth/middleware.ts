import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { readSessionCookie } from './cookies';
import { isSession } from './sessions';

/** Everything after this is for the freelancer. */
export const requireFreelancer = createMiddleware<AppEnv>(async (c, next) => {
  const token = readSessionCookie(c);
  if (token && (await isSession(c.env.DB, token))) return next();
  // The editor saves with JSON. It must know that the session ended, and keep the text.
  const isScript = c.req.header('Content-Type') === 'application/json';
  return isScript ? c.json({ error: 'session' }, 401) : c.redirect('/sign-in', 303);
});
