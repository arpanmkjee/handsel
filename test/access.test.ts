import { env } from 'cloudflare:test';
import { expect, it } from 'vitest';
import { app } from '../src/app';
import { Browser } from './helpers';

const id = crypto.randomUUID();
const OPEN = ['/sign-in', '/brand.css', '/logo'];
const isPublic = (path: string) => OPEN.includes(path) || /^\/(p|sample)(\/|$)/.test(path);
const all = app.routes.filter(({ method }) => method !== 'ALL');
const routes = all.filter(({ path }) => !isPublic(path));

it('has only these pages without a sign-in', () => {
  const open = all.filter(({ path }) => isPublic(path));
  expect(
    open.map(({ method, path }) => `${method} ${path.replace(/\{.*?\}+/g, '')}`).sort(),
  ).toEqual([
    'GET /brand.css',
    'GET /logo',
    'GET /p/:token',
    'GET /p/:token/images/:file',
    'GET /sample',
    'GET /sign-in',
    'POST /p/:token/agree',
    'POST /p/:token/answers',
    'POST /p/:token/comments',
    'POST /p/:token/decline',
    'POST /p/:token/reopen',
    'POST /sample/draft',
    'POST /sample/preview',
    'POST /sign-in',
  ]);
  expect(routes.length).toBeGreaterThan(10);
});

it.each(routes)('sends a visitor from $method $path to the sign-in page', async (route) => {
  const visitor = new Browser();
  const path = route.path.replace(/:id(\{[^}]*\})?/, id);
  const fields = { title: 'Shop', customer: 'Fern', name: 'Lina', email: 'l@fern.example' };
  const response =
    route.method === 'GET'
      ? await visitor.get(path)
      : await visitor.post(path, { ...fields, currency: 'EUR' });
  expect(response.status).toBe(303);
  expect(response.headers.get('Location')).toBe('/sign-in');
  const { count } = (await env.DB.prepare('SELECT count(*) AS count FROM projects').first()) as {
    count: number;
  };
  expect(count).toBe(0);
});
