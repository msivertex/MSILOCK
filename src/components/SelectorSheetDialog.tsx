import React, { useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';

interface SelectorSheetDialogProps {
  isOpen: boolean;
  title: string;
  titleId: string;
  closeLabel: string;
  sheetId: string;
  onClose: () => void;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  clearSearchLabel?: string;
  children: React.ReactNode;
}

/**
 * Reusable mobile-first bottom sheet / desktop centered dialog for dense option selectors.
 * Uses useDialogAccessibility for focus trap, Escape close, ref-counted scroll lock,
 * and automatic focus restoration to the triggering selector card.
 */
export const SelectorSheetDialog: React.FC<SelectorSheetDialogProps> = ({
  isOpen,
  title,
  titleId,
  closeLabel,
  sheetId,
  onClose,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  clearSearchLabel,
  children,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useDialogAccessibility({
    isOpen,
    containerRef: dialogRef,
    onClose,
    initialFocusRef: closeButtonRef,
  });

  if (!isOpen) return null;

  const showSearch = typeof onSearchChange === 'function' && typeof searchValue === 'string';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-selector-sheet={sheetId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-modal-shell="true"
        className="glass-modal flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-3xl sm:max-h-[82dvh] sm:max-w-md sm:rounded-2xl focus:outline-none"
      >
        {/* Mobile grab-handle affordance */}
        <div
          data-modal-grab-handle="true"
          className="flex justify-center pt-2.5 sm:hidden"
          aria-hidden="true"
        >
          <span className="h-1.5 w-10 rounded-full bg-slate-300/90 dark:bg-white/20" />
        </div>

        {/* Sheet Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 px-4 py-3 sm:px-5 sm:py-3.5">
          <h2
            id={titleId}
            className="min-w-0 truncate text-[18px] sm:text-base font-bold leading-snug text-slate-900 dark:text-slate-50"
          >
            {title}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            title={closeLabel}
            data-selector-sheet-close={sheetId}
            className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-100/60 dark:bg-white/5 sm:border-transparent sm:bg-transparent text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Optional lightweight list filter */}
        {showSearch && (
          <div className="shrink-0 border-b border-slate-200/60 dark:border-white/8 px-4 py-2.5 sm:px-5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                autoComplete="off"
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="min-h-[48px] sm:min-h-[44px] w-full rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/90 dark:bg-slate-950/60 pl-10 pr-11 py-2 text-base sm:text-sm font-medium text-slate-900 dark:text-slate-50 placeholder:font-normal placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              {searchValue.length > 0 && clearSearchLabel && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label={clearSearchLabel}
                  className="absolute right-0.5 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Scrollable option rows with safe-area bottom inset */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:px-5 sm:pt-3.5 sm:pb-5">
          {children}
        </div>
      </div>
    </div>
  );
};
