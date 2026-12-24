import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronRight,
  Download,
  FileText,
  KeyRound,
  LayoutGrid,
  List,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Tag,
  User,
  X,
} from 'lucide-react';
import {
  CATEGORY_DEFINITIONS,
  CATEGORY_DISPLAY_ORDER,
  CATEGORY_VISUAL_THEMES,
  isValidCategoryId,
} from '../data/categories';
import {
  getCustomCategoryIcon,
  getCustomCategoryTheme,
} from '../data/customCategoryVisuals';
import {
  formatNumberForLanguage,
  formatTimestamp,
  type Translations,
} from '../i18n/translations';
import { getAuthFeatureVisibility, type AuthMode } from '../security/authMode';
import type { BackupReminderState } from '../security/backup';
import { resolveEntryCustomCategory } from '../security/customCategories';
import { groupLinkedTotpByEntryId } from '../security/linkedTotp';
import type { VaultPasswordHealthSummary } from '../security/passwordTools';
import {
  evaluateLastBackupStatus,
  formatRelativeBackupAge,
} from '../security/securityChecklist';
import {
  collectEntryTags,
  entryHasTag,
  matchesEntrySearch,
} from '../security/tagSearch';
import {
  buildVaultCardDisplayModel,
  getCardQuickCopyValues,
} from '../security/vaultCardModel';
import type {
  AppLanguage,
  CustomCategory,
  NoteFilterOption,
  NoteSortOption,
  TotpAccount,
  VaultCardDensity,
  VaultCategoryId,
  VaultEntry,
  VaultMetadata,
} from '../types/vault';
import {
  CompactCardTotpRow,
  CompactInlineTotpChip,
  useLiveTotpMap,
} from './LinkedTotpWidgets';
import { normalizeSocialPlatform, SocialPlatformIcon } from './SocialPlatformIcons';

interface NotesWorkspaceProps {
  t: Translations;
  language: AppLanguage;
  metadata: VaultMetadata;
  entries: VaultEntry[];
  customCategories?: CustomCategory[];
  totpAccounts?: TotpAccount[];
  selectedCategory: VaultCategoryId | 'all' | string;
  onSelectCategory: (category: VaultCategoryId | 'all' | string) => void;
  activeFilter: NoteFilterOption;
  onSelectFilter: (filter: NoteFilterOption) => void;
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
  healthSummary: VaultPasswordHealthSummary;
  reminderState: BackupReminderState;
  showSecurityReminder?: boolean;
  onOpenSecurityCenter?: () => void;
  onDismissSecurityReminder?: () => Promise<void> | void;
  onGoToBackup: () => void;
  onSnoozeReminder: () => Promise<void>;
  onCreateEntry: (category?: VaultCategoryId, customCategoryId?: string) => void;
  onOpenEntry: (entry: VaultEntry) => void;
  onToggleFavorite: (entry: VaultEntry) => Promise<void>;
  onCopy?: (value: string) => Promise<void>;
  onCopyTotpCode?: (code: string) => Promise<void>;
  cardDensity?: VaultCardDensity;
  onChangeCardDensity?: (density: VaultCardDensity) => Promise<void> | void;
  authMode?: AuthMode;
}

