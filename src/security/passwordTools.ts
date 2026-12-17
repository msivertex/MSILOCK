import { PASSPHRASE_WORDLIST } from '../data/passphraseWordlist';
import type { VaultEntry } from '../types/vault';
import {
  evaluatePasswordStrength,
  type PasswordStrengthResult,
} from './crypto';
import { resolveEffectivePasswordAge } from './passwordChangeTracking';

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 64;
export const DEFAULT_PASSWORD_LENGTH = 20;

export const MIN_PASSPHRASE_WORDS = 4;
export const MAX_PASSPHRASE_WORDS = 8;
export const DEFAULT_PASSPHRASE_WORDS = 6;

export const AMBIGUOUS_CHARS = '0Oo1lI|`"\'';

export type PasswordGeneratorMode = 'password' | 'passphrase';
export type PassphraseSeparator = '-' | '.' | '_' | ' ';

export const PASSPHRASE_SEPARATORS: readonly PassphraseSeparator[] = ['-', '.', '_', ' '] as const;

export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous?: boolean;
}

export interface PassphraseGeneratorOptions {
  wordCount: number;
  separator: PassphraseSeparator;
  capitalize: boolean;
  includeNumber: boolean;
}

export interface GeneratorEntropyEstimate {
  bits: number;
  roundedBits: number;
  score: 1 | 2 | 3 | 4;
  level: Exclude<PasswordStrengthResult['level'], 'empty'>;
}

export const DEFAULT_GENERATOR_OPTIONS: PasswordGeneratorOptions = {
  length: DEFAULT_PASSWORD_LENGTH,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: false,
};

export const DEFAULT_PASSPHRASE_OPTIONS: PassphraseGeneratorOptions = {
  wordCount: DEFAULT_PASSPHRASE_WORDS,
  separator: '-',
  capitalize: true,
  includeNumber: true,
};

const FULL_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const FULL_LOWER = 'abcdefghijklmnopqrstuvwxyz';
const FULL_NUMBERS = '0123456789';
const FULL_SYMBOLS = '!@#$%^&*()-_=+[]{}?';

const AMBIGUOUS_SET = new Set(AMBIGUOUS_CHARS.split(''));

function filterAmbiguousChars(chars: string): string {
  return chars
    .split('')
    .filter((ch) => !AMBIGUOUS_SET.has(ch))
    .join('');
}

/**
 * Unbiased cryptographically secure random integer in [0, max)
 * using Web Crypto CSPRNG with strict rejection sampling.
 */
export function secureRandomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0 || max > 0x100000000) {
    throw new RangeError('max must be an integer in [1, 2^32]');
  }
  if (max === 1) return 0;
  const range = 0x100000000;
  const limit = range - (range % max);
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % max;
}

export function classifyEntropyStrength(bits: number): GeneratorEntropyEstimate {
  const safeBits = Number.isFinite(bits) && bits > 0 ? bits : 0;
  const roundedBits = Math.round(safeBits);
  if (safeBits >= 90) {
    return { bits: safeBits, roundedBits, score: 4, level: 'strong' };
  }
  if (safeBits >= 65) {
    return { bits: safeBits, roundedBits, score: 3, level: 'good' };
  }
  if (safeBits >= 45) {
    return { bits: safeBits, roundedBits, score: 2, level: 'fair' };
  }
  return { bits: safeBits, roundedBits, score: 1, level: 'weak' };
}

export function getActivePasswordPools(options: PasswordGeneratorOptions): string[] {
  const excludeAmbiguous = Boolean(options.excludeAmbiguous);
  const pick = (pool: string) => (excludeAmbiguous ? filterAmbiguousChars(pool) : pool);

  const activePools: string[] = [];
  if (options.uppercase) activePools.push(pick(FULL_UPPER));
  if (options.lowercase) activePools.push(pick(FULL_LOWER));
  if (options.numbers) activePools.push(pick(FULL_NUMBERS));
  if (options.symbols) activePools.push(pick(FULL_SYMBOLS));

  // Fallback if all toggles were turned off
  if (activePools.length === 0) {
    activePools.push(pick(FULL_LOWER), pick(FULL_NUMBERS));
  }

  return activePools.filter((pool) => pool.length > 0);
}

/**
 * Estimates password entropy in bits from length and active character pool size.
 */
