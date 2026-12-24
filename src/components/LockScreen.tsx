import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  Moon,
  Shield,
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
import { getRemainingCooldownSeconds } from '../security/cooldown';
import { evaluatePasswordStrength } from '../security/crypto';
import { formatRecoveryKey, isValidRecoveryKeyFormat } from '../security/recoveryKey';
import type { AppLanguage } from '../types/vault';
import { AppInfoModal } from './AppInfoModal';
import { BrandMark } from './BrandMark';
import { LanguageMenu } from './LanguageMenu';
import { LoginChoiceBar } from './LoginChoiceBar';
import { PWAInstallButton } from './PWAInstallButton';

interface LockScreenProps {
  t: Translations;
  language: AppLanguage;
  theme: AppTheme;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  onSelectLanguage?: (lang: AppLanguage) => void;
  onUnlock: (masterPassword: string) => Promise<{ ok: boolean; error?: string }>;
  onBiometricUnlock?: () => Promise<{ ok: boolean; error?: string }>;
  biometricAvailable: boolean;
  biometricConfigured: boolean;
  onRecoverWithKey: (
    recoveryKey: string,
    newMasterPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  recoveryKeyConfigured: boolean;
  failedAttempts: number;
  lockedUntil: number | null;
  lockReason: 'manual' | 'inactivity' | 'hidden' | null;
  introEntering?: boolean;
  suppressAutoFocus?: boolean;
  initialViewMode?: 'password' | 'recovery';
  onContinueWithGoogle?: () => Promise<void> | void;
  googleAuthStatus?: GoogleAuthStatus;
  googleBusy?: boolean;
  googleError?: string | null;
  onClearGoogleError?: () => void;
  initialLoginChoice?: AuthMode;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  t,
  language,
  theme,
  onToggleTheme,
  onToggleLanguage,
  onSelectLanguage,
  onUnlock,
  onBiometricUnlock,
  biometricAvailable,
  biometricConfigured,
  onRecoverWithKey,
  recoveryKeyConfigured,
  failedAttempts,
  lockedUntil,
  lockReason,
  introEntering = false,
  suppressAutoFocus = false,
  initialViewMode = 'password',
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
  const [viewMode, setViewMode] = useState<'password' | 'recovery'>(initialViewMode);
  const [infoModalTab, setInfoModalTab] = useState<AppInfoTabId | null>(null);
  const appInfo = useMemo(() => getAppInfoContent(language), [language]);

  // Password unlock state
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Recovery key unlock & master password reset state
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [recovering, setRecovering] = useState(false);

  const [cooldownSeconds, setCooldownSeconds] = useState(() =>
    getRemainingCooldownSeconds(lockedUntil)
  );

  useEffect(() => {
    const update = () => {
      setCooldownSeconds(getRemainingCooldownSeconds(lockedUntil));
    };
    update();
    if (!lockedUntil || lockedUntil <= Date.now()) return;

    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [lockedUntil]);

  const isCoolingDown = cooldownSeconds > 0;
  const newStrength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);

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

  const lockReasonText =
    lockReason === 'inactivity'
      ? t.lockReasonInactivity
      : lockReason === 'hidden'
        ? t.lockReasonHidden
        : lockReason === 'manual'
          ? t.lockReasonManual
          : null;

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCoolingDown || unlocking) return;
    setError(null);

    if (!password) {
      setError(t.wrongPasswordError);
      return;
    }

