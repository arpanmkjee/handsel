import type { DocJson } from '../schema';
import { make } from './dom';

/** Opens the page of the customer in a new tab. Its text goes along, because nothing is saved. */
export function showSample(address: string, title: string, content: DocJson) {
  const form = make(
    'form',
    { method: 'post', action: `${address}/preview`, target: '_blank', hidden: true },
    make('input', { type: 'hidden', name: 'title', value: title }),
    make('input', { type: 'hidden', name: 'content', value: JSON.stringify(content) }),
  );
  document.body.append(form);
  form.submit();
  form.remove();
}
