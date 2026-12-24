import type { Translations } from '../i18n/translations';
import type {
  AppLanguage,
  VaultCategoryId,
  VaultEntry,
  VaultEntryFields,
} from '../types/vault';
import {
  getPrimarySecretFromFields,
  sanitizePasswordUpdatedAt,
} from './passwordChangeTracking';

export interface EntryDetailFieldRow {
  key: keyof VaultEntryFields;
  label: string;
  value: string;
  sensitive?: boolean;
  mono?: boolean;
  safeHref?: string;
}

export interface EntryDetailGroup {
  id: 'credentials' | 'account' | 'cardSecurity' | 'recovery' | 'codeDetails' | 'diaryMeta' | 'details';
  title: string;
  rows: EntryDetailFieldRow[];
}

export interface QuickCopyTargets {
  username?: { label: string; value: string };
  secret?: { label: string; value: string };
  safeWebsiteUrl?: string;
}

export interface DuplicatedEntryDraft {
  categoryId: VaultCategoryId;
  customCategoryId?: string;
  title: string;
  content: string;
  isFavorite: boolean;
  fields: VaultEntryFields;
  tags?: string[];
  passwordUpdatedAt?: number;
}

const DOMAIN_LIKE_PATTERN =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?:[/:?#].*)?$/;

/**
 * Validates and normalizes an entry's website value for an explicit user-triggered link.
 * Accepts ONLY `http:` or `https:` URLs (never `javascript:`, `data:`, `file:`, `vbscript:`, etc.).
 * Returns `null` if empty, malformed, or unsafe.
 */
export function getSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Reject control characters or embedded whitespace
  if (/[\u0000-\u001f\u007f\s]/.test(trimmed)) return null;

  let candidate = trimmed;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    const scheme = candidate.slice(0, candidate.indexOf(':')).toLowerCase();
    if (scheme !== 'http' && scheme !== 'https') {
      return null;
    }
  } else if (candidate.startsWith('//')) {
    return null;
  } else if (DOMAIN_LIKE_PATTERN.test(candidate)) {
    candidate = `https://${candidate}`;
  } else {
    return null;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

function cleanNonEmpty(value?: string): string | null {
  if (typeof value !== 'string') return null;
  return value.trim().length > 0 ? value : null;
}

/**
 * Organizes non-empty entry fields into scannable semantic groups for every entry category.
 * Empty/whitespace-only fields are automatically excluded.
 */
export function buildGroupedDetailSections(
  entry: VaultEntry,
  t: Translations
): EntryDetailGroup[] {
  const f = entry.fields ?? {};
  const groups: EntryDetailGroup[] = [];

  const pushGroup = (
    id: EntryDetailGroup['id'],
    title: string,
    rows: EntryDetailFieldRow[]
  ) => {
    if (rows.length > 0) {
      groups.push({ id, title, rows });
    }
  };

  const makeRow = (
    key: keyof VaultEntryFields,
    label: string,
    options?: { sensitive?: boolean; mono?: boolean; checkUrl?: boolean }
  ): EntryDetailFieldRow | null => {
    const val = cleanNonEmpty(f[key]);
    if (!val) return null;
    const safeHref = options?.checkUrl ? getSafeExternalUrl(val) ?? undefined : undefined;
    return {
      key,
      label,
      value: val,
      sensitive: options?.sensitive,
      mono: options?.mono,
      safeHref,
    };
  };

  const collect = (items: (EntryDetailFieldRow | null)[]): EntryDetailFieldRow[] =>
    items.filter((item): item is EntryDetailFieldRow => item !== null);

  if (entry.categoryId === 'social' || entry.categoryId === 'email') {
    const credRows = collect([
      makeRow('platform', t.fieldPlatform),
      makeRow('provider', t.fieldProvider),
      makeRow(
        'username',
        entry.categoryId === 'social' ? t.fieldSocialHandle : t.fieldUsername
      ),
      makeRow('registrationContact', t.fieldRegistrationContact),
      makeRow('email', t.fieldEmail),
      makeRow('password', t.fieldPassword, { sensitive: true, mono: true }),
      makeRow('website', t.fieldWebsite.replace(/\s*\((optional|ঐচ্ছিক)\)\s*$/i, ''), {
        checkUrl: true,
      }),
    ]);
    pushGroup('credentials', t.entryDetailGroupCredentials, credRows);

    const recoveryRows = collect([
      makeRow('recoveryInfo', t.fieldRecoveryInfo),
      makeRow('phoneNumber', t.fieldPhoneNumber, { sensitive: true, mono: true }),
    ]);
    pushGroup('recovery', t.entryDetailGroupRecovery, recoveryRows);
  } else if (entry.categoryId === 'bank') {
    const accountRows = collect([
      makeRow('bankName', t.fieldBankName),
      makeRow('accountHolder', t.fieldAccountHolder),
      makeRow('accountNumber', t.fieldAccountNumber, { sensitive: true, mono: true }),
      makeRow('routingNumber', t.fieldRoutingNumber, { mono: true }),
      makeRow('routingOrBranch', t.fieldRoutingOrBranch, { mono: true }),
      makeRow('iban', t.fieldIban, { sensitive: true, mono: true }),
      makeRow('swiftBic', t.fieldSwiftBic, { mono: true }),
    ]);
    pushGroup('account', t.entryDetailGroupAccount, accountRows);

    const cardSecurityRows = collect([
      makeRow('cardNumber', t.fieldCardNumber, { sensitive: true, mono: true }),
      makeRow('pinOrPassword', t.fieldPinOrPassword, { sensitive: true, mono: true }),
      makeRow('phoneNumber', t.fieldPhoneNumber, { sensitive: true, mono: true }),
      makeRow('website', t.fieldWebsite.replace(/\s*\((optional|ঐচ্ছিক)\)\s*$/i, ''), {
        checkUrl: true,
      }),
    ]);
    pushGroup('cardSecurity', t.entryDetailGroupCardSecurity, cardSecurityRows);
  } else if (entry.categoryId === 'code') {
    const codeRows = collect([
      makeRow('codeLanguage', t.fieldCodeLanguage, { mono: true }),
      makeRow('secretValue', t.fieldSecretValue, { sensitive: true, mono: true }),
      makeRow('website', t.fieldWebsite.replace(/\s*\((optional|ঐচ্ছিক)\)\s*$/i, ''), {
        checkUrl: true,
      }),
    ]);
    pushGroup('codeDetails', t.entryDetailGroupCodeSecret, codeRows);
  } else if (entry.categoryId === 'diary') {
    const diaryRows = collect([
      makeRow('entryDate', t.fieldEntryDate, { mono: true }),
      makeRow('mood', t.fieldMood),
    ]);
    pushGroup('diaryMeta', t.entryDetailGroupDiaryMeta, diaryRows);
  }

  // Catch-all for any additional populated custom/legacy fields not already placed above
  const placedKeys = new Set<keyof VaultEntryFields>();
  for (const g of groups) {
    for (const r of g.rows) {
      placedKeys.add(r.key);
    }
  }

  const fallbackFieldDefs: Array<{
    key: keyof VaultEntryFields;
    label: string;
    sensitive?: boolean;
    mono?: boolean;
    checkUrl?: boolean;
  }> = [
    { key: 'platform', label: t.fieldPlatform },
    { key: 'provider', label: t.fieldProvider },
    { key: 'bankName', label: t.fieldBankName },
    { key: 'accountHolder', label: t.fieldAccountHolder },
    { key: 'accountNumber', label: t.fieldAccountNumber, sensitive: true, mono: true },
    { key: 'cardNumber', label: t.fieldCardNumber, sensitive: true, mono: true },
    { key: 'routingNumber', label: t.fieldRoutingNumber, mono: true },
    { key: 'routingOrBranch', label: t.fieldRoutingOrBranch, mono: true },
    { key: 'iban', label: t.fieldIban, sensitive: true, mono: true },
    { key: 'swiftBic', label: t.fieldSwiftBic, mono: true },
    { key: 'registrationContact', label: t.fieldRegistrationContact },
    { key: 'username', label: t.fieldUsername },
    { key: 'email', label: t.fieldEmail },
    { key: 'password', label: t.fieldPassword, sensitive: true, mono: true },
    { key: 'pinOrPassword', label: t.fieldPinOrPassword, sensitive: true, mono: true },
    { key: 'secretValue', label: t.fieldSecretValue, sensitive: true, mono: true },
    { key: 'recoveryInfo', label: t.fieldRecoveryInfo },
    { key: 'phoneNumber', label: t.fieldPhoneNumber, sensitive: true, mono: true },
    {
      key: 'website',
      label: t.fieldWebsite.replace(/\s*\((optional|ঐচ্ছিক)\)\s*$/i, ''),
      checkUrl: true,
    },
    { key: 'entryDate', label: t.fieldEntryDate, mono: true },
    { key: 'mood', label: t.fieldMood },
    { key: 'codeLanguage', label: t.fieldCodeLanguage, mono: true },
  ];

  const extraRows = collect(
    fallbackFieldDefs
      .filter((def) => !placedKeys.has(def.key))
      .map((def) =>
        makeRow(def.key, def.label, {
          sensitive: def.sensitive,
          mono: def.mono,
          checkUrl: def.checkUrl,
        })
      )
  );
  pushGroup('details', t.entryDetailGroupDetails, extraRows);

  return groups;
}

/**
 * Extracts primary quick-copy targets (username/identifier, secret/password) and a validated safe website URL.
 */
export function extractQuickCopyTargets(
  entry: VaultEntry,
  t: Translations
): QuickCopyTargets {
  const f = entry.fields ?? {};
  const result: QuickCopyTargets = {};

  const primaryUser =
    cleanNonEmpty(f.username) ??
    cleanNonEmpty(f.email) ??
    cleanNonEmpty(f.registrationContact) ??
    cleanNonEmpty(f.accountNumber);

  if (primaryUser) {
    result.username = {
      label:
        entry.categoryId === 'bank'
          ? t.entryQuickCopyAccount
          : entry.categoryId === 'email'
            ? t.entryQuickCopyEmail
            : t.entryQuickCopyUsername,
      value: primaryUser,
    };
  }

  const primarySecret =
    cleanNonEmpty(f.password) ??
    cleanNonEmpty(f.pinOrPassword) ??
    cleanNonEmpty(f.secretValue);

  if (primarySecret) {
    result.secret = {
      label:
        entry.categoryId === 'bank'
          ? t.entryQuickCopyPin
          : entry.categoryId === 'code'
            ? t.entryQuickCopySecret
            : t.entryQuickCopyPassword,
      value: primarySecret,
    };
  }

  const safeUrl = getSafeExternalUrl(f.website);
  if (safeUrl) {
    result.safeWebsiteUrl = safeUrl;
  }

  return result;
}

/**
 * Computes age in whole non-negative days between a timestamp and `nowMs`.
 */
export function computeAgeDays(timestampMs: number, nowMs: number = Date.now()): number {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return 0;
  const diffMs = Math.max(0, nowMs - timestampMs);
  return Math.floor(diffMs / (24 * 60 * 60 * 1000));
}

function toBanglaDigits(num: number): string {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(num).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

/**
 * Formats a concise human-readable duration/age label (e.g., "Today", "12 days", "4 months", "1 year").
 */
export function formatAgeDuration(
  timestampMs: number,
  language: AppLanguage,
  nowMs: number = Date.now()
): string {
  const days = computeAgeDays(timestampMs, nowMs);
  if (days === 0) {
    return language === 'bn' ? 'আজ' : 'Today';
  }
  if (days < 30) {
    return language === 'bn'
      ? `${toBanglaDigits(days)} দিন`
      : `${days} ${days === 1 ? 'day' : 'days'}`;
  }
  if (days < 365) {
    const months = Math.max(1, Math.floor(days / 30));
    return language === 'bn'
      ? `${toBanglaDigits(months)} মাস`
      : `${months} ${months === 1 ? 'month' : 'months'}`;
  }
  const years = Math.max(1, Math.floor(days / 365));
  return language === 'bn'
    ? `${toBanglaDigits(years)} বছর`
    : `${years} ${years === 1 ? 'year' : 'years'}`;
}

/**
 * Builds a clean, schema-compatible duplicate draft from an existing VaultEntry (unfavorited, cloned fields).
 */
export function buildDuplicatedEntryDraft(
  entry: VaultEntry,
  copySuffix: string,
  untitledFallback: string
): DuplicatedEntryDraft {
  const baseTitle = entry.title.trim() || untitledFallback;
  const clonedFields: VaultEntryFields = {};
  const sourceFields = entry.fields ?? {};
  (Object.keys(sourceFields) as (keyof VaultEntryFields)[]).forEach((k) => {
    const val = sourceFields[k];
    if (typeof val === 'string' && val.length > 0) {
      clonedFields[k] = val;
    }
  });

  const clonedTags =
    Array.isArray(entry.tags) && entry.tags.length > 0 ? [...entry.tags] : undefined;

  const hasSecret = getPrimarySecretFromFields(entry.categoryId, clonedFields).length > 0;
  const preservedPasswordUpdatedAt = sanitizePasswordUpdatedAt(entry.passwordUpdatedAt, hasSecret);

  return {
    categoryId: entry.categoryId,
    ...(entry.customCategoryId ? { customCategoryId: entry.customCategoryId } : {}),
    title: `${baseTitle} ${copySuffix}`.trim(),
    content: entry.content,
    isFavorite: false,
    fields: clonedFields,
    ...(clonedTags ? { tags: clonedTags } : {}),
    ...(preservedPasswordUpdatedAt !== undefined
      ? { passwordUpdatedAt: preservedPasswordUpdatedAt }
      : {}),
  };
}
