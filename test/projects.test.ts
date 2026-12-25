import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { signIn } from './helpers';

const project = {
  customer: 'Fern & Fold',
  title: 'Online shop relaunch',
  currency: 'EUR',
  name: 'Lina Berg',
  email: 'lina@fern.test',
};

describe('projects', () => {
  it('starts with exactly one document, the proposal, and opens it', async () => {
    const browser = await signIn();
    const response = await browser.post('/projects', project);
    const { results } = await env.DB.prepare('SELECT id, template, title FROM documents').all();
    expect(results).toEqual([
      { id: expect.any(String), template: 'proposal', title: 'Online shop relaunch' },
    ]);
    expect(response.headers.get('Location')).toBe(`/documents/${results[0]?.id}`);
    expect(await (await browser.get('/projects')).text()).toContain('Fern &amp; Fold');
  });

  it.each([
    [{ customer: '' }, 'Enter the name of the customer.'],
    [{ title: '' }, 'Enter a title.'],
    [{ title: 'x'.repeat(121) }, 'Use 120 characters or fewer.'],
    [{ email: 'not-an-email' }, 'Enter an email address'],
    [{ currency: 'XXX' }, 'Choose a currency.'],
  ])('refuses %o and keeps what was typed', async (change, message) => {
    const browser = await signIn();
    const response = await browser.post('/projects', { ...project, ...change, name: 'Typed name' });
    expect(response.status).toBe(422);
    const page = await response.text();
    expect(page).toContain(message);
    expect(page).toContain('Typed name');
    expect(await env.DB.prepare('SELECT 1 FROM projects').first()).toBeNull();
  });

  it('shows HTML in a name as plain text', async () => {
    const browser = await signIn();
    await browser.post('/projects', { ...project, customer: '<script>alert(1)</script>' });
    const page = await (await browser.get('/projects')).text();
    expect(page).toContain('&lt;script&gt;');
    expect(page).not.toContain('<script>alert');
  });
});
