import React, { useEffect, useId, useRef, useState } from 'react';
import { HardDrive, LogOut } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { GoogleSessionProfile } from '../security/authMode';

interface GoogleAccountMenuProps {
  t: Translations;
  googleProfile: GoogleSessionProfile | null;
  onSignOutGoogle: () => void;
  onSwitchToOffline?: () => void;
  defaultOpen?: boolean;
}

export function getGoogleProfileInitials(
  displayName?: string | null,
  email?: string | null
): string {
  const cleanedName = (displayName ?? '').trim();
  if (cleanedName) {
    const parts = cleanedName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
    }
    return cleanedName.slice(0, 2).toUpperCase();
  }
  const cleanedEmail = (email ?? '').trim();
  if (cleanedEmail) {
    const localPart = cleanedEmail.split('@')[0] || cleanedEmail;
    return localPart.slice(0, 2).toUpperCase();
  }
  return 'G';
}

export const GoogleAccountMenu: React.FC<GoogleAccountMenuProps> = ({
  t,
  googleProfile,
  onSignOutGoogle,
  onSwitchToOffline,
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [imageError, setImageError] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pendingFocusIndexRef = useRef<number | null>(null);

  const photoUrl = (googleProfile?.photoURL ?? '').trim();
  const showPhoto = Boolean(photoUrl) && !imageError;
  const accountName =
    (googleProfile?.displayName ?? '').trim() ||
    (googleProfile?.email ?? '').trim() ||
    t.googleAccountSectionTitle;
  const accountEmail = (googleProfile?.email ?? '').trim() || null;
  const initials = getGoogleProfileInitials(googleProfile?.displayName, googleProfile?.email);

  useEffect(() => {
    setImageError(false);
  }, [photoUrl]);

  useEffect(() => {
    if (!open) return;

    const targetIndex = pendingFocusIndexRef.current !== null ? pendingFocusIndexRef.current : 0;
    pendingFocusIndexRef.current = null;

    const rafId = window.requestAnimationFrame(() => {
      itemRefs.current[targetIndex]?.focus();
    });

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleGlobalKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [open]);

  const menuActions: {
    id: 'switch-offline' | 'logout';
    label: string;
    icon: React.FC<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
    danger?: boolean;
    dataAttr: 'data-google-menu-switch-offline' | 'data-google-menu-logout';
    onClick: () => void;
  }[] = [
    {
      id: 'switch-offline',
      label: t.googleSwitchOfflineCta,
      icon: HardDrive,
      dataAttr: 'data-google-menu-switch-offline',
      onClick: () => {
        setOpen(false);
        (onSwitchToOffline ?? onSignOutGoogle)();
      },
    },
    {
      id: 'logout',
      label: t.googleLogOutCta,
      icon: LogOut,
      danger: true,
      dataAttr: 'data-google-menu-logout',
      onClick: () => {
        setOpen(false);
        onSignOutGoogle();
      },
    },
  ];

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      pendingFocusIndexRef.current = 0;
      setOpen(true);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      pendingFocusIndexRef.current = menuActions.length - 1;
      setOpen(true);
    }
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const count = menuActions.length;
    const activeEl = document.activeElement;
    const currentIndex = itemRefs.current.findIndex((el) => el === activeEl);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = currentIndex >= 0 ? (currentIndex + 1) % count : 0;
      itemRefs.current[next]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = currentIndex >= 0 ? (currentIndex - 1 + count) % count : count - 1;
      itemRefs.current[prev]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      itemRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      itemRefs.current[count - 1]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        aria-label={t.googleProfileMenuTriggerAria(accountName)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={accountName}
        data-google-account-menu-trigger="true"
        className="group inline-flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0"
      >
        <span
          className={`inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center overflow-hidden rounded-full border-2 transition-all ${
            open
              ? 'border-teal-600 ring-2 ring-teal-500/25 dark:border-teal-400 dark:ring-teal-400/25'
              : 'border-slate-300/90 group-hover:border-teal-600/70 dark:border-white/20 dark:group-hover:border-teal-400/70'
          } bg-teal-600/12 text-teal-900 dark:bg-teal-400/18 dark:text-teal-200`}
        >
          {showPhoto ? (
            <img
              src={photoUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              data-google-avatar-img="true"
              className="h-full w-full object-cover"
            />
          ) : (
            <span
              data-google-avatar-fallback="true"
              aria-hidden="true"
              className="text-[13.5px] sm:text-xs font-bold tracking-tight select-none"
            >
              {initials}
            </span>
          )}
        </span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={t.googleProfileMenuLabel}
          data-google-account-menu="true"
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 top-full z-50 mt-2 w-[264px] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200/90 dark:border-white/12 bg-white/98 dark:bg-slate-900/98 p-2 shadow-xl shadow-slate-900/12 dark:shadow-black/45 backdrop-blur-md space-y-1.5"
        >
          {/* Signed-in Google Profile Summary */}
          <div className="flex items-center gap-2.5 rounded-xl bg-slate-50/90 dark:bg-white/[0.04] px-2.5 py-2.5 min-w-0">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200/80 dark:border-white/15 bg-teal-600/12 text-teal-900 dark:bg-teal-400/18 dark:text-teal-200">
              {showPhoto ? (
                <img
                  src={photoUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span aria-hidden="true" className="text-[13.5px] font-bold tracking-tight">
                  {initials}
                </span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p
                data-google-menu-name="true"
                className="truncate text-[14.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50"
              >
                {accountName}
              </p>
              {accountEmail && (
                <p
                  data-google-menu-email="true"
                  className="truncate text-[13px] sm:text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  {accountEmail}
                </p>
              )}
              <p className="mt-0.5 truncate text-[13px] sm:text-xs font-semibold text-teal-700 dark:text-teal-300">
                {t.googleDeviceLocalBadge}
              </p>
            </div>
          </div>

          <div
            role="separator"
            className="border-t border-slate-200/80 dark:border-white/10"
          />

          <div className="space-y-0.5">
            {menuActions.map((action, idx) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  role="menuitem"
                  data-menu-row="true"
                  {...{ [action.dataAttr]: 'true' }}
                  onClick={action.onClick}
                  className={`flex min-h-[48px] sm:min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[15px] sm:text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600 ${
                    action.danger
                      ? 'text-red-700 hover:bg-red-50/90 dark:text-red-300 dark:hover:bg-red-500/15'
                      : 'text-slate-800 hover:bg-slate-100/90 dark:text-slate-100 dark:hover:bg-white/8'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{action.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