    setUnlocking(true);
    try {
      const result = await onUnlock(password);
      if (result.ok) {
        setPassword('');
      } else {
        setPassword('');
        setError(result.error ?? t.wrongPasswordError);
      }
    } finally {
      setUnlocking(false);
    }
  };

  const handleBiometricClick = async () => {
    if (!onBiometricUnlock || biometricBusy || isCoolingDown) return;
    setError(null);
    setBiometricBusy(true);
    try {
      const result = await onBiometricUnlock();
      if (!result.ok && result.error) {
        setError(result.error);
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCoolingDown || recovering) return;
    setError(null);

    if (!isValidRecoveryKeyFormat(recoveryKeyInput)) {
      setError(t.recoveryInvalidFormatError);
      return;
    }
    if (newPassword.length < 8) {
      setError(t.errorPasswordTooShort);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError(t.errorPasswordMismatch);
      return;
    }

    setRecovering(true);
    try {
      const result = await onRecoverWithKey(recoveryKeyInput, newPassword);
      if (result.ok) {
        setRecoveryKeyInput('');
        setNewPassword('');
        setConfirmNewPassword('');
        setShowNewPassword(false);
      } else {
        setRecoveryKeyInput('');
        setNewPassword('');
        setConfirmNewPassword('');
        setShowNewPassword(false);
        setError(result.error ?? t.recoveryUnlockFailedError);
      }
    } finally {
      setRecovering(false);
    }
  };

  const switchMode = (next: 'password' | 'recovery') => {
    setError(null);
    setPassword('');
    setRecoveryKeyInput('');
    setNewPassword('');
    setConfirmNewPassword('');
    setViewMode(next);
  };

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
            <PWAInstallButton t={t} compact />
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

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-3 py-4 sm:px-6 sm:py-8 focus:outline-none"
      >
        <div
          data-lock-card="true"
          data-lock-mode={viewMode}
          className={`msi-card rounded-[24px] sm:rounded-[26px] p-5 sm:p-8 ${
            introEntering ? 'msi-entry-card-rise' : ''
          }`}
        >
          {viewMode === 'password' ? (
            <>
              <div className="flex flex-col items-start gap-3">
                <span className="msi-icon-tile h-12 w-12 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                  <LockKeyhole className="h-6 w-6" aria-hidden="true" />
                </span>

                <div className="space-y-1">
                  <p className="text-[13px] sm:text-xs font-semibold text-teal-800 dark:text-teal-300">
                    {t.offlineLocalLabel}
                  </p>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                    {t.lockTitle}
                  </h1>
                  <p className="text-[15px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {t.lockSubtitle}
                  </p>
                </div>
              </div>

              <div className="mt-4">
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
              <>
              {lockReasonText && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03] px-3.5 py-2.5 text-[14px] sm:text-xs text-slate-700 dark:text-slate-300">
                  <Shield
                    className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300"
                    aria-hidden="true"
                  />
                  <span>{lockReasonText}</span>
                </div>
              )}

              <form onSubmit={handlePasswordSubmit} className="mt-4 sm:mt-6 space-y-3.5 sm:space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="unlock-master-password"
                    className="block text-[15px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    {t.masterPasswordLabel}
                  </label>
                  <div className="relative mt-1.5 sm:mt-2">
                    <input
                      id="unlock-master-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      autoFocus={!suppressAutoFocus}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder={t.enterMasterPasswordPlaceholder}
                      disabled={unlocking || isCoolingDown}
                      aria-invalid={Boolean(error && !isCoolingDown)}
                      aria-describedby={
                        error && !isCoolingDown ? 'lock-password-error' : undefined
                      }
                      className="min-h-[50px] sm:min-h-[48px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/65 pl-4 pr-12 py-3 text-base text-slate-900 dark:text-slate-50 placeholder:text-slate-600 dark:placeholder:text-slate-300 transition-colors focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? t.hidePassword : t.showPassword}
                      className="absolute inset-y-0 right-0 flex min-w-[48px] sm:min-w-[44px] items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-5 w-5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {isCoolingDown && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-start gap-2.5 rounded-xl border border-amber-300/70 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-500/15 p-3.5 text-[15px] sm:text-sm text-amber-950 dark:text-amber-200"
                  >
                    <Clock
                      className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-0.5">
                      <p className="font-semibold">{t.cooldownActiveTitle}</p>
                      <p className="font-mono tabular-nums text-[13.5px] sm:text-xs text-amber-800 dark:text-amber-300">
                        {t.cooldownWaitMessage(cooldownSeconds)}
                      </p>
                    </div>
                  </div>
                )}

                {error && !isCoolingDown && (
                  <div
                    id="lock-password-error"
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 text-[15px] sm:text-sm text-red-800 dark:text-red-200"
                  >
                    <AlertCircle
                      className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-0.5">
                      <p>{error}</p>
                      {failedAttempts > 0 && (
                        <p className="text-[13.5px] sm:text-xs text-red-700 dark:text-red-300 font-mono tabular-nums">
                          {t.failedAttemptsNote(failedAttempts)}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={unlocking || biometricBusy || isCoolingDown}
                  className="flex min-h-[52px] sm:min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-5 py-3 text-center text-base sm:text-sm font-semibold text-white dark:text-slate-950 shadow-sm transition-all active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>
                    {unlocking
                      ? t.unlocking
                      : isCoolingDown
                        ? t.cooldownWaitMessage(cooldownSeconds)
                        : t.unlockVault}
                  </span>
                </button>
              </form>

              {biometricConfigured && (
                <div className="mt-2.5 sm:mt-3 space-y-2">
                  {biometricAvailable ? (
                    <button
                      type="button"
                      disabled={biometricBusy || unlocking || isCoolingDown}
                      onClick={() => void handleBiometricClick()}
                      className="flex min-h-[48px] sm:min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-teal-500/40 bg-teal-500/12 px-4 py-2.5 text-[15px] sm:text-sm font-semibold text-teal-800 dark:text-teal-200 transition-colors hover:bg-teal-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Fingerprint className="h-[18px] w-[18px] sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                      <span>{biometricBusy ? t.biometricUnlocking : t.biometricUnlockCta}</span>
                    </button>
                  ) : (
                    <p className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-white/50 dark:bg-white/5 px-3 py-2 text-[13px] sm:text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                      {t.biometricSessionExpiredNote}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-2.5 sm:mt-3">
                <button
                  type="button"
                  onClick={() => switchMode('recovery')}
                  className="flex min-h-[48px] sm:min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-[14.5px] sm:text-xs font-semibold text-teal-800 dark:text-teal-300 transition-colors hover:bg-teal-500/10"
                >
                  <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.useRecoveryKeyLink}</span>
                </button>
              </div>
              </>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => switchMode('password')}
                className="-ml-2 mb-3 inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.backToPasswordUnlock}</span>
              </button>

              <div className="flex flex-col items-start gap-3">
                <span className="msi-icon-tile h-12 w-12 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                  <KeyRound className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="text-[13.5px] sm:text-xs font-semibold text-teal-800 dark:text-teal-300">
                    {t.offlineLocalLabel}
                  </p>
                  <h1 className="text-[22px] sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                    {t.recoveryUnlockTitle}
                  </h1>
                  <p className="text-[15px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {t.recoveryUnlockSubtitle}
                  </p>
                </div>
              </div>

              {!recoveryKeyConfigured ? (
                <div className="mt-4 sm:mt-5 rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03] p-4 text-[15px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {t.recoveryNotConfiguredNote}
                </div>
              ) : (
                <form onSubmit={handleRecoverySubmit} className="mt-4 sm:mt-5 space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="recovery-key-input"
                      className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {t.recoveryKeyInputLabel}
                    </label>
                    <input
                      id="recovery-key-input"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={recoveryKeyInput}
                      onChange={(e) => {
                        setRecoveryKeyInput(formatRecoveryKey(e.target.value));
                        if (error) setError(null);
                      }}
                      placeholder={t.recoveryKeyInputPlaceholder}
                      disabled={recovering || isCoolingDown}
                      aria-invalid={Boolean(error && !isCoolingDown)}
                      aria-describedby={
                        error && !isCoolingDown ? 'lock-recovery-error' : undefined
                      }
                      className="mt-1.5 min-h-[50px] sm:min-h-[48px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-950/65 px-3.5 py-3 font-mono text-base sm:text-sm tracking-wider text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="recovery-new-password"
                      className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {t.newMasterPasswordLabel}
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="recovery-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder={t.masterPasswordPlaceholder}
                        disabled={recovering || isCoolingDown}
                        aria-invalid={Boolean(error && !isCoolingDown)}
                        aria-describedby={
                          error && !isCoolingDown ? 'lock-recovery-error' : undefined
                        }
                        className="min-h-[50px] sm:min-h-[48px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-950/65 pl-3.5 pr-12 py-3 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? t.hidePassword : t.showPassword}
                        className="absolute inset-y-0 right-0 flex min-w-[48px] sm:min-w-[44px] items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                      >
                        {showNewPassword ? (
                          <EyeOff className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {newPassword && (
                      <div className="mt-2 space-y-1.5" aria-live="polite">
                        <div className="flex items-center justify-between text-[13.5px] sm:text-xs">
                          <span className="text-slate-500 dark:text-slate-400">
                            {t.strengthLabel}
                          </span>
                          <span className={`font-semibold ${labelColors[newStrength.score]}`}>
                            {t.strengthLevels[newStrength.level]}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5" role="presentation">
                          {[1, 2, 3, 4].map((seg) => (
                            <div
                              key={seg}
                              className={`h-1.5 rounded-full transition-colors ${
                                newStrength.score >= seg
                                  ? barColors[newStrength.score]
                                  : 'bg-slate-200 dark:bg-slate-700/70'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="recovery-confirm-password"
                      className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {t.confirmNewMasterPasswordLabel}
                    </label>
                    <input
                      id="recovery-confirm-password"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => {
                        setConfirmNewPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder={t.confirmPasswordPlaceholder}
                      disabled={recovering || isCoolingDown}
                      aria-invalid={Boolean(error && !isCoolingDown)}
                      aria-describedby={
                        error && !isCoolingDown ? 'lock-recovery-error' : undefined
                      }
                      className="mt-1.5 min-h-[50px] sm:min-h-[48px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-950/65 px-3.5 py-3 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60"
                    />
                  </div>

                  {isCoolingDown && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex items-start gap-2.5 rounded-xl border border-amber-300/70 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-500/15 p-3.5 text-[15px] sm:text-sm text-amber-950 dark:text-amber-200"
                    >
                      <Clock
                        className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-0.5">
                        <p className="font-semibold">{t.cooldownActiveTitle}</p>
                        <p className="font-mono tabular-nums text-[13.5px] sm:text-xs text-amber-800 dark:text-amber-300">
                          {t.cooldownWaitMessage(cooldownSeconds)}
                        </p>
                      </div>
                    </div>
                  )}

                  {error && !isCoolingDown && (
                    <div
                      id="lock-recovery-error"
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 text-[15px] sm:text-sm text-red-800 dark:text-red-200"
                    >
                      <AlertCircle
                        className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={recovering || isCoolingDown}
                    className="flex min-h-[52px] sm:min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 dark:bg-teal-500 px-5 py-3 text-center text-base sm:text-sm font-semibold text-white dark:text-slate-950 shadow-sm transition-colors hover:bg-teal-800 dark:hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <KeyRound className="h-[18px] w-[18px] sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {recovering
                        ? t.recoveringVault
                        : isCoolingDown
                          ? t.cooldownWaitMessage(cooldownSeconds)
                          : t.recoveryUnlockCta}
                    </span>
                  </button>
                </form>
              )}
            </>
          )}

          <p className="mt-4 sm:mt-6 border-t border-slate-200/70 dark:border-white/10 pt-3.5 sm:pt-4 text-[13.5px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {t.lockStorageNote}
          </p>
        </div>

        <nav
          aria-label={appInfo.modalTitle}
          className="mt-2.5 sm:mt-4 flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 text-[13.5px] sm:text-xs"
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
