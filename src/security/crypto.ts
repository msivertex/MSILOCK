import type { KdfParams, VaultPayload } from '../types/vault';

export const DEFAULT_PBKDF2_ITERATIONS = 310_000;
export const MIN_KDF_ITERATIONS = 100_000;
export const MAX_KDF_ITERATIONS = 2_000_000;
export const SALT_BYTE_LENGTH = 16;
export const MIN_SALT_BYTE_LENGTH = 16;
export const MAX_SALT_BYTE_LENGTH = 64;
export const AES_GCM_IV_LENGTH = 12;
export const AES_GCM_MIN_TAG_BYTES = 16;

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function tryDecodeBase64Bytes(base64: unknown): Uint8Array | null {
  if (typeof base64 !== 'string') return null;
  const trimmed = base64.trim();
  if (!trimmed || trimmed.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(trimmed)) {
    return null;
  }
  try {
    return base64ToBytes(trimmed);
  } catch {
    return null;
  }
}

export type EnvelopeCryptoValidationErrorCode =
  | 'invalid_kdf_iterations'
  | 'invalid_cipher'
  | 'invalid_iv_or_salt'
  | 'corrupted_envelope';

export type EnvelopeCryptoValidationResult =
  | { ok: true; kdf: KdfParams; ivBase64: string; ciphertextBase64: string }
  | { ok: false; code: EnvelopeCryptoValidationErrorCode };

/**
 * Validates untrusted imported backup/sync envelope cryptography metadata strictly
 * before attempting key derivation or AES-256-GCM decryption.
 */
export function validateImportedEnvelopeCrypto(
  kdfRaw: unknown,
  cipherRaw: unknown,
  ivBase64Raw: unknown,
  ciphertextBase64Raw: unknown
): EnvelopeCryptoValidationResult {
  if (!kdfRaw || typeof kdfRaw !== 'object') {
    return { ok: false, code: 'corrupted_envelope' };
  }
  const kdf = kdfRaw as Record<string, unknown>;
  if (kdf.algorithm !== 'PBKDF2' || kdf.hash !== 'SHA-256') {
    return { ok: false, code: 'invalid_cipher' };
  }

  if (
    typeof kdf.iterations !== 'number' ||
    !Number.isFinite(kdf.iterations) ||
    !Number.isInteger(kdf.iterations) ||
    kdf.iterations < MIN_KDF_ITERATIONS ||
    kdf.iterations > MAX_KDF_ITERATIONS
  ) {
    return { ok: false, code: 'invalid_kdf_iterations' };
  }

  if (!cipherRaw || typeof cipherRaw !== 'object') {
    return { ok: false, code: 'invalid_cipher' };
  }
  const cipher = cipherRaw as Record<string, unknown>;
  if (
    cipher.algorithm !== 'AES-GCM' ||
    (cipher.keyLength !== undefined && cipher.keyLength !== 256) ||
    (cipher.ivBytes !== undefined && cipher.ivBytes !== AES_GCM_IV_LENGTH)
  ) {
    return { ok: false, code: 'invalid_cipher' };
  }

  const saltBytes = tryDecodeBase64Bytes(kdf.saltBase64);
  if (
    !saltBytes ||
    saltBytes.length < MIN_SALT_BYTE_LENGTH ||
    saltBytes.length > MAX_SALT_BYTE_LENGTH
  ) {
    return { ok: false, code: 'invalid_iv_or_salt' };
  }

  const ivBytes = tryDecodeBase64Bytes(ivBase64Raw);
  if (!ivBytes || ivBytes.length !== AES_GCM_IV_LENGTH) {
    return { ok: false, code: 'invalid_iv_or_salt' };
  }

  const ctBytes = tryDecodeBase64Bytes(ciphertextBase64Raw);
  if (!ctBytes || ctBytes.length < AES_GCM_MIN_TAG_BYTES) {
    return { ok: false, code: 'corrupted_envelope' };
  }

  return {
    ok: true,
    kdf: {
      algorithm: 'PBKDF2',
      hash: 'SHA-256',
      iterations: kdf.iterations,
      saltBase64: (kdf.saltBase64 as string).trim(),
    },
    ivBase64: (ivBase64Raw as string).trim(),
    ciphertextBase64: (ciphertextBase64Raw as string).trim(),
  };
}

export function generateSaltBase64(): string {
  const salt = new Uint8Array(SALT_BYTE_LENGTH);
  crypto.getRandomValues(salt);
  return bytesToBase64(salt);
}

