import type { Extensions } from '@tiptap/core';
import { Document } from '@tiptap/extension-document';
import { Link } from '@tiptap/extension-link';
import StarterKit from '@tiptap/starter-kit';
import { Identity } from './identity';
import { isSafeLink } from './links';
import { PARTS } from './nodes';
import { Notes } from './notes';

const SafeLink = Link.extend({
  addAttributes: () => ({
    href: {
      default: null,
      validate: (href: unknown) => {
        if (!isSafeLink(href)) throw new RangeError('Wrong link.');
      },
      parseHTML: (element) => element.getAttribute('href'),
    },
  }),
}).configure({
  openOnClick: false,
  defaultProtocol: 'https',
  isAllowedUri: isSafeLink,
  HTMLAttributes: { rel: 'noopener noreferrer nofollow' },
});

/** The same rules for the editor and for the server. This file uses no DOM. */
export const extensions: Extensions = [
  Document.extend({ content: '(block | part)+' }),
  StarterKit.configure({
    document: false,
    link: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    underline: false,
    // It would change a document that somebody only opens.
    trailingNode: false,
    heading: { levels: [2, 3] },
  }),
  SafeLink,
  ...PARTS,
  Identity,
  Notes,
];
