import { describe, expect, it } from 'vitest';
import { classifyHost, domainConfig, hosts } from './domain';

describe('domain config', () => {
  const d = domainConfig();
  it('defaults to edugex.com', () => {
    expect(hosts(d).admin).toBe('admin.edugex.com');
    expect(hosts(d).school('dps-kolkata')).toBe('dps-kolkata.edugex.com');
  });
  it('switches every host from one value', () => {
    const d2 = domainConfig({ ROOT_DOMAIN: 'example.org', PORTAL_DOMAIN: 'schools.example.org' });
    expect(hosts(d2).api).toBe('api.example.org');
    expect(hosts(d2).school('abc')).toBe('abc.schools.example.org');
  });
  it('classifies hosts', () => {
    expect(classifyHost('admin.edugex.com', d)).toEqual({ kind: 'admin' });
    expect(classifyHost('dps.edugex.com:443', d)).toEqual({ kind: 'school', slug: 'dps' });
    expect(classifyHost('www.edugex.com', d)).toEqual({ kind: 'unknown' });
    expect(classifyHost('localhost:8787', d)).toEqual({ kind: 'local' });
    expect(classifyHost('evil.com', d)).toEqual({ kind: 'unknown' });
  });
});
