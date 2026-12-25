import { type Editor, Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { en } from '../../i18n/en';
import type { ImageAttrs } from '../schema';
import { make } from './dom';
import { selectedItem } from './lines';

const t = en.editor.image;
/** Wide enough for the page on a sharp screen. */
const MAX_SIDE = 1600;
/** The server refuses more than 512 KB. */
const MAX_BYTES = 480 * 1024;
const QUALITIES = [0.86, 0.75, 0.6];

const encode = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });

function draw(source: ImageBitmap, side: number, isPhoto: boolean): HTMLCanvasElement {
  const scale = Math.min(1, side / Math.max(source.width, source.height));
  const canvas = make('canvas', {
    width: Math.max(1, Math.round(source.width * scale)),
    height: Math.max(1, Math.round(source.height * scale)),
  });
  const context = canvas.getContext('2d');
  if (context && isPhoto) {
    // JPEG has no transparent places, and they would become black.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context?.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** A small copy without the place and the camera that a photo can contain. */
async function shrink(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const source = await createImageBitmap(file);
  try {
    if (file.type === 'image/png') {
      const { width, height } = source;
      const canvas = draw(source, MAX_SIDE, false);
      const blob = await encode(canvas, 'image/png');
      if (blob && blob.size <= MAX_BYTES && width > 0 && height > 0) {
        return { blob, width: canvas.width, height: canvas.height };
      }
    }
    for (let side = MAX_SIDE; side >= 400; side /= 2) {
      const canvas = draw(source, side, true);
      for (const quality of QUALITIES) {
        const blob = await encode(canvas, 'image/jpeg', quality);
        if (blob && blob.size <= MAX_BYTES) {
          return { blob, width: canvas.width, height: canvas.height };
        }
      }
    }
  } finally {
    source.close();
  }
  throw new Error('The picture stays too large.');
}

async function upload(blob: Blob): Promise<string> {
  const response = await fetch('/images', { method: 'POST', body: blob });
  if (!response.ok) throw new Error(`The server answered with status ${response.status}.`);
  return (await response.json()).file;
}

/** A line at the lower end of the window. It stays until the work is done, or for some seconds. */
function tell(text: string, role: 'status' | 'alert') {
  document.querySelector('.toast')?.remove();
  const line = make('p', { className: 'toast', role, textContent: text });
  document.body.append(line);
  if (role === 'alert') setTimeout(() => line.remove(), 8000);
  return line;
}

async function addImage(editor: Editor, file: File, position?: number) {
  const waiting = tell(t.waiting, 'status');
  let attrs: ImageAttrs;
  try {
    const { blob, width, height } = await shrink(file);
    attrs = { file: await upload(blob), width, height, alt: '' };
  } catch {
    tell(t.failed, 'alert');
    return;
  }
  waiting.remove();
  const { state } = editor;
  // A picture stands on the page itself, so it goes below a list of items.
  const place = position ?? (selectedItem(state) ? state.selection.$from.after(1) : null);
  const image = { type: 'image', attrs };
  const chain = editor.chain().focus();
  if (place === null) chain.insertContent(image);
  else chain.insertContentAt(Math.min(place, state.doc.content.size), image);
  chain.scrollIntoView().run();
}

export function chooseImage(editor: Editor) {
  const input = make('input', { type: 'file', accept: 'image/*', hidden: true });
  input.addEventListener('change', () => {
    const [file] = input.files ?? [];
    input.remove();
    if (file) void addImage(editor, file);
  });
  input.addEventListener('cancel', () => input.remove());
  // Some browsers forget an input that is not on the page.
  document.body.append(input);
  input.click();
}

const imageIn = (data: DataTransfer | null) =>
  [...(data?.files ?? [])].find(({ type }) => type.startsWith('image/'));

/** Takes a picture from the clipboard, or one that somebody drops on the page. */
export const ImageFiles = Extension.create({
  name: 'imageFiles',
  // Before the rules for pasted text.
  priority: 300,
  addProseMirrorPlugins() {
    const { editor } = this;
    return [
      new Plugin({
        props: {
          handlePaste(_view, { clipboardData }) {
            const file = imageIn(clipboardData);
            // Word adds a picture of the text that it copies. The text itself is better.
            if (!file || clipboardData?.getData('text/plain')) return false;
            void addImage(editor, file);
            return true;
          },
          handleDrop(view, event) {
            const file = imageIn(event.dataTransfer);
            if (!file) return false;
            event.preventDefault();
            const found = view.posAtCoords({ left: event.clientX, top: event.clientY });
            const $place = found && view.state.doc.resolve(found.pos);
            void addImage(editor, file, $place?.depth ? $place.after(1) : found?.pos);
            return true;
          },
        },
      }),
    ];
  },
});
