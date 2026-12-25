import { en } from '../../i18n/en';
import { button, make } from './dom';

interface Choice {
  title: string;
  text: string;
  showNewer: string;
  mine: string;
  onNewer(): void;
}

/** Shows that two texts exist. The person decides, and can copy their own text first. */
export function showChoice({ title, text, showNewer, mine, onNewer }: Choice) {
  document.querySelector('.choice')?.remove();
  const own = make('textarea', { className: 'input', rows: 6, readOnly: true, value: mine });
  own.ariaLabel = en.editor.conflict.copy;
  const copy = button(en.editor.conflict.copy, 'button', async () => {
    own.select();
    // Without the clipboard, the text is selected and can be copied by hand.
    await navigator.clipboard?.writeText(mine).then(
      () => {
        copy.textContent = en.editor.conflict.copied;
      },
      () => {},
    );
  });
  const box = make(
    'section',
    { className: 'choice card stack', role: 'alert' },
    make('h2', { textContent: title }),
    make('p', { textContent: text }),
    own,
    make('div', { className: 'choices' }, copy, button(showNewer, 'button button-quiet', onNewer)),
  );
  document.querySelector('.paper')?.prepend(box);
  box.scrollIntoView({ block: 'center' });
  return box;
}
