import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Copy,
  FileWarning,
  KeyRound,
  Layers,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '../data/categories';
import {
  getCustomCategoryIcon,
  getCustomCategoryTheme,
} from '../data/customCategoryVisuals';
import { handleRovingKeyDown } from '../hooks/useDialogAccessibility';
import {
  formatNumberForLanguage,
  formatTimestamp,
  type Translations,
} from '../i18n/translations';
import { resolveEntryCustomCategory } from '../security/customCategories';
import type {
  HealthFinding,
  HealthFindingCategory,
  HealthFindingSeverity,
  HealthScoreGrade,
  VaultPasswordHealthSummary,
} from '../security/passwordTools';
import type { AppLanguage, CustomCategory, VaultEntry } from '../types/vault';

type HealthFilterTab = 'all' | HealthFindingCategory;

interface PasswordHealthPanelProps {
  t: Translations;
  language: AppLanguage;
  entries: VaultEntry[];
  customCategories?: CustomCategory[];
  healthSummary: VaultPasswordHealthSummary;
  onOpenEntry: (entry: VaultEntry, mode?: 'view' | 'edit') => void;
  onFixEntryPassword: (entry: VaultEntry) => void;
  onAddTotpForEntry: (entry: VaultEntry) => void;
  onReviewHealthIssues: () => void;
}

const SCORE_SEGMENTS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;

function getGradeAccentClasses(grade: HealthScoreGrade): {
  badge: string;
  scoreText: string;
  barFill: string;
} {
  switch (grade) {
    case 'excellent':
      return {
        badge:
          'bg-emerald-500/12 dark:bg-emerald-400/15 text-emerald-800 dark:text-emerald-200',
        scoreText: 'text-emerald-700 dark:text-emerald-300',
        barFill: 'bg-emerald-600 dark:bg-emerald-400',
      };
    case 'good':
      return {
        badge: 'bg-teal-500/12 dark:bg-teal-400/15 text-teal-800 dark:text-teal-200',
        scoreText: 'text-teal-700 dark:text-teal-300',
        barFill: 'bg-teal-600 dark:bg-teal-400',
      };
    case 'fair':
      return {
        badge: 'bg-amber-500/12 dark:bg-amber-400/15 text-amber-900 dark:text-amber-200',
        scoreText: 'text-amber-700 dark:text-amber-300',
        barFill: 'bg-amber-500 dark:bg-amber-400',
      };
    case 'needsAttention':
      return {
        badge: 'bg-red-500/12 dark:bg-red-400/15 text-red-800 dark:text-red-200',
        scoreText: 'text-red-700 dark:text-red-400',
        barFill: 'bg-red-600 dark:bg-red-400',
      };
    default:
      return {
        badge: 'bg-slate-200/75 dark:bg-white/10 text-slate-700 dark:text-slate-300',
        scoreText: 'text-slate-700 dark:text-slate-300',
        barFill: 'bg-slate-400 dark:bg-slate-600',
      };
  }
}

function getSeverityClasses(severity: HealthFindingSeverity): string {
  switch (severity) {
    case 'high':
      return 'bg-red-500/12 dark:bg-red-400/15 text-red-800 dark:text-red-200';
    case 'medium':
      return 'bg-amber-500/12 dark:bg-amber-400/15 text-amber-900 dark:text-amber-200';
    default:
      return 'bg-sky-500/12 dark:bg-sky-400/15 text-sky-900 dark:text-sky-200';
  }
}

/**
 * Extracts strictly non-secret metadata subtitle for an entry card.
 * Never reads or returns password, PIN, secretValue, or recoveryCodes.
 */
