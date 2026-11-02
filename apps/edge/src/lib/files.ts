import type { FilePort } from '../types';

/** R2 adapter. Bucket keys are always prefixed with the school id: `{schoolId}/{area}/...`. */
export function r2Files(bucket: R2Bucket): FilePort {
  return {
    async put(key, body, meta) {
      await bucket.put(
        key,
        body,
        meta?.contentType ? { httpMetadata: { contentType: meta.contentType } } : undefined,
      );
    },
    async get(key) {
      const o = await bucket.get(key);
      if (!o) return null;
      return { body: o.body, contentType: o.httpMetadata?.contentType, size: o.size };
    },
    async delete(key) {
      await bucket.delete(key);
    },
  };
}

/** In-memory store for tests. */
export function memoryFiles(): FilePort & {
  data: Map<string, { bytes: Uint8Array; contentType?: string }>;
} {
  const data = new Map<string, { bytes: Uint8Array; contentType?: string }>();
  return {
    data,
    async put(key, body, meta) {
      const bytes =
        typeof body === 'string'
          ? new TextEncoder().encode(body)
          : body instanceof ArrayBuffer
            ? new Uint8Array(body)
            : new Uint8Array(await new Response(body).arrayBuffer());
      data.set(key, { bytes, contentType: meta?.contentType });
    },
    async get(key) {
      const v = data.get(key);
      if (!v) return null;
      return {
        body: new Response(v.bytes).body!,
        contentType: v.contentType,
        size: v.bytes.length,
      };
    },
    async delete(key) {
      data.delete(key);
    },
  };
}

/**
 * Signed, expiring file URLs served by this Worker (`/files/<key>?exp=&sig=`).
 * HMAC-SHA256 over `key:exp`. Keeps R2 private while letting <img>/<a> tags work.
 */
export async function signFileUrl(
  secret: string,
  key: string,
  ttlSec: number,
  now = Date.now(),
): Promise<string> {
  const exp = Math.floor(now / 1000) + ttlSec;
  const sig = await hmac(secret, `${key}:${exp}`);
  return `/files/${encodeURIComponent(key)}?exp=${exp}&sig=${sig}`;
}

export async function verifyFileSig(
  secret: string,
  key: string,
  exp: string,
  sig: string,
  now = Date.now(),
): Promise<boolean> {
  if (!/^\d+$/.test(exp) || Number(exp) < Math.floor(now / 1000)) return false;
  const expected = await hmac(secret, `${key}:${exp}`);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

async function hmac(secret: string, msg: string): Promise<string> {
  const k = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const s = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)));
  return btoa(String.fromCharCode(...s))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}
