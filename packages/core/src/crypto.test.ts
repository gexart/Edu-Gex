import { describe, expect, it } from 'vitest';
import { fieldCipher, isValidAadhaar, isValidPan, maskTail } from './crypto';

const MASTER = 'test-master-secret-that-is-long-enough-123';

describe('field encryption', () => {
  it('round-trips and uses a fresh IV each time', async () => {
    const c = await fieldCipher(MASTER, 'school-a');
    const a = await c.encrypt('234123412346');
    const b = await c.encrypt('234123412346');
    expect(a).not.toBe(b);
    expect(a.startsWith('v1:')).toBe(true);
    expect(await c.decrypt(a)).toBe('234123412346');
  });

  it('a ciphertext from school A cannot be decrypted with school B key', async () => {
    const a = await fieldCipher(MASTER, 'school-a');
    const b = await fieldCipher(MASTER, 'school-b');
    await expect(b.decrypt(await a.encrypt('secret'))).rejects.toThrow();
  });

  it('blind index is deterministic, normalised and school-specific', async () => {
    const a = await fieldCipher(MASTER, 'school-a');
    const b = await fieldCipher(MASTER, 'school-b');
    expect(await a.blindIndex('2341 2341 2346')).toBe(await a.blindIndex('234123412346'));
    expect(await a.blindIndex('234123412346')).not.toBe(await b.blindIndex('234123412346'));
  });

  it('rejects short master keys', async () => {
    await expect(fieldCipher('short', 's')).rejects.toThrow(/at least 32/);
  });
});

describe('identifier validation', () => {
  it('validates Aadhaar with the Verhoeff checksum', () => {
    expect(isValidAadhaar('2341 2341 2346')).toBe(true);
    expect(isValidAadhaar('234123412345')).toBe(false);
    expect(isValidAadhaar('123412341234')).toBe(false); // cannot start with 0/1
  });
  it('validates PAN format and masks values', () => {
    expect(isValidPan('ABCDE1234F')).toBe(true);
    expect(isValidPan('ABCD1234F')).toBe(false);
    expect(maskTail('234123412346')).toBe('••••••••2346');
  });
});
