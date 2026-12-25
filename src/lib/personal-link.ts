import { keyedHash, sameHash } from './crypto';

export interface LinkOwner {
  id: string;
  /** Each new number makes a new link. */
  linkNumber: number;
}

const plain = (id: string) => id.replaceAll('-', '');

const signature = async (secret: string, { id, linkNumber }: LinkOwner) =>
  (await keyedHash(secret, `link:${plain(id)}:${linkNumber}`)).slice(0, 40);

/**
 * The secret part of a personal link. It is calculated and never stored, so a
 * stolen database opens no page, and the freelancer can still copy the link again.
 */
export const linkToken = async (secret: string, owner: LinkOwner) =>
  plain(owner.id) + (await signature(secret, owner));

export function personIdIn(token: string): string | null {
  const match = token.match(/^(.{8})(.{4})(.{4})(.{4})(.{12})[0-9a-f]{40}$/);
  return match ? match.slice(1, 6).join('-') : null;
}

export const isRightToken = async (secret: string, owner: LinkOwner, token: string) =>
  sameHash(token, await linkToken(secret, owner));
