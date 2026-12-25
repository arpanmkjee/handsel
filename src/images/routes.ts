import type { Context } from 'hono';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { pictureType } from '../lib/pictures';
import { type Picture, readPicture, savePicture } from './repository';

export const imageRoutes = new Hono<AppEnv>();

/** A picture never changes, because its name is made from its bytes. */
export const showPicture = (c: Context, found: Picture | null) =>
  found
    ? c.body(found.bytes, 200, {
        'Content-Type': found.type,
        'Cache-Control': 'private, max-age=31536000, immutable',
      })
    : c.notFound();

imageRoutes.post('/images', async (c) => {
  const bytes = await c.req.arrayBuffer();
  const type = pictureType(new Uint8Array(bytes));
  // The editor makes only these two, and Word can show both.
  if (type !== 'image/png' && type !== 'image/jpeg') return c.json({ error: 'wrong' }, 422);
  return c.json({ file: await savePicture(c.env.DB, { type, bytes }) });
});

imageRoutes.get('/images/:file{[0-9a-f]{64}}', async (c) =>
  showPicture(c, await readPicture(c.env.DB, c.req.param('file'))),
);
