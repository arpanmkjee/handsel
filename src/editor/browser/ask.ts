import { en } from '../../i18n/en';
import { button, make } from './dom';

interface Question {
  title: string;
  label: string;
  save: string;
  wrong: string;
  value?: string;
  /** Returns the value to use, or null when the text is wrong. */
  read(text: string): string | null;
  /** Adds a button that answers with an empty text. */
  remove?: string;
}

/** Asks for one short text. The answer is null when the person cancels. */
export function ask({ title, label, save, wrong, value = '', read, remove }: Question) {
  return new Promise<string | null>((resolve) => {
    let answer: string | null = null;
    const error = make('p', { id: 'ask-error', className: 'error', role: 'alert' });
    const input = make('input', {
      type: 'text',
      className: 'input',
      value,
      autocomplete: 'off',
      attrs: { 'aria-describedby': error.id },
    });
    const dialog = make('dialog', { className: 'card', ariaLabel: title });
    const close = (text: string | null) => {
      answer = text;
      dialog.close();
    };
    const form = make(
      'form',
      { className: 'stack' },
      make('h2', { textContent: title }),
      make(
        'div',
        { className: 'field' },
        make('label', {}, make('span', { textContent: label }), input),
        error,
      ),
      make(
        'div',
        { className: 'choices' },
        make('button', { type: 'submit', className: 'button', textContent: save }),
        ...(remove ? [button(remove, 'button button-quiet', () => close(''))] : []),
        button(en.editor.link.cancel, 'button button-quiet', () => close(null)),
      ),
    );
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = read(input.value.trim());
      if (text !== null) return close(text);
      error.textContent = wrong;
      input.ariaInvalid = 'true';
      input.focus();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(answer);
    });
    dialog.append(form);
    document.body.append(dialog);
    dialog.showModal();
    input.select();
  });
}
