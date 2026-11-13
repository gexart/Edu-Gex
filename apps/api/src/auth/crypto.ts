/**
 * Pure WebCrypto Auth & Security Utilities (PBKDF2, TOTP, Session ID generation)
 * Zero external dependencies, runs natively in Cloudflare Workers V8 runtime.
 */

const PBKDF2_ITERATIONS = 100_000;
const KEY_LENGTH_BYTES = 32;

/**
 * Generate cryptographically secure random bytes as hex string
 */
export function generateRandomHex(byteCount = 32): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Hash password using PBKDF2-HMAC-SHA256
 */
export async function hashPassword(
  password: string,
  providedSalt?: string
): Promise<{ hash: string; salt: string }> {
  const salt = providedSalt ?? generateRandomHex(16);
  const enc = new TextEncoder();

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    KEY_LENGTH_BYTES * 8
  );

  const hashArray = Array.from(new Uint8Array(derivedBits));
  const hash = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

  return { hash, salt };
}

/**
 * Verify password against stored hash and salt with constant-time equality
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
  salt: string
): Promise<boolean> {
  const { hash } = await hashPassword(password, salt);
  return timingSafeEqual(hash, storedHash);
}

/**
 * Constant-time string equality check to prevent timing attacks
 */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/**
 * Generate RFC 6238 TOTP Secret (Base32 encoded)
 */
export function generateTotpSecret(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  let secret = '';
  for (let i = 0; i < bytes.length; i++) {
    secret += alphabet[bytes[i]! % 32];
  }
  return secret;
}

/**
 * Verify RFC 6238 TOTP Code
 */
export async function verifyTotpCode(secret: string, code: string, window = 1): Promise<boolean> {
  if (code.length !== 6 || !/^\d+$/.test(code)) return false;

  const currentCounter = Math.floor(Date.now() / 1000 / 30);
  for (let i = -window; i <= window; i++) {
    const calculated = await generateTotpForCounter(secret, currentCounter + i);
    if (calculated === code) return true;
  }
  return false;
}

/**
 * Internal: generate 6-digit TOTP for a specific 30-sec window counter
 */
async function generateTotpForCounter(base32Secret: string, counter: number): Promise<string> {
  const keyBytes = base32Decode(base32Secret);
  const counterBuffer = new ArrayBuffer(8);
  const counterView = new DataView(counterBuffer);
  counterView.setBigUint64(0, BigInt(counter), false);

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign('HMAC', cryptoKey, counterBuffer);
  const sigBytes = new Uint8Array(signature);

  const offset = sigBytes[sigBytes.length - 1]! & 0x0f;
  const binaryCode =
    ((sigBytes[offset]! & 0x7f) << 24) |
    ((sigBytes[offset + 1]! & 0xff) << 16) |
    ((sigBytes[offset + 2]! & 0xff) << 8) |
    (sigBytes[offset + 3]! & 0xff);

  const otp = binaryCode % 1_000_000;
  return otp.toString().padStart(6, '0');
}

function base32Decode(input: string): Uint8Array {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleaned = input.toUpperCase().replace(/=+$/, '');
  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const val = alphabet.indexOf(cleaned[i]!);
    if (val === -1) continue;
    value = (value << 5) | val;
    bits += 5;

    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return new Uint8Array(output);
}

