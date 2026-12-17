import React, { useMemo } from 'react';
import { ChevronRight, FolderPlus, Pencil, Plus } from 'lucide-react';
import {
  CATEGORY_DEFINITIONS,
  CATEGORY_DISPLAY_ORDER,
  CATEGORY_VISUAL_THEMES,
} from '../data/categories';
import {
  getCustomCategoryIcon,
  getCustomCategoryTheme,
} from '../data/customCategoryVisuals';
import type { Translations } from '../i18n/translations';
import { MAX_CUSTOM_CATEGORIES } from '../security/customCategories';
import type { VaultPasswordHealthSummary } from '../security/passwordTools';
import type { AppLanguage, CustomCategory, VaultCategoryId, VaultEntry } from '../types/vault';
import { PasswordHealthPanel } from './PasswordHealthPanel';

interface CategoriesViewProps {
  t: Translations;
  language: AppLanguage;
  entries: VaultEntry[];
  customCategories?: CustomCategory[];
  healthSummary: VaultPasswordHealthSummary;
  onBrowseCategory: (categoryId: VaultCategoryId) => void;
  onCreateInCategory: (categoryId: VaultCategoryId) => void;
  onBrowseCustomCategory?: (customCategoryId: string) => void;
  onCreateInCustomCategory?: (customCategoryId: string) => void;
  onOpenNewCustomCategory?: () => void;
  onEditCustomCategory?: (category: CustomCategory) => void;
  onOpenEntry: (entry: VaultEntry, mode?: 'view' | 'edit') => void;
  onFixEntryPassword: (entry: VaultEntry) => void;
  onAddTotpForEntry: (entry: VaultEntry) => void;
  onReviewHealthIssues: () => void;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  t,
  language,
  entries,
  customCategories = [],
  healthSummary,
  onBrowseCategory,
  onCreateInCategory,
  onBrowseCustomCategory,
  onCreateInCustomCategory,
  onOpenNewCustomCategory,
  onEditCustomCategory,
  onOpenEntry,
  onFixEntryPassword,
  onAddTotpForEntry,
  onReviewHealthIssues,
}) => {
  const customCategoryIds = useMemo(
    () => new Set(customCategories.map((c) => c.id)),
    [customCategories]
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
      if (entry.customCategoryId && customCategoryIds.has(entry.customCategoryId)) {
        continue;
      }
      counts[entry.categoryId] = (counts[entry.categoryId] ?? 0) + 1;
    }
    return counts;
  }, [entries, customCategoryIds]);

  const countsByCustomCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of entries) {
      if (entry.customCategoryId && customCategoryIds.has(entry.customCategoryId)) {
        counts[entry.customCategoryId] = (counts[entry.customCategoryId] ?? 0) + 1;
      }
    }
    return counts;
  }, [entries, customCategoryIds]);

  const atCustomLimit = customCategories.length >= MAX_CUSTOM_CATEGORIES;

  return (
    <div className="w-full max-w-full min-w-0 space-y-5 sm:space-y-6">
      {/* Page Header */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight leading-tight text-slate-900 dark:text-slate-50">
            {t.categoriesViewTitle}
          </h1>
          <span className="font-mono text-[13.5px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
            {t.entriesCount(entries.length)}
          </span>
        </div>
        <p className="mt-0.5 text-[14.5px] sm:text-sm text-slate-600 dark:text-slate-400">
          {t.categoriesViewSubtitle}
        </p>
      </div>

      {/* Actionable Local Password Health Dashboard */}
      <PasswordHealthPanel
        t={t}
        language={language}
        entries={entries}
        customCategories={customCategories}
        healthSummary={healthSummary}
        onOpenEntry={onOpenEntry}
        onFixEntryPassword={onFixEntryPassword}
        onAddTotpForEntry={onAddTotpForEntry}
        onReviewHealthIssues={onReviewHealthIssues}
      />

      {/* Built-in Categories — Minimal Serial List */}
      <section
        aria-labelledby="builtin-categories-heading"
        data-categories-section="builtin"
        className="space-y-2"
      >
        <h2
          id="builtin-categories-heading"
          className="msi-section-title px-1"
        >
          {t.navCategories}
        </h2>

        <div className="msi-list-group overflow-hidden divide-y divide-slate-200/70 dark:divide-white/8 rounded-2xl">
          {CATEGORY_DISPLAY_ORDER.map((cid) => {
            const def = CATEGORY_DEFINITIONS[cid];
            const visualTheme = CATEGORY_VISUAL_THEMES[cid];
            const Icon = def.icon;
            const copy = t.categories[cid];
            const count = countsByCategory[cid];

            return (
              <div
                key={cid}
                data-category-row={cid}
                className="flex min-w-0 items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5"
              >
                <button
                  type="button"
                  onClick={() => onBrowseCategory(cid)}
                  className="group flex min-h-[52px] min-w-0 flex-1 items-center justify-between gap-3 rounded-xl px-1.5 py-1.5 text-left transition-colors hover:bg-slate-100/80 dark:hover:bg-white/6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className={`msi-icon-tile h-10 w-10 shrink-0 ${visualTheme.circleIconClass}`}
                      aria-hidden="true"
                    >
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {copy.name}
                      </span>
                      <span className="mt-0.5 block font-mono text-[13px] sm:text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                        {t.entriesCount(count)}
                      </span>
                    </span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-300"
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onCreateInCategory(cid)}
                  aria-label={`${t.addInCategory} — ${copy.name}`}
                  className="inline-flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200/85 dark:border-white/12 bg-slate-50/90 dark:bg-slate-800/75 px-3 py-2 text-[13.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden min-[380px]:inline">{t.addInCategory}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* User-Defined Custom Categories — Minimal Serial List */}
      <section
        aria-labelledby="custom-categories-heading"
        data-categories-section="custom"
        className="space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
          <div className="min-w-0">
            <h2
              id="custom-categories-heading"
              className="msi-section-title"
            >
              {t.customCategoriesSectionTitle}
            </h2>
            {atCustomLimit && (
              <p className="mt-0.5 text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                {t.customCategoryMaxReachedHint(MAX_CUSTOM_CATEGORIES)}
              </p>
            )}
          </div>

          {onOpenNewCustomCategory && (
            <button
              type="button"
              disabled={atCustomLimit}
              onClick={onOpenNewCustomCategory}
              className="inline-flex min-h-[46px] sm:min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.customCategoryNewCta}</span>
            </button>
          )}
        </div>

        {customCategories.length === 0 ? (
          <div
            data-categories-empty="custom"
            className="msi-card flex items-center gap-3 rounded-2xl px-4 py-4 sm:px-5"
          >
            <span
              className="msi-icon-tile h-10 w-10 shrink-0 bg-slate-100/90 dark:bg-white/8 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            >
              <FolderPlus className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="min-w-0 text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {t.customCategoryEmptyHint}
            </p>
          </div>
        ) : (
          <div className="msi-list-group overflow-hidden divide-y divide-slate-200/70 dark:divide-white/8 rounded-2xl">
            {customCategories.map((cat) => {
              const Icon = getCustomCategoryIcon(cat.iconId);
              const colorBundle = getCustomCategoryTheme(cat.colorId);
              const count = countsByCustomCategory[cat.id] ?? 0;

              return (
                <div
                  key={cat.id}
                  data-custom-category-row={cat.id}
                  className="flex min-w-0 items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onBrowseCustomCategory?.(cat.id)}
                    className="group flex min-h-[52px] min-w-0 flex-1 items-center justify-between gap-3 rounded-xl px-1.5 py-1.5 text-left transition-colors hover:bg-slate-100/80 dark:hover:bg-white/6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className={`msi-icon-tile h-10 w-10 shrink-0 ${colorBundle.visualTheme.circleIconClass}`}
                        aria-hidden="true"
                      >
                        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-50">
                          {cat.name}
                        </span>
                        <span className="mt-0.5 block font-mono text-[13px] sm:text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                          {t.entriesCount(count)}
                        </span>
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-300"
                      aria-hidden="true"
                    />
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {onEditCustomCategory && (
                      <button
                        type="button"
                        onClick={() => onEditCustomCategory(cat)}
                        aria-label={`${t.edit} ${cat.name}`}
                        title={t.edit}
                        className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-xl border border-slate-200/75 dark:border-white/10 bg-white/80 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 transition-colors hover:bg-white dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onCreateInCustomCategory?.(cat.id)}
                      aria-label={`${t.addInCategory} — ${cat.name}`}
                      title={t.addInCategory}
                      className="inline-flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center gap-1 rounded-xl border border-slate-200/85 dark:border-white/12 bg-slate-50/90 dark:bg-slate-800/75 px-3 py-2 text-[13.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                      <span className="hidden min-[400px]:inline">{t.addInCategory}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
