import { createExecutionContext, env, waitOnExecutionContext } from 'cloudflare:test';
import { app } from '../src/app';
import type { Bindings } from '../src/env';

export const ORIGIN = 'https://handsel.example';

/** A small browser: it keeps cookies and sends forms like a real one. */
export class Browser {
  readonly cookies = new Map<string, string>();

  constructor(
    private readonly overrides: Partial<Bindings> = {},
    private readonly network = '203.0.113.7',
  ) {}

  async request(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('Cookie', [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '));
    headers.set('CF-Connecting-IP', this.network);
    const context = createExecutionContext();
    const response = await app.fetch(
      new Request(ORIGIN + path, { redirect: 'manual', ...init, headers }),
      { ...env, ...this.overrides },
      context,
    );
    await waitOnExecutionContext(context);
    for (const line of response.headers.getSetCookie()) {
      const [pair = ''] = line.split(';');
      const [name = '', value = ''] = pair.split('=');
      if (line.includes('Max-Age=0')) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    return response;
  }

  get(path: string) {
    return this.request(path);
  }

  post(path: string, fields: Record<string, string> = {}) {
    return this.request(path, {
      method: 'POST',
      headers: { Origin: ORIGIN },
      body: new URLSearchParams(fields),
    });
  }

  postJson(path: string, body: unknown, headers: Record<string, string> = { Origin: ORIGIN }) {
    return this.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  }
}

export async function signIn(): Promise<Browser> {
  const browser = new Browser();
  await browser.post('/sign-in', { key: env.ACCESS_KEY });
  return browser;
}
