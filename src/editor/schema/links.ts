/**
 * The links that a document can have. Everything else, such as "javascript:"
 * or an address without a protocol, is refused in the editor and on the server.
 */
export const isSafeLink = (href: unknown): href is string =>
  typeof href === 'string' &&
  href.length <= 2000 &&
  /^(https?:\/\/|mailto:|tel:)[^\s<>"]+$/i.test(href);
