import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Link2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import {
  computeLiveTotpBatch,
  msUntilNextSecondBoundary,
  type LiveTotpState,
} from '../security/linkedTotp';
import { matchesTotpSearch, normalizeSingleTag, totpHasTag } from '../security/tagSearch';
import { formatTotpCodeDisplay } from '../security/totp';
import type { AppLanguage, TotpAccount, TrashItem, VaultEntry } from '../types/vault';

interface TotpViewProps {
  t: Translations;
  language?: AppLanguage;
  accounts: TotpAccount[];
  entries: VaultEntry[];
  trashedEntries?: TrashItem[];
  onCopyCode: (code: string) => Promise<void>;
  onAddAccount: () => void;
  onEditAccount: (account: TotpAccount) => void;
  onOpenLinkedEntry?: (entry: VaultEntry) => void;
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

function localizeDisplayDigits(value: string, language: AppLanguage): string {
  if (language !== 'bn') return value;
  return value.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export const TotpView: React.FC<TotpViewProps> = ({
  t,
  language = 'en',
  accounts,
  entries,
  trashedEntries = [],
  onCopyCode,
  onAddAccount,
  onEditAccount,
  onOpenLinkedEntry,
}) => {
  const [query, setQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [liveCodes, setLiveCodes] = useState<Record<string, LiveTotpState>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const handleCopyWithFeedback = async (accountId: string, rawCode: string) => {
    await onCopyCode(rawCode);
    setCopiedId(accountId);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopiedId((prev) => (prev === accountId ? null : prev));
    }, 1800);
  };

  // Recompute live Web Crypto TOTP codes aligned to whole-second boundaries; wipe immediately on unmount
  useEffect(() => {
    let active = true;
    let timer: number | null = null;

    const scheduleNext = () => {
      if (!active) return;
      timer = window.setTimeout(() => {
        void refresh();
      }, msUntilNextSecondBoundary());
    };

    const refresh = async () => {
      if (accounts.length === 0) {
        if (active) setLiveCodes({});
        return;
      }
      const next = await computeLiveTotpBatch(accounts, Date.now());
      if (active) {
        setLiveCodes(next);
        scheduleNext();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && active) {
        if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
        void refresh();
      }
    };

    void refresh();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      if (timer !== null) {
        window.clearTimeout(timer);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
      setLiveCodes({});
    };
  }, [accounts]);

  const entryById = useMemo(() => {
    const map = new Map<string, VaultEntry>();
    for (const entry of entries) {
      map.set(entry.id, entry);
    }
    return map;
  }, [entries]);

  const trashedEntryIds = useMemo(() => {
    const set = new Set<string>();
    for (const item of trashedEntries) {
      if (item.itemType === 'entry' && item.entry?.id) {
        set.add(item.entry.id);
      }
    }
    return set;
  }, [trashedEntries]);

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const acc of accounts) {
      for (const raw of acc.tags ?? []) {
        const tag = normalizeSingleTag(raw);
        if (tag) counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    return accounts.filter((a) => {
      if (!totpHasTag(a, selectedTag)) return false;
      const linked = a.linkedEntryId ? entryById.get(a.linkedEntryId) : undefined;
      return matchesTotpSearch(a, query, linked?.title);
    });
  }, [accounts, query, selectedTag, entryById]);

  const hasActiveFilters = query.trim().length > 0 || selectedTag !== null;

  return (
    <div className="w-full max-w-full min-w-0 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[24px] sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              {t.totpViewTitle}
            </h1>
            {accounts.length > 0 && (
              <span
                data-status-pill="up-to-date"
                className="inline-flex items-center rounded-full border border-teal-500/25 bg-teal-500/10 px-2.5 py-0.5 font-mono text-[13px] sm:text-xs font-semibold tabular-nums text-teal-800 dark:border-teal-400/25 dark:bg-teal-400/12 dark:text-teal-200"
              >
                {t.totpAccountsCount(accounts.length)}
              </span>
            )}
          </div>
          <p className="mt-1 text-[14.5px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400 break-words">
            {t.totpViewSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onAddAccount}
          className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-[15px] sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.totpAddCta}</span>
        </button>
      </div>

