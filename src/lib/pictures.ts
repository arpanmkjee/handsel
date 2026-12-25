const STARTS: [type: string, test: (bytes: Uint8Array) => boolean][] = [
  ['image/png', (bytes) => startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
  ['image/jpeg', (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff])],
  [
    'image/webp',
    (bytes) =>
      startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
      startsWith(bytes.subarray(8), [0x57, 0x45, 0x42, 0x50]),
  ],
];

const startsWith = (bytes: Uint8Array, start: number[]) =>
  start.every((value, index) => bytes[index] === value);

/**
 * The type of a picture, from its own first bytes and never from its name.
 * SVG is not here, because an SVG file can contain a script.
 */
export const pictureType = (bytes: Uint8Array): string | null =>
  STARTS.find(([, test]) => test(bytes))?.[0] ?? null;
