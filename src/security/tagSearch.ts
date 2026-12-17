import type { TotpAccount, VaultEntry } from '../types/vault';

export const MAX_TAGS_PER_ITEM = 10;
export const MAX_TAG_LENGTH = 30;

export interface TagCountItem {
  tag: string;
  count: number;
}

/**
 * Normalizes a single user-provided tag:
 * - NFC Unicode normalization (preserves Bangla and all Unicode scripts reliably)
 * - Strips control characters and leading `#` characters
 * - Collapses internal whitespace and trims
 * - Lowercases via locale-safe `.toLocaleLowerCase()` for case-insensitive deduplication
 * - Enforces MAX_TAG_LENGTH by Unicode code points
 */
export function normalizeSingleTag(raw: string): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^#+/, '')
    .trim()
    .toLocaleLowerCase();

  if (!cleaned) return '';

  const chars = Array.from(cleaned);
  if (chars.length <= MAX_TAG_LENGTH) {
    return cleaned;
  }
  return chars.slice(0, MAX_TAG_LENGTH).join('').trim();
}

/**
 * Sanitizes, normalizes, deduplicates (case-insensitively), and caps a tag list.
 * Safe to call on untrusted imported/migrated data.
 */
export function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const normalized = normalizeSingleTag(item);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
    if (result.length >= MAX_TAGS_PER_ITEM) break;
  }

  return result;
}

/**
 * Splits a delimited string (e.g. from CSV cell or pasted list) into normalized tags.
 */
export function parseDelimitedTags(raw: string): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  const parts = raw.split(/[,;|]+/);
  return normalizeTags(parts);
}

/**
 * Collects unique tags and their counts from vault entries (for the NotesWorkspace filter bar).
 * Sorted by count descending, then alphabetically.
 */
export function collectEntryTags(entries: VaultEntry[]): TagCountItem[] {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const tags = entry.tags;
    if (!tags || tags.length === 0) continue;
    for (const rawTag of tags) {
      const tag = normalizeSingleTag(rawTag);
      if (!tag) continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/**
 * Collects all unique tags across both vault entries and TOTP accounts (for tag autocomplete).
 * Sorted by usage frequency descending, then alphabetically.
 */
export function collectAllVaultTags(
  entries: VaultEntry[],
  totpAccounts: TotpAccount[] = []
): string[] {
  const counts = new Map<string, number>();

  const addTags = (tags?: string[]) => {
    if (!tags || tags.length === 0) return;
    for (const rawTag of tags) {
      const tag = normalizeSingleTag(rawTag);
      if (!tag) continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  };

  for (const entry of entries) {
    addTags(entry.tags);
  }
  for (const acc of totpAccounts) {
    addTags(acc.tags);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag]) => tag);
}

/**
 * Splits a search query into normalized lowercase tokens for multi-word AND matching.
 * Never logs or persists the query.
 */
export function tokenizeSearchQuery(rawQuery: string): string[] {
  if (typeof rawQuery !== 'string') return [];
  const normalized = rawQuery.normalize('NFC').toLocaleLowerCase().trim();
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

/**
 * Builds a strictly NON-SECRET searchable string for a vault entry.
 *
 * SECURITY INVARIANT:
 * Never includes sensitive secrets (`password`, `pinOrPassword`, `secretValue`,
 * `accountNumber`, `cardNumber`, `phoneNumber`). Search must never match or leak secrets.
 */
export function buildSafeEntrySearchText(
  entry: VaultEntry,
  localizedCategoryName?: string
): string {
  const f = entry.fields ?? {};
  const parts: string[] = [
    entry.title,
    entry.content,
    entry.categoryId,
    localizedCategoryName ?? '',
    f.platform ?? '',
    f.provider ?? '',
    f.bankName ?? '',
    f.accountHolder ?? '',
    f.routingOrBranch ?? '',
    f.registrationContact ?? '',
    f.username ?? '',
    f.email ?? '',
    f.website ?? '',
    f.recoveryInfo ?? '',
    f.entryDate ?? '',
    f.mood ?? '',
    f.codeLanguage ?? '',
  ];

  if (entry.tags && entry.tags.length > 0) {
    for (const tag of entry.tags) {
      parts.push(tag, `#${tag}`);
    }
  }

  return parts
    .filter((value) => typeof value === 'string' && value.length > 0)
    .join(' ')
    .normalize('NFC')
    .toLocaleLowerCase();
}

/**
 * Local in-memory multi-word AND search across safe non-secret entry fields.
 * Case-insensitive across English and Bangla Unicode text.
 */
export function matchesEntrySearch(
  entry: VaultEntry,
  rawQuery: string,
  localizedCategoryName?: string
): boolean {
  const tokens = tokenizeSearchQuery(rawQuery);
  if (tokens.length === 0) return true;
  const haystack = buildSafeEntrySearchText(entry, localizedCategoryName);
  return tokens.every((token) => haystack.includes(token));
}

/**
 * Local in-memory multi-word AND search across safe non-secret TOTP account fields.
 * Never includes `secretBase32`.
 */
export function matchesTotpSearch(
  account: TotpAccount,
  rawQuery: string,
  linkedEntryTitle?: string
): boolean {
  const tokens = tokenizeSearchQuery(rawQuery);
  if (tokens.length === 0) return true;

  const parts: string[] = [
    account.issuer,
    account.accountLabel,
    linkedEntryTitle ?? '',
  ];

  if (account.tags && account.tags.length > 0) {
    for (const tag of account.tags) {
      parts.push(tag, `#${tag}`);
    }
  }

  const haystack = parts
    .filter((value) => typeof value === 'string' && value.length > 0)
    .join(' ')
    .normalize('NFC')
    .toLocaleLowerCase();

  return tokens.every((token) => haystack.includes(token));
}

/**
 * Checks if an entry contains a given normalized tag.
 */
export function entryHasTag(entry: VaultEntry, selectedTag: string | null): boolean {
  if (!selectedTag) return true;
  const target = normalizeSingleTag(selectedTag);
  if (!target) return true;
  if (!entry.tags || entry.tags.length === 0) return false;
  return entry.tags.some((t) => normalizeSingleTag(t) === target);
}

/**
 * Checks if a TOTP account contains a given normalized tag.
 */
export function totpHasTag(account: TotpAccount, selectedTag: string | null): boolean {
  if (!selectedTag) return true;
  const target = normalizeSingleTag(selectedTag);
  if (!target) return true;
  if (!account.tags || account.tags.length === 0) return false;
  return account.tags.some((t) => normalizeSingleTag(t) === target);
}