      {/* Search Bar & Tag Filter */}
      {accounts.length > 0 && (
        <div className="space-y-2.5 sm:space-y-3">
          <div className="relative max-w-md w-full">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.totpSearchPlaceholder}
              aria-label={t.totpSearchPlaceholder}
              className="msi-card min-h-[50px] sm:min-h-[46px] w-full rounded-xl pl-11 pr-12 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={t.clearSearch}
                className="absolute right-0.5 top-1/2 flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-teal-500"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {(availableTags.length > 0 || selectedTag !== null) && (
            <div
              role="region"
              aria-label={t.tagsFilterRegionLabel}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                aria-pressed={selectedTag === null}
                onClick={() => setSelectedTag(null)}
                className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-3.5 py-1.5 text-[14px] sm:text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-teal-500 ${
                  selectedTag === null
                    ? 'border-teal-700/50 bg-teal-700 text-white dark:border-teal-400/50 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <span>{t.tagsAllChip}</span>
              </button>
              {availableTags.map((item) => {
                const active = selectedTag === item.tag;
                return (
                  <button
                    key={item.tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedTag(active ? null : item.tag)}
                    className={`inline-flex min-h-[44px] max-w-full items-center gap-1 rounded-xl border px-3 py-1.5 text-[14px] sm:text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-teal-500 ${
                      active
                        ? 'border-teal-700/50 bg-teal-700 text-white dark:border-teal-400/50 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 hover:border-teal-500/40 hover:bg-teal-500/10'
                    }`}
                  >
                    <span className="truncate">#{item.tag}</span>
                    <span className="font-mono text-[13px] sm:text-[11px] tabular-nums opacity-75">
                      {localizeDisplayDigits(String(item.count), language)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                {t.totpResultsCount(filteredAccounts.length, accounts.length)}
              </span>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedTag(null);
                }}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 py-1 font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-500/10 focus-visible:outline-2 focus-visible:outline-teal-500"
              >
                <X className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span>{t.clearAllFiltersCta}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Empty or Populated Serial TOTP List / Cards */}
      {accounts.length === 0 ? (
        <div
          data-totp-empty-state="true"
          className="msi-card flex flex-col items-center justify-center rounded-2xl px-5 py-10 sm:px-6 sm:py-12 text-center"
        >
          <div className="msi-icon-tile h-12 w-12 bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-3.5 text-[18px] sm:text-lg font-bold text-slate-900 dark:text-slate-50">
            {t.totpEmptyTitle}
          </h2>
          <p className="mt-1 max-w-sm text-[14.5px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {t.totpEmptyBody}
          </p>
          <button
            type="button"
            onClick={onAddAccount}
            className="mt-5 inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-[15px] sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.totpAddCta}</span>
          </button>
        </div>
      ) : filteredAccounts.length === 0 ? (
        <div
          data-totp-empty-state="filtered"
          className="msi-card flex flex-col items-center rounded-2xl px-5 py-9 sm:px-6 sm:py-11 text-center"
        >
          <p className="text-[16px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
            {t.noSearchResultsTitle}
          </p>
          <p className="mt-1 max-w-md text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t.searchEmptyFilteredHint}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedTag(null);
              }}
              className="mt-4 inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-500"
            >
              <X className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>{t.clearAllFiltersCta}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredAccounts.map((acc) => {
            const live = liveCodes[acc.id];
            const hasError = Boolean(live?.error);
            const hasCode = !hasError && Boolean(live?.code);
            const rawCode = hasCode && live ? live.code : '------';
            const displayCode = hasCode
              ? localizeDisplayDigits(formatTotpCodeDisplay(rawCode), language)
              : '••• •••';
            const remaining = live?.remainingSeconds ?? acc.period;
            const period = live?.period ?? acc.period;
            const progress = Math.max(0, Math.min(1, remaining / period));
            const progressWidth = Math.max(2, Math.round(progress * 100));
            const radius = 15;
            const circumference = 2 * Math.PI * radius;
            const dashOffset = circumference * (1 - progress);
            const expiringSoon = remaining <= 5;
            const isCopied = copiedId === acc.id;
            const recordName = acc.accountLabel
              ? `${acc.issuer} (${acc.accountLabel})`
              : acc.issuer;

            return (
              <article
                key={acc.id}
                data-totp-account-card="true"
                className="msi-card min-w-0 flex flex-col justify-between rounded-2xl p-4 sm:p-5"
              >
                {/* Account Identity Row */}
                <div className="flex items-start justify-between gap-2.5 min-w-0">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div
                      className={`msi-icon-tile h-10 w-10 sm:h-10 sm:w-10 shrink-0 ${
                        hasError
                          ? 'bg-amber-500/14 text-amber-700 dark:bg-amber-400/18 dark:text-amber-300'
                          : 'bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300'
                      }`}
                    >
                      {hasError ? (
                        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-[16.5px] sm:text-base font-bold leading-snug text-slate-900 dark:text-slate-50">
                        {acc.issuer}
                      </h2>
                      {acc.accountLabel && (
                        <p className="mt-0.5 truncate text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
                          {acc.accountLabel}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEditAccount(acc)}
                    aria-label={`${t.edit} ${acc.issuer}`}
                    className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-teal-500"
                  >
                    <Pencil className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Linked Entry & Optional Tags */}
                {(acc.linkedEntryId || (acc.tags && acc.tags.length > 0)) && (
                  <div className="mt-2.5 space-y-2">
                    {acc.linkedEntryId && (() => {
                      const linkedEntry = entryById.get(acc.linkedEntryId);
                      if (linkedEntry) {
                        const displayTitle = linkedEntry.title.trim() || t.untitledNote;
                        return (
                          <button
                            type="button"
                            onClick={() => onOpenLinkedEntry?.(linkedEntry)}
                            aria-label={t.totpOpenLinkedEntryAria(displayTitle)}
                            className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-teal-500/25 bg-teal-500/10 px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold text-teal-800 dark:text-teal-200 transition hover:bg-teal-500/18 focus-visible:outline-2 focus-visible:outline-teal-500"
                          >
                            <Link2 className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{displayTitle}</span>
                          </button>
                        );
                      }
                      const isInTrash = trashedEntryIds.has(acc.linkedEntryId);
                      return (
                        <span className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[13px] sm:text-[11px] font-medium text-amber-800 dark:text-amber-300">
                          <Link2 className="h-3.5 w-3.5 sm:h-3 sm:w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {isInTrash ? t.totpLinkedEntryInTrash : t.totpLinkedEntryRemoved}
                          </span>
                        </span>
                      );
                    })()}

                    {acc.tags && acc.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {acc.tags.slice(0, 4).map((tag) => {
                          const active = selectedTag === tag;
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => setSelectedTag(active ? null : tag)}
                              aria-label={t.tagsClickToFilterAria(tag)}
                              aria-pressed={active}
                              className={`inline-flex min-h-[44px] sm:min-h-[34px] max-w-full items-center gap-1 rounded-lg border px-2.5 py-1 text-[13px] sm:text-[11px] font-medium transition focus-visible:outline-2 focus-visible:outline-teal-500 ${
                                active
                                  ? 'border-teal-700/50 bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                                  : 'border-slate-200/80 dark:border-white/12 bg-slate-100/80 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:border-teal-500/40 hover:bg-teal-500/10'
                              }`}
                            >
                              <Tag className="h-3 w-3 sm:h-2.5 sm:w-2.5 shrink-0 opacity-70" aria-hidden="true" />
                              <span className="truncate">#{tag}</span>
                            </button>
                          );
                        })}
                        {acc.tags.length > 4 && (
                          <span className="inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[13px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            +{localizeDisplayDigits(String(acc.tags.length - 4), language)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Live Verification Code + Calm Countdown Ring (or isolated error state) */}
                {hasError ? (
                  <div
                    role="alert"
                    className="mt-3.5 flex items-start gap-2 rounded-xl border border-amber-400/45 bg-amber-50/90 px-3.5 py-3 text-[13.5px] sm:text-xs font-medium leading-relaxed text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/40 dark:text-amber-200"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 break-words">{t.entryLinkedTotpInvalidSecret}</span>
                  </div>
                ) : (
                  <div className="mt-3.5 border-t border-slate-200/70 dark:border-white/8 pt-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (hasCode) void handleCopyWithFeedback(acc.id, rawCode);
                        }}
                        disabled={!hasCode}
                        aria-label={t.entryLinkedTotpCopyAria(recordName)}
                        className="min-h-[48px] min-w-0 rounded-xl px-1.5 py-1 -ml-1.5 text-left transition-colors hover:bg-slate-100/70 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50"
                      >
                        <span
                          data-totp-code-display="true"
                          className={`block font-mono text-[28px] sm:text-[26px] font-bold tracking-[0.14em] tabular-nums leading-none ${
                            expiringSoon
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-slate-900 dark:text-slate-50'
                          }`}
                        >
                          {displayCode}
                        </span>
                      </button>

                      {/* Calm Circular Countdown Ring (zero neon glow) */}
                      <div
                        className="relative flex h-11 w-11 shrink-0 items-center justify-center"
                        aria-label={t.totpSecondsLeftAria(remaining)}
                      >
                        <svg className="h-11 w-11 -rotate-90" viewBox="0 0 38 38" aria-hidden="true">
                          <circle
                            cx="19"
                            cy="19"
                            r={radius}
                            fill="none"
                            className="stroke-slate-200/85 dark:stroke-white/15"
                            strokeWidth="3"
                          />
                          <circle
                            cx="19"
                            cy="19"
                            r={radius}
                            fill="none"
                            strokeWidth="3"
                            strokeDasharray={circumference}
                            strokeDashoffset={dashOffset}
                            strokeLinecap="round"
                            className={
                              expiringSoon
                                ? 'stroke-amber-500 transition-[stroke-dashoffset] duration-300 ease-linear'
                                : 'stroke-teal-600 dark:stroke-teal-400 transition-[stroke-dashoffset] duration-300 ease-linear'
                            }
                          />
                        </svg>
                        <span
                          data-decorative="true"
                          className={`absolute font-mono text-[11.5px] sm:text-[10.5px] font-bold tabular-nums ${
                            expiringSoon
                              ? 'text-amber-800 dark:text-amber-300'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {t.totpSecondsShort(remaining)}
                        </span>
                      </div>
                    </div>

                    {/* Calm Linear Countdown Track (SVG — zero inline styles) */}
                    <svg
                      className="mt-2.5 block h-1.5 sm:h-1 w-full overflow-hidden rounded-full"
                      viewBox="0 0 100 4"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <rect
                        x="0"
                        y="0"
                        width="100"
                        height="4"
                        rx="2"
                        className="fill-slate-200/80 dark:fill-white/10"
                      />
                      <rect
                        x="0"
                        y="0"
                        width={progressWidth}
                        height="4"
                        rx="2"
                        className={
                          expiringSoon
                            ? 'fill-amber-500 transition-all duration-300 ease-linear'
                            : 'fill-teal-600 dark:fill-teal-400 transition-all duration-300 ease-linear'
                        }
                      />
                    </svg>
                  </div>
                )}

                {/* Card Footer: Metadata + Labeled >=44px Copy Action */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/70 dark:border-white/8 pt-3">
                  <span className="truncate font-mono text-[13px] sm:text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {t.totpAccountMeta(acc.algorithm, acc.digits, acc.period)}
                  </span>
                  {!hasError && (
                    <button
                      type="button"
                      data-totp-copy-btn="true"
                      onClick={() => {
                        if (hasCode) void handleCopyWithFeedback(acc.id, rawCode);
                      }}
                      disabled={!hasCode}
                      aria-label={t.entryLinkedTotpCopyAria(recordName)}
                      className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-[14px] sm:text-xs font-semibold shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-45 whitespace-nowrap shrink-0 ${
                        isCopied
                          ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-slate-950'
                          : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
                      }`}
                    >
                      {isCopied ? (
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
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
