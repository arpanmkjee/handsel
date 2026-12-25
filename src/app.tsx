import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { aiRoutes } from './ai/routes';
import { requireFreelancer } from './auth/middleware';
import { authRoutes } from './auth/routes';
import { customerRoutes } from './customer/routes';
import { documentRoutes } from './documents/routes';
import type { AppEnv } from './env';
import { en } from './i18n/en';
import { imageRoutes } from './images/routes';
import { isLocal, secretProblems } from './lib/settings';
import { brandRoutes } from './library/brand';
import { libraryRoutes } from './library/routes';
import { projectRoutes } from './projects/routes';
import { sampleRoutes } from './sample/routes';
import { sendingRoutes } from './sending/routes';
import { MessagePage } from './ui/layout';
import { render } from './ui/render';

export const app = new Hono<AppEnv>();

app.use(
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'none'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      fontSrc: ["'self'"],
      imgSrc: ["'self'"],
      connectSrc: ["'self'"],
      formAction: ["'self'"],
      baseUri: ["'none'"],
      frameAncestors: ["'none'"],
    },
    // Without "includeSubDomains": other sites of the freelancer are not our business.
    strictTransportSecurity: 'max-age=31536000',
    referrerPolicy: 'same-origin',
    xFrameOptions: 'DENY',
  }),
);
app.use(async (c, next) => {
  await next();
  // Only pictures set their own.
  if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'private, no-store');
});
// A live site with the example key is open to everyone, so it stays closed.
app.use(async (c, next) => {
  if (isLocal(new URL(c.req.url).hostname)) return next();
  const problems = secretProblems(c.env);
  if (problems.length === 0) return next();
  console.error(`Handsel is closed until you correct these secrets:\n${problems.join('\n')}`);
  const { closed, closedText } = en.messages;
  return render(c, <MessagePage title={closed} text={closedText} link={false} />, 503);
});
// Browsers add the Origin to each POST. Other sites cannot send forms or JSON here.
app.use(async (c, next) => {
  const isRead = c.req.method === 'GET' || c.req.method === 'HEAD';
  if (isRead || c.req.header('Origin') === new URL(c.req.url).origin) return next();
  return c.text('Forbidden', 403);
});
app.use(bodyLimit({ maxSize: 512 * 1024 }));

app.notFound((c) =>
  render(c, <MessagePage title={en.messages.notFound} text={en.messages.notFoundText} />, 404),
);

app.onError((error, c) => {
  if (error instanceof HTTPException) return error.getResponse();
  console.error(error);
  return render(c, <MessagePage title={en.messages.failed} text={en.messages.failedText} />, 500);
});

// The order below is the access rule. A route is for the freelancer only,
// unless it is placed higher on purpose.
app.route('/', authRoutes);
app.route('/', customerRoutes);
app.route('/', brandRoutes);
app.route('/', sampleRoutes);
app.use(requireFreelancer);
app.route('/', projectRoutes);
app.route('/', documentRoutes);
app.route('/', sendingRoutes);
app.route('/', aiRoutes);
app.route('/', libraryRoutes);
app.route('/', imageRoutes);
