interface Secrets {
  ACCESS_KEY?: string;
  AUTH_SECRET?: string;
}

/** Finds secrets that must never be on a live site. The messages never contain a value. */
export const secretProblems = (secrets: Secrets): string[] =>
  (['ACCESS_KEY', 'AUTH_SECRET'] as const)
    .filter((name) => (secrets[name] ?? '').length < 32 || secrets[name]?.includes('replace-me'))
    .map((name) => `${name} must be your own secret with 32 characters or more.`);

/** Cloudflare sends a request to a Worker by its host name, so nobody can fake this one. */
export const isLocal = (hostname: string) =>
  ['localhost', '127.0.0.1', '[::1]'].includes(hostname) || hostname.endsWith('.localhost');
