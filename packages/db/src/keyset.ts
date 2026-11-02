import { and, asc, desc, eq, gt, lt, or, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';

const toB64Url = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const fromB64Url = (s: string) =>
  new TextDecoder().decode(
    Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
  );

/** Opaque cursor: base64url(JSON [sortValue, id]). OFFSET pagination is banned. */
export function encodeCursor(sortValue: unknown, id: string): string {
  return toB64Url(
    JSON.stringify([sortValue instanceof Date ? sortValue.toISOString() : sortValue, id]),
  );
}

export function decodeCursor(cursor: string): [unknown, string] | null {
  try {
    const v: unknown = JSON.parse(fromB64Url(cursor));
    if (Array.isArray(v) && v.length === 2 && typeof v[1] === 'string') return [v[0], v[1]];
  } catch {
    /* invalid cursor → first page */
  }
  return null;
}

export interface KeysetArgs {
  sort: PgColumn;
  id: PgColumn;
  dir?: 'asc' | 'desc';
  cursor?: string | null;
  limit?: number;
  isDate?: boolean;
}

/** WHERE fragment, ORDER BY and page size (+1 row to detect a next page). */
export function keyset(args: KeysetArgs): {
  where: SQL | undefined;
  orderBy: SQL[];
  take: number;
  limit: number;
} {
  const limit = Math.min(Math.max(args.limit ?? 50, 1), 200);
  const dir = args.dir ?? 'asc';
  const orderBy = dir === 'asc' ? [asc(args.sort), asc(args.id)] : [desc(args.sort), desc(args.id)];
  let where: SQL | undefined;
  const c = args.cursor ? decodeCursor(args.cursor) : null;
  if (c) {
    const [rawSort, id] = c;
    const s = args.isDate && typeof rawSort === 'string' ? new Date(rawSort) : rawSort;
    const cmp = dir === 'asc' ? gt : lt;
    where = or(cmp(args.sort, s), and(eq(args.sort, s), cmp(args.id, id)));
  }
  return { where, orderBy, take: limit + 1, limit };
}

/** Trim the +1 row and build the next cursor. */
export function page<T extends Record<string, unknown>>(
  rows: T[],
  limit: number,
  sortKey: keyof T,
  idKey: keyof T = 'id' as keyof T,
): { items: T[]; nextCursor: string | null } {
  const items = rows.slice(0, limit);
  const last = items[items.length - 1];
  const nextCursor =
    rows.length > limit && last ? encodeCursor(last[sortKey], String(last[idKey])) : null;
  return { items, nextCursor };
}
