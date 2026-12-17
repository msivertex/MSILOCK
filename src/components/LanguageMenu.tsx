import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Globe } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { AppLanguage } from '../types/vault';

export const LANGUAGE_MENU_OPTIONS: readonly { code: AppLanguage; label: string }[] = [
  { code: 'bn', label: 'বাংলা' },
  { code: 'en', label: 'English' },
];

interface LanguageMenuProps {
  t: Translations;
  language: AppLanguage;
  onSelectLanguage: (lang: AppLanguage) => void;
  defaultOpen?: boolean;
}

export const LanguageMenu: React.FC<LanguageMenuProps> = ({
  t,
  language,
  onSelectLanguage,
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pendingFocusIndexRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;

    const targetIndex =
      pendingFocusIndexRef.current !== null
        ? pendingFocusIndexRef.current
        : Math.max(
            0,
            LANGUAGE_MENU_OPTIONS.findIndex((opt) => opt.code === language)
          );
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
  }, [open, language]);

  const handleTriggerClick = () => {
    setOpen((prev) => !prev);
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      pendingFocusIndexRef.current = 0;
      setOpen(true);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      pendingFocusIndexRef.current = LANGUAGE_MENU_OPTIONS.length - 1;
      setOpen(true);
    }
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const count = LANGUAGE_MENU_OPTIONS.length;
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

  const handleSelect = (code: AppLanguage) => {
    setOpen(false);
    if (code !== language) {
      onSelectLanguage(code);
    }
    triggerRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleTriggerClick}
        onKeyDown={handleTriggerKeyDown}
        aria-label={t.languageMenuTriggerAria}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={t.languageMenuTriggerAria}
        data-language-menu-trigger="true"
        className="group inline-flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0"
      >
        <span
          className={`inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border transition-colors ${
            open
              ? 'border-slate-900 bg-slate-900 text-white dark:border-teal-400/50 dark:bg-teal-500/20 dark:text-teal-200'
              : 'border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 group-hover:bg-white dark:group-hover:bg-slate-800'
          }`}
        >
          <Globe className="h-[18px] w-[18px] sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
        </span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={t.languageMenuLabel}
          data-language-menu="true"
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 top-full z-50 mt-2 min-w-[168px] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200/90 dark:border-white/12 bg-white/98 dark:bg-slate-900/98 p-1.5 shadow-xl shadow-slate-900/12 dark:shadow-black/45 backdrop-blur-md space-y-0.5"
        >
          {LANGUAGE_MENU_OPTIONS.map((option, idx) => {
            const isCurrent = language === option.code;
            return (
              <button
                key={option.code}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={isCurrent}
                data-menu-row="true"
                onClick={() => handleSelect(option.code)}
                className={`flex min-h-[48px] sm:min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 sm:px-3 sm:py-2 text-left text-[15px] sm:text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600 whitespace-nowrap ${
                  isCurrent
                    ? 'bg-teal-50/95 font-semibold text-teal-900 dark:bg-teal-500/20 dark:text-teal-200'
                    : 'font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100/90 dark:hover:bg-white/8'
                }`}
              >
                <span>{option.label}</span>
                {isCurrent ? (
                  <Check
                    className="h-4 w-4 shrink-0 stroke-[2.5] text-teal-600 dark:text-teal-300"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
