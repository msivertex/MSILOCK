import React from 'react';
import { AlertCircle, Globe, HardDrive, Loader2 } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { AuthMode, GoogleAuthStatus } from '../security/authMode';

interface LoginChoiceBarProps {
  t: Translations;
  selectedChoice: AuthMode;
  googleAuthStatus: GoogleAuthStatus;
  googleBusy?: boolean;
  googleError?: string | null;
  onSelectOffline: () => void;
  onSelectGoogle: () => void;
}

export const LoginChoiceBar: React.FC<LoginChoiceBarProps> = ({
  t,
  selectedChoice,
  googleAuthStatus,
  googleBusy = false,
  googleError = null,
  onSelectOffline,
  onSelectGoogle,
}) => {
  return (
    <div className="space-y-3" data-login-choice="true" data-google-provider={googleAuthStatus.provider}>
      <div
        role="group"
        aria-label={t.loginChoiceSectionLabel}
        className="glass-inset grid grid-cols-1 gap-2 rounded-2xl p-1.5"
      >
        <button
          type="button"
          data-login-option="offline"
          aria-pressed={selectedChoice === 'offline'}
          disabled={googleBusy}
          onClick={onSelectOffline}
          className={`flex min-h-[48px] sm:min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-center text-[15px] sm:text-sm font-semibold leading-snug transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-60 ${
            selectedChoice === 'offline'
              ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-teal-200 dark:ring-teal-400/35'
              : 'text-slate-700 hover:bg-white/60 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
          }`}
        >
          <HardDrive className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
          <span className="whitespace-normal break-words">{t.continueOfflineCta}</span>
        </button>

        <button
          type="button"
          data-login-option="google"
          aria-pressed={selectedChoice === 'google'}
          disabled={googleBusy}
          onClick={onSelectGoogle}
          className={`flex min-h-[48px] sm:min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-center text-[15px] sm:text-sm font-semibold leading-snug transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-75 ${
            selectedChoice === 'google'
              ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-teal-200 dark:ring-teal-400/35'
              : 'text-slate-700 hover:bg-white/60 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
          }`}
        >
          {googleBusy ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-teal-700 dark:text-teal-300" aria-hidden="true" />
          ) : (
            <Globe className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
          )}
          <span className="whitespace-normal break-words">
            {googleBusy ? t.googleSigningInCta : t.continueWithGoogleCta}
          </span>
        </button>
      </div>

      {googleError && (
        <div
          role="alert"
          data-google-auth-error="true"
          className="flex items-start gap-2.5 rounded-xl border border-red-300/75 bg-red-50/90 p-3.5 text-left text-[14px] sm:text-xs leading-relaxed text-red-800 dark:border-red-400/30 dark:bg-red-500/15 dark:text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
          <span>{googleError}</span>
        </div>
      )}
    </div>
  );
};
