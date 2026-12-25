import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { readSessionCookie } from './cookies';
import { isSession } from './sessions';

/** Everything after this is for the freelancer. */
export const requireFreelancer = createMiddleware<AppEnv>(async (c, next) => {
  const token = readSessionCookie(c);
  if (!token || !(await isSession(c.env.DB, token))) return c.redirect('/sign-in', 303);
  await next();
});