function getSafeEntrySubtitle(entry: VaultEntry): string {
  const f = entry.fields;
  if (!f) return '';
  if (entry.categoryId === 'social') {
    const parts = [f.platform, f.username || f.registrationContact || f.email].filter(
      (v): v is string => Boolean(v && v.trim())
    );
    return parts.join(' · ');
  }
  if (entry.categoryId === 'email') {
    const parts = [f.provider, f.email].filter((v): v is string => Boolean(v && v.trim()));
    return parts.join(' · ');
  }
  if (entry.categoryId === 'bank') {
    const parts = [f.bankName, f.accountHolder].filter((v): v is string =>
      Boolean(v && v.trim())
    );
    return parts.join(' · ');
  }
  if (entry.categoryId === 'code') {
    return (f.codeLanguage ?? '').trim();
  }
  return '';
}

function getFindingIcon(category: HealthFindingCategory) {
  switch (category) {
    case 'weak':
      return ShieldAlert;
    case 'reused':
      return Copy;
    case 'old':
      return Clock;
    case 'missing2fa':
      return ShieldOff;
    case 'missingInfo':
      return FileWarning;
    case 'duplicate':
      return Layers;
  }
}

export const PasswordHealthPanel: React.FC<PasswordHealthPanelProps> = ({
  t,
  language,
  entries,
  customCategories = [],
  healthSummary,
  onOpenEntry,
  onFixEntryPassword,
  onAddTotpForEntry,
  onReviewHealthIssues,
}) => {
  const [activeTab, setActiveTab] = useState<HealthFilterTab>('all');

  const entriesById = useMemo(() => {
    const map = new Map<string, VaultEntry>();
    for (const entry of entries) {
      map.set(entry.id, entry);
    }
    return map;
  }, [entries]);

  const gradeAccent = getGradeAccentClasses(healthSummary.grade);
  const score = healthSummary.score;

  const filterTabs = useMemo(
    () =>
      [
        {
          id: 'all' as const,
          label: t.healthFilterAll,
          count: healthSummary.totalFindingsCount,
        },
        {
          id: 'weak' as const,
          label: t.healthFilterWeak,
          count: healthSummary.weakCount,
        },
        {
          id: 'reused' as const,
          label: t.healthFilterReused,
          count: healthSummary.reusedCount,
        },
        {
          id: 'old' as const,
          label: t.healthFilterOld,
          count: healthSummary.oldCount,
        },
        {
          id: 'missing2fa' as const,
          label: t.healthFilterMissing2fa,
          count: healthSummary.missing2faCount,
        },
        {
          id: 'missingInfo' as const,
          label: t.healthFilterMissingInfo,
          count: healthSummary.missingInfoCount,
        },
        {
          id: 'duplicate' as const,
          label: t.healthFilterDuplicate,
          count: healthSummary.duplicateCount,
        },
      ] as const,
    [t, healthSummary]
  );

  const visibleFindings = useMemo(() => {
    if (activeTab === 'all') return healthSummary.findings;
    return healthSummary.findings.filter((f) => f.category === activeTab);
  }, [activeTab, healthSummary.findings]);

  const findingsByEntryAndCategory = useMemo(() => {
    const map = new Map<string, HealthFinding>();
    for (const finding of healthSummary.findings) {
      map.set(`${finding.category}:${finding.entryId}`, finding);
    }
    return map;
  }, [healthSummary.findings]);

  const getSeverityLabel = (severity: HealthFindingSeverity): string => {
    if (severity === 'high') return t.healthSeverityHigh;
    if (severity === 'medium') return t.healthSeverityMedium;
    return t.healthSeverityLow;
  };

  const getFindingCopy = (
    finding: HealthFinding
  ): { title: string; description: string; fix: string; cta: string } => {
    switch (finding.category) {
      case 'weak':
        return {
          title: finding.isShort ? t.healthFindingShortTitle : t.healthFindingWeakTitle,
          description: t.healthFindingWeakDesc,
          fix: t.healthFindingWeakFix,
          cta: t.healthActionGeneratePassword,
        };
      case 'reused':
        return {
          title: t.healthFindingReusedTitle(finding.groupCount ?? 2),
          description: t.healthFindingReusedDesc(
            finding.groupNumber ?? 1,
            finding.groupCount ?? 2
          ),
          fix: t.healthFindingReusedFix,
          cta: t.healthActionGeneratePassword,
        };
      case 'old': {
        const days = finding.ageDays ?? 180;
        if (finding.ageEstimated) {
          return {
            title: t.healthFindingOldEstimatedTitle(days),
            description: t.healthFindingOldEstimatedDesc(days),
            fix: t.healthFindingOldFix,
            cta: t.healthActionUpdatePassword,
          };
        }
        return {
          title: t.healthFindingOldTitle(days),
          description:
            finding.passwordUpdatedAt !== undefined
              ? t.healthFindingOldTrackedDesc(
                  days,
                  formatTimestamp(finding.passwordUpdatedAt, language)
                )
              : t.healthFindingOldDesc(days),
          fix: t.healthFindingOldFix,
          cta: t.healthActionUpdatePassword,
        };
      }
      case 'missing2fa':
        return {
          title: t.healthFindingMissing2faTitle,
          description: t.healthFindingMissing2faDesc,
          fix: t.healthFindingMissing2faFix,
          cta: t.healthActionAdd2fa,
        };
      case 'missingInfo': {
        const missingLabels = (finding.missingFields ?? []).map((key) =>
          key === 'username' ? t.healthMissingFieldUsername : t.healthMissingFieldWebsite
        );
        return {
          title: t.healthFindingMissingInfoTitle,
          description: t.healthFindingMissingInfoDesc(
            missingLabels.join(', ') || t.healthMissingFieldUsername
          ),
          fix: t.healthFindingMissingInfoFix,
          cta: t.healthActionEditEntry,
        };
      }
      case 'duplicate':
        return {
          title: t.healthFindingDuplicateTitle(finding.groupCount ?? 2),
          description: t.healthFindingDuplicateDesc(
            finding.groupNumber ?? 1,
            finding.groupCount ?? 2
          ),
          fix: t.healthFindingDuplicateFix,
          cta: t.healthActionEditEntry,
        };
    }
  };

  const runFindingAction = (finding: HealthFinding, entry: VaultEntry) => {
    switch (finding.action) {
      case 'generate-password':
      case 'update-password':
        onFixEntryPassword(entry);
        return;
      case 'add-2fa':
        onAddTotpForEntry(entry);
        return;
      case 'edit-entry':
        onOpenEntry(entry, 'edit');
        return;
    }
  };

  const renderFindingCard = (finding: HealthFinding, compactGroupContext = false) => {
    const entry = entriesById.get(finding.entryId);
    if (!entry) return null;

    const customCat = resolveEntryCustomCategory(entry, customCategories);
    const catDef = CATEGORY_DEFINITIONS[entry.categoryId];
    const EntryIcon = customCat ? getCustomCategoryIcon(customCat.iconId) : catDef.icon;
    const entryIconBg = customCat
      ? getCustomCategoryTheme(customCat.colorId).iconBgClass
      : catDef.iconBgClass;
    const categoryLabel = customCat ? customCat.name : t.categories[entry.categoryId].name;
    const safeSubtitle = getSafeEntrySubtitle(entry);
    const copy = getFindingCopy(finding);
    const FindingIcon = getFindingIcon(finding.category);

    const ActionIcon =
      finding.action === 'generate-password' || finding.action === 'update-password'
        ? Sparkles
        : finding.action === 'add-2fa'
          ? KeyRound
          : Pencil;

    const primaryActionStyle =
      finding.severity === 'high'
        ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 shadow-xs'
        : 'border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-800/85 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';

    return (
      <article
        key={finding.id}
        data-health-finding={finding.category}
        className="border-t border-slate-200/75 dark:border-white/10 first:border-t-0 p-4 transition-colors hover:bg-slate-50/75 dark:hover:bg-white/[0.03]"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-2.5 sm:space-y-2">
            {/* Entry header (click opens Entry Detail) */}
            <div className="flex items-start gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => onOpenEntry(entry, 'view')}
                className="group flex min-h-[44px] min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 rounded-lg"
              >
                <span className={`msi-icon-tile mt-0.5 h-9 w-9 shrink-0 ${entryIconBg}`}>
                  <EntryIcon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="truncate text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50 group-hover:text-teal-700 dark:group-hover:text-teal-300">
                      {entry.title.trim() || t.untitledNote}
                    </span>
                    <span className="text-[13px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
                      · {categoryLabel}
                    </span>
                  </div>
                  {safeSubtitle && (
                    <p className="mt-0.5 truncate text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                      {safeSubtitle}
                    </p>
                  )}
                </div>
              </button>

              <span
                data-status-pill="true"
                className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 sm:px-2 py-1 text-[12.5px] sm:text-[11px] font-semibold ${getSeverityClasses(
                  finding.severity
                )}`}
              >
                <FindingIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{getSeverityLabel(finding.severity)}</span>
              </span>
            </div>

            {/* Bilingual explanation & suggested fix */}
            <div className="space-y-1.5 sm:space-y-1 pl-0 sm:pl-12">
              <p className="text-[14.5px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100">
                {copy.title}
                {!compactGroupContext &&
                  finding.groupNumber !== undefined &&
                  finding.groupCount !== undefined && (
                    <span className="ml-1.5 font-mono text-[12.5px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      #{finding.groupNumber}
                    </span>
                  )}
              </p>
              <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {copy.description}
              </p>
              <p className="text-[14px] sm:text-xs leading-relaxed text-teal-800 dark:text-teal-300">
                <span className="font-semibold">{t.healthSuggestedFixLabel}</span> {copy.fix}
              </p>
            </div>
          </div>

          {/* 1-tap Action Controls (>=44px touch targets) */}
          <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end shrink-0">
            <button
              type="button"
              onClick={() => runFindingAction(finding, entry)}
              className={`inline-flex min-h-[46px] sm:min-h-[44px] max-w-full items-center justify-center gap-1.5 rounded-xl px-4 sm:px-3.5 py-2 text-center text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${primaryActionStyle}`}
            >
              <ActionIcon className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.cta}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenEntry(entry, 'view')}
              className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center rounded-xl px-3.5 sm:px-3 py-2 text-[14px] sm:text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap"
            >
              {t.healthActionOpenDetail}
            </button>
          </div>
        </div>
      </article>
    );
  };

  const hasAnalyzableData =
    healthSummary.totalWithPasswords > 0 || healthSummary.totalFindingsCount > 0;

  return (
    <section
      aria-labelledby="password-health-heading"
      data-password-health-panel="true"
      className="msi-card p-4 sm:p-6 space-y-4 sm:space-y-5"
    >
      {/* Top Header + Score Summary */}
      <div className="flex flex-col gap-3.5 sm:gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <h2
              id="password-health-heading"
              className="text-[18.5px] font-bold text-slate-900 dark:text-slate-50 sm:text-lg"
            >
              {t.healthTitle}
            </h2>
            <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t.healthSubtitle}
            </p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] sm:text-[11px] font-medium text-teal-800 dark:text-teal-300">
              <span className="inline-flex items-center gap-1">
                <WifiOff className="h-3.5 w-3.5 sm:h-3 sm:w-3 shrink-0" aria-hidden="true" />
                <span>{t.healthOfflineOnlyBadge}</span>
              </span>
              <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                {t.healthSecretsHiddenNote}
              </span>
            </p>
          </div>
        </div>

        {/* Overall Score Card */}
        <div className="flex min-w-0 sm:min-w-[260px] flex-col gap-2 rounded-2xl border border-slate-200/75 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03] p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.healthScoreLabel}
            </span>
            <span
              data-status-pill="true"
              className={`rounded-lg px-2.5 sm:px-2 py-0.5 text-[12.5px] sm:text-[11px] font-semibold ${gradeAccent.badge}`}
            >
              {t.healthScoreGrades[healthSummary.grade]}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1 font-mono tabular-nums">
              <span className={`text-3xl sm:text-2xl font-bold ${gradeAccent.scoreText}`}>
                {score === null ? '—' : score}
              </span>
              {score !== null && (
                <span className="text-[14px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {t.healthScoreOutOf}
                </span>
              )}
            </div>
            <span className="text-[13.5px] sm:text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
              {t.healthFindingsCount(healthSummary.totalFindingsCount)}
            </span>
          </div>

          {/* 10-segment accessible score meter (no inline styles) */}
          <div
            role="progressbar"
            aria-label={t.healthScoreLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={score ?? 0}
            className="grid grid-cols-10 gap-1"
          >
            {SCORE_SEGMENTS.map((threshold) => {
              const filled = score !== null && score >= threshold - 5 && score > 0;
              return (
                <span
                  key={threshold}
                  aria-hidden="true"
                  className={`h-2 sm:h-1.5 rounded-full transition-colors ${
                    filled ? gradeAccent.barFill : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Summary Counts Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 border-t border-slate-200/75 dark:border-white/10 pt-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3 space-y-0.5">
          <p className="text-[13px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400">
            {t.healthProtectedLabel}
          </p>
          <p className="text-2xl sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatNumberForLanguage(healthSummary.totalWithPasswords, language)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3 space-y-0.5">
          <p className="text-[13px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400">
            {t.healthStrongLabel}
          </p>
          <p className="text-2xl sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
            {formatNumberForLanguage(healthSummary.strongCount, language)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3 space-y-0.5">
          <p className="text-[13px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400">
            {t.healthWeakLabel}
          </p>
          <p
            className={`text-2xl sm:text-xl font-bold font-mono tabular-nums ${
              healthSummary.weakCount > 0
                ? 'text-red-700 dark:text-red-400'
                : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            {formatNumberForLanguage(healthSummary.weakCount, language)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3 space-y-0.5">
          <p className="text-[13px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400">
            {t.healthReusedLabel}
          </p>
          <p
            className={`text-2xl sm:text-xl font-bold font-mono tabular-nums ${
              healthSummary.reusedCount > 0
                ? 'text-red-700 dark:text-red-400'
                : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            {formatNumberForLanguage(healthSummary.reusedCount, language)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3 space-y-0.5">
          <p className="text-[13px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400">
            {t.healthOldLabel}
          </p>
          <p
            className={`text-2xl sm:text-xl font-bold font-mono tabular-nums ${
              healthSummary.oldCount > 0
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            {formatNumberForLanguage(healthSummary.oldCount, language)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3 space-y-0.5">
          <p className="text-[13px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400">
            {t.healthMissing2faLabel}
          </p>
          <p
            className={`text-2xl sm:text-xl font-bold font-mono tabular-nums ${
              healthSummary.missing2faCount > 0
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            {formatNumberForLanguage(healthSummary.missing2faCount, language)}
          </p>
        </div>
      </div>

      {/* Body: Empty, All-Clear, or Interactive Filterable Findings */}
      {!hasAnalyzableData ? (
        <div className="rounded-2xl border border-slate-200/75 dark:border-white/10 bg-slate-50/65 dark:bg-white/[0.03] p-5 text-center">
          <p className="text-[14.5px] sm:text-xs text-slate-600 dark:text-slate-400">
            {t.healthNoPasswordsYet}
          </p>
        </div>
      ) : healthSummary.totalFindingsCount === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-emerald-300/60 dark:border-emerald-400/25 bg-emerald-50/65 dark:bg-emerald-500/10 px-4 sm:px-5 py-5 sm:py-6 text-center">
          <span className="msi-icon-tile h-11 w-11 bg-emerald-600/15 dark:bg-emerald-400/20 text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h3 className="text-[16px] sm:text-sm font-bold text-emerald-900 dark:text-emerald-200">
            {t.healthAllClearTitle}
          </h3>
          <p className="max-w-lg text-[14px] sm:text-xs leading-relaxed text-emerald-800/90 dark:text-emerald-300/90">
            {t.healthAllClearBody}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Category Filter Tabs + Vault Filter Shortcut */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label={t.healthTitle}
              className="flex flex-wrap items-center gap-2 sm:gap-1.5"
            >
              {filterTabs.map((tab, idx) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) =>
                      handleRovingKeyDown(e, idx, filterTabs.length, (nextIdx) =>
                        setActiveTab(filterTabs[nextIdx].id)
                      )
                    }
                    className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 sm:px-3 py-2 text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap ${
                      isSelected
                        ? 'border-teal-700 dark:border-teal-400 bg-teal-700 dark:bg-teal-500 text-white dark:text-slate-950 shadow-xs'
                        : 'border-slate-200/80 dark:border-white/12 bg-white dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[12.5px] sm:text-[11px] tabular-nums ${
                        isSelected
                          ? 'bg-white/20 dark:bg-slate-950/20 text-white dark:text-slate-950'
                          : 'bg-slate-200/75 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {formatNumberForLanguage(tab.count, language)}
                    </span>
                  </button>
                );
              })}
            </div>

            {healthSummary.issuesCount > 0 && (
              <button
                type="button"
                onClick={onReviewHealthIssues}
                className="inline-flex min-h-[46px] sm:min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-300/75 dark:border-amber-400/30 bg-amber-50/85 dark:bg-amber-500/15 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-amber-900 dark:text-amber-200 transition-colors hover:bg-amber-100 dark:hover:bg-amber-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap"
              >
                <SlidersHorizontal className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.healthOpenInVaultCta}</span>
              </button>
            )}
          </div>

          {/* Grouped View for Reused Passwords (opaque group numbers & counts only — ZERO secrets) */}
          {activeTab === 'reused' ? (
            healthSummary.reusedGroups.length === 0 ? (
              <div className="rounded-2xl border border-slate-200/75 dark:border-white/10 bg-slate-50/65 dark:bg-white/[0.03] p-5 text-center text-[14.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                {t.healthCategoryClearMessage}
              </div>
            ) : (
              <div className="space-y-4">
                {healthSummary.reusedGroups.map((group) => (
                  <div
                    key={group.groupId}
                    className="space-y-2"
                  >
                    <div className="flex items-center gap-2 px-1 text-[14.5px] sm:text-xs font-bold text-red-800 dark:text-red-300">
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t.healthReusedGroupTitle(group.groupNumber, group.count)}</span>
                    </div>
                    <div className="msi-list-group overflow-hidden border-red-200/80 dark:border-red-400/25">
                      {group.entryIds.map((entryId) => {
                        const finding = findingsByEntryAndCategory.get(`reused:${entryId}`);
                        return finding ? renderFindingCard(finding, true) : null;
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : activeTab === 'duplicate' ? (
            healthSummary.duplicateGroups.length === 0 ? (
              <div className="rounded-2xl border border-slate-200/75 dark:border-white/10 bg-slate-50/65 dark:bg-white/[0.03] p-5 text-center text-[14.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                {t.healthCategoryClearMessage}
              </div>
            ) : (
              <div className="space-y-4">
                {healthSummary.duplicateGroups.map((group) => (
                  <div
                    key={group.groupId}
                    className="space-y-2"
                  >
                    <div className="flex items-center gap-2 px-1 text-[14.5px] sm:text-xs font-bold text-sky-900 dark:text-sky-200">
                      <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t.healthDuplicateGroupTitle(group.groupNumber, group.count)}</span>
                    </div>
                    <div className="msi-list-group overflow-hidden border-sky-200/80 dark:border-sky-400/25">
                      {group.entryIds.map((entryId) => {
                        const finding = findingsByEntryAndCategory.get(`duplicate:${entryId}`);
                        return finding ? renderFindingCard(finding, true) : null;
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : visibleFindings.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/75 dark:border-white/10 bg-slate-50/65 dark:bg-white/[0.03] p-5 text-center text-[14.5px] sm:text-xs text-slate-600 dark:text-slate-400">
              {t.healthCategoryClearMessage}
            </div>
          ) : (
            <div className="msi-list-group overflow-hidden" data-health-findings-list="true">
              {visibleFindings.map((finding) => renderFindingCard(finding, false))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
