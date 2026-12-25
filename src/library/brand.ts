import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { isColor } from '../lib/color';
import { readLogo, readSettings } from './settings';

/** The look of the freelancer. Customers see it too, so it needs no sign-in. */
export const brandRoutes = new Hono<AppEnv>();

brandRoutes.get('/brand.css', async (c) => {
  const { color } = await readSettings(c.env);
  // The color goes into a style, so it is checked here again.
  const style = isColor(color) ? `:root { --green: ${color}; }\n` : '';
  return c.body(style, 200, { 'Content-Type': 'text/css; charset=utf-8' });
});

brandRoutes.get('/logo', async (c) => {
  const logo = await readLogo(c.env.DB);
  return logo ? c.body(logo.bytes, 200, { 'Content-Type': logo.type }) : c.notFound();
});
