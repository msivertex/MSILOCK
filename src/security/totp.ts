import type { TotpAccount, TotpAlgorithm } from '../types/vault';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Strips whitespace, hyphens, and trailing padding, uppercasing Base32 secrets.
 */
export function normalizeBase32Secret(input: string): string {
  return input.toUpperCase().replace(/[\s\-=]/g, '');
}

/**
 * Validates RFC 4648 Base32 secret format (minimum 16 characters = 80 bits of entropy).
 */
export function validateBase32Secret(input: string): {
  valid: boolean;
  normalized: string;
  reason?: 'empty' | 'invalid_chars' | 'too_short';
} {
  const normalized = normalizeBase32Secret(input);
  if (!normalized) {
    return { valid: false, normalized: '', reason: 'empty' };
  }
  if (!/^[A-Z2-7]+$/.test(normalized)) {
    return { valid: false, normalized, reason: 'invalid_chars' };
  }
  if (normalized.length < 16) {
    return { valid: false, normalized, reason: 'too_short' };
  }
  return { valid: true, normalized };
}

/**
 * Decodes an RFC 4648 Base32 string into raw secret bytes.
 */
export function decodeBase32(base32: string): Uint8Array {
  const clean = normalizeBase32Secret(base32);
  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < clean.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) {
      throw new Error(`Invalid Base32 character: ${clean[i]}`);
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return new Uint8Array(output);
}

/**
 * Generates an RFC 6238 TOTP code locally using the Web Crypto API (HMAC-SHA1 or HMAC-SHA256).
 */
export async function generateTotpCode(
  account: Pick<TotpAccount, 'secretBase32' | 'algorithm' | 'digits' | 'period'>,
  timestampMs: number = Date.now()
): Promise<{ code: string; remainingSeconds: number; period: number }> {
  const period = account.period > 0 ? account.period : 30;
  const digits = account.digits === 8 ? 8 : 6;
  const epochSeconds = Math.floor(timestampMs / 1000);
  const counter = Math.floor(epochSeconds / period);
  const remainingSeconds = period - (epochSeconds % period);

  // 8-byte big-endian counter buffer (RFC 4226)
  const counterBytes = new Uint8Array(8);
  let temp = counter;
  for (let i = 7; i >= 0; i -= 1) {
    counterBytes[i] = temp & 0xff;
    temp = Math.floor(temp / 256);
  }

  const secretBytes = decodeBase32(account.secretBase32);
  const secretBuf = secretBytes.buffer.slice(
    secretBytes.byteOffset,
    secretBytes.byteOffset + secretBytes.byteLength
  ) as ArrayBuffer;

  const hashName = account.algorithm === 'SHA-256' ? 'SHA-256' : 'SHA-1';
  let hash: Uint8Array | null = null;

  try {
    const hmacKey = await crypto.subtle.importKey(
      'raw',
      secretBuf,
      { name: 'HMAC', hash: { name: hashName } },
      false,
      ['sign']
    );

    const signature = await crypto.subtle.sign('HMAC', hmacKey, counterBytes);
    hash = new Uint8Array(signature);

    // Dynamic truncation per RFC 4226 §5.4
    const offset = hash[hash.length - 1] & 0x0f;
    const binary =
      ((hash[offset] & 0x7f) << 24) |
      ((hash[offset + 1] & 0xff) << 16) |
      ((hash[offset + 2] & 0xff) << 8) |
      (hash[offset + 3] & 0xff);

    const mod = 10 ** digits;
    const code = String(binary % mod).padStart(digits, '0');

    return { code, remainingSeconds, period };
  } finally {
    secretBytes.fill(0);
    new Uint8Array(secretBuf).fill(0);
    counterBytes.fill(0);
    if (hash) {
      hash.fill(0);
    }
  }
}

/**
 * Formats a 6-digit or 8-digit TOTP code for comfortable visual scanning (`123 456` or `1234 5678`).
 */
export function formatTotpCodeDisplay(code: string): string {
  if (code.length === 6) return `${code.slice(0, 3)} ${code.slice(3)}`;
  if (code.length === 8) return `${code.slice(0, 4)} ${code.slice(4)}`;
  return code;
}

export type OtpAuthParseErrorCode =
  | 'invalid_uri'
  | 'unsupported_type'
  | 'missing_secret'
  | 'invalid_secret_chars'
  | 'secret_too_short'
  | 'unsupported_algorithm'
  | 'unsupported_digits'
  | 'unsupported_period';

export interface ParsedOtpAuthTotp {
  issuer: string;
  accountLabel: string;
  secretBase32: string;
  algorithm: TotpAlgorithm;
  digits: 6 | 8;
  period: number;
}

export type OtpAuthParseResult =
  | { ok: true; data: ParsedOtpAuthTotp }
  | { ok: false; code: OtpAuthParseErrorCode; detail?: string };

function stripControlChars(value: string): string {
  // Remove ASCII control chars (0x00-0x1F, 0x7F) from QR/URI labels safely
  return value.replace(/[\u0000-\u001f\u007f]/g, '').trim();
}

/**
 * Strictly parses and validates an `otpauth://totp/...` URI locally.
 * Rejects non-TOTP types (e.g. HOTP), invalid/short Base32 secrets (<16 chars),
 * unsupported algorithms (anything other than SHA-1 / SHA-256), unsupported digits (not 6 or 8),
 * and out-of-range/non-integer periods (outside 15–120s).
 */
