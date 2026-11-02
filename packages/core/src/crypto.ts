/**
 * Field-level encryption for sensitive PII (Aadhaar, PAN, bank details, medical and
 * counselling notes). AES-256-GCM via WebCrypto (works in Workers and Node).
 *
 * Keys: a per-school data key is derived with HKDF-SHA256 from the master secret
 * (FIELD_ENCRYPTION_KEY) and the school id, so a leaked row from one school is useless with
 * another school's key, and no key table is needed. Ciphertexts are versioned (`v1:`) to allow
 * rotation. Blind indexes (HMAC) allow exact-match lookup without decrypting.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64url = (u: Uint8Array) => b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

type Key = Awaited<ReturnType<typeof crypto.subtle.deriveKey>>;

async function hkdf(master: string, info: string, usage: 'aes' | 'hmac'): Promise<Key> {
  const base = await crypto.subtle.importKey('raw', enc.encode(master), 'HKDF', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: enc.encode('edugex-field-v1'), info: enc.encode(info) },
    base,
    usage === 'aes'
      ? { name: 'AES-GCM', length: 256 }
      : { name: 'HMAC', hash: 'SHA-256', length: 256 },
    false,
    usage === 'aes' ? ['encrypt', 'decrypt'] : ['sign'],
  );
}

export interface FieldCipher {
  encrypt(plain: string): Promise<string>;
  decrypt(cipher: string): Promise<string>;
  /** Deterministic keyed hash of a normalised value, for equality search. */
  blindIndex(value: string): Promise<string>;
}

export async function fieldCipher(masterSecret: string, schoolId: string): Promise<FieldCipher> {
  if (!masterSecret || masterSecret.length < 32)
    throw new Error('FIELD_ENCRYPTION_KEY must be at least 32 characters');
  const aes = await hkdf(masterSecret, `aes:${schoolId}`, 'aes');
  const mac = await hkdf(masterSecret, `bidx:${schoolId}`, 'hmac');
  return {
    async encrypt(plain) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(
        await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv, additionalData: enc.encode(schoolId) },
          aes,
          enc.encode(plain),
        ),
      );
      const out = new Uint8Array(iv.length + ct.length);
      out.set(iv);
      out.set(ct, iv.length);
      return `v1:${b64(out)}`;
    },
    async decrypt(cipher) {
      if (!cipher.startsWith('v1:')) throw new Error('unknown ciphertext version');
      const raw = unb64(cipher.slice(3));
      const pt = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: raw.slice(0, 12), additionalData: enc.encode(schoolId) },
        aes,
        raw.slice(12),
      );
      return dec.decode(pt);
    },
    async blindIndex(value) {
      const norm = value.replace(/[\s-]/g, '').toUpperCase();
      return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', mac, enc.encode(norm)))).slice(
        0,
        32,
      );
    },
  };
}

/** Show only the last 4 characters (Aadhaar/PAN/bank display). */
export const maskTail = (v: string | null | undefined, keep = 4) =>
  v ? `${'•'.repeat(Math.max(0, v.length - keep))}${v.slice(-keep)}` : null;

/** Verhoeff check for 12-digit Aadhaar numbers. */
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];
export function isValidAadhaar(v: string): boolean {
  const s = v.replace(/\s/g, '');
  if (!/^[2-9]\d{11}$/.test(s)) return false;
  let c = 0;
  const digits = s.split('').reverse().map(Number);
  for (let i = 0; i < digits.length; i++) c = D[c]![P[i % 8]![digits[i]!]!]!;
  return c === 0;
}

export const isValidPan = (v: string) => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v.toUpperCase());
