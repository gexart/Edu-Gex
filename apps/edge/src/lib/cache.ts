import type { KVPort } from '../types';

/**
 * Versioned KV cache (T1.11). Keys embed a per-scope version number; invalidation bumps the
 * version instead of deleting many keys, which also sidesteps KV's 1 write/s per key limit
 * for hot keys (each new version is a new key). Values never contain student PII.
 */
export interface CacheOptions {
  ttl?: number;
}

const verKey = (scope: string) => `v:${scope}`;

export async function cacheVersion(kv: KVPort, scope: string): Promise<string> {
  return (await kv.get(verKey(scope))) ?? '1';
}

export async function invalidate(kv: KVPort, scope: string): Promise<void> {
  const next = String(Number(await cacheVersion(kv, scope)) + 1);
  await kv.put(verKey(scope), next);
}

export async function cached<T>(
  kv: KVPort,
  scope: string,
  key: string,
  load: () => Promise<T>,
  opts: CacheOptions = {},
): Promise<T> {
  const v = await cacheVersion(kv, scope);
  const full = `c:${scope}:${v}:${key}`;
  const hit = (await kv.get(full, 'json')) as { d: T } | null;
  if (hit) return hit.d;
  const d = await load();
  await kv.put(full, JSON.stringify({ d }), { expirationTtl: Math.max(60, opts.ttl ?? 300) });
  return d;
}

/** Scopes used across the app; keep them here so invalidation sites are greppable. */
export const scopes = {
  tenantBySlug: (slug: string) => `tenant:${slug}`,
  perms: (schoolId: string) => `perms:${schoolId}`,
  settings: (schoolId: string) => `settings:${schoolId}`,
  timetable: (schoolId: string) => `tt:${schoolId}`,
  classList: (schoolId: string) => `classlist:${schoolId}`,
  results: (schoolId: string) => `results:${schoolId}`,
} as const;

/** In-memory KV for tests and local tools. */
export function memoryKV(): KVPort & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    async get(key: string, type?: 'json') {
      const v = data.get(key);
      if (v === undefined) return null;
      return type === 'json' ? JSON.parse(v) : v;
    },
    async put(key, value) {
      data.set(key, value);
    },
    async delete(key) {
      data.delete(key);
    },
  } as KVPort & { data: Map<string, string> };
}
