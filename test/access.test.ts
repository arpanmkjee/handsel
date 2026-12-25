import { env } from 'cloudflare:test';
import { expect, it } from 'vitest';
import { app } from '../src/app';
import { Browser } from './helpers';

const id = crypto.randomUUID();
const routes = app.routes.filter(({ method, path }) => method !== 'ALL' && path !== '/sign-in');

it('checks every address of the app', () => {
  expect(routes.map(({ method, path }) => `${method} ${path.split('/')[1]}`).sort()).toEqual([
    'GET ',
    'GET documents',
    'GET projects',
    'GET projects',
    'POST documents',
    'POST projects',
    'POST sign-out',
  ]);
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
