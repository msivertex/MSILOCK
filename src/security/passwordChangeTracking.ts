import type { VaultCategoryId, VaultEntry, VaultEntryFields } from '../types/vault';

/**
 * Minimum plausible Unix epoch timestamp (2000-01-01T00:00:00Z).
 * Anything older (0, negative, corrupted) is sanitized away.
 */
export const MIN_VALID_PASSWORD_TIMESTAMP_MS = Date.UTC(2000, 0, 1);

/**
 * Maximum allowed positive clock skew for imported/synced timestamps (5 minutes).
 * Timestamps farther in the future than `now + 5m` are treated as invalid and sanitized away.
 */
export const MAX_FUTURE_CLOCK_SKEW_MS = 5 * 60 * 1000;

export interface ResolvedPasswordAge {
  /** Effective timestamp (ms) used for age calculations. */
  timestamp: number;
  /** True when `passwordUpdatedAt` is missing/invalid and a fallback timestamp was used. */
  isEstimated: boolean;
  /** Non-negative whole days since `timestamp`. */
  ageDays: number;
}

/**
 * Extracts the primary secret/password string from a category + fields pair.
 * Matches `getEntrySecretPassword` semantics across social, email, bank, and code entries.
 */
export function getPrimarySecretFromFields(
  categoryId: VaultCategoryId,
  fields?: VaultEntryFields
): string {
  if (!fields) return '';
  if (categoryId === 'bank') {
    return (fields.pinOrPassword ?? '').trim();
  }
  if (categoryId === 'code') {
    return (fields.secretValue ?? '').trim();
  }
  if (categoryId === 'social' || categoryId === 'email') {
    return (fields.password ?? '').trim();
  }
  return '';
}

/**
 * Validates and sanitizes an optional `passwordUpdatedAt` timestamp.
 * - Returns `undefined` when the entry has no password, or when the timestamp is
 *   missing, non-finite, pre-2000, or unreasonably far in the future.
 */
export function sanitizePasswordUpdatedAt(
  raw: unknown,
  hasPassword: boolean,
  nowMs: number = Date.now()
): number | undefined {
  if (!hasPassword) return undefined;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  const rounded = Math.floor(raw);
  if (rounded < MIN_VALID_PASSWORD_TIMESTAMP_MS) return undefined;
  if (rounded > nowMs + MAX_FUTURE_CLOCK_SKEW_MS) return undefined;
  return rounded;
}

function sanitizeFallbackTimestamp(raw: unknown, nowMs: number): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  const rounded = Math.floor(raw);
  if (rounded < MIN_VALID_PASSWORD_TIMESTAMP_MS) return undefined;
  if (rounded > nowMs + MAX_FUTURE_CLOCK_SKEW_MS) return undefined;
  return rounded;
}

/**
 * Resolves `passwordUpdatedAt` when saving a new or edited vault entry:
 * - No password in resulting entry -> `undefined`
 * - New entry with password -> `nowMs`
 * - Existing entry whose primary password actually changed (manual or generator) -> `nowMs`
 * - Existing entry whose non-password fields changed (title, username, notes, tags, etc.)
 *   -> preserves previous sanitized `passwordUpdatedAt` (never resets or fabricates a date)
 */
export function resolvePasswordUpdatedAtOnSave(
  previousEntry: VaultEntry | null,
  nextCategoryId: VaultCategoryId,
  nextFields: VaultEntryFields,
  nowMs: number = Date.now()
): number | undefined {
  const nextSecret = getPrimarySecretFromFields(nextCategoryId, nextFields);
  if (!nextSecret) return undefined;

  if (!previousEntry) {
    return nowMs;
  }

  const prevSecret = getPrimarySecretFromFields(previousEntry.categoryId, previousEntry.fields);
  if (nextSecret !== prevSecret) {
    return nowMs;
  }

  return sanitizePasswordUpdatedAt(previousEntry.passwordUpdatedAt, true, nowMs);
}

/**
 * Merges `passwordUpdatedAt` when an incoming entry (from backup merge, sync merge, or conflict
 * acceptance) supersedes a local entry:
 * - No password in winning entry -> `undefined`
 * - Incoming has a valid `passwordUpdatedAt`:
 *   - If password is unchanged from local and local also has a valid `passwordUpdatedAt`,
 *     keep the newer valid timestamp; otherwise keep incoming's valid timestamp.
 * - Incoming lacks a valid `passwordUpdatedAt` (e.g., older backup/device):
 *   - If password is unchanged from local, preserve local's valid `passwordUpdatedAt`.
 *   - If password changed, return `undefined` (honest fallback rather than stale timestamp).
 */
export function resolveMergedPasswordUpdatedAt(
  localEntry: VaultEntry | undefined,
  winningEntry: VaultEntry,
  nowMs: number = Date.now()
): number | undefined {
  const winningSecret = getPrimarySecretFromFields(winningEntry.categoryId, winningEntry.fields);
  if (!winningSecret) return undefined;

  const incomingValid = sanitizePasswordUpdatedAt(winningEntry.passwordUpdatedAt, true, nowMs);
  const localValid = localEntry
    ? sanitizePasswordUpdatedAt(localEntry.passwordUpdatedAt, true, nowMs)
    : undefined;
  const sameSecret =
    Boolean(localEntry) &&
    getPrimarySecretFromFields(localEntry!.categoryId, localEntry!.fields) === winningSecret;

  if (incomingValid !== undefined) {
    if (sameSecret && localValid !== undefined) {
      return Math.max(incomingValid, localValid);
    }
    return incomingValid;
  }

  if (sameSecret && localValid !== undefined) {
    return localValid;
  }

  return undefined;
}

/**
 * Resolves the effective password age for display and Password Health analysis.
 * - Uses tracked `passwordUpdatedAt` when present and valid (`isEstimated: false`).
 * - Falls back to `createdAt` (then `updatedAt`) for legacy entries without `passwordUpdatedAt`
 *   so later non-password edits to notes/title/tags never reset password age (`isEstimated: true`).
 * - Returns `null` if the entry does not store a primary password/PIN/secret.
 */
export function resolveEffectivePasswordAge(
  entry: VaultEntry,
  nowMs: number = Date.now()
): ResolvedPasswordAge | null {
  const secret = getPrimarySecretFromFields(entry.categoryId, entry.fields);
  if (!secret) return null;

  const tracked = sanitizePasswordUpdatedAt(entry.passwordUpdatedAt, true, nowMs);
  if (tracked !== undefined) {
    const ageDays = Math.max(0, Math.floor((nowMs - tracked) / 86_400_000));
    return {
      timestamp: tracked,
      isEstimated: false,
      ageDays,
    };
  }

  // Legacy/untracked fallback: prefer createdAt so non-password edits do not reset age
  const fallbackTs =
    sanitizeFallbackTimestamp(entry.createdAt, nowMs) ??
    sanitizeFallbackTimestamp(entry.updatedAt, nowMs) ??
    nowMs;
  const ageDays = Math.max(0, Math.floor((nowMs - fallbackTs) / 86_400_000));
  return {
    timestamp: fallbackTs,
    isEstimated: true,
    ageDays,
  };
}
