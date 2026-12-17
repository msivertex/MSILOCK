import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Pencil, ShieldCheck, Unlink } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import {
  computeLiveTotpBatch,
  msUntilNextSecondBoundary,
  type LiveTotpState,
} from '../security/linkedTotp';
import { formatTotpCodeDisplay } from '../security/totp';
import type { AppLanguage, TotpAccount } from '../types/vault';

export type { LiveTotpState };

function formatCountdownDigits(value: number, language: AppLanguage = 'en'): string {
  if (language !== 'bn') return String(value);
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(value).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

function formatRecordAccessibleName(account: TotpAccount, fallbackTitle: string): string {
  const issuer = account.issuer.trim() || fallbackTitle;
  const label = account.accountLabel.trim();
  return label ? `${issuer} (${label})` : issuer;
}

/**
 * Computes live RFC 6238 TOTP codes locally, aligned to whole-second boundaries so all linked
 * records transition cleanly at period boundaries (15s, 30s, 60s, etc.).
 * Per-record resilient: an invalid secret flags only that account with `{ error: true }`.
 * Wipes in-memory codes on unmount or when the account list becomes empty.
 */
export function useLiveTotpMap(accounts: TotpAccount[]): Record<string, LiveTotpState> {
  const [liveMap, setLiveMap] = useState<Record<string, LiveTotpState>>({});

  useEffect(() => {
    if (accounts.length === 0) {
      setLiveMap({});
      return;
    }

    let cancelled = false;
    let timer: number | null = null;

    const scheduleNext = () => {
      if (cancelled) return;
      timer = window.setTimeout(() => {
        void runTick();
      }, msUntilNextSecondBoundary());
    };

    const runTick = async () => {
      const next = await computeLiveTotpBatch(accounts, Date.now());
      if (!cancelled) {
        setLiveMap(next);
        scheduleNext();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !cancelled) {
        if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
        void runTick();
      }
    };

    void runTick();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      if (timer !== null) {
        window.clearTimeout(timer);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
      setLiveMap({});
    };
  }, [accounts]);

  return liveMap;
}

interface CompactCardTotpRowProps {
  t: Translations;
  language?: AppLanguage;
  account: TotpAccount;
  live?: LiveTotpState;
  copied: boolean;
  extraCount?: number;
  totalCount?: number;
  onOpenEntry?: () => void;
  onCopy: (accountId: string, code: string) => void;
}

/**
 * Compact live 2FA verification code row shown on linked login entry cards in the Comfortable Vault grid.
 * When multiple 2FA records are linked to the same entry, displays the primary code alongside a
 * clear "+N more" trigger (>=44px) to open Entry Detail and access all linked 2FA records.
 */
export const CompactCardTotpRow: React.FC<CompactCardTotpRowProps> = ({
  t,
  account,
  live,
  copied,
  extraCount = 0,
  totalCount,
  onOpenEntry,
  onCopy,
}) => {
  const remaining = live?.remainingSeconds ?? account.period;
  const isUrgent = remaining <= 5;
  const hasError = Boolean(live?.error);
  const hasCode = !hasError && Boolean(live?.code);
  const formatted = hasCode && live ? formatTotpCodeDisplay(live.code) : '••• •••';
  const recordName = formatRecordAccessibleName(account, t.entryLinkedTotpTitle);
  const resolvedTotal = totalCount ?? extraCount + 1;

  return (
    <div
      className={`mt-2.5 rounded-xl border px-2.5 py-1.5 ${
        hasError
          ? 'border-amber-500/35 bg-amber-500/[0.08] dark:border-amber-400/30 dark:bg-amber-500/[0.12]'
          : 'border-teal-500/25 bg-teal-500/[0.08] dark:border-teal-400/20 dark:bg-teal-500/[0.12]'
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      {extraCount > 0 && (
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 border-b border-teal-500/15 pb-1 dark:border-white/10">
          <span className="min-w-0 truncate text-[13px] sm:text-[11px] font-semibold text-teal-900 dark:text-teal-200">
            {recordName}
          </span>
          <span className="shrink-0 rounded-md bg-teal-600/15 px-1.5 py-0.5 font-mono text-[12px] sm:text-[10px] font-bold tabular-nums text-teal-900 dark:bg-teal-400/15 dark:text-teal-200">
            {t.entryLinkedTotpCountBadge(resolvedTotal)}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {hasError ? (
            <>
              <AlertTriangle
                className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-amber-700 dark:text-amber-300"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words text-[13.5px] sm:text-xs font-semibold leading-snug text-amber-900 dark:text-amber-200">
                {t.entryLinkedTotpInvalidSecret}
              </span>
            </>
          ) : (
            <>
              <ShieldCheck
                className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-teal-600 dark:text-teal-400"
                aria-hidden="true"
              />
              <span
                className={`font-mono text-[16px] sm:text-sm font-bold tracking-[0.12em] tabular-nums ${
                  isUrgent
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-900 dark:text-slate-50'
                }`}
              >
                {formatted}
              </span>
              <span
                className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[12px] sm:text-[10px] font-semibold tabular-nums ${
                  isUrgent
                    ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                    : 'bg-teal-500/15 text-teal-800 dark:text-teal-200'
                }`}
              >
                {t.totpSecondsShort(remaining)}
              </span>
            </>
          )}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {extraCount > 0 && onOpenEntry && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenEntry();
              }}
              aria-label={t.entryLinkedTotpOpenAllAria(resolvedTotal)}
              className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg border border-teal-500/30 bg-teal-600/12 px-2.5 py-1.5 text-[13px] sm:text-[11px] font-semibold text-teal-900 transition-colors hover:bg-teal-600/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:border-teal-400/25 dark:bg-teal-400/12 dark:text-teal-200 dark:hover:bg-teal-400/20 whitespace-nowrap"
            >
              {t.entryLinkedTotpMoreBadge(extraCount)}
            </button>
          )}

          {!hasError && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (hasCode && live?.code) {
                  onCopy(account.id, live.code);
                }
              }}
              disabled={!hasCode}
              aria-label={t.entryLinkedTotpCopyAria(recordName)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg bg-white/85 dark:bg-slate-900/75 px-3 py-1.5 text-[13px] sm:text-[11px] font-semibold text-teal-800 dark:text-teal-200 ring-1 ring-teal-500/25 hover:bg-white dark:hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 disabled:opacity-50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>{t.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.copy}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Single-tap compact 2FA chip for compact Vault-home cards (>=44px touch target).
 * When multiple 2FA records are linked, renders a sibling "+N more" button (>=44px) to open Entry Detail
 * so extra linked 2FA records are never silently hidden.
 */
export const CompactInlineTotpChip: React.FC<CompactCardTotpRowProps> = ({
  t,
  account,
  live,
  copied,
  extraCount = 0,
  totalCount,
  onOpenEntry,
  onCopy,
}) => {
  const remaining = live?.remainingSeconds ?? account.period;
  const isUrgent = remaining <= 5;
  const hasError = Boolean(live?.error);
  const hasCode = !hasError && Boolean(live?.code);
  const formatted = hasCode && live ? formatTotpCodeDisplay(live.code) : '••• •••';
  const recordName = formatRecordAccessibleName(account, t.entryLinkedTotpTitle);
  const resolvedTotal = totalCount ?? extraCount + 1;

  const primaryChip = hasError ? (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpenEntry?.();
      }}
      disabled={!onOpenEntry}
      aria-label={t.entryLinkedTotpOpenAllAria(resolvedTotal)}
      className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/12 px-3 sm:px-2.5 py-1.5 sm:py-1 text-[13.5px] sm:text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 dark:border-amber-400/30 dark:text-amber-200"
    >
      <AlertTriangle className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{t.entryLinkedTotpInvalidSecret}</span>
    </button>
  ) : (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (hasCode && live?.code) {
          onCopy(account.id, live.code);
        }
      }}
      disabled={!hasCode}
      aria-label={t.entryLinkedTotpCopyAria(recordName)}
      className={`inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border px-3 sm:px-2.5 py-1.5 sm:py-1 text-[14px] sm:text-xs font-mono font-bold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 disabled:opacity-50 ${
        isUrgent
          ? 'border-amber-400/50 bg-amber-500/12 text-amber-900 hover:bg-amber-500/20 dark:border-amber-400/35 dark:text-amber-200'
          : 'border-teal-500/30 bg-teal-500/10 text-teal-900 hover:bg-teal-500/18 dark:border-teal-400/25 dark:text-teal-200'
      }`}
    >
      <ShieldCheck className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
      <span className="tracking-[0.08em]">{formatted}</span>
      <span className="text-[12px] sm:text-[10px] font-semibold opacity-80">{t.totpSecondsShort(remaining)}</span>
      {copied ? (
        <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
      ) : (
        <Copy className="h-4 w-4 sm:h-3 sm:w-3 shrink-0 opacity-75" aria-hidden="true" />
      )}
    </button>
  );

  if (extraCount <= 0) {
    return primaryChip;
  }

  return (
    <div
      className="inline-flex max-w-full flex-wrap items-center gap-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      {primaryChip}
      {onOpenEntry ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenEntry();
          }}
          aria-label={t.entryLinkedTotpOpenAllAria(resolvedTotal)}
          className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl border border-teal-500/30 bg-teal-600/12 px-3 sm:px-2.5 py-1.5 sm:py-1 text-[13.5px] sm:text-xs font-semibold text-teal-900 transition-colors hover:bg-teal-600/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:border-teal-400/25 dark:bg-teal-400/12 dark:text-teal-200 dark:hover:bg-teal-400/20 whitespace-nowrap"
        >
          {t.entryLinkedTotpMoreBadge(extraCount)}
        </button>
      ) : (
        <span className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl border border-teal-500/25 bg-teal-500/10 px-3 sm:px-2.5 py-1.5 sm:py-1 text-[13.5px] sm:text-xs font-semibold text-teal-900 dark:border-teal-400/20 dark:text-teal-200 whitespace-nowrap">
          {t.entryLinkedTotpMoreBadge(extraCount)}
        </span>
      )}
    </div>
  );
};