export function parseOtpAuthUriStrict(uri: string): OtpAuthParseResult {
  const trimmed = uri.trim();
  if (!trimmed || !trimmed.toLowerCase().startsWith('otpauth://')) {
    return { ok: false, code: 'invalid_uri' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, code: 'invalid_uri' };
  }

  if (parsed.protocol.toLowerCase() !== 'otpauth:') {
    return { ok: false, code: 'invalid_uri' };
  }

  const otpType = parsed.hostname.toLowerCase();
  if (otpType !== 'totp') {
    return { ok: false, code: 'unsupported_type', detail: otpType || 'unknown' };
  }

  const secretRaw = parsed.searchParams.get('secret') ?? '';
  const secretValidation = validateBase32Secret(secretRaw);
  if (!secretValidation.valid) {
    if (secretValidation.reason === 'empty') {
      return { ok: false, code: 'missing_secret' };
    }
    if (secretValidation.reason === 'invalid_chars') {
      return { ok: false, code: 'invalid_secret_chars' };
    }
    return { ok: false, code: 'secret_too_short' };
  }

  const rawAlgo = parsed.searchParams.get('algorithm');
  let algorithm: TotpAlgorithm = 'SHA-1';
  if (rawAlgo !== null && rawAlgo.trim() !== '') {
    const upperAlgo = rawAlgo.trim().toUpperCase();
    if (upperAlgo === 'SHA1' || upperAlgo === 'SHA-1') {
      algorithm = 'SHA-1';
    } else if (upperAlgo === 'SHA256' || upperAlgo === 'SHA-256') {
      algorithm = 'SHA-256';
    } else {
      return { ok: false, code: 'unsupported_algorithm', detail: rawAlgo.trim() };
    }
  }

  const rawDigits = parsed.searchParams.get('digits');
  let digits: 6 | 8 = 6;
  if (rawDigits !== null && rawDigits.trim() !== '') {
    const cleanDigits = rawDigits.trim();
    if (!/^\d+$/.test(cleanDigits)) {
      return { ok: false, code: 'unsupported_digits', detail: cleanDigits };
    }
    const parsedDigits = Number(cleanDigits);
    if (parsedDigits !== 6 && parsedDigits !== 8) {
      return { ok: false, code: 'unsupported_digits', detail: cleanDigits };
    }
    digits = parsedDigits;
  }

  const rawPeriod = parsed.searchParams.get('period');
  let period = 30;
  if (rawPeriod !== null && rawPeriod.trim() !== '') {
    const cleanPeriod = rawPeriod.trim();
    if (!/^\d+$/.test(cleanPeriod)) {
      return { ok: false, code: 'unsupported_period', detail: cleanPeriod };
    }
    const parsedPeriod = Number(cleanPeriod);
    if (!Number.isInteger(parsedPeriod) || parsedPeriod < 15 || parsedPeriod > 120) {
      return { ok: false, code: 'unsupported_period', detail: cleanPeriod };
    }
    period = parsedPeriod;
  }

  let rawLabel = '';
  try {
    rawLabel = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
  } catch {
    rawLabel = parsed.pathname.replace(/^\/+/, '');
  }

  let issuer = stripControlChars(parsed.searchParams.get('issuer') ?? '');
  let accountLabel = stripControlChars(rawLabel);

  const colonIndex = rawLabel.indexOf(':');
  if (colonIndex !== -1) {
    const prefix = stripControlChars(rawLabel.slice(0, colonIndex));
    const rest = stripControlChars(rawLabel.slice(colonIndex + 1));
    if (!issuer && prefix) {
      issuer = prefix;
    }
    accountLabel = rest;
  }

  return {
    ok: true,
    data: {
      issuer,
      accountLabel,
      secretBase32: secretValidation.normalized,
      algorithm,
      digits,
      period,
    },
  };
}

/**
 * Parses a standard `otpauth://totp/...` URI if pasted by the user.
 */
export function parseOtpAuthUri(uri: string): ParsedOtpAuthTotp | null {
  const result = parseOtpAuthUriStrict(uri);
  return result.ok ? result.data : null;
}

export type DuplicateTotpReason = 'secret' | 'issuer_account' | 'both';

export interface DuplicateTotpCheckResult {
  matches: TotpAccount[];
  reason: DuplicateTotpReason | null;
}

/**
 * Detects likely duplicate 2FA accounts before saving:
 * - Same normalized Base32 secret, OR
 * - Same issuer + accountLabel (case-insensitive, trimmed).
 * Excludes the account currently being edited (`draft.id`).
 */
export function findDuplicateTotpAccounts(
  draft: {
    id?: string;
    issuer: string;
    accountLabel: string;
    secretBase32: string;
  },
  existingAccounts: TotpAccount[]
): DuplicateTotpCheckResult {
  const normalizedSecret = normalizeBase32Secret(draft.secretBase32);
  const normalizedIssuer = draft.issuer.trim().toLowerCase();
  const normalizedLabel = draft.accountLabel.trim().toLowerCase();

  let hasSecretMatch = false;
  let hasIdentityMatch = false;
  const matches: TotpAccount[] = [];

  for (const acc of existingAccounts) {
    if (draft.id && acc.id === draft.id) continue;

    const secretMatches =
      normalizedSecret.length > 0 &&
      normalizeBase32Secret(acc.secretBase32) === normalizedSecret;

    const identityMatches =
      normalizedIssuer.length > 0 &&
      acc.issuer.trim().toLowerCase() === normalizedIssuer &&
      acc.accountLabel.trim().toLowerCase() === normalizedLabel;

    if (secretMatches || identityMatches) {
      if (secretMatches) hasSecretMatch = true;
      if (identityMatches) hasIdentityMatch = true;
      matches.push(acc);
    }
  }

  if (matches.length === 0) {
    return { matches: [], reason: null };
  }

  const reason: DuplicateTotpReason =
    hasSecretMatch && hasIdentityMatch
      ? 'both'
      : hasSecretMatch
        ? 'secret'
        : 'issuer_account';

  return { matches, reason };
}

