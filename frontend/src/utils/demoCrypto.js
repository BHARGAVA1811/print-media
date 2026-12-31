/**
 * Demonstration-Only Salted Password Verifier Helper (Web Crypto API PBKDF2-SHA-256).
 *
 * SECURITY NOTICE:
 * This project is currently a frontend-only demonstration build with no live backend.
 * Browser-held password verifiers and frontend authorization checks CAN be inspected
 * or manipulated via browser DevTools and are NOT suitable for production authentication.
 * When integrating the ASP.NET Core (.NET) + MySQL backend, ALL password hashing,
 * credential verification, password resets, and session issuance MUST move server-side.
 *
 * Uses the established standard Web Crypto API (`globalThis.crypto.subtle`) — never a
 * custom cryptographic algorithm — so plaintext passwords are never persisted in LocalStorage.
 */

const ITERATIONS = 50000;
const KEY_LENGTH_BITS = 256;
const SALT_BYTES = 16;
const ALGORITHM = 'PBKDF2-SHA256';

function getCryptoApi() {
  const c = globalThis.crypto;
  if (!c || !c.subtle || typeof c.getRandomValues !== 'function') {
    throw new Error(
      'Web Crypto API is unavailable in this environment. Cannot process demonstration credentials.'
    );
  }
  return c;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  const clean = String(hex || '').trim();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) {
    return new Uint8Array(0);
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualHex(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  if (!strA || !strB || strA.length !== strB.length) return false;
  let diff = 0;
  for (let i = 0; i < strA.length; i += 1) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

async function deriveVerifierHex(password, saltBytes, iterations = ITERATIONS) {
  const cryptoApi = getCryptoApi();
  const encoder = new TextEncoder();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    encoder.encode(String(password ?? '')),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await cryptoApi.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    KEY_LENGTH_BITS
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

export async function createDemoPasswordVerifier(plainPassword) {
  const cryptoApi = getCryptoApi();
  const saltBytes = new Uint8Array(SALT_BYTES);
  cryptoApi.getRandomValues(saltBytes);
  const salt = bytesToHex(saltBytes);
  const hash = await deriveVerifierHex(plainPassword, saltBytes, ITERATIONS);
  return {
    algorithm: ALGORITHM,
    iterations: ITERATIONS,
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
}

export async function verifyDemoPassword(plainPassword, verifierRecord) {
  if (!verifierRecord || typeof verifierRecord !== 'object') return false;
  if (!verifierRecord.salt || !verifierRecord.hash) return false;
  const saltBytes = hexToBytes(verifierRecord.salt);
  if (saltBytes.length === 0) return false;
  const iterations = Number(verifierRecord.iterations) > 0 ? Number(verifierRecord.iterations) : ITERATIONS;
  const computed = await deriveVerifierHex(String(plainPassword ?? ''), saltBytes, iterations);
  return constantTimeEqualHex(computed, verifierRecord.hash);
}

/**
 * Generates a policy-compliant temporary demonstration password using Web Crypto randomness.
 */
export function generateTemporaryPassword(length = 12) {
  const cryptoApi = getCryptoApi();
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*!?';
  const all = upper + lower + digits + symbols;

  const targetLen = Math.max(10, Math.min(24, Number(length) || 12));
  const randomBuf = new Uint32Array(targetLen);
  cryptoApi.getRandomValues(randomBuf);

  const chars = [
    upper[randomBuf[0] % upper.length],
    lower[randomBuf[1] % lower.length],
    digits[randomBuf[2] % digits.length],
    symbols[randomBuf[3] % symbols.length],
  ];
  for (let i = 4; i < targetLen; i += 1) {
    chars.push(all[randomBuf[i] % all.length]);
  }

  // Fisher-Yates shuffle using crypto randomness
  const shuffleBuf = new Uint32Array(chars.length);
  cryptoApi.getRandomValues(shuffleBuf);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = shuffleBuf[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}
