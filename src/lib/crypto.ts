const encoder = new TextEncoder();

const toHex = (bytes: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');

/** 256 random bits, for cookies. */
export const randomToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)));

/** Enough for random tokens. Values that can be guessed need `keyedHash`. */
export const hashToken = async (token: string) =>
  toHex(await crypto.subtle.digest('SHA-256', encoder.encode(token)));

/**
 * A network address is easy to guess, so a plain hash of it is easy to reverse.
 * The secret is not in the database, which makes a stolen copy useless.
 */
export async function keyedHash(secret: string | undefined, value: string): Promise<string> {
  if (!secret || secret.length < 32)
    throw new Error('AUTH_SECRET must have 32 characters or more.');
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

export function sameHash(a: string, b: string): boolean {
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  return left.byteLength === right.byteLength && crypto.subtle.timingSafeEqual(left, right);
}