interface EntryDetailTotpCardProps {
  t: Translations;
  language?: AppLanguage;
  account: TotpAccount;
  live?: LiveTotpState;
  copied: boolean;
  disambiguationBadge?: string;
  accessibleName?: string;
  showParamMeta?: boolean;
  onCopy: (accountId: string, code: string) => void;
  onManage?: (account: TotpAccount) => void;
  onUnlink: (accountId: string) => void;
}

/**
 * Full live 2FA verification code card shown inside a linked entry's detail modal.
 * Supports multiple linked records per entry with duplicate disambiguation, per-record
 * unambiguous aria-labels, per-record Manage/Unlink actions (>=44px), and isolated error states.
 */
export const EntryDetailTotpCard: React.FC<EntryDetailTotpCardProps> = ({
  t,
  language = 'en',
  account,
  live,
  copied,
  disambiguationBadge,
  accessibleName,
  showParamMeta = false,
  onCopy,
  onManage,
  onUnlink,
}) => {
  const period = live?.period ?? account.period;
  const remaining = live?.remainingSeconds ?? period;
  const progress = Math.max(0, Math.min(1, remaining / period));
  const isUrgent = remaining <= 5;
  const hasError = Boolean(live?.error);
  const hasCode = !hasError && Boolean(live?.code);
  const formatted = hasCode && live ? formatTotpCodeDisplay(live.code) : '••• •••';
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);
  const displayName = account.issuer.trim() || t.entryLinkedTotpTitle;
  const effectiveAccessibleName =
    accessibleName || formatRecordAccessibleName(account, t.entryLinkedTotpTitle);

  return (
    <div
      data-linked-totp-id={account.id}
      data-entry-detail-totp-card="true"
      className={`msi-card rounded-2xl p-3.5 sm:p-4 ${
        hasError
          ? 'border-amber-500/45 bg-amber-50/85 dark:border-amber-400/35 dark:bg-amber-500/[0.12]'
          : ''
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {hasError ? (
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
                aria-hidden="true"
              />
            ) : (
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
            )}
            <p className="min-w-0 break-words [overflow-wrap:anywhere] text-[15px] sm:text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">
              {displayName}
            </p>
            {disambiguationBadge && (
              <span className="inline-flex shrink-0 items-center rounded-md bg-teal-600/15 px-1.5 py-0.5 font-mono text-[12px] sm:text-[10px] font-bold tabular-nums text-teal-900 dark:bg-teal-400/15 dark:text-teal-200">
                {disambiguationBadge}
              </span>
            )}
          </div>
          {account.accountLabel && (
            <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {account.accountLabel}
            </p>
          )}
          {showParamMeta && (
            <p className="mt-0.5 break-words font-mono text-[12px] sm:text-[10px] leading-snug tabular-nums text-slate-500 dark:text-slate-400">
              {t.totpAccountMeta(account.algorithm, account.digits, account.period)}
            </p>
          )}
        </div>

        <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5 shrink-0">
          {onManage && (
            <button
              type="button"
              onClick={() => onManage(account)}
              aria-label={t.entryLinkedTotpManageAria(effectiveAccessibleName)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200/85 dark:border-white/12 bg-white/90 dark:bg-slate-800/80 px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold leading-snug text-slate-700 dark:text-slate-200 hover:border-teal-400/60 hover:text-teal-800 dark:hover:text-teal-200 focus-visible:outline-2 focus-visible:outline-teal-500"
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.entryLinkedTotpManageCta}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onUnlink(account.id)}
            aria-label={t.entryLinkedTotpUnlinkAria(effectiveAccessibleName)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200/85 dark:border-white/12 bg-white/90 dark:bg-slate-800/80 px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold leading-snug text-slate-600 dark:text-slate-300 hover:border-red-300 dark:hover:border-red-400/40 hover:text-red-700 dark:hover:text-red-300 focus-visible:outline-2 focus-visible:outline-teal-500"
          >
            <Unlink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.totpUnlinkCta}</span>
          </button>
        </div>
      </div>

      {hasError ? (
        <div
          role="alert"
          className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-400/45 bg-amber-50/90 px-3 py-2 text-[13.5px] sm:text-xs font-medium leading-relaxed text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{t.entryLinkedTotpInvalidSecret}</span>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200/65 dark:border-white/8 pt-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (hasCode && live?.code) onCopy(account.id, live.code);
              }}
              disabled={!hasCode}
              aria-label={t.entryLinkedTotpCopyAria(effectiveAccessibleName)}
              title={t.copy}
              className={`min-h-[48px] sm:min-h-[44px] max-w-full break-all rounded-lg px-1 font-mono text-[24px] font-bold leading-snug tracking-[0.12em] tabular-nums transition focus-visible:outline-2 focus-visible:outline-teal-500 sm:text-2xl sm:tracking-[0.14em] ${
                isUrgent
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-slate-900 dark:text-slate-50'
              }`}
            >
              {formatted}
            </button>

            <div
              className="relative flex h-10 w-10 sm:h-9 sm:w-9 shrink-0 items-center justify-center"
              aria-label={t.totpSecondsLeftAria(remaining)}
            >
              <svg className="h-10 w-10 sm:h-9 sm:w-9 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                <circle
                  cx="18"
                  cy="18"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  className="text-slate-300/60 dark:text-white/15"
                />
                <circle
                  cx="18"
                  cy="18"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className={
                    isUrgent
                      ? 'text-amber-500 transition-[stroke-dashoffset] duration-300'
                      : 'text-teal-600 dark:text-teal-400 transition-[stroke-dashoffset] duration-300'
                  }
                />
              </svg>
              <span
                data-decorative="true"
                className={`absolute font-mono text-[11px] sm:text-[10px] font-bold tabular-nums ${
                  isUrgent
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                {formatCountdownDigits(remaining, language)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (hasCode && live?.code) onCopy(account.id, live.code);
            }}
            disabled={!hasCode}
            aria-label={t.entryLinkedTotpCopyAria(effectiveAccessibleName)}
            className={`ml-auto inline-flex min-h-[46px] sm:min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-[14px] sm:text-xs font-semibold leading-snug shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-teal-500 disabled:opacity-50 ${
              copied
                ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-slate-950'
                : 'bg-teal-700 hover:bg-teal-800 text-white dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-slate-950'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.copied}</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.copy}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
