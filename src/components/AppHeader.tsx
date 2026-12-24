import React from 'react';
import { Lock, LogOut, Moon, Settings, Sun } from 'lucide-react';
import type { AppTheme } from '../hooks/useTheme';
import type { Translations } from '../i18n/translations';
import type { AuthMode, GoogleSessionProfile } from '../security/authMode';
import type { AppLanguage } from '../types/vault';
import { BrandMark } from './BrandMark';
import { LanguageMenu } from './LanguageMenu';

interface AppHeaderProps {
  t: Translations;
  language: AppLanguage;
  onSelectLanguage: (lang: AppLanguage) => void;
  theme: AppTheme;
  onToggleTheme: () => void;
  isSettingsActive: boolean;
  onNavigateHome: () => void;
  onOpenSettings: () => void;
  onLockNow: () => void;
  languageMenuDefaultOpen?: boolean;
  authMode?: AuthMode;
  googleProfile?: GoogleSessionProfile | null;
  onSignOutGoogle?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  t,
  language,
  onSelectLanguage,
  theme,
  onToggleTheme,
  isSettingsActive,
  onNavigateHome,
  onOpenSettings,
  onLockNow,
  languageMenuDefaultOpen = false,
  authMode = 'offline',
  googleProfile = null,
  onSignOutGoogle,
}) => {
  const isGoogleMode = authMode === 'google';
  const accountLabel = googleProfile?.displayName || googleProfile?.email || t.googleModeBadgeLabel;

  return (
    <header
      data-app-header="true"
      data-auth-mode={authMode}
      className="glass-bar app-top-header safe-top sticky top-0 z-30 w-full max-w-full border-b border-slate-200/70 dark:border-white/10"
    >
      <div className="flex min-h-[3.375rem] w-full max-w-full items-center justify-between gap-1.5 px-2.5 py-0.5 sm:min-h-[3.25rem] sm:gap-3 sm:px-6 sm:py-1">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 sm:gap-2 rounded-xl px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0"
          >
            <BrandMark className="h-7 w-7 shrink-0" />
            <span className="text-[15px] sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
              {t.appName}
            </span>
          </button>
          <span
            className="hidden text-slate-400 dark:text-slate-500 md:inline"
            aria-hidden="true"
          >
            /
          </span>
          <span className="hidden truncate text-xs font-semibold text-teal-900 dark:text-teal-300 md:inline">
            {isGoogleMode ? accountLabel : t.offlineLocalLabel}
          </span>
          {isGoogleMode && googleProfile?.photoURL && (
            <img
              src={googleProfile.photoURL}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="hidden h-6 w-6 rounded-full border border-slate-200/80 object-cover dark:border-white/15 md:inline-block shrink-0"
            />
          )}
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t.switchToLight : t.switchToDark}
            title={theme === 'dark' ? t.switchToLight : t.switchToDark}
            className="group hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 transition-colors group-hover:bg-white dark:group-hover:bg-slate-800">
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-slate-600" aria-hidden="true" />
              )}
            </span>
          </button>

          <LanguageMenu
            t={t}
            language={language}
            onSelectLanguage={onSelectLanguage}
            defaultOpen={languageMenuDefaultOpen}
          />

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.navSettings}
            aria-current={isSettingsActive ? 'page' : undefined}
            title={t.navSettings}
            className="group inline-flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0"
          >
            <span
              className={`inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border transition-colors ${
                isSettingsActive
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-teal-400/50 dark:bg-teal-500/20 dark:text-teal-200'
                  : 'border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 group-hover:bg-white dark:group-hover:bg-slate-800'
              }`}
            >
              <Settings className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
            </span>
          </button>

          {isGoogleMode ? (
            <button
              type="button"
              onClick={onSignOutGoogle ?? onLockNow}
              data-header-google-signout="true"
              className="group inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center rounded-xl pl-0.5 sm:pl-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0"
            >
              <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-800/85 px-2.5 sm:px-3 text-[13px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors group-hover:bg-white dark:group-hover:bg-slate-800 whitespace-nowrap">
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.googleSignOutCta}</span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onLockNow}
              data-header-lock-now="true"
              className="group inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center rounded-xl pl-0.5 sm:pl-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 shrink-0"
            >
              <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-300/80 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/14 px-2.5 sm:px-3 text-[13px] sm:text-xs font-semibold text-red-700 dark:text-red-300 transition-colors group-hover:bg-red-100 group-hover:border-red-400/80 dark:group-hover:bg-red-500/22 whitespace-nowrap">
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.lockNow}</span>
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
