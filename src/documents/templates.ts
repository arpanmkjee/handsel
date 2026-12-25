import { en } from '../i18n/en';

const line = (type: string, text = '', attrs = {}) => ({
  type,
  attrs: { id: crypto.randomUUID(), ...attrs },
  ...(text ? { content: [{ type: 'text', text }] } : {}),
});

/** The first content of a proposal. The items of the scope are on the project. */
export const newProposal = () => ({
  type: 'doc',
  content: [
    line('paragraph'),
    line('heading', en.proposal.scope, { level: 2 }),
    { type: 'scope' },
    line('heading', en.proposal.terms, { level: 2 }),
    line('paragraph'),
  ],
});
