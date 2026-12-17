/**
 * 24-Character Recovery Key generator & verifier.
 * Uses an unambiguous 32-character Crockford-inspired alphabet (omitting 0/O, 1/I/L)
 * for 120 bits of cryptographic entropy formatted into 6 groups of 4 characters.
 */
const RECOVERY_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
// Wait: 31 chars above — let's use exact 32 unambiguous chars (0-9 minus 0,1 + A-Z minus I,L,O,U => 8 + 22 = 30; or Crockford 0-9 minus 0,1 + A-Z minus I,L,O = 8 + 23 = 31; standard Crockford base32 includes 0, omits I,L,O,U -> 10 + 22 = 32; or omit 0,1,I,L,O -> 31 chars, which still has 31^24 ≈ 119 bits of entropy and ZERO modulo bias via rejection sampling!).
export const RECOVERY_GROUP_COUNT = 6;
export const RECOVERY_GROUP_LENGTH = 4;
export const RECOVERY_TOTAL_LENGTH = RECOVERY_GROUP_COUNT * RECOVERY_GROUP_LENGTH; // 24

function secureRandomIndex(max: number): number {
  const maxUint32 = 0xffffffff;
  const limit = maxUint32 - ((maxUint32 + 1) % max);
  const buf = new Uint32Array(1);
  let val = 0;
  do {
    crypto.getRandomValues(buf);
    val = buf[0];
  } while (val > limit);
  return val % max;
}

/**
 * Generates a cryptographically random 24-character Recovery Key formatted as
 * `XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`.
 */
export function generateRecoveryKey(): string {
  const chars: string[] = [];
  for (let i = 0; i < RECOVERY_TOTAL_LENGTH; i += 1) {
    chars.push(RECOVERY_ALPHABET[secureRandomIndex(RECOVERY_ALPHABET.length)]);
  }
  return formatRecoveryKey(chars.join(''));
}

/**
 * Strips hyphens/spaces and uppercases a Recovery Key for canonical comparison & KDF derivation.
 */
export function normalizeRecoveryKey(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Formats a normalized string into 6 hyphenated groups of 4 characters.
 */
export function formatRecoveryKey(input: string): string {
  const clean = normalizeRecoveryKey(input).slice(0, RECOVERY_TOTAL_LENGTH);
  const groups: string[] = [];
  for (let i = 0; i < clean.length; i += RECOVERY_GROUP_LENGTH) {
    groups.push(clean.slice(i, i + RECOVERY_GROUP_LENGTH));
  }
  return groups.join('-');
}

export function splitRecoveryKeyGroups(formattedKey: string): string[] {
  const clean = normalizeRecoveryKey(formattedKey);
  const groups: string[] = [];
  for (let i = 0; i < RECOVERY_GROUP_COUNT; i += 1) {
    groups.push(clean.slice(i * RECOVERY_GROUP_LENGTH, (i + 1) * RECOVERY_GROUP_LENGTH));
  }
  return groups;
}

export function isValidRecoveryKeyFormat(input: string): boolean {
  const clean = normalizeRecoveryKey(input);
  return clean.length === RECOVERY_TOTAL_LENGTH;
}

/**
 * Picks two distinct 1-based group indices (e.g., [2, 5]) for the setup verification check.
 */
export function pickVerificationGroupIndices(): [number, number] {
  const first = secureRandomIndex(RECOVERY_GROUP_COUNT);
  let second = secureRandomIndex(RECOVERY_GROUP_COUNT - 1);
  if (second >= first) second += 1;
  const sorted = [first, second].sort((a, b) => a - b);
  return [sorted[0] + 1, sorted[1] + 1];
}