export const NotesWorkspace: React.FC<NotesWorkspaceProps> = ({
  t,
  language,
  metadata,
  entries,
  customCategories = [],
  totpAccounts = [],
  selectedCategory,
  onSelectCategory,
  activeFilter,
  onSelectFilter,
  selectedTag,
  onSelectTag,
  healthSummary,
  reminderState,
  showSecurityReminder = false,
  onOpenSecurityCenter,
  onDismissSecurityReminder,
  onGoToBackup,
  onSnoozeReminder,
  onCreateEntry,
  onOpenEntry,
  onToggleFavorite,
  onCopy,
  onCopyTotpCode,
  cardDensity = 'comfortable',
  onChangeCardDensity,
  authMode = 'offline',
}) => {
  const authVisibility = getAuthFeatureVisibility(authMode);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<NoteSortOption>('updatedDesc');
  const [copiedTotpId, setCopiedTotpId] = useState<string | null>(null);
  const [copiedCardActionKey, setCopiedCardActionKey] = useState<string | null>(null);

  const favoritesCount = useMemo(() => entries.filter((n) => n.isFavorite).length, [entries]);

  const availableTags = useMemo(() => collectEntryTags(entries), [entries]);

  const customCategoryById = useMemo(() => {
    const map = new Map<string, CustomCategory>();
    for (const cat of customCategories) {
      map.set(cat.id, cat);
    }
    return map;
  }, [customCategories]);

  const selectedCustomCategory = useMemo(
    () =>
      selectedCategory !== 'all' && !isValidCategoryId(selectedCategory)
        ? customCategoryById.get(selectedCategory)
        : undefined,
    [selectedCategory, customCategoryById]
  );

  const countsByCategory = useMemo(() => {
    const counts: Record<VaultCategoryId, number> = {
      social: 0,
      email: 0,
      bank: 0,
      diary: 0,
      code: 0,
      note: 0,
    };
    for (const entry of entries) {
      if (entry.customCategoryId && customCategoryById.has(entry.customCategoryId)) {
        continue;
      }
      counts[entry.categoryId] = (counts[entry.categoryId] ?? 0) + 1;
    }
    return counts;
  }, [entries, customCategoryById]);

  const countsByCustomCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of entries) {
      if (entry.customCategoryId && customCategoryById.has(entry.customCategoryId)) {
        counts[entry.customCategoryId] = (counts[entry.customCategoryId] ?? 0) + 1;
      }
    }
    return counts;
  }, [entries, customCategoryById]);

  const filteredEntries = useMemo(() => {
    const list = entries.filter((entry) => {
      const entryCustomCat =
        entry.customCategoryId ? customCategoryById.get(entry.customCategoryId) : undefined;
      if (selectedCategory !== 'all') {
        if (isValidCategoryId(selectedCategory)) {
          if (entryCustomCat) return false;
          if (entry.categoryId !== selectedCategory) return false;
        } else if (entryCustomCat?.id !== selectedCategory) {
          return false;
        }
      }
      if (activeFilter === 'favorites' && !entry.isFavorite) return false;
      if (activeFilter === 'health' && !healthSummary.byEntryId[entry.id]?.hasIssue) return false;
      if (!entryHasTag(entry, selectedTag)) return false;
      const resolvedCatName = entryCustomCat
        ? `${entryCustomCat.name} ${t.categories[entry.categoryId].name}`
        : t.categories[entry.categoryId].name;
      return matchesEntrySearch(entry, query, resolvedCatName);
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'updatedAsc':
          return a.updatedAt - b.updatedAt;
        case 'createdDesc':
          return b.createdAt - a.createdAt;
        case 'titleAsc': {
          const titleA = (a.title || t.untitledNote).toLowerCase();
          const titleB = (b.title || t.untitledNote).toLowerCase();
          return titleA.localeCompare(titleB);
        }
        case 'updatedDesc':
        default:
          return b.updatedAt - a.updatedAt;
      }
    });
  }, [
    entries,
    selectedCategory,
    activeFilter,
    selectedTag,
    healthSummary,
    query,
    sortBy,
    t,
    customCategoryById,
  ]);

  const linkedTotpByEntryId = useMemo(
    () => groupLinkedTotpByEntryId(totpAccounts),
    [totpAccounts]
  );

  const visibleLinkedTotpAccounts = useMemo(() => {
    const list: TotpAccount[] = [];
    for (const entry of filteredEntries) {
      const linkedList = linkedTotpByEntryId.get(entry.id);
      if (linkedList && linkedList.length > 0) {
        list.push(linkedList[0]);
      }
    }
    return list;
  }, [filteredEntries, linkedTotpByEntryId]);

  const liveLinkedTotpMap = useLiveTotpMap(visibleLinkedTotpAccounts);

  const handleCardCopyTotp = (accountId: string, code: string) => {
    if (!onCopyTotpCode) return;
    void onCopyTotpCode(code);
    setCopiedTotpId(accountId);
    window.setTimeout(() => {
      setCopiedTotpId((prev) => (prev === accountId ? null : prev));
    }, 1800);
  };

  const handleCardQuickCopy = (entry: VaultEntry, kind: 'user' | 'secret') => {
    if (!onCopy) return;
    const { usernameValue, secretValue } = getCardQuickCopyValues(entry);
    const target = kind === 'user' ? usernameValue : secretValue;
    if (!target) return;
    void onCopy(target);
    const key = `${entry.id}:${kind}`;
    setCopiedCardActionKey(key);
    window.setTimeout(() => {
      setCopiedCardActionKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const hasActiveFilters =
    query.trim().length > 0 ||
    activeFilter !== 'all' ||
    selectedCategory !== 'all' ||
    selectedTag !== null;

  const handleClearAllFilters = () => {
    setQuery('');
    onSelectFilter('all');
    onSelectCategory('all');
    onSelectTag(null);
  };

  const handleCreateForCurrentFilter = () => {
    if (selectedCustomCategory) {
      onCreateEntry('note', selectedCustomCategory.id);
    } else if (selectedCategory !== 'all' && isValidCategoryId(selectedCategory)) {
      onCreateEntry(selectedCategory);
    } else {
      onCreateEntry(undefined);
    }
  };

  return (
    <div className="w-full max-w-full min-w-0 space-y-3 sm:space-y-4">
      {/* Minimal Workspace Header: Title + Inline Compact + New Entry */}
      <div className="flex items-center justify-between gap-2.5 sm:gap-3 min-w-0">
        <div className="min-w-0">
          <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight leading-tight text-slate-900 dark:text-white truncate">
            {selectedCategory === 'all'
              ? t.workspaceTitle
              : selectedCustomCategory
                ? selectedCustomCategory.name
                : isValidCategoryId(selectedCategory)
                  ? t.categories[selectedCategory].name
                  : t.workspaceTitle}
          </h1>
          <p className="mt-0.5 text-[13.5px] sm:text-xs font-medium text-slate-600 dark:text-slate-400 font-mono tabular-nums truncate">
            {t.notesCount(filteredEntries.length)}
          </p>
        </div>

        <button
          type="button"
          data-home-add-entry="true"
          onClick={handleCreateForCurrentFilter}
          className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 sm:px-4 py-2 text-[14.5px] sm:text-sm font-semibold text-white shadow-xs transition-all hover:bg-teal-800 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.newNote}</span>
        </button>
      </div>

      {/* Compact one-line Security Setup reminder linking to Settings → Security Center */}
      {showSecurityReminder && onOpenSecurityCenter && (
        <div
          role="status"
          data-home-security-reminder="true"
          className="msi-card flex items-center justify-between gap-2 rounded-2xl border-teal-500/25 dark:border-teal-400/20 px-3 py-1.5 sm:px-3.5 min-w-0 max-w-full"
        >
          <button
            type="button"
            onClick={onOpenSecurityCenter}
            className="flex min-h-[46px] sm:min-h-[44px] min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-0.5 py-1 text-left text-[13.5px] sm:text-xs transition-colors hover:text-teal-800 dark:hover:text-teal-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
          >
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300"
              aria-hidden="true"
            />
            <span className="font-semibold text-slate-800 dark:text-slate-100 break-words">
              {t.homeSecurityReminderText}
            </span>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">
              —
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-teal-800 dark:text-teal-300 whitespace-nowrap">
              <span>{t.homeSecurityReminderCta}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </span>
          </button>

          {onDismissSecurityReminder && (
            <button
              type="button"
              onClick={() => void onDismissSecurityReminder()}
              aria-label={t.homeSecurityReminderDismissAria}
              className="inline-flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Calm 30-Day Backup Reminder Banner (Offline mode only; completely hidden in Google mode) */}
      {authVisibility.showBackupReminderBanner && reminderState.shouldRemind && (() => {
        const lastBackupStatus = evaluateLastBackupStatus(metadata.lastBackupAt);
        const relativeAge = formatRelativeBackupAge(lastBackupStatus, t);
        const formattedBackup = lastBackupStatus.lastBackupAt
          ? formatTimestamp(lastBackupStatus.lastBackupAt, language)
          : null;
        return (
          <div
            role="status"
            className="msi-card flex flex-col gap-2.5 sm:gap-3 rounded-2xl border-amber-400/45 bg-amber-50/75 px-3.5 py-3 sm:px-4 sm:py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-amber-400/25 dark:bg-amber-950/35 min-w-0 max-w-full"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <p className="text-[14px] sm:text-xs font-bold text-amber-950 dark:text-amber-100 break-words">
                  {reminderState.reason === 'overdue' && reminderState.daysSinceBackup !== null
                    ? t.reminderBannerOverdueTitle(reminderState.daysSinceBackup)
                    : t.reminderBannerNeverTitle}
                </p>
                <p className="text-[13.5px] sm:text-xs text-amber-900/90 dark:text-amber-200/85 break-words">
                  {reminderState.reason === 'overdue'
                    ? t.reminderBannerOverdueBody
                    : t.reminderBannerNeverBody}
                </p>
                <p className="text-[13px] sm:text-[11px] font-mono tabular-nums text-amber-800 dark:text-amber-300">
                  {t.lastBackupLabel}:{' '}
                  {formattedBackup
                    ? t.lastBackupTimestampLine(formattedBackup, relativeAge)
                    : t.lastBackupNever}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onGoToBackup}
                className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-800 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white transition-colors hover:bg-amber-900 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300 whitespace-nowrap"
              >
                <Download className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.reminderExportNow}</span>
              </button>
              <button
                type="button"
                onClick={() => void onSnoozeReminder()}
                className="min-h-[48px] sm:min-h-[44px] rounded-xl border border-amber-400/50 bg-white/75 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-amber-950 transition-colors hover:bg-white dark:border-amber-400/30 dark:bg-white/10 dark:text-amber-100 dark:hover:bg-white/15 whitespace-nowrap"
              >
                {t.reminderLater}
              </button>
            </div>
          </div>
        );
      })()}

      {/* Minimal Horizontal All Bar + Clean 2-Column Category Card Grid */}
      <div role="region" aria-label={t.navCategories} className="w-full max-w-full space-y-2">
        {(() => {
          const allActive = selectedCategory === 'all';
          const allTheme = CATEGORY_VISUAL_THEMES.all;
          return (
            <button
              type="button"
              data-category-card="all"
              aria-pressed={allActive}
              onClick={() => onSelectCategory('all')}
              className={`flex min-h-[52px] w-full min-w-0 items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left shadow-[0_1px_6px_-2px_rgba(15,23,42,0.06)] transition-all active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 ${allTheme.focusRingClass} ${
                allActive ? allTheme.vaultSelectedCardClass : allTheme.vaultUnselectedCardClass
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`msi-icon-tile h-8 w-8 ${allTheme.circleIconClass}`}
                  aria-hidden="true"
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                </span>
                <span
                  className={`truncate text-[15px] sm:text-sm font-semibold leading-snug ${
                    allActive ? allTheme.selectedLabelClass : 'text-slate-900 dark:text-slate-50'
                  }`}
                >
                  {t.allCategoriesLabel}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {allActive && (
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${allTheme.checkBadgeClass}`}
                    aria-hidden="true"
                  >
                    <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                  </span>
                )}
                <span
                  data-category-count="true"
                  className={`font-mono text-[15px] sm:text-sm font-bold leading-none tabular-nums ${
                    allActive ? allTheme.countPillSelectedClass : allTheme.countPillUnselectedClass
                  }`}
                >
                  {formatNumberForLanguage(entries.length, language)}
                </span>
              </div>
            </button>
          );
        })()}

        <div className="grid w-full max-w-full grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-3">
          {CATEGORY_DISPLAY_ORDER.map((cid) => {
            const def = CATEGORY_DEFINITIONS[cid];
            const Icon = def.icon;
            const active = selectedCategory === cid;
            const count = countsByCategory[cid];
            const tileTheme = CATEGORY_VISUAL_THEMES[cid];

            return (
              <button
                key={cid}
                type="button"
                data-category-card={cid}
                aria-pressed={active}
                onClick={() => onSelectCategory(cid)}
                className={`flex min-h-[68px] min-w-0 flex-col justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left shadow-[0_1px_6px_-2px_rgba(15,23,42,0.06)] transition-all active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 sm:py-3 ${tileTheme.focusRingClass} ${
                  active ? tileTheme.vaultSelectedCardClass : tileTheme.vaultUnselectedCardClass
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={`msi-icon-tile h-8 w-8 ${tileTheme.circleIconClass}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {active && (
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${tileTheme.checkBadgeClass}`}
                        aria-hidden="true"
                      >
                        <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                      </span>
                    )}
                    <span
                      data-category-count="true"
                      className={`font-mono text-[15px] sm:text-sm font-bold leading-none tabular-nums ${
                        active
                          ? tileTheme.countPillSelectedClass
                          : tileTheme.countPillUnselectedClass
                      }`}
                    >
                      {formatNumberForLanguage(count, language)}
                    </span>
                  </div>
                </div>
                <span
                  className={`block w-full truncate text-[14.5px] font-semibold leading-snug sm:text-sm ${
                    active ? tileTheme.selectedLabelClass : 'text-slate-900 dark:text-slate-50'
                  }`}
                >
                  {t.categories[cid].name}
                </span>
              </button>
            );
          })}

          {customCategories.map((cat) => {
            const Icon = getCustomCategoryIcon(cat.iconId);
            const tileTheme = getCustomCategoryTheme(cat.colorId).visualTheme;
            const active = selectedCategory === cat.id;
            const count = countsByCustomCategory[cat.id] ?? 0;

            return (
              <button
                key={cat.id}
                type="button"
                data-category-card={cat.id}
                aria-pressed={active}
                onClick={() => onSelectCategory(cat.id)}
                className={`flex min-h-[68px] min-w-0 flex-col justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left shadow-[0_1px_6px_-2px_rgba(15,23,42,0.06)] transition-all active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 sm:py-3 ${tileTheme.focusRingClass} ${
                  active ? tileTheme.vaultSelectedCardClass : tileTheme.vaultUnselectedCardClass
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={`msi-icon-tile h-8 w-8 ${tileTheme.circleIconClass}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {active && (
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${tileTheme.checkBadgeClass}`}
                        aria-hidden="true"
                      >
                        <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                      </span>
                    )}
                    <span
                      data-category-count="true"
                      className={`font-mono text-[15px] sm:text-sm font-bold leading-none tabular-nums ${
                        active
                          ? tileTheme.countPillSelectedClass
                          : tileTheme.countPillUnselectedClass
                      }`}
                    >
                      {formatNumberForLanguage(count, language)}
                    </span>
                  </div>
                </div>
                <span
                  className={`block w-full truncate text-[14.5px] font-semibold leading-snug sm:text-sm ${
                    active ? tileTheme.selectedLabelClass : 'text-slate-900 dark:text-slate-50'
                  }`}
                >
                  {cat.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Direct Search + Tidy Secondary Filter / Sort / View Row */}
      <div className="flex w-full max-w-full min-w-0 flex-col gap-2 sm:gap-2.5 md:flex-row md:items-center md:justify-between">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholderShort}
            aria-label={t.searchPlaceholder}
            className="min-h-[50px] sm:min-h-[46px] w-full max-w-full rounded-2xl border border-slate-200/80 bg-white/90 pl-10 pr-11 py-2.5 text-base sm:text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-600 shadow-[0_1px_4px_-2px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-colors focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-white/12 dark:bg-slate-900/70 dark:text-slate-50 dark:placeholder:text-slate-300 dark:focus:border-teal-400 dark:focus:bg-slate-900/90"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t.clearSearch}
              className="absolute right-0.5 top-1/2 flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] -translate-y-1/2 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          data-home-controls-row="true"
          className="flex w-full max-w-full min-w-0 flex-wrap items-center justify-between gap-2 md:w-auto md:justify-end"
        >
          {/* Minimal Segmented Filter */}
          <div className="glass-inset inline-flex max-w-full overflow-x-auto no-scrollbar rounded-2xl p-0.5">
            <button
              type="button"
              aria-pressed={activeFilter === 'all'}
              onClick={() => onSelectFilter('all')}
              className={`min-h-[46px] sm:min-h-[44px] rounded-xl px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                activeFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {t.filterAll}
            </button>
            <button
              type="button"
              aria-pressed={activeFilter === 'favorites'}
              onClick={() => onSelectFilter('favorites')}
              className={`min-h-[46px] sm:min-h-[44px] rounded-xl px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                activeFilter === 'favorites'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {t.filterFavorites}{' '}
              <span className="font-mono font-semibold tabular-nums">
                ({formatNumberForLanguage(favoritesCount, language)})
              </span>
            </button>
            {(healthSummary.issuesCount > 0 || activeFilter === 'health') && (
              <button
                type="button"
                aria-pressed={activeFilter === 'health'}
                onClick={() => onSelectFilter('health')}
                className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1 rounded-xl px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  activeFilter === 'health'
                    ? 'bg-amber-600 text-white shadow-xs dark:bg-amber-400 dark:text-slate-950'
                    : 'text-amber-800 hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-200'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.filterHealth}</span>
                <span className="font-mono tabular-nums opacity-85">
                  ({formatNumberForLanguage(healthSummary.issuesCount, language)})
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <label className="sr-only" htmlFor="notes-sort-select">
              {t.sortLabel}
            </label>
            <select
              id="notes-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as NoteSortOption)}
              className="min-h-[48px] sm:min-h-[46px] max-w-full rounded-2xl border border-slate-200/80 bg-white/90 px-3 py-2 text-base sm:text-xs font-semibold text-slate-800 shadow-[0_1px_4px_-2px_rgba(15,23,42,0.06)] backdrop-blur-xl focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-white/12 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-teal-400"
            >
              <option value="updatedDesc">{t.sortUpdatedDesc}</option>
              <option value="updatedAsc">{t.sortUpdatedAsc}</option>
              <option value="createdDesc">{t.sortCreatedDesc}</option>
              <option value="titleAsc">{t.sortTitleAsc}</option>
            </select>

            {onChangeCardDensity && (
              <div
                role="group"
                aria-label={t.cardDensityGroupLabel}
                className="glass-inset inline-flex shrink-0 items-center rounded-2xl p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={cardDensity === 'comfortable'}
                  onClick={() => void onChangeCardDensity('comfortable')}
                  className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap ${
                    cardDensity === 'comfortable'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.cardDensityComfortable}</span>
                  <span className="sr-only sm:hidden">{t.cardDensityComfortable}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={cardDensity === 'compact'}
                  onClick={() => void onChangeCardDensity('compact')}
                  className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap ${
                    cardDensity === 'compact'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <List className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.cardDensityCompact}</span>
                  <span className="sr-only sm:hidden">{t.cardDensityCompact}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tag Filter Chip Bar (combinable with search, category, favorites/health) */}
      {(availableTags.length > 0 || selectedTag !== null) && (
        <div
          role="region"
          aria-label={t.tagsFilterRegionLabel}
          className="flex w-full max-w-full flex-wrap items-center gap-1.5"
        >
          <span
            className="inline-flex items-center gap-1 pr-1 text-[13.5px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400"
            aria-hidden="true"
          >
            <Tag className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          </span>
          <button
            type="button"
            aria-pressed={selectedTag === null}
            onClick={() => onSelectTag(null)}
            className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center rounded-xl border px-3 py-1 text-[13.5px] sm:text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
              selectedTag === null
                ? 'border-teal-700/60 bg-teal-700 text-white shadow-xs dark:border-teal-400/50 dark:bg-teal-500 dark:text-slate-950'
                : 'border-white/80 bg-white/70 text-slate-700 hover:bg-white dark:border-white/12 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.tagsAllChip}
          </button>
          {availableTags.map((item) => {
            const active = selectedTag === item.tag;
            return (
              <button
                key={item.tag}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectTag(active ? null : item.tag)}
                className={`inline-flex min-h-[46px] sm:min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border px-3 sm:px-2.5 py-1 text-[13.5px] sm:text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                  active
                    ? 'border-teal-700/60 bg-teal-700 text-white shadow-xs dark:border-teal-400/50 dark:bg-teal-500 dark:text-slate-950'
                    : 'border-white/80 bg-white/70 text-slate-700 hover:border-teal-500/40 hover:bg-teal-500/10 dark:border-white/12 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-teal-400/40 dark:hover:bg-teal-500/15'
                }`}
              >
                <span className="truncate">#{item.tag}</span>
                <span className="font-mono text-[13px] sm:text-[11px] font-semibold tabular-nums">
                  {formatNumberForLanguage(item.count, language)}
                </span>
              </button>
            );
          })}
          {selectedTag !== null && !availableTags.some((item) => item.tag === selectedTag) && (
            <button
              type="button"
              aria-pressed={true}
              onClick={() => onSelectTag(null)}
              className="inline-flex min-h-[46px] sm:min-h-[44px] max-w-full items-center gap-1 rounded-xl border border-teal-700/60 bg-teal-700 px-3 sm:px-2.5 py-1 text-[13.5px] sm:text-xs font-medium text-white dark:border-teal-400/50 dark:bg-teal-500 dark:text-slate-950"
            >
              <span className="truncate">#{selectedTag}</span>
              <X className="h-3.5 w-3.5 sm:h-3 sm:w-3 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Active Search / Filter Results Summary + Clear All */}
      {entries.length > 0 && hasActiveFilters && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-white/70 px-3 py-2 sm:px-3.5 text-[13.5px] sm:text-xs text-slate-700 dark:border-white/10 dark:bg-slate-900/55 dark:text-slate-200"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50">
              {t.searchResultsCount(filteredEntries.length, entries.length)}
            </span>
            {query.trim().length > 0 && (
              <span className="text-[13px] sm:text-[11px] font-medium text-slate-700 dark:text-slate-300">
                · {t.searchLocalNonSecretNote}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleClearAllFilters}
            className="inline-flex min-h-[46px] sm:min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-slate-200/80 bg-white/85 px-3 py-1 text-[13.5px] sm:text-xs font-semibold text-teal-800 transition hover:bg-white focus-visible:outline-2 focus-visible:outline-teal-500 dark:border-white/12 dark:bg-white/10 dark:text-teal-300 dark:hover:bg-white/15 whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.clearAllFiltersCta}</span>
          </button>
        </div>
      )}

      {/* Minimal Empty States or Entry List / Grid */}
      {entries.length === 0 ? (
        <div
          data-home-empty-state="true"
          className="msi-card flex flex-col items-center justify-center rounded-3xl px-5 py-10 sm:px-6 sm:py-14 text-center"
        >
          <div className="msi-icon-tile h-12 w-12 bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-3.5 text-lg font-bold text-slate-900 dark:text-white">
            {t.emptyVaultTitle}
          </h2>
          <p className="mt-1 max-w-sm text-[14.5px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t.emptyVaultBodyShort}
          </p>
          <button
            type="button"
            onClick={handleCreateForCurrentFilter}
            className="mt-5 inline-flex min-h-[50px] sm:min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-teal-700 px-5 py-2.5 text-[15px] sm:text-sm font-semibold text-white shadow-xs transition-all hover:bg-teal-800 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.emptyVaultCta}</span>
          </button>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="msi-card flex flex-col items-center justify-center rounded-3xl px-5 py-9 sm:px-6 sm:py-12 text-center">
          <h2 className="text-[17px] sm:text-base font-bold text-slate-900 dark:text-white">
            {t.searchEmptyFilteredTitle}
          </h2>
          <p className="mt-1 max-w-sm text-[14.5px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t.searchEmptyFilteredHint}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="mt-4 inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-4 py-2 text-[14.5px] sm:text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-500 dark:border-white/12 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15 whitespace-nowrap"
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.clearAllFiltersCta}</span>
            </button>
          )}
        </div>
      ) : cardDensity === 'compact' ? (
        /* Grouped Minimal Serial Entry List */
        <div
          data-entry-serial-list="true"
          className="msi-list-group w-full max-w-full min-w-0 overflow-hidden rounded-2xl divide-y divide-slate-200/70 dark:divide-white/8"
        >
          {filteredEntries.map((entry) => {
            const customCat = resolveEntryCustomCategory(entry, customCategories);
            const customTheme = customCat ? getCustomCategoryTheme(customCat.colorId) : null;
            const CustomIcon = customCat ? getCustomCategoryIcon(customCat.iconId) : null;
            const catDef = CATEGORY_DEFINITIONS[entry.categoryId];
            const catVisual = CATEGORY_VISUAL_THEMES[entry.categoryId];
            const CatIcon = catDef.icon;
            const displayTitle = entry.title || t.untitledNote;
            const cardModel = buildVaultCardDisplayModel(entry, t.emptyNotePreview, 'compact');
            const health = healthSummary.byEntryId[entry.id];
            const linkedTotpList = linkedTotpByEntryId.get(entry.id) ?? [];
            const linkedTotp = linkedTotpList[0];
            const userCopied = copiedCardActionKey === `${entry.id}:user`;
            const secretCopied = copiedCardActionKey === `${entry.id}:secret`;
            const hasMetaRow =
              cardModel.visibleTags.length > 0 || Boolean(linkedTotp && onCopyTotpCode);

            return (
              <article
                key={entry.id}
                data-entry-serial-row="true"
                className="msi-row group relative flex min-h-[60px] min-w-0 max-w-full flex-col justify-center px-3 py-2 sm:px-4 sm:py-2.5"
              >
                <div className="flex min-w-0 items-center justify-between gap-2">
                  {/* Tap-to-open icon tile + title + non-secret secondary detail */}
                  <button
                    type="button"
                    onClick={() => onOpenEntry(entry)}
                    className="flex min-h-[48px] sm:min-h-[46px] min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                  >
                    <span
                      className={`msi-icon-tile h-10 w-10 ${
                        customTheme ? customTheme.visualTheme.circleIconClass : catVisual.circleIconClass
                      }`}
                      aria-hidden="true"
                    >
                      {customCat && CustomIcon ? (
                        <CustomIcon className="h-[18px] w-[18px]" />
                      ) : entry.categoryId === 'social' && entry.fields?.platform ? (
                        <SocialPlatformIcon
                          platform={entry.fields.platform}
                          className="h-[18px] w-[18px]"
                        />
                      ) : (
                        <CatIcon className="h-[18px] w-[18px]" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <h2 className="truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 transition-colors group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-300">
                          {displayTitle}
                        </h2>
                        {health?.hasIssue && (
                          <span className="inline-flex shrink-0 items-center">
                            <AlertTriangle
                              className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                              aria-hidden="true"
                            />
                            <span className="sr-only">
                              {health.isReused ? t.healthReusedBadge : t.healthWeakBadge}
                            </span>
                          </span>
                        )}
                      </div>
                      <p
                        className={`truncate text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400 ${
                          entry.categoryId === 'code' ? 'font-mono text-[13px] sm:text-[11px]' : ''
                        }`}
                      >
                        {cardModel.subtitle}
                      </p>
                    </div>
                  </button>

                  {/* Compact Quick Copy + Favorite + Right Chevron */}
                  <div className="flex shrink-0 items-center gap-0.5">
                    {cardModel.hasUsernameCopy && onCopy && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCardQuickCopy(entry, 'user');
                        }}
                        aria-label={t.cardQuickCopyUserAria(displayTitle)}
                        title={t.cardQuickCopyUserAria(displayTitle)}
                        className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        {userCopied ? (
                          <Check
                            className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <User className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    )}

                    {cardModel.hasSecretCopy && onCopy && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCardQuickCopy(entry, 'secret');
                        }}
                        aria-label={t.cardQuickCopyPasswordAria(displayTitle)}
                        title={t.cardQuickCopyPasswordAria(displayTitle)}
                        className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-teal-500/12 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:text-slate-400 dark:hover:bg-teal-500/15 dark:hover:text-teal-200"
                      >
                        {secretCopied ? (
                          <Check
                            className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <KeyRound className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void onToggleFavorite(entry)}
                      aria-pressed={entry.isFavorite}
                      aria-label={entry.isFavorite ? t.favoriteRemove : t.favoriteAdd}
                      className={`flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                        entry.isFavorite
                          ? 'text-amber-500 hover:bg-amber-500/12 dark:text-amber-400'
                          : 'text-slate-500 hover:bg-slate-200/60 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-200'
                      }`}
                    >
                      <Star
                        className={`h-4 w-4 ${entry.isFavorite ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-400 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                {/* Optional Compact Linked 2FA Chip + Truncated Tags */}
                {hasMetaRow && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-[52px]">
                    {linkedTotp && onCopyTotpCode && (
                      <CompactInlineTotpChip
                        t={t}
                        language={language}
                        account={linkedTotp}
                        live={liveLinkedTotpMap[linkedTotp.id]}
                        copied={copiedTotpId === linkedTotp.id}
                        extraCount={Math.max(0, linkedTotpList.length - 1)}
                        totalCount={linkedTotpList.length}
                        onOpenEntry={() => onOpenEntry(entry)}
                        onCopy={handleCardCopyTotp}
                      />
                    )}
                    {cardModel.visibleTags.map((tag) => {
                      const active = selectedTag === tag;
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={active}
                          aria-label={t.tagsClickToFilterAria(tag)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTag(active ? null : tag);
                          }}
                          className={`inline-flex min-h-[44px] sm:min-h-[34px] max-w-full items-center rounded-lg border px-2.5 py-1 text-[13px] sm:text-[11px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                            active
                              ? 'border-teal-700/60 bg-teal-700 text-white dark:border-teal-400/50 dark:bg-teal-500 dark:text-slate-950'
                              : 'border-slate-200/80 bg-slate-50/90 text-slate-700 hover:border-teal-500/40 hover:bg-teal-500/10 hover:text-teal-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-teal-400/40 dark:hover:bg-teal-500/15 dark:hover:text-teal-200'
                          }`}
                        >
                          <span className="truncate">#{tag}</span>
                        </button>
                      );
                    })}
                    {cardModel.overflowTagCount > 0 && (
                      <span className="inline-flex items-center px-1 py-0.5 font-mono text-[13px] sm:text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        +{formatNumberForLanguage(cardModel.overflowTagCount, language)}
                      </span>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        /* Refined Minimal Comfortable Vault Cards */
        <div
          data-entry-card-grid="true"
          className="grid w-full max-w-full min-w-0 grid-cols-1 gap-2.5 sm:gap-3.5 md:grid-cols-2 xl:grid-cols-3"
        >
          {filteredEntries.map((entry) => {
            const customCat = resolveEntryCustomCategory(entry, customCategories);
            const customTheme = customCat ? getCustomCategoryTheme(customCat.colorId) : null;
            const CustomIcon = customCat ? getCustomCategoryIcon(customCat.iconId) : null;
            const catDef = CATEGORY_DEFINITIONS[entry.categoryId];
            const catVisual = CATEGORY_VISUAL_THEMES[entry.categoryId];
            const CatIcon = catDef.icon;
            const displayTitle = entry.title || t.untitledNote;
            const categoryLabel = customCat
              ? customCat.name
              : entry.categoryId === 'social' && entry.fields?.platform
                ? normalizeSocialPlatform(entry.fields.platform)
                : t.categories[entry.categoryId].name;
            const cardModel = buildVaultCardDisplayModel(
              entry,
              t.emptyNotePreview,
              'comfortable'
            );
            const health = healthSummary.byEntryId[entry.id];
            const userCopied = copiedCardActionKey === `${entry.id}:user`;
            const secretCopied = copiedCardActionKey === `${entry.id}:secret`;

            return (
              <article
                key={entry.id}
                className="msi-card group relative flex min-w-0 max-w-full flex-col justify-between overflow-hidden rounded-2xl p-3.5 sm:p-4"
              >
                <div className="min-w-0">
                  {/* Minimal Header Row: Icon Tile + Title & Category + Favorite + Chevron */}
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenEntry(entry)}
                      className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                    >
                      <span
                        className={`msi-icon-tile h-10 w-10 ${
                          customTheme
                            ? customTheme.visualTheme.circleIconClass
                            : catVisual.circleIconClass
                        }`}
                        aria-hidden="true"
                      >
                        {customCat && CustomIcon ? (
                          <CustomIcon className="h-[18px] w-[18px]" />
                        ) : entry.categoryId === 'social' && entry.fields?.platform ? (
                          <SocialPlatformIcon
                            platform={entry.fields.platform}
                            className="h-[18px] w-[18px]"
                          />
                        ) : (
                          <CatIcon className="h-[18px] w-[18px]" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-[16px] sm:text-[15px] font-semibold text-slate-900 transition-colors group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-300">
                          {displayTitle}
                        </h2>
                        <p className="truncate text-[13px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
                          {categoryLabel}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => void onToggleFavorite(entry)}
                        aria-pressed={entry.isFavorite}
                        aria-label={entry.isFavorite ? t.favoriteRemove : t.favoriteAdd}
                        className={`flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                          entry.isFavorite
                            ? 'text-amber-500 hover:bg-amber-500/12 dark:text-amber-400'
                            : 'text-slate-500 hover:bg-slate-200/60 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-200'
                        }`}
                      >
                        <Star
                          className={`h-4 w-4 ${entry.isFavorite ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-400 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenEntry(entry)}
                    className="mt-1 flex min-h-[44px] w-full min-w-0 items-center rounded-xl py-1 pl-[52px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                  >
                    <p
                      className={`line-clamp-2 break-words text-[14.5px] sm:text-sm leading-snug text-slate-700 dark:text-slate-300/90 ${
                        entry.categoryId === 'code' ? 'font-mono text-[13.5px] sm:text-xs break-all' : ''
                      }`}
                    >
                      {cardModel.subtitle}
                    </p>
                  </button>

                  {(() => {
                    const linkedTotpList = linkedTotpByEntryId.get(entry.id) ?? [];
                    const linkedTotp = linkedTotpList[0];
                    if (!linkedTotp || !onCopyTotpCode) return null;
                    return (
                      <CompactCardTotpRow
                        t={t}
                        language={language}
                        account={linkedTotp}
                        live={liveLinkedTotpMap[linkedTotp.id]}
                        copied={copiedTotpId === linkedTotp.id}
                        extraCount={Math.max(0, linkedTotpList.length - 1)}
                        totalCount={linkedTotpList.length}
                        onOpenEntry={() => onOpenEntry(entry)}
                        onCopy={handleCardCopyTotp}
                      />
                    );
                  })()}

                  {cardModel.visibleTags.length > 0 && (
                    <div
                      className="mt-2.5 flex flex-wrap items-center gap-1.5"
                      aria-label={t.tagsFieldLabel}
                    >
                      {cardModel.visibleTags.map((tag) => {
                        const active = selectedTag === tag;
                        return (
                          <button
                            key={tag}
                            type="button"
                            aria-pressed={active}
                            aria-label={t.tagsClickToFilterAria(tag)}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectTag(active ? null : tag);
                            }}
                            className={`inline-flex min-h-[44px] sm:min-h-[34px] max-w-full items-center gap-1 rounded-lg border px-2.5 py-1 text-[13px] sm:text-[11px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                              active
                                ? 'border-teal-700/60 bg-teal-700 text-white dark:border-teal-400/50 dark:bg-teal-500 dark:text-slate-950'
                                : 'border-slate-200/80 bg-slate-50/90 text-slate-700 hover:border-teal-500/40 hover:bg-teal-500/10 hover:text-teal-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-teal-400/40 dark:hover:bg-teal-500/15 dark:hover:text-teal-200'
                            }`}
                          >
                            <span className="truncate">#{tag}</span>
                          </button>
                        );
                      })}
                      {cardModel.overflowTagCount > 0 && (
                        <span className="inline-flex items-center px-1 py-0.5 font-mono text-[13px] sm:text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          +{formatNumberForLanguage(cardModel.overflowTagCount, language)}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Quick Copy Strip (never displays secrets) */}
                  {onCopy && (cardModel.hasUsernameCopy || cardModel.hasSecretCopy) && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {cardModel.hasUsernameCopy && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCardQuickCopy(entry, 'user');
                          }}
                          aria-label={t.cardQuickCopyUserAria(displayTitle)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold text-slate-700 transition-colors hover:bg-white hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/12 whitespace-nowrap"
                        >
                          {userCopied ? (
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                              aria-hidden="true"
                            />
                          ) : (
                            <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{userCopied ? t.copied : t.cardQuickCopyUserShort}</span>
                        </button>
                      )}
                      {cardModel.hasSecretCopy && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCardQuickCopy(entry, 'secret');
                          }}
                          aria-label={t.cardQuickCopyPasswordAria(displayTitle)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-teal-500/25 bg-teal-500/[0.08] px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold text-teal-900 transition-colors hover:bg-teal-500/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:border-teal-400/25 dark:bg-teal-500/12 dark:text-teal-200 dark:hover:bg-teal-500/20 whitespace-nowrap"
                        >
                          {secretCopied ? (
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                              aria-hidden="true"
                            />
                          ) : (
                            <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{secretCopied ? t.copied : t.cardQuickCopyPasswordShort}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex min-w-0 items-center justify-between gap-2 border-t border-slate-200/60 pt-2.5 text-[13px] sm:text-xs text-slate-500 dark:border-white/8 dark:text-slate-400 font-mono tabular-nums">
                  <span className="min-w-0 truncate">
                    {t.updatedPrefix} {formatTimestamp(entry.updatedAt, language)}
                  </span>

                  {health?.hasIssue && (
                    <span className="inline-flex items-center gap-1 font-sans text-[13px] sm:text-[11px] font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0">
                      <AlertTriangle
                        className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {health.isReused && health.isWeak
                          ? `${t.healthWeakBadge} · ${t.healthReusedBadge}`
                          : health.isReused
                            ? t.healthReusedBadge
                            : t.healthWeakBadge}
                      </span>
                    </span>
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
