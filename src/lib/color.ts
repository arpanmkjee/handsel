const channel = (value: number) =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

/** The brightness of a color like "#12382f", from 0 to 1. */
export function brightnessOf(color: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) =>
    channel(Number.parseInt(color.slice(start, start + 2), 16) / 255),
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The darkest words that stand on the main color. */
const GOLD = '#f0c868';

export const isColor = (text: string) => /^#[0-9a-f]{6}$/i.test(text);

/** True when everybody can read the words of Handsel on this color (WCAG 2.2, level AA). */
export const isDarkEnough = (color: string) =>
  (brightnessOf(GOLD) + 0.05) / (brightnessOf(color) + 0.05) >= 4.5;
