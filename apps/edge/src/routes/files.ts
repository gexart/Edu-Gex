import { Hono } from 'hono';
import { notFound } from '../lib/errors';
import { verifyFileSig } from '../lib/files';
import type { AppEnv } from '../types';

/**
 * Signed file delivery: /files/<key>?exp=&sig=. URLs are minted only after a permission check,
 * expire quickly, and are bound to the exact key, so R2 stays private.
 */
export const fileRoutes = new Hono<AppEnv>();

fileRoutes.get('/:key{.+}', async (c) => {
  const deps = c.get('deps');
  const key = decodeURIComponent(c.req.param('key'));
  const ok = await verifyFileSig(
    deps.secrets.filesSigning,
    key,
    c.req.query('exp') ?? '',
    c.req.query('sig') ?? '',
    deps.now().getTime(),
  );
  if (!ok) throw notFound('File');
  const obj = await deps.files.get(key);
  if (!obj) throw notFound('File');
  return new Response(obj.body, {
    headers: {
      'content-type': obj.contentType ?? 'application/octet-stream',
      'cache-control': 'private, max-age=300',
      'x-content-type-options': 'nosniff',
      'content-disposition': 'inline',
    },
  });
});