export function createDefaultKdfParams(): KdfParams {
  return {
    algorithm: 'PBKDF2',
    hash: 'SHA-256',
    iterations: DEFAULT_PBKDF2_ITERATIONS,
    saltBase64: generateSaltBase64(),
  };
}

/**
 * Derives a non-extractable AES-256-GCM key locally from the Master Password.
 * Neither the password nor the derived key is ever persisted to storage.
 */
export async function deriveVaultKey(password: string, kdf: KdfParams): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(password);
  let saltBytes: Uint8Array | null = null;
  let saltBuffer: ArrayBuffer | null = null;

  try {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      passwordBytes,
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );

    saltBytes = base64ToBytes(kdf.saltBase64);
    saltBuffer = saltBytes.buffer.slice(
      saltBytes.byteOffset,
      saltBytes.byteOffset + saltBytes.byteLength
    ) as ArrayBuffer;

    return await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBuffer,
        iterations: kdf.iterations,
        hash: kdf.hash,
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false, // non-extractable
      ['encrypt', 'decrypt']
    );
  } finally {
    passwordBytes.fill(0);
    if (saltBytes) saltBytes.fill(0);
    if (saltBuffer) new Uint8Array(saltBuffer).fill(0);
  }
}

/**
 * Encrypts the vault payload using AES-256-GCM with a fresh random 12-byte IV.
 */
export async function encryptVaultPayload(
  key: CryptoKey,
  payload: VaultPayload
): Promise<{ ivBase64: string; ciphertextBase64: string }> {
  const iv = new Uint8Array(AES_GCM_IV_LENGTH);
  crypto.getRandomValues(iv);

  const encoder = new TextEncoder();
  const plaintextBytes = encoder.encode(JSON.stringify(payload));

  try {
    const ciphertextBuffer = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      plaintextBytes
    );

    return {
      ivBase64: bytesToBase64(iv),
      ciphertextBase64: bytesToBase64(new Uint8Array(ciphertextBuffer)),
    };
  } finally {
    plaintextBytes.fill(0);
  }
}

/**
 * Decrypts the vault payload using AES-256-GCM.
 * Throws an error if authentication tag verification fails (e.g. wrong Master Password).
 */
export async function decryptVaultPayload(
  key: CryptoKey,
  ivBase64: string,
  ciphertextBase64: string
): Promise<unknown> {
  const iv = base64ToBytes(ivBase64);
  if (iv.length !== AES_GCM_IV_LENGTH) {
    iv.fill(0);
    throw new Error('Invalid AES-GCM IV length.');
  }
  const ciphertext = base64ToBytes(ciphertextBase64);

  const ivBuffer = iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer;
  const ctBuffer = ciphertext.buffer.slice(
    ciphertext.byteOffset,
    ciphertext.byteOffset + ciphertext.byteLength
  ) as ArrayBuffer;
  let decryptedBuffer: ArrayBuffer | null = null;

  try {
    decryptedBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(ivBuffer) },
      key,
      ctBuffer
    );

    const decoder = new TextDecoder();
    const jsonText = decoder.decode(decryptedBuffer);
    return JSON.parse(jsonText);
  } finally {
    iv.fill(0);
    ciphertext.fill(0);
    new Uint8Array(ivBuffer).fill(0);
    new Uint8Array(ctBuffer).fill(0);
    if (decryptedBuffer) {
      new Uint8Array(decryptedBuffer).fill(0);
    }
  }
}

/**
 * Generates fresh random 256-bit raw key material for a Vault Data Encryption Key (DEK).
 * Caller MUST zero out this Uint8Array (`raw.fill(0)`) immediately after wrapping & importing.
 */
export function generateRawAesKeyBytes(): Uint8Array {
  const raw = new Uint8Array(32);
  crypto.getRandomValues(raw);
  return raw;
}

/**
 * Imports 32-byte raw AES-256-GCM key bytes into a non-extractable CryptoKey.
 */
