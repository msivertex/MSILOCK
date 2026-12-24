import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Database,
  HardDriveDownload,
  KeyRound,
  ShieldCheck,
  X,
} from 'lucide-react';
import { handleRovingKeyDown } from '../hooks/useDialogAccessibility';
import type { Translations } from '../i18n/translations';
import { getAuthFeatureVisibility, type AuthMode } from '../security/authMode';
import { BrandMark } from './BrandMark';

interface FirstRunOnboardingCardProps {
  t: Translations;
  onComplete: () => Promise<void> | void;
  onDismiss: () => Promise<void> | void;
  onGoToBackup: () => void;
  onGoToStorageHealth: () => void;
  authMode?: AuthMode;
}

export const FirstRunOnboardingCard: React.FC<FirstRunOnboardingCardProps> = ({
  t,
  onComplete,
  onDismiss,
  onGoToBackup,
  onGoToStorageHealth,
  authMode = 'offline',
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const visibility = getAuthFeatureVisibility(authMode);
  const isGoogleMode = authMode === 'google';

  const allSteps = [
    {
      key: 'offline' as const,
      visible: true,
      icon: ShieldCheck,
      title: isGoogleMode
        ? t.onboardingGoogleSteps.deviceLocal.title
        : t.onboardingSteps.offline.title,
      body: isGoogleMode
        ? t.onboardingGoogleSteps.deviceLocal.body
        : t.onboardingSteps.offline.body,
      actionLabel: null as string | null,
      onAction: null as (() => void) | null,
    },
    {
      key: 'masterPassword' as const,
      visible: visibility.showMasterPassword,
      icon: KeyRound,
      title: t.onboardingSteps.masterPassword.title,
      body: t.onboardingSteps.masterPassword.body,
      actionLabel: null as string | null,
      onAction: null as (() => void) | null,
    },
    {
      key: 'recoveryAndBackup' as const,
      visible: visibility.showRecovery || visibility.showExport,
      icon: HardDriveDownload,
      title: t.onboardingSteps.recoveryAndBackup.title,
      body: t.onboardingSteps.recoveryAndBackup.body,
      actionLabel: t.onboardingSteps.recoveryAndBackup.cta,
      onAction: onGoToBackup,
    },
    {
      key: 'browserData' as const,
      visible: true,
      icon: Database,
      title: isGoogleMode
        ? t.onboardingGoogleSteps.browserData.title
        : t.onboardingSteps.browserData.title,
      body: isGoogleMode
        ? t.onboardingGoogleSteps.browserData.body
        : t.onboardingSteps.browserData.body,
      actionLabel: t.onboardingSteps.browserData.cta,
      onAction: onGoToStorageHealth,
    },
  ];

  const steps = allSteps.filter((step) => step.visible);
  const totalSteps = steps.length;
  const safeIndex = Math.min(stepIndex, Math.max(0, totalSteps - 1));
  const activeStep = steps[safeIndex] ?? steps[0];
  const StepIcon = activeStep.icon;
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === totalSteps - 1;

  return (
    <section
      aria-labelledby="onboarding-guide-heading"
      data-onboarding-card="true"
      className="msi-card border-teal-500/25 dark:border-teal-400/25 p-4 sm:p-5 space-y-3.5 sm:space-y-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <BrandMark className="mt-0.5 h-9 w-9 shrink-0" />
          <div className="min-w-0 space-y-1">
            <p className="text-[13.5px] sm:text-xs font-semibold text-teal-700 dark:text-teal-300">
              {isGoogleMode ? t.onboardingBadgeGoogle : t.onboardingBadge} ·{' '}
              <span className="font-mono tabular-nums">
                {t.onboardingStepCounter(safeIndex + 1, totalSteps)}
              </span>
            </p>
            <h2
              id="onboarding-guide-heading"
              className="text-[17px] sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50"
            >
              {t.onboardingTitle}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onDismiss()}
          aria-label={t.onboardingSkipCta}
          className="inline-flex min-h-[46px] sm:min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[14px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap"
        >
          <span>{t.onboardingSkipCta}</span>
          <X className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Interactive Step Selector */}
      <div
        role="tablist"
        aria-label={t.onboardingTitle}
        className={`grid gap-1.5 sm:gap-2 ${totalSteps === 2 ? 'grid-cols-2' : 'grid-cols-4'}`}
      >
        {steps.map((step, idx) => {
          const isCurrent = idx === safeIndex;
          const isVisited = idx < safeIndex;
          return (
            <button
              key={step.key}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              tabIndex={isCurrent ? 0 : -1}
              aria-label={step.title}
              onClick={() => setStepIndex(idx)}
              onKeyDown={(e) => handleRovingKeyDown(e, idx, steps.length, (nextIdx) => setStepIndex(nextIdx))}
              className={`min-h-[46px] sm:min-h-[44px] flex flex-col justify-center rounded-xl px-2 sm:px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                isCurrent
                  ? 'bg-teal-500/12 dark:bg-teal-400/15 text-teal-900 dark:text-teal-200'
                  : 'hover:bg-slate-100/80 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span
                aria-hidden="true"
                className={`block h-1.5 w-full rounded-full transition-colors ${
                  isCurrent
                    ? 'bg-teal-600 dark:bg-teal-400'
                    : isVisited
                      ? 'bg-teal-500/45 dark:bg-teal-400/40'
                      : 'bg-slate-200 dark:bg-slate-700'
                }`}
              />
              <span className="mt-1.5 block font-mono text-[13px] sm:text-[11px] font-semibold tabular-nums">
                {t.onboardingStepShort(idx + 1, totalSteps)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Step Content */}
      <div className="border-t border-slate-200/75 dark:border-white/10 pt-3.5 sm:pt-4">
        <div className="flex items-start gap-3 sm:gap-3.5">
          <span className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
            <StepIcon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="text-[16px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
              {activeStep.title}
            </h3>
            <p className="text-[14.5px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {activeStep.body}
            </p>
            {activeStep.actionLabel && activeStep.onAction && (
              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={activeStep.onAction}
                  className="inline-flex min-h-[48px] sm:min-h-[44px] max-w-full items-center gap-1.5 rounded-xl border border-teal-500/30 bg-teal-500/10 px-3.5 py-2 text-left text-[14px] sm:text-xs font-semibold text-teal-800 dark:text-teal-200 transition-colors hover:bg-teal-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                >
                  <span>{activeStep.actionLabel}</span>
                  <ArrowRight className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="flex flex-col gap-2.5 sm:gap-3 border-t border-slate-200/75 dark:border-white/10 pt-3 sm:pt-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13.5px] sm:text-xs font-medium text-slate-600 dark:text-slate-400">
          {t.onboardingNeverBlocksNote}
        </p>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isFirst && (
            <button
              type="button"
              onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
              className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-800/80 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.onboardingPrevCta}</span>
            </button>
          )}

          {isLast ? (
            <button
              type="button"
              onClick={() => void onComplete()}
              className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-white dark:text-slate-950 shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap"
            >
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.onboardingFinishCta}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1))}
              className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-white dark:text-slate-950 shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap"
            >
              <span>{t.onboardingNextCta}</span>
              <ArrowRight className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
