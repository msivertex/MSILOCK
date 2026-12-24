import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatTimestamp, type Translations } from '../i18n/translations';
import {
  isChecklistItemVisibleInAuthMode,
  type AuthMode,
} from '../security/authMode';
import {
  formatRelativeBackupAge,
  type SecurityChecklistActionId,
  type SecurityChecklistItem,
  type SecurityChecklistSummary,
} from '../security/securityChecklist';
import type { AppLanguage, VaultMetadata } from '../types/vault';

interface SecurityChecklistCardProps {
  variant: 'home' | 'settings';
  t: Translations;
  language: AppLanguage;
  metadata: VaultMetadata;
  checklist: SecurityChecklistSummary;
  requestingPersist?: boolean;
  onAction: (action: SecurityChecklistActionId) => void;
  onDismissHome?: () => Promise<void> | void;
  onOpenOnboarding?: () => void;
  authMode?: AuthMode;
}

const PROGRESS_SEGMENTS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;

export const SecurityChecklistCard: React.FC<SecurityChecklistCardProps> = ({
  variant,
  t,
  language,
  metadata,
  checklist,
  requestingPersist = false,
  onAction,
  onDismissHome,
  onOpenOnboarding,
  authMode = 'offline',
}) => {
  const [showAllInHome, setShowAllInHome] = useState(false);
  const isGoogleMode = authMode === 'google';

  const relativeBackupAge = formatRelativeBackupAge(checklist.backupStatus, t);
  const formattedBackupDate = checklist.backupStatus.lastBackupAt
    ? formatTimestamp(checklist.backupStatus.lastBackupAt, language)
    : null;

  const getItemPresentation = (
    item: SecurityChecklistItem
  ): { title: string; description: string; cta: string; disabled?: boolean } => {
    switch (item.id) {
      case 'recoveryKey':
        return {
          title: t.checklistItems.recoveryKey.title,
          description: item.done
            ? t.checklistItems.recoveryKey.doneDesc
            : t.checklistItems.recoveryKey.pendingDesc,
          cta: t.checklistItems.recoveryKey.cta,
        };
      case 'encryptedBackup': {
        if (checklist.backupStatus.status === 'fresh' && formattedBackupDate) {
          return {
            title: t.checklistItems.encryptedBackup.title,
            description: t.checklistItems.encryptedBackup.freshDesc(
              formattedBackupDate,
              relativeBackupAge
            ),
            cta: t.checklistItems.encryptedBackup.cta,
          };
        }
        if (checklist.backupStatus.status === 'overdue' && formattedBackupDate) {
          return {
            title: t.checklistItems.encryptedBackup.title,
            description: `${formattedBackupDate} · ${t.checklistItems.encryptedBackup.overdueDesc(
              relativeBackupAge
            )}`,
            cta: t.checklistItems.encryptedBackup.cta,
          };
        }
        return {
          title: t.checklistItems.encryptedBackup.title,
          description: t.checklistItems.encryptedBackup.neverDesc,
          cta: t.checklistItems.encryptedBackup.cta,
        };
      }
      case 'persistentStorage':
        return {
          title: t.checklistItems.persistentStorage.title,
          description: item.done
            ? t.checklistItems.persistentStorage.doneDesc
            : item.state === 'unsupported'
              ? isGoogleMode
                ? t.checklistGooglePersistentUnsupportedDesc
                : t.checklistItems.persistentStorage.unsupportedDesc
              : t.checklistItems.persistentStorage.pendingDesc,
          cta: requestingPersist
            ? t.storageRequestingPersistCta
            : t.checklistItems.persistentStorage.cta,
          disabled: requestingPersist || item.state === 'unsupported',
        };
      case 'biometricUnlock':
        return {
          title: t.checklistItems.biometricUnlock.title,
          description: item.done
            ? t.checklistItems.biometricUnlock.doneDesc
            : t.checklistItems.biometricUnlock.pendingDesc,
          cta: t.checklistItems.biometricUnlock.cta,
        };
      case 'autoLock':
        return {
          title: t.checklistItems.autoLock.title,
          description: item.done
            ? t.checklistItems.autoLock.doneDesc(metadata.preferences.autoLockMinutes)
            : t.checklistItems.autoLock.pendingDesc,
          cta: t.checklistItems.autoLock.cta,
        };
      case 'lockOnHide':
        return {
          title: t.checklistItems.lockOnHide.title,
          description: metadata.preferences.lockOnHide
            ? t.checklistItems.lockOnHide.enabledDesc
            : item.done
              ? t.checklistItems.lockOnHide.reviewedOffDesc
              : t.checklistItems.lockOnHide.pendingDesc,
          cta: t.checklistItems.lockOnHide.cta,
        };
      case 'passwordHealth':
        return {
          title: t.checklistItems.passwordHealth.title,
          description:
            item.state === 'done'
              ? t.checklistItems.passwordHealth.doneDesc
              : item.state === 'attention' && (item.criticalHealthCount ?? 0) > 0
                ? t.checklistItems.passwordHealth.attentionDesc(item.criticalHealthCount ?? 0)
                : t.checklistItems.passwordHealth.emptyDesc,
          cta: t.checklistItems.passwordHealth.cta,
        };
      case 'firstEntryAnd2fa': {
        const hasEntries = Boolean(item.hasEntries);
        const hasTotp = Boolean(item.hasTotp);
        return {
          title: t.checklistItems.firstEntryAnd2fa.title,
          description:
            hasEntries && hasTotp
              ? isGoogleMode
                ? t.checklistGoogleFirstEntryDoneDesc
                : t.checklistItems.firstEntryAnd2fa.doneDesc
              : hasEntries
                ? isGoogleMode
                  ? t.checklistGoogleFirstEntryNeed2faDesc
                  : t.checklistItems.firstEntryAnd2fa.need2faDesc
                : hasTotp
                  ? t.checklistItems.firstEntryAnd2fa.needEntryDesc
                  : isGoogleMode
                    ? t.checklistGoogleFirstEntryNeedBothDesc
                    : t.checklistItems.firstEntryAnd2fa.needBothDesc,
          cta: hasEntries
            ? t.checklistItems.firstEntryAnd2fa.cta2fa
            : t.checklistItems.firstEntryAnd2fa.ctaEntry,
        };
      }
    }
  };

  const visibleItems = checklist.items.filter((item) =>
    isChecklistItemVisibleInAuthMode(item.id, authMode)
  );
  const visibleCoreItems = visibleItems.filter((item) => !item.optional);
  const visibleCompletedCoreCount = visibleCoreItems.filter((item) => item.done).length;
  const visibleTotalCoreCount = visibleCoreItems.length;
  const visibleProgressPercent =
    visibleTotalCoreCount > 0
      ? Math.round((visibleCompletedCoreCount / visibleTotalCoreCount) * 100)
      : 100;
  const visibleAllCoreDone =
    visibleTotalCoreCount === 0 || visibleCompletedCoreCount >= visibleTotalCoreCount;

  const pendingItems = visibleItems.filter((item) => !item.done);
  const displayedItems =
    variant === 'settings' || showAllInHome
      ? visibleItems
      : pendingItems.length > 0
        ? pendingItems
        : visibleItems;

  return (
    <section
      aria-labelledby={
        variant === 'settings' ? 'settings-checklist-heading' : 'home-checklist-heading'
      }
      data-security-checklist-card="true"
      className="msi-card p-4 sm:p-5 space-y-3.5 sm:space-y-4"
    >
      {/* Header & Progress */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id={
                  variant === 'settings' ? 'settings-checklist-heading' : 'home-checklist-heading'
                }
                className="text-[17px] sm:text-base font-bold text-slate-900 dark:text-slate-50"
              >
                {t.checklistTitle}
              </h2>
              <span
                data-status-pill="true"
                className="rounded-lg bg-teal-500/12 px-2 py-0.5 font-mono text-[13px] sm:text-xs font-semibold text-teal-800 dark:bg-teal-400/15 dark:text-teal-200 tabular-nums"
              >
                {t.checklistProgressLabel(visibleCompletedCoreCount, visibleTotalCoreCount)}
              </span>
            </div>
            <p className="text-[13.5px] sm:text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-400">
              {visibleAllCoreDone
                ? isGoogleMode
                  ? t.checklistAllCoreDoneGoogle
                  : t.checklistAllCoreDone
                : variant === 'settings'
                  ? isGoogleMode
                    ? t.checklistSettingsSubtitleGoogle
                    : t.checklistSettingsSubtitle
                  : `${isGoogleMode ? t.checklistHomeSubtitleGoogle : t.checklistHomeSubtitle} ${t.checklistAlwaysInSettingsHint}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {variant === 'settings' && onOpenOnboarding && (
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="inline-flex min-h-[48px] sm:min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white dark:bg-slate-800/85 px-3.5 py-2 text-center text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
            >
              <BookOpen className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.onboardingResumeCta}</span>
            </button>
          )}

          {variant === 'home' && pendingItems.length < visibleItems.length && (
            <button
              type="button"
              onClick={() => setShowAllInHome((prev) => !prev)}
              className="min-h-[48px] sm:min-h-[44px] rounded-xl px-3 py-2 text-[14px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap"
            >
              {showAllInHome
                ? t.checklistShowPendingCta
                : t.checklistShowAllCta(visibleItems.length)}
            </button>
          )}

          {variant === 'home' && onDismissHome && (
            <button
              type="button"
              onClick={() => void onDismissHome()}
              className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white dark:bg-slate-800/75 px-3 py-2 text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap"
            >
              <span>{t.checklistSnoozeCta}</span>
              <X className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Accessible 10-segment progress bar (no inline styles) */}
      <div
        role="progressbar"
        aria-label={t.checklistTitle}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={visibleProgressPercent}
        className="grid grid-cols-10 gap-1"
      >
        {PROGRESS_SEGMENTS.map((threshold) => {
          const filled =
            visibleProgressPercent > 0 && visibleProgressPercent >= threshold - 5;
          return (
            <span
              key={threshold}
              aria-hidden="true"
              className={`h-1.5 rounded-full transition-colors ${
                filled
                  ? visibleAllCoreDone
                    ? 'bg-emerald-600 dark:bg-emerald-400'
                    : 'bg-teal-600 dark:bg-teal-400'
                  : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          );
        })}
      </div>

      {/* Checklist Rows (hairline-divided list, no card-in-card nesting) */}
      <ul className="divide-y divide-slate-200/75 dark:divide-white/10 border-t border-slate-200/75 dark:border-white/10">
        {displayedItems.map((item) => {
          const copy = getItemPresentation(item);
          const StatusIcon = item.done
            ? CheckCircle2
            : item.state === 'overdue'
              ? Clock
              : item.state === 'attention'
                ? AlertTriangle
                : Circle;
          const iconClass = item.done
            ? 'text-emerald-600 dark:text-emerald-400'
            : item.state === 'overdue'
              ? 'text-red-600 dark:text-red-400'
              : item.state === 'attention'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-500 dark:text-slate-400';

          return (
            <li
              key={item.id}
              data-checklist-item={item.id}
              className="flex flex-col gap-2.5 py-3.5 first:pt-3.5 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <StatusIcon
                  className={`mt-0.5 h-5 w-5 shrink-0 ${iconClass}`}
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span
                      className={`text-[15px] sm:text-sm font-semibold ${
                        item.done
                          ? 'text-slate-800 dark:text-slate-200'
                          : 'text-slate-900 dark:text-slate-50'
                      }`}
                    >
                      {copy.title}
                    </span>
                    {item.optional && (
                      <span className="text-[13px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        · {t.checklistOptionalTag}
                      </span>
                    )}
                    {item.done && (
                      <span className="text-[13px] sm:text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        · {t.checklistDoneTag}
                      </span>
                    )}
                    {item.state === 'overdue' && (
                      <span className="text-[13px] sm:text-[11px] font-semibold text-red-700 dark:text-red-400">
                        · {t.lastBackupOverdueTag}
                      </span>
                    )}
                  </div>
                  <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400 break-words">
                    {copy.description}
                  </p>
                </div>
              </div>

              {(!item.done || item.id === 'encryptedBackup' || item.id === 'lockOnHide') && (
                <button
                  type="button"
                  disabled={copy.disabled}
                  onClick={() => onAction(item.action)}
                  className={`inline-flex min-h-[48px] sm:min-h-[44px] max-w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-center text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 disabled:opacity-50 ${
                    !item.done && (item.state === 'attention' || item.state === 'overdue')
                      ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 shadow-xs'
                      : 'border border-slate-200/80 dark:border-white/12 bg-white dark:bg-slate-800/85 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{copy.cta}</span>
                  <ArrowRight className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
