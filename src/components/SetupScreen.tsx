import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import {
  formatShortVersion,
  getAppInfoContent,
  type AppInfoTabId,
} from '../data/appInfo';
import type { AppTheme } from '../hooks/useTheme';
import type { Translations } from '../i18n/translations';
import {
  getGoogleAuthStatus,
  type AuthMode,
  type GoogleAuthStatus,
} from '../security/authMode';
import { evaluatePasswordStrength } from '../security/crypto';
import { isStorageQuotaError } from '../storage/vaultDb';
import type { AppLanguage } from '../types/vault';
import { AppInfoModal } from './AppInfoModal';
import { BrandMark } from './BrandMark';
import { LanguageMenu } from './LanguageMenu';
import { LoginChoiceBar } from './LoginChoiceBar';

interface SetupScreenProps {
  t: Translations;
  language: AppLanguage;
  theme: AppTheme;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  onSelectLanguage?: (lang: AppLanguage) => void;
  onCreateVault: (masterPassword: string) => Promise<void>;
  cryptoSupported: boolean;
  introEntering?: boolean;
  onContinueWithGoogle?: () => Promise<void> | void;
  googleAuthStatus?: GoogleAuthStatus;
  googleBusy?: boolean;
  googleError?: string | null;
  onClearGoogleError?: () => void;
  initialLoginChoice?: AuthMode;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  t,
  language,
  theme,
  onToggleTheme,
  onToggleLanguage,
  onSelectLanguage,
  onCreateVault,
  cryptoSupported,
  introEntering = false,
  onContinueWithGoogle,
  googleAuthStatus,
  googleBusy = false,
  googleError = null,
  onClearGoogleError,
  initialLoginChoice = 'offline',
}) => {
  const [loginChoice, setLoginChoice] = useState<AuthMode>(initialLoginChoice);
  const resolvedGoogleStatus = useMemo(
    () => googleAuthStatus ?? getGoogleAuthStatus(),
    [googleAuthStatus]
  );
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [infoModalTab, setInfoModalTab] = useState<AppInfoTabId | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const appInfo = useMemo(() => getAppInfoContent(language), [language]);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const barColors: Record<number, string> = {
    1: 'bg-red-500',
    2: 'bg-amber-500',
    3: 'bg-teal-500',
    4: 'bg-emerald-500',
  };

  const labelColors: Record<number, string> = {
    0: 'text-slate-500 dark:text-slate-400',
    1: 'text-red-700 dark:text-red-400',
    2: 'text-amber-700 dark:text-amber-400',
    3: 'text-teal-700 dark:text-teal-300',
    4: 'text-emerald-700 dark:text-emerald-300',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!cryptoSupported) {
      setError(t.errorCryptoUnavailable);
      return;
    }
    if (password.length < 8) {
      setError(t.errorPasswordTooShort);
      return;
    }
    if (password !== confirm) {
      setError(t.errorPasswordMismatch);
      return;
    }

    setSubmitting(true);
    try {
      await onCreateVault(password);
      setPassword('');
      setConfirm('');
    } catch (err) {
      setError(
        isStorageQuotaError(err) ? t.storageQuotaExceededGuidance : t.errorCryptoUnavailable
      );
    } finally {
      setSubmitting(false);
    }
  };

  const checklistItems = [
    { met: strength.checks.minLength, label: t.tipShortMinLength },
    { met: strength.checks.hasUpperAndLower, label: t.tipShortMixedCase },
    {
      met: strength.checks.hasNumber || strength.checks.hasSymbol,
      label: t.tipShortNumberOrSymbol,
    },
    { met: strength.checks.isLongPassphrase, label: t.tipShortPassphrase },
  ];

  return (
    <div className="liquid-canvas min-h-dvh w-full max-w-full overflow-x-clip text-slate-900 dark:text-slate-100 flex flex-col">
      <a href="#main-content" className="skip-link">
        {t.skipToMainContent}
      </a>
      <header className="glass-bar app-top-header safe-top sticky top-0 z-20 w-full border-b border-slate-200/70 dark:border-white/10">
        <div className="mx-auto flex min-h-[3.25rem] max-w-5xl items-center justify-between gap-2 px-3 py-1 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <BrandMark className="h-7 w-7 sm:h-8 sm:w-8 shrink-0" />
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0">
              {t.appName}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.switchToLight : t.switchToDark}
              title={theme === 'dark' ? t.switchToLight : t.switchToDark}
              className="group inline-flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0"
            >
              <span className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 transition-colors group-hover:bg-white dark:group-hover:bg-slate-800">
                {theme === 'dark' ? (
                  <Sun className="h-[18px] w-[18px] sm:h-4 sm:w-4 text-amber-300" aria-hidden="true" />
                ) : (
                  <Moon className="h-[18px] w-[18px] sm:h-4 sm:w-4 text-slate-600" aria-hidden="true" />
                )}
              </span>
            </button>
            <LanguageMenu
              t={t}
              language={language}
              onSelectLanguage={(nextLang) => {
                if (nextLang === language) return;
                if (onSelectLanguage) {
                  onSelectLanguage(nextLang);
                } else {
                  onToggleLanguage();
                }
              }}
            />
          </div>
        </div>
      </header>

      {/* 2. Centered narrow content column/card */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-3 py-4 sm:px-6 sm:py-12 focus:outline-none"
      >
        <div
          className={`w-full max-w-[440px] min-w-0 ${introEntering ? 'msi-entry-card-rise' : ''}`}
        >
          <section
            data-setup-card="true"
            className="msi-card rounded-[24px] sm:rounded-[26px] p-5 sm:p-8"
          >
            {/* 3, 4, 5. Small offline pill/badge, short heading, and one short supporting line */}
            <div className="text-center">
              <span
                data-status-pill="true"
                className="inline-flex items-center rounded-full bg-teal-500/12 dark:bg-teal-400/15 px-3 py-1 text-[13px] sm:text-xs font-semibold text-teal-800 dark:text-teal-200"
              >
                {t.setupOfflineBadge}
              </span>

              <h1 className="mt-3 sm:mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-[28px] [text-wrap:balance]">
                {t.setupTitle}
              </h1>

              <p className="mt-1.5 sm:mt-2 text-[15px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {t.setupShortSubtitle}
              </p>
            </div>

            <div className="mt-4 sm:mt-5">
              <LoginChoiceBar
                t={t}
                selectedChoice={loginChoice}
                googleAuthStatus={resolvedGoogleStatus}
                googleBusy={googleBusy}
                googleError={googleError}
                onSelectOffline={() => {
                  setLoginChoice('offline');
                  setError(null);
                  onClearGoogleError?.();
                }}
                onSelectGoogle={() => {
                  setError(null);
                  onClearGoogleError?.();
                  if (onContinueWithGoogle) {
                    void onContinueWithGoogle();
                  } else {
                    setLoginChoice('google');
                  }
                }}
              />
            </div>

            {loginChoice === 'offline' && (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4 sm:mt-6 sm:space-y-5" noValidate>
              {/* 6 & 7. Master Password field + compact strength bar + focus-only dynamic checklist */}
              <div
                onFocus={() => setPasswordFocused(true)}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setPasswordFocused(false);
                  }
                }}
              >
                <label
                  htmlFor="setup-master-password"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-100"
                >
                  {t.masterPasswordLabel}
                </label>

                <div className="relative mt-2">
                  <input
                    id="setup-master-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={t.masterPasswordPlaceholder}
                    disabled={submitting}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'setup-form-error' : undefined}
                    className="min-h-[50px] sm:min-h-[48px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/65 pl-4 pr-12 py-3 text-base text-slate-900 dark:text-slate-50 placeholder:text-slate-600 dark:placeholder:text-slate-300 transition-colors focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? t.hidePassword : t.showPassword}
                    className="absolute inset-y-0 right-0 flex min-w-[48px] sm:min-w-[44px] items-center justify-center rounded-r-xl text-slate-600 dark:text-slate-300 transition-colors hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Compact password-strength bar & label */}
                <div className="mt-2.5 space-y-1.5" aria-live="polite">
                  <div className="flex items-center justify-between text-[13.5px] sm:text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">{t.strengthLabel}</span>
                    <span className={`font-semibold ${labelColors[strength.score]}`}>
                      {t.strengthLevels[strength.level]}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5" role="presentation">
                    {[1, 2, 3, 4].map((segment) => (
                      <div
                        key={segment}
                        className={`h-1.5 rounded-full transition-colors duration-200 ${
                          strength.score >= segment
                            ? barColors[strength.score]
                            : 'bg-slate-200/90 dark:bg-slate-700/70'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Compact dynamic checklist shown only while focused/typing in Master Password */}
                {passwordFocused && (
                  <ul
                    className="mt-3 grid grid-cols-1 gap-x-3 gap-y-2 sm:gap-y-1.5 min-[360px]:grid-cols-2 text-[13.5px] sm:text-xs text-slate-700 dark:text-slate-300"
                    aria-label={t.strengthTipsTitle}
                  >
                    {checklistItems.map((tip) => (
                      <li key={tip.label} className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`flex h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 items-center justify-center rounded-full transition-colors ${
                            tip.met
                              ? 'bg-teal-600 dark:bg-teal-500 text-white dark:text-slate-950'
                              : 'border border-slate-400 dark:border-white/25 text-transparent'
                          }`}
                          aria-hidden="true"
                        >
                          <Check className="h-2.5 w-2.5 stroke-[2.75]" aria-hidden="true" />
                        </span>
                        <span
                          className={`truncate ${
                            tip.met
                              ? 'text-slate-900 dark:text-slate-100 font-semibold'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {tip.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* 8. Confirm Master Password field with show/hide button */}
              <div>
                <label
                  htmlFor="setup-confirm-password"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-100"
                >
                  {t.confirmPasswordLabel}
                </label>
                <div className="relative mt-2">
                  <input
                    id="setup-confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => {
                      setConfirm(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={t.confirmPasswordPlaceholder}
                    disabled={submitting}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'setup-form-error' : undefined}
                    className="min-h-[50px] sm:min-h-[48px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/65 pl-4 pr-12 py-3 text-base text-slate-900 dark:text-slate-50 placeholder:text-slate-600 dark:placeholder:text-slate-300 transition-colors focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={showConfirm ? t.hidePassword : t.showPassword}
                    className="absolute inset-y-0 right-0 flex min-w-[48px] sm:min-w-[44px] items-center justify-center rounded-r-xl text-slate-600 dark:text-slate-300 transition-colors hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600"
                  >
                    {showConfirm ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  id="setup-form-error"
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 text-sm text-red-800 dark:text-red-200"
                >
                  <AlertCircle
                    className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{error}</span>
                </div>
              )}

              {/* 9. Primary Create Encrypted Vault button */}
              <button
                type="submit"
                disabled={submitting || !cryptoSupported}
                className="flex min-h-[52px] sm:min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-5 py-3 text-center text-base sm:text-sm font-semibold text-white dark:text-slate-950 shadow-sm transition-all active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShieldCheck className="h-[18px] w-[18px] sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                <span>{submitting ? t.creatingVault : t.createVaultCta}</span>
              </button>
            </form>
            )}

            {/* 10. One short essential warning line under the button */}
            <p className="mt-3.5 text-center text-[13.5px] sm:text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-300">
              {t.setupNoCloudWarning}
            </p>
          </section>

          {/* 11. Collapsed-by-default Security details expandable section */}
          <div className="mt-3 sm:mt-4">
            <button
              type="button"
              onClick={() => setDetailsOpen((prev) => !prev)}
              aria-expanded={detailsOpen}
              aria-controls="setup-security-details"
              className="mx-auto flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors hover:bg-white/60 dark:hover:bg-white/5 hover:text-slate-950 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              <span>{t.setupSecurityDetailsToggle}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                  detailsOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {detailsOpen && (
              <section
                id="setup-security-details"
                className="msi-card mt-2 p-4 sm:p-5 text-left space-y-3.5 sm:space-y-4"
              >
                <div className="space-y-1">
                  <h2 className="text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t.setupDetailsEncryptionTitle}
                  </h2>
                  <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {t.setupSubtitle}
                  </p>
                </div>

                <div className="border-t border-slate-200/70 dark:border-white/10 pt-3 space-y-1">
                  <h2 className="text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t.setupDetailsRecoveryTitle}
                  </h2>
                  <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {t.setupStorageNote}
                  </p>
                </div>

                <div className="border-t border-slate-200/70 dark:border-white/10 pt-3 space-y-1">
                  <h2 className="text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t.setupDetailsCryptoTitle}
                  </h2>
                  <div className="space-y-0.5 font-mono text-[13px] sm:text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 tabular-nums break-words">
                    <p>{t.setupDetailsKdfLine}</p>
                    <p>{t.setupDetailsCipherLine}</p>
                  </div>
                </div>
              </section>
            )}
          </div>

          <nav
            aria-label={appInfo.modalTitle}
            className="mt-2.5 sm:mt-3 flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 text-[13.5px] sm:text-xs"
          >
            {(['privacy', 'terms', 'support', 'security'] as const).map((tabId) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setInfoModalTab(tabId)}
                className="inline-flex min-h-[44px] items-center rounded-lg px-2.5 py-2 font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-white/60 dark:hover:bg-white/5 hover:text-teal-800 dark:hover:text-teal-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
              >
                {appInfo.tabs[tabId]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setInfoModalTab('changelog')}
              className="inline-flex min-h-[44px] items-center rounded-lg px-2.5 py-2 font-mono font-semibold text-teal-800 dark:text-teal-300 transition-colors hover:bg-white/60 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
              aria-label={`${appInfo.tabs.changelog} (${formatShortVersion(language)})`}
            >
              {formatShortVersion(language)}
            </button>
          </nav>
        </div>
      </main>

      <AppInfoModal
        open={infoModalTab !== null}
        initialTab={infoModalTab ?? 'privacy'}
        language={language}
        onClose={() => setInfoModalTab(null)}
      />
    </div>
  );
};
