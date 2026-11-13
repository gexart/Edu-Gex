import { Hono } from 'hono';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';

import type { AppEnv } from '../types.ts';

export const uploadRouter = new Hono<AppEnv>();

uploadRouter.use('*', requireAuth());

/**
 * POST /api/upload
 * Multi-part file upload to Cloudflare R2
 */
uploadRouter.post('/', async (c) => {
  const schoolId = c.get('schoolId');
  const body = await c.req.parseBody();
  const file = body['file'];

  if (!file || typeof file === 'string') {
    return c.json({ error: 'File is required' }, 400);
  }

  const fileObj = file as File;
  const extension = fileObj.name.split('.').pop() ?? 'bin';
  const fileKey = `${schoolId}/${Date.now()}_${generateRandomHex(4)}.${extension}`;

  const r2 = c.env.R2_STORAGE;
  if (r2) {
    const arrayBuffer = await fileObj.arrayBuffer();
    await r2.put(fileKey, arrayBuffer, {
      httpMetadata: {
        contentType: fileObj.type || 'application/octet-stream',
      },
      customMetadata: {
        originalName: fileObj.name,
        uploadedBy: c.get('userId'),
      },
    });
  }

  const fileUrl = `/api/upload/file/${fileKey}`;

  return c.json({
    success: true,
    fileKey,
    fileName: fileObj.name,
    fileSize: fileObj.size,
    mimeType: fileObj.type,
    fileUrl,
  });
});

/**
 * GET /api/upload/file/:schoolId/:fileName
 * Serves files directly from R2
 */
uploadRouter.get('/file/:schoolId/:fileName', async (c) => {
  const { schoolId, fileName } = c.req.param();
  const fileKey = `${schoolId}/${fileName}`;
  const r2 = c.env.R2_STORAGE;

  if (!r2) {
    return c.text('R2 binding not configured', 404);
  }

  const object = await r2.get(fileKey);
  if (!object) {
    return c.text('File not found', 404);
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'public, max-age=31536000, immutable');

  return new Response(object.body, { headers });
});