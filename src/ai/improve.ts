import type { Improved, Way } from './events';
import { addsFact } from './facts';
import { improvePrompt } from './prompt';
import { type AiService, linesOf } from './service';

/** Another wording of a text, or null when the AI gave nothing useful. */
export async function improve(ai: AiService, text: string, way: Way): Promise<Improved[] | null> {
  const found: Improved[] = [];
  const read = (value: unknown) =>
    typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 4000) : '';
  try {
    for await (const line of linesOf(ai.write(improvePrompt(text, way)))) {
      try {
        const raw = JSON.parse(line.trim().replace(/,$/, ''));
        const words = read(raw?.text);
        const title = read(raw?.title).slice(0, 200);
        if (words)
          found.push({ title, text: words, needsCheck: addsFact(`${title} ${words}`, text) });
      } catch {
        // Words around the lines, such as a code fence.
      }
    }
  } catch (cause) {
    console.error('The AI did not improve the text.', cause);
    return null;
  }
  const isRight =
    way === 'split' ? found.length === 2 && found.every(({ title }) => title) : found.length === 1;
  return isRight ? found : null;
}
