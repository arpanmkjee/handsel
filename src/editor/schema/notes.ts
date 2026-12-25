import { Extension } from '@tiptap/core';
import { attribute, ENTRIES, isBoolean, isText, isTrue } from './nodes';

export const MAX_INSTRUCTION = 2000;

/** Notes for the freelancer and the AI. A sent version never has them. */
export const Notes = Extension.create({
  name: 'notes',
  addGlobalAttributes: () => [
    {
      types: ['paragraph', ...ENTRIES],
      attributes: {
        /** The AI wrote this line without proof, or with an amount or a date. */
        needsCheck: {
          ...attribute('data-check', false, isBoolean, isTrue),
          keepOnSplit: false,
        },
      },
    },
    {
      types: ['heading'],
      attributes: {
        /** What the AI writes below this heading. */
        instruction: {
          ...attribute('data-instruction', '', isText(MAX_INSTRUCTION)),
          keepOnSplit: false,
        },
      },
    },
  ],
});