export async function importNonExtractableAesKey(rawBytes: Uint8Array): Promise<CryptoKey> {
  const copy = rawBytes.buffer.slice(
    rawBytes.byteOffset,
    rawBytes.byteOffset + rawBytes.byteLength
  ) as ArrayBuffer;
  try {
    return await crypto.subtle.importKey('raw', copy, { name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
  } finally {
    new Uint8Array(copy).fill(0);
  }
}

/**
 * Encrypts (wraps) 32-byte raw DEK bytes under a Key Encryption Key (Master KEK or Recovery KEK)
 * using AES-256-GCM with a fresh 12-byte random IV.
 */
export async function wrapRawKeyBytes(
  kek: CryptoKey,
  rawDataKey: Uint8Array
): Promise<{ ivBase64: string; wrappedKeyBase64: string }> {
  const iv = new Uint8Array(AES_GCM_IV_LENGTH);
  crypto.getRandomValues(iv);

  const keyCopy = rawDataKey.buffer.slice(
    rawDataKey.byteOffset,
    rawDataKey.byteOffset + rawDataKey.byteLength
  ) as ArrayBuffer;

  try {
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kek, keyCopy);
    return {
      ivBase64: bytesToBase64(iv),
      wrappedKeyBase64: bytesToBase64(new Uint8Array(encrypted)),
    };
  } finally {
    new Uint8Array(keyCopy).fill(0);
  }
}

/**
 * Decrypts (unwraps) raw 32-byte DEK bytes using a Key Encryption Key (Master KEK or Recovery KEK).
 * Throws if authentication tag verification fails (wrong password or wrong recovery key).
 */
export async function unwrapRawKeyBytes(
  kek: CryptoKey,
  ivBase64: string,
  wrappedKeyBase64: string
): Promise<Uint8Array> {
  const iv = base64ToBytes(ivBase64);
  if (iv.length !== AES_GCM_IV_LENGTH) {
    iv.fill(0);
    throw new Error('Invalid AES-GCM IV length.');
  }
  const wrapped = base64ToBytes(wrappedKeyBase64);

  const ivBuf = iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer;
  const wrappedBuf = wrapped.buffer.slice(
    wrapped.byteOffset,
    wrapped.byteOffset + wrapped.byteLength
  ) as ArrayBuffer;

  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(ivBuf) },
      kek,
      wrappedBuf
    );
    const bytes = new Uint8Array(decrypted);
    if (bytes.length !== 32) {
      bytes.fill(0);
      throw new Error('Invalid unwrapped key length.');
    }
    return bytes;
  } finally {
    iv.fill(0);
    wrapped.fill(0);
    new Uint8Array(ivBuf).fill(0);
    new Uint8Array(wrappedBuf).fill(0);
  }
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  level: 'empty' | 'weak' | 'fair' | 'good' | 'strong';
  checks: {
    minLength: boolean;
    hasUpperAndLower: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
    isLongPassphrase: boolean;
  };
}

const COMMON_WEAK_PATTERNS = new Set([
  'password',
  '12345678',
  '123456789',
  '1234567890',
  'qwertyui',
  'qwerty123',
  'selfkeep',
  'msihifz',
  'msi hifz',
  'msilock',
  'msi lock',
  'admin123',
  'letmein1',
  'iloveyou',
  'password123',
]);

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const trimmed = password;
  const hasLower = /[a-z]/.test(trimmed);
  const hasUpper = /[A-Z]/.test(trimmed);
  const hasNumber = /\d/.test(trimmed);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(trimmed);
  const hasNonAscii = /[^\x00-\x7F]/.test(trimmed);
  const minLength = trimmed.length >= 10;
  const isLongPassphrase = trimmed.length >= 16;

  const checks = {
    minLength,
    hasUpperAndLower: (hasLower && hasUpper) || (hasNonAscii && trimmed.length >= 10),
    hasNumber,
    hasSymbol,
    isLongPassphrase,
  };

  if (trimmed.length === 0) {
    return { score: 0, level: 'empty', checks };
  }

  const lower = trimmed.toLowerCase();
  const isCommon = COMMON_WEAK_PATTERNS.has(lower);
  const isAllSameChar = /^([a-zA-Z0-9])\1+$/.test(trimmed);

  if (trimmed.length < 8 || isCommon || isAllSameChar) {
    return { score: 1, level: 'weak', checks };
  }

  let points = 0;
  if (trimmed.length >= 10) points += 1;
  if (trimmed.length >= 14) points += 1;
  if (trimmed.length >= 18) points += 1;

  let classes = 0;
  if (hasLower) classes += 1;
  if (hasUpper) classes += 1;
  if (hasNumber) classes += 1;
  if (hasSymbol) classes += 1;
  if (hasNonAscii) classes += 1;

  if (classes >= 2) points += 1;
  if (classes >= 3) points += 1;
  if (classes >= 4) points += 1;

  // Unique character ratio penalty for repetitive inputs
  const uniqueChars = new Set(trimmed).size;
  if (uniqueChars <= 4) {
    points = Math.min(points, 1);
  }

  if (points <= 1) return { score: 1, level: 'weak', checks };
  if (points <= 2) return { score: 2, level: 'fair', checks };
  if (points <= 4) return { score: 3, level: 'good', checks };
  return { score: 4, level: 'strong', checks };
}
