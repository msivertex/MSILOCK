import React, { useRef, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Translations } from '../i18n/translations';
import { BrandMark } from './BrandMark';

interface PWAInstallButtonProps {
  t: Translations;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ t, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogAccessibility({
    isOpen: showIOSGuide,
    containerRef: dialogRef,
    onClose: () => setShowIOSGuide(false),
  });

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/75 dark:bg-slate-800/75 px-3 py-1.5 text-[14px] sm:text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5' : 'w-full sm:w-auto'
        }`}
      >
        <Download className="h-4 w-4 text-teal-700 dark:text-teal-300 shrink-0" aria-hidden="true" />
        <span>{t.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/75 dark:bg-slate-800/75 px-3 py-1.5 text-[14px] sm:text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap shrink-0 ${
            compact ? 'px-2.5' : 'w-full sm:w-auto'
          }`}
        >
          <Share className="h-4 w-4 text-teal-700 dark:text-teal-300 shrink-0" aria-hidden="true" />
          <span>{t.installOnIOS}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 sm:p-4 backdrop-blur-sm sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div
              ref={dialogRef}
              tabIndex={-1}
              data-modal-shell="true"
              className="glass-modal flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl focus:outline-none"
            >
              {/* Mobile grab-handle affordance */}
              <div
                data-modal-grab-handle="true"
                className="flex shrink-0 justify-center pt-2.5 sm:hidden"
                aria-hidden="true"
              >
                <span className="h-1.5 w-10 rounded-full bg-slate-300/90 dark:bg-white/20" />
              </div>

              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 px-4 py-3 sm:px-5 sm:py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <BrandMark className="h-9 w-9 shrink-0" />
                  <h2
                    id="ios-install-title"
                    className="text-[19px] sm:text-base font-bold leading-snug text-slate-900 dark:text-slate-50"
                  >
                    {t.iosInstallTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t.close}
                  className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-100/60 dark:bg-white/5 sm:border-transparent sm:bg-transparent text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                <ol className="space-y-3 text-[15px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  <li>{t.iosInstallStep1}</li>
                  <li>{t.iosInstallStep2}</li>
                  <li>{t.iosInstallStep3}</li>
                </ol>
              </div>

              <div className="shrink-0 border-t border-slate-200/70 dark:border-white/10 bg-white/70 dark:bg-slate-950/40 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-5 sm:py-3.5">
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex min-h-[48px] sm:min-h-[44px] w-full items-center justify-center rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2.5 text-[15px] sm:text-sm font-semibold text-white dark:text-slate-950 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                >
                  {t.close}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