export function estimatePasswordEntropy(
  options: PasswordGeneratorOptions
): GeneratorEntropyEstimate {
  const safeLength = Math.max(
    MIN_PASSWORD_LENGTH,
    Math.min(MAX_PASSWORD_LENGTH, Math.round(options.length))
  );
  const activePools = getActivePasswordPools(options);
  const poolSize = activePools.reduce((sum, pool) => sum + pool.length, 0);
  const bits = poolSize > 1 ? safeLength * Math.log2(poolSize) : 0;
  return classifyEntropyStrength(bits);
}

/**
 * Generates a cryptographically strong random password locally using Web Crypto CSPRNG
 * with unbiased rejection sampling and guaranteed inclusion of every selected character class.
 */
export function generateSecurePassword(options: PasswordGeneratorOptions): string {
  const safeLength = Math.max(
    MIN_PASSWORD_LENGTH,
    Math.min(MAX_PASSWORD_LENGTH, Math.round(options.length))
  );
  const activePools = getActivePasswordPools(options);
  const combinedPool = activePools.join('');
  const chars: string[] = [];

  // Guarantee at least one character from each enabled class
  for (const pool of activePools) {
    if (chars.length < safeLength) {
      chars.push(pool[secureRandomInt(pool.length)]);
    }
  }

  while (chars.length < safeLength) {
    chars.push(combinedPool[secureRandomInt(combinedPool.length)]);
  }

  // Cryptographic Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

function sanitizePassphraseSeparator(sep: unknown): PassphraseSeparator {
  return typeof sep === 'string' &&
    (PASSPHRASE_SEPARATORS as readonly string[]).includes(sep)
    ? (sep as PassphraseSeparator)
    : '-';
}

/**
 * Estimates passphrase entropy in bits from bundled wordlist size, word count,
 * and optional CSPRNG-sampled 2-digit number placement (deterministic capitalization adds 0 bits).
 */
export function estimatePassphraseEntropy(
  options: PassphraseGeneratorOptions
): GeneratorEntropyEstimate {
  const safeWordCount = Math.max(
    MIN_PASSPHRASE_WORDS,
    Math.min(MAX_PASSPHRASE_WORDS, Math.round(options.wordCount))
  );
  const baseBits = safeWordCount * Math.log2(PASSPHRASE_WORDLIST.length);
  const numberBits = options.includeNumber ? Math.log2(100 * safeWordCount) : 0;
  return classifyEntropyStrength(baseBits + numberBits);
}

/**
 * Generates a cryptographically strong random passphrase locally from the bundled offline
 * wordlist using Web Crypto CSPRNG with unbiased rejection sampling.
 */
export function generateSecurePassphrase(options: PassphraseGeneratorOptions): string {
  const safeWordCount = Math.max(
    MIN_PASSPHRASE_WORDS,
    Math.min(MAX_PASSPHRASE_WORDS, Math.round(options.wordCount))
  );
  const separator = sanitizePassphraseSeparator(options.separator);
  const words: string[] = [];

  for (let i = 0; i < safeWordCount; i += 1) {
    const rawWord = PASSPHRASE_WORDLIST[secureRandomInt(PASSPHRASE_WORDLIST.length)];
    words.push(options.capitalize ? rawWord[0].toUpperCase() + rawWord.slice(1) : rawWord);
  }

  if (options.includeNumber) {
    const targetIdx = secureRandomInt(safeWordCount);
    const randomTwoDigit = String(secureRandomInt(100)).padStart(2, '0');
    words[targetIdx] = `${words[targetIdx]}${randomTwoDigit}`;
  }

  return words.join(separator);
}

/**
 * Extracts the primary secret/password string from a structured vault entry, if any.
 */
export function getEntrySecretPassword(entry: VaultEntry): string {
  const f = entry.fields;
  if (!f) return '';
  if (entry.categoryId === 'bank') {
    return (f.pinOrPassword ?? '').trim();
  }
  if (entry.categoryId === 'code') {
    return (f.secretValue ?? '').trim();
  }
  if (entry.categoryId === 'social' || entry.categoryId === 'email') {
    return (f.password ?? '').trim();
  }
  return '';
}

export const OLD_PASSWORD_THRESHOLD_DAYS = 180;

export type HealthFindingCategory =
  | 'weak'
  | 'reused'
  | 'old'
  | 'missing2fa'
  | 'missingInfo'
  | 'duplicate';

export type HealthFindingSeverity = 'high' | 'medium' | 'low';

export type HealthFindingAction =
  | 'generate-password'
  | 'add-2fa'
  | 'update-password'
  | 'edit-entry';

export type HealthMissingFieldKey = 'username' | 'website';

export type HealthScoreGrade = 'empty' | 'excellent' | 'good' | 'fair' | 'needsAttention';

export interface HealthFinding {
  id: string;
  entryId: string;
  category: HealthFindingCategory;
  severity: HealthFindingSeverity;
  action: HealthFindingAction;
  /** Opaque group identifier (e.g. "reuse-1", "dup-1"); never contains secrets */
  groupId?: string;
  groupNumber?: number;
  groupCount?: number;
  /** Age in days for old-password findings */
  ageDays?: number;
  /** True when passwordUpdatedAt is missing and age is estimated from legacy timestamps */
  ageEstimated?: boolean;
  /** Tracked passwordUpdatedAt timestamp when known */
  passwordUpdatedAt?: number;
  /** True when weak password is shorter than 10 characters */
  isShort?: boolean;
  /** Non-secret metadata fields missing on login entries */
  missingFields?: HealthMissingFieldKey[];
}

export interface ReusedPasswordGroup {
  groupId: string;
  groupNumber: number;
  count: number;
  entryIds: string[];
}

export interface DuplicateEntryGroup {
  groupId: string;
  groupNumber: number;
  count: number;
  entryIds: string[];
}

export interface EntryPasswordHealth {
  hasPassword: boolean;
  strength: PasswordStrengthResult | null;
  isShort: boolean;
  isWeak: boolean;
  isReused: boolean;
  reuseCount: number; // total entries sharing this exact password
  reuseGroupNumber?: number;
  isOld: boolean;
  ageDays: number;
  passwordUpdatedAt?: number;
  passwordAgeEstimated: boolean;
  isMissing2fa: boolean;
  missingFields: HealthMissingFieldKey[];
  isDuplicate: boolean;
  duplicateGroupNumber?: number;
  findingCount: number;
  hasIssue: boolean;
}

export interface VaultPasswordHealthSummary {
  score: number | null; // 0-100 when totalWithPasswords > 0, null when empty
  grade: HealthScoreGrade;
  totalEntriesAnalyzed: number;
  totalWithPasswords: number;
  strongCount: number;
  weakCount: number;
  reusedCount: number;
  reusedGroupsCount: number;
  oldCount: number;
  missing2faCount: number;
  missingInfoCount: number;
  duplicateCount: number;
  duplicateGroupsCount: number;
  issuesCount: number; // unique entries with >=1 finding
  totalFindingsCount: number;
  reusedGroups: ReusedPasswordGroup[];
  duplicateGroups: DuplicateEntryGroup[];
  findings: HealthFinding[];
  byEntryId: Record<string, EntryPasswordHealth>;
}

const SEVERITY_ORDER: Record<HealthFindingSeverity, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const CATEGORY_ORDER: Record<HealthFindingCategory, number> = {
  weak: 0,
  reused: 1,
  old: 2,
  missing2fa: 3,
  missingInfo: 4,
  duplicate: 5,
};

function isLoginCategory(categoryId: VaultEntry['categoryId']): boolean {
  return categoryId === 'social' || categoryId === 'email' || categoryId === 'bank';
}

function normalizeForDuplicateCheck(value: string | undefined): string {
  return (value ?? '').normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
}

function getEntryMissingInfoFields(entry: VaultEntry, hasPassword: boolean): HealthMissingFieldKey[] {
  if (!hasPassword) return [];
  const f = entry.fields ?? {};
  const missing: HealthMissingFieldKey[] = [];

  if (entry.categoryId === 'social') {
    const hasIdentity = Boolean(
      (f.username && f.username.trim()) ||
        (f.registrationContact && f.registrationContact.trim()) ||
        (f.email && f.email.trim())
    );
    const hasSiteOrPlatform = Boolean(
      (f.website && f.website.trim()) || (f.platform && f.platform.trim())
    );
    if (!hasIdentity) missing.push('username');
    if (!hasSiteOrPlatform) missing.push('website');
  } else if (entry.categoryId === 'email') {
    const hasEmail = Boolean(f.email && f.email.trim());
    const hasProviderOrSite = Boolean(
      (f.provider && f.provider.trim()) || (f.website && f.website.trim())
    );
    if (!hasEmail) missing.push('username');
    if (!hasProviderOrSite) missing.push('website');
  }

  return missing;
}

function buildSafeDuplicateSignature(entry: VaultEntry): string | null {
  const titleNorm = normalizeForDuplicateCheck(entry.title);
  const f = entry.fields ?? {};

  if (entry.categoryId === 'social') {
    const service = normalizeForDuplicateCheck(f.platform || f.website || entry.title);
    const identity = normalizeForDuplicateCheck(
      f.username || f.registrationContact || f.email
    );
    if (!service || !identity) return null;
    return JSON.stringify(['social', service, identity]);
  }

  if (entry.categoryId === 'email') {
    const identity = normalizeForDuplicateCheck(f.email);
    const service = normalizeForDuplicateCheck(f.provider || f.website || entry.title);
    if (!identity) return null;
    return JSON.stringify(['email', service, identity]);
  }

  if (entry.categoryId === 'bank') {
    const bank = normalizeForDuplicateCheck(f.bankName);
    const holder = normalizeForDuplicateCheck(f.accountHolder || entry.title);
    if (!bank || !holder) return null;
    return JSON.stringify(['bank', bank, holder]);
  }

  if (!titleNorm) return null;
  const customCat = normalizeForDuplicateCheck(entry.customCategoryId);
  const contentPreview = normalizeForDuplicateCheck(entry.content).slice(0, 80);
  if (!contentPreview) return null;
  return JSON.stringify([entry.categoryId, customCat, titleNorm, contentPreview]);
}

function computeHealthScore(params: {
  totalWithPasswords: number;
  weakCount: number;
  reusedCount: number;
  oldCount: number;
  missing2faCount: number;
  missingInfoCount: number;
  duplicateGroupsCount: number;
}): { score: number | null; grade: HealthScoreGrade } {
  const {
    totalWithPasswords,
    weakCount,
    reusedCount,
    oldCount,
    missing2faCount,
    missingInfoCount,
    duplicateGroupsCount,
  } = params;

  if (totalWithPasswords === 0) {
    return { score: null, grade: 'empty' };
  }

  const weakPenalty =
    weakCount > 0 ? Math.min(40, Math.round((weakCount / totalWithPasswords) * 35) + 5) : 0;
  const reusedPenalty =
    reusedCount > 0 ? Math.min(35, Math.round((reusedCount / totalWithPasswords) * 30) + 5) : 0;
  const oldPenalty =
    oldCount > 0 ? Math.min(15, Math.max(2, Math.round((oldCount / totalWithPasswords) * 15))) : 0;
  const missing2faPenalty =
    missing2faCount > 0
      ? Math.min(15, Math.max(2, Math.round((missing2faCount / totalWithPasswords) * 15)))
      : 0;
  const missingInfoPenalty =
    missingInfoCount > 0
      ? Math.min(5, Math.max(1, Math.round((missingInfoCount / totalWithPasswords) * 5)))
      : 0;
  const duplicatePenalty = duplicateGroupsCount > 0 ? Math.min(5, duplicateGroupsCount * 2) : 0;

  const rawScore =
    100 -
    weakPenalty -
    reusedPenalty -
    oldPenalty -
    missing2faPenalty -
    missingInfoPenalty -
    duplicatePenalty;

  const score = Math.max(0, Math.min(100, rawScore));
  const grade: HealthScoreGrade =
    score >= 85 ? 'excellent' : score >= 70 ? 'good' : score >= 50 ? 'fair' : 'needsAttention';
  return { score, grade };
}

/**
 * Computes strictly local, in-memory password health across active (non-trashed) vault entries.
 * Never logs, exposes, or returns actual password values in any finding or group metadata.
 */
export function analyzeVaultPasswordHealth(
  entries: VaultEntry[],
  totpAccounts: readonly { linkedEntryId?: string }[] = [],
  nowMs: number = Date.now()
): VaultPasswordHealthSummary {
  // 1. Track password reuse strictly in a transient local Map (never exposed in return value)
  const secretToEntryIds = new Map<string, string[]>();
  for (const entry of entries) {
    const secret = getEntrySecretPassword(entry);
    if (secret.length > 0) {
      const list = secretToEntryIds.get(secret);
      if (list) {
        list.push(entry.id);
      } else {
        secretToEntryIds.set(secret, [entry.id]);
      }
    }
  }

  // Build opaque reuse groups (only sequential numbers + entryIds, zero secret data)
  const reusedGroups: ReusedPasswordGroup[] = [];
  const reuseInfoByEntryId = new Map<
    string,
    { groupId: string; groupNumber: number; count: number }
  >();
  let reuseSeq = 0;
  for (const entryIds of secretToEntryIds.values()) {
    if (entryIds.length >= 2) {
      reuseSeq += 1;
      const groupId = `reuse-${reuseSeq}`;
      reusedGroups.push({
        groupId,
        groupNumber: reuseSeq,
        count: entryIds.length,
        entryIds: [...entryIds],
      });
      for (const id of entryIds) {
        reuseInfoByEntryId.set(id, {
          groupId,
          groupNumber: reuseSeq,
          count: entryIds.length,
        });
      }
    }
  }
  // Drop transient secret map references immediately
  secretToEntryIds.clear();

  // 2. Track linked 2FA entries
  const linked2faEntryIds = new Set<string>();
  for (const acc of totpAccounts) {
    if (acc.linkedEntryId) {
      linked2faEntryIds.add(acc.linkedEntryId);
    }
  }

  // 3. Detect duplicate entries safely using non-secret metadata only
  const dupSigToEntryIds = new Map<string, string[]>();
  for (const entry of entries) {
    const sig = buildSafeDuplicateSignature(entry);
    if (!sig) continue;
    const list = dupSigToEntryIds.get(sig);
    if (list) {
      list.push(entry.id);
    } else {
      dupSigToEntryIds.set(sig, [entry.id]);
    }
  }

  const duplicateGroups: DuplicateEntryGroup[] = [];
  const dupInfoByEntryId = new Map<
    string,
    { groupId: string; groupNumber: number; count: number }
  >();
  let dupSeq = 0;
  for (const entryIds of dupSigToEntryIds.values()) {
    if (entryIds.length >= 2) {
      dupSeq += 1;
      const groupId = `dup-${dupSeq}`;
      duplicateGroups.push({
        groupId,
        groupNumber: dupSeq,
        count: entryIds.length,
        entryIds: [...entryIds],
      });
      for (const id of entryIds) {
        dupInfoByEntryId.set(id, {
          groupId,
          groupNumber: dupSeq,
          count: entryIds.length,
        });
      }
    }
  }

  // 4. Evaluate each entry & collect actionable findings
  const byEntryId: Record<string, EntryPasswordHealth> = {};
  const findings: HealthFinding[] = [];
  let totalWithPasswords = 0;
  let strongCount = 0;
  let weakCount = 0;
  let reusedCount = 0;
  let oldCount = 0;
  let missing2faCount = 0;
  let missingInfoCount = 0;
  let duplicateCount = 0;
  let issuesCount = 0;

  for (const entry of entries) {
    const secret = getEntrySecretPassword(entry);
    const hasPassword = secret.length > 0;
    const resolvedAge = hasPassword ? resolveEffectivePasswordAge(entry, nowMs) : null;
    const ageDays = resolvedAge ? resolvedAge.ageDays : 0;
    const passwordAgeEstimated = resolvedAge ? resolvedAge.isEstimated : false;
    const passwordUpdatedAt =
      resolvedAge && !resolvedAge.isEstimated ? resolvedAge.timestamp : undefined;
    const dupInfo = dupInfoByEntryId.get(entry.id);
    const isDuplicate = Boolean(dupInfo);

    let strength: PasswordStrengthResult | null = null;
    let isShort = false;
    let isWeak = false;
    let isReused = false;
    let reuseCount = 0;
    let reuseGroupNumber: number | undefined;
    let isOld = false;
    let isMissing2fa = false;
    let missingFields: HealthMissingFieldKey[] = [];
    let entryFindingCount = 0;

    if (hasPassword) {
      totalWithPasswords += 1;
      strength = evaluatePasswordStrength(secret);
      isShort = secret.length < 10;
      isWeak = isShort || strength.score <= 2;

      const reuseInfo = reuseInfoByEntryId.get(entry.id);
      if (reuseInfo) {
        isReused = true;
        reuseCount = reuseInfo.count;
        reuseGroupNumber = reuseInfo.groupNumber;
      } else {
        reuseCount = 1;
      }

      isOld = ageDays >= OLD_PASSWORD_THRESHOLD_DAYS;
      isMissing2fa = isLoginCategory(entry.categoryId) && !linked2faEntryIds.has(entry.id);
      missingFields = getEntryMissingInfoFields(entry, true);

      if (isWeak) {
        weakCount += 1;
        entryFindingCount += 1;
        findings.push({
          id: `${entry.id}:weak`,
          entryId: entry.id,
          category: 'weak',
          severity: 'high',
          action: 'generate-password',
          isShort,
        });
      }

      if (isReused && reuseInfo) {
        reusedCount += 1;
        entryFindingCount += 1;
        findings.push({
          id: `${entry.id}:reused`,
          entryId: entry.id,
          category: 'reused',
          severity: 'high',
          action: 'generate-password',
          groupId: reuseInfo.groupId,
          groupNumber: reuseInfo.groupNumber,
          groupCount: reuseInfo.count,
        });
      }

      if (isOld) {
        oldCount += 1;
        entryFindingCount += 1;
        findings.push({
          id: `${entry.id}:old`,
          entryId: entry.id,
          category: 'old',
          severity: 'medium',
          action: 'update-password',
          ageDays,
          ageEstimated: passwordAgeEstimated,
          ...(passwordUpdatedAt !== undefined ? { passwordUpdatedAt } : {}),
        });
      }

      if (isMissing2fa) {
        missing2faCount += 1;
        entryFindingCount += 1;
        findings.push({
          id: `${entry.id}:missing2fa`,
          entryId: entry.id,
          category: 'missing2fa',
          severity: 'medium',
          action: 'add-2fa',
        });
      }

      if (missingFields.length > 0) {
        missingInfoCount += 1;
        entryFindingCount += 1;
        findings.push({
          id: `${entry.id}:missingInfo`,
          entryId: entry.id,
          category: 'missingInfo',
          severity: 'low',
          action: 'edit-entry',
          missingFields,
        });
      }

      if (!isWeak && !isReused) {
        strongCount += 1;
      }
    }

    if (isDuplicate && dupInfo) {
      duplicateCount += 1;
      entryFindingCount += 1;
      findings.push({
        id: `${entry.id}:duplicate`,
        entryId: entry.id,
        category: 'duplicate',
        severity: 'low',
        action: 'edit-entry',
        groupId: dupInfo.groupId,
        groupNumber: dupInfo.groupNumber,
        groupCount: dupInfo.count,
      });
    }

    const hasIssue = entryFindingCount > 0;
    if (hasIssue) {
      issuesCount += 1;
    }

    byEntryId[entry.id] = {
      hasPassword,
      strength,
      isShort,
      isWeak,
      isReused,
      reuseCount,
      reuseGroupNumber,
      isOld,
      ageDays,
      ...(passwordUpdatedAt !== undefined ? { passwordUpdatedAt } : {}),
      passwordAgeEstimated,
      isMissing2fa,
      missingFields,
      isDuplicate,
      duplicateGroupNumber: dupInfo?.groupNumber,
      findingCount: entryFindingCount,
      hasIssue,
    };
  }

  // Sort findings by severity (high -> medium -> low), then category priority, then group/age
  findings.sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sevDiff !== 0) return sevDiff;
    const catDiff = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (catDiff !== 0) return catDiff;
    if (a.groupNumber !== undefined && b.groupNumber !== undefined && a.groupNumber !== b.groupNumber) {
      return a.groupNumber - b.groupNumber;
    }
    if (a.ageDays !== undefined && b.ageDays !== undefined && a.ageDays !== b.ageDays) {
      return b.ageDays - a.ageDays;
    }
    return a.id.localeCompare(b.id);
  });

  const { score, grade } = computeHealthScore({
    totalWithPasswords,
    weakCount,
    reusedCount,
    oldCount,
    missing2faCount,
    missingInfoCount,
    duplicateGroupsCount: duplicateGroups.length,
  });

  return {
    score,
    grade,
    totalEntriesAnalyzed: entries.length,
    totalWithPasswords,
    strongCount,
    weakCount,
    reusedCount,
    reusedGroupsCount: reusedGroups.length,
    oldCount,
    missing2faCount,
    missingInfoCount,
    duplicateCount,
    duplicateGroupsCount: duplicateGroups.length,
    issuesCount,
    totalFindingsCount: findings.length,
    reusedGroups,
    duplicateGroups,
    findings,
    byEntryId,
  };
}

/**
 * Checks whether a candidate password matches any OTHER entry in the vault.
 */
export function countOtherEntriesWithPassword(
  entries: VaultEntry[],
  candidatePassword: string,
  excludeEntryId?: string
): number {
  const trimmed = candidatePassword.trim();
  if (!trimmed) return 0;
  let count = 0;
  for (const entry of entries) {
    if (excludeEntryId && entry.id === excludeEntryId) continue;
    if (getEntrySecretPassword(entry) === trimmed) {
      count += 1;
    }
  }
  return count;
}
