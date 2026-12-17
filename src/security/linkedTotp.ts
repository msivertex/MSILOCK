import type { AppLanguage, TotpAccount, TrashItem } from '../types/vault';
import { generateTotpCode, normalizeBase32Secret } from './totp';

export interface LiveTotpState {
  code: string;
  remainingSeconds: number;
  period: number;
  error?: boolean;
}

export interface LinkedTotpDisplayItem {
  account: TotpAccount;
  /** 1-based duplicate ordinal when >=2 linked records share the same normalized issuer + accountLabel. */
  duplicateIndex?: number;
  duplicateTotal?: number;
  /** Localized short badge (e.g. "#1", "#২") shown only when disambiguating duplicate issuer+label records. */
  disambiguationBadge?: string;
  /** Non-secret, unambiguous label for screen-reader aria-labels (never includes secretBase32). */
  accessibleName: string;
  /** True when non-default TOTP parameters or duplicate records warrant showing algorithm/digits/period metadata. */
  showParamMeta: boolean;
}

function toLocalizedDigits(value: number, language: AppLanguage = 'en'): string {
  if (language !== 'bn') return String(value);
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(value).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

/**
 * Deterministic ordering for linked 2FA records:
 * 1. Issuer (case-insensitive)
 * 2. Account label (case-insensitive)
 * 3. Created timestamp ascending
 * 4. Account ID ascending (total tiebreaker)
 */
export function sortLinkedTotpAccounts(accounts: readonly TotpAccount[]): TotpAccount[] {
  return [...accounts].sort((a, b) => {
    const issuerCmp = (a.issuer || '').trim().localeCompare((b.issuer || '').trim(), undefined, {
      sensitivity: 'base',
    });
    if (issuerCmp !== 0) return issuerCmp;

    const labelCmp = (a.accountLabel || '')
      .trim()
      .localeCompare((b.accountLabel || '').trim(), undefined, { sensitivity: 'base' });
    if (labelCmp !== 0) return labelCmp;

    const createdCmp = (a.createdAt || 0) - (b.createdAt || 0);
    if (createdCmp !== 0) return createdCmp;

    return a.id.localeCompare(b.id);
  });
}

/**
 * Extracts a Set of trashed TOTP account IDs from the Trash collection.
 */
export function collectTrashedTotpIds(trash?: readonly TrashItem[]): Set<string> {
  const ids = new Set<string>();
  if (!trash) return ids;
  for (const item of trash) {
    if (item.itemType === 'totp' && item.totp?.id) {
      ids.add(item.totp.id);
    }
  }
  return ids;
}

/**
 * Groups all active (non-trashed) linked 2FA accounts by `linkedEntryId`, sorted deterministically per entry.
 * Schema v5 natively supports many TOTP records referencing one entry via `TotpAccount.linkedEntryId`.
 */
export function groupLinkedTotpByEntryId(
  totpAccounts: readonly TotpAccount[],
  trashedTotpIds?: ReadonlySet<string>
): Map<string, TotpAccount[]> {
  const grouped = new Map<string, TotpAccount[]>();
  for (const acc of totpAccounts) {
    const entryId = acc.linkedEntryId?.trim();
    if (!entryId) continue;
    if (trashedTotpIds?.has(acc.id)) continue;
    const list = grouped.get(entryId);
    if (list) {
      list.push(acc);
    } else {
      grouped.set(entryId, [acc]);
    }
  }

  for (const [entryId, list] of grouped.entries()) {
    grouped.set(entryId, sortLinkedTotpAccounts(list));
  }

  return grouped;
}

/**
 * Returns all active (non-trashed) linked 2FA accounts for a single entry, sorted deterministically.
 */
export function getLinkedTotpAccountsForEntry(
  totpAccounts: readonly TotpAccount[],
  entryId: string,
  trashedTotpIds?: ReadonlySet<string>
): TotpAccount[] {
  const cleanId = entryId.trim();
  if (!cleanId) return [];
  const matches = totpAccounts.filter(
    (acc) => acc.linkedEntryId?.trim() === cleanId && !trashedTotpIds?.has(acc.id)
  );
  return sortLinkedTotpAccounts(matches);
}

/**
 * Annotates a sorted list of linked 2FA records with duplicate disambiguation badges
 * and unambiguous non-secret accessible names.
 */
export function annotateLinkedTotpDisplay(
  sortedAccounts: readonly TotpAccount[],
  language: AppLanguage,
  fallbackTitle: string
): LinkedTotpDisplayItem[] {
  const keyCounts = new Map<string, number>();
  for (const acc of sortedAccounts) {
    const key = `${(acc.issuer || '').trim().toLowerCase()}\u0000${(acc.accountLabel || '').trim().toLowerCase()}`;
    keyCounts.set(key, (keyCounts.get(key) ?? 0) + 1);
  }

  const keySeen = new Map<string, number>();
  return sortedAccounts.map((acc) => {
    const issuerText = acc.issuer.trim() || fallbackTitle;
    const labelText = acc.accountLabel.trim();
    const key = `${(acc.issuer || '').trim().toLowerCase()}\u0000${labelText.toLowerCase()}`;
    const total = keyCounts.get(key) ?? 1;
    const isDuplicate = total > 1;
    const ordinal = isDuplicate ? (keySeen.get(key) ?? 0) + 1 : undefined;
    if (ordinal !== undefined) {
      keySeen.set(key, ordinal);
    }

    const disambiguationBadge =
      ordinal !== undefined ? `#${toLocalizedDigits(ordinal, language)}` : undefined;

    const baseName = labelText ? `${issuerText} (${labelText})` : issuerText;
    const accessibleName = disambiguationBadge ? `${baseName} ${disambiguationBadge}` : baseName;

    const hasNonDefaultParams =
      acc.algorithm !== 'SHA-1' || acc.digits !== 6 || (acc.period || 30) !== 30;

    return {
      account: acc,
      duplicateIndex: ordinal,
      duplicateTotal: isDuplicate ? total : undefined,
      disambiguationBadge,
      accessibleName,
      showParamMeta: isDuplicate || hasNonDefaultParams,
    };
  });
}

/**
 * Computes live RFC 6238 TOTP codes for a batch of accounts at `nowMs`.
 * Per-record resilient: an invalid/empty/corrupted secret sets `{ error: true }`
 * on that record only without disrupting any other linked account.
 */
export async function computeLiveTotpBatch(
  accounts: readonly TotpAccount[],
  nowMs: number = Date.now()
): Promise<Record<string, LiveTotpState>> {
  const results: Record<string, LiveTotpState> = {};

  await Promise.all(
    accounts.map(async (acc) => {
      const period = Number.isFinite(acc.period) && acc.period > 0 ? Math.floor(acc.period) : 30;
      const epochSeconds = Math.floor(nowMs / 1000);
      const remainingSeconds = period - (epochSeconds % period);

      const cleanSecret = normalizeBase32Secret(acc.secretBase32 ?? '');
      if (!cleanSecret || !/^[A-Z2-7]+$/.test(cleanSecret)) {
        results[acc.id] = {
          code: '',
          remainingSeconds,
          period,
          error: true,
        };
        return;
      }

      try {
        const generated = await generateTotpCode(acc, nowMs);
        results[acc.id] = generated;
      } catch {
        results[acc.id] = {
          code: '',
          remainingSeconds,
          period,
          error: true,
        };
      }
    })
  );

  return results;
}

/**
 * Returns milliseconds until just after the next whole-second boundary
 * so all linked 2FA codes refresh crisply at period transitions (15s, 30s, 60s, etc.).
 */
export function msUntilNextSecondBoundary(nowMs: number = Date.now()): number {
  const msIntoSecond = ((nowMs % 1000) + 1000) % 1000;
  const remaining = 1000 - msIntoSecond + 15;
  return Math.max(50, Math.min(1020, remaining));
}
