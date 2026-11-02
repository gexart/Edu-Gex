/**
 * The single source of truth for hostnames. Change ROOT_DOMAIN (or set the
 * ROOT_DOMAIN / PORTAL_DOMAIN env vars on the Workers) and every hostname,
 * cookie scope and link follows. No other file may hard-code a domain.
 */
export const DEFAULT_ROOT_DOMAIN = 'edugex.com';

export interface DomainConfig {
  /** Root domain, e.g. edugex.com */
  root: string;
  /** Domain under which school portals live as {slug}.<portal>. Defaults to root. */
  portal: string;
}

export function domainConfig(
  env: { ROOT_DOMAIN?: string; PORTAL_DOMAIN?: string } = {},
): DomainConfig {
  const root = (env.ROOT_DOMAIN || DEFAULT_ROOT_DOMAIN).toLowerCase();
  return { root, portal: (env.PORTAL_DOMAIN || root).toLowerCase() };
}

export const hosts = (d: DomainConfig) => ({
  app: `app.${d.root}`,
  api: `api.${d.root}`,
  admin: `admin.${d.root}`,
  files: `files.${d.root}`,
  school: (slug: string) => `${slug}.${d.portal}`,
});

const RESERVED = new Set([
  'app',
  'api',
  'admin',
  'files',
  'www',
  'mail',
  'staging',
  'preview',
  'static',
]);

export type HostKind =
  | { kind: 'app' }
  | { kind: 'api' }
  | { kind: 'admin' }
  | { kind: 'school'; slug: string }
  | { kind: 'local' }
  | { kind: 'unknown' };

/** Classify an incoming Host header. Localhost/workers.dev count as "local" (tenant from header/cookie). */
export function classifyHost(host: string, d: DomainConfig): HostKind {
  const h = host.toLowerCase().split(':')[0] ?? '';
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h.endsWith('.workers.dev') ||
    h.endsWith('.localhost')
  ) {
    return { kind: 'local' };
  }
  if (h === `app.${d.root}`) return { kind: 'app' };
  if (h === `api.${d.root}`) return { kind: 'api' };
  if (h === `admin.${d.root}`) return { kind: 'admin' };
  const suffix = `.${d.portal}`;
  if (h.endsWith(suffix)) {
    const slug = h.slice(0, -suffix.length);
    if (/^[a-z0-9][a-z0-9-]{1,40}$/.test(slug) && !RESERVED.has(slug))
      return { kind: 'school', slug };
  }
  return { kind: 'unknown' };
}

export const isReservedSlug = (slug: string) => RESERVED.has(slug);
