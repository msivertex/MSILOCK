import React from 'react';
import { AlertCircle, AlertTriangle, Check } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'warning';

interface ToastBannerProps {
  message: string;
  tone?: ToastTone;
}

/**
 * Consistent minimal feedback toast for MSI LOCK.
 * Positioned safely above mobile bottom navigation + device safe-area inset.
 * Keeps `role="status"` + `aria-live="polite"` + `aria-atomic="true"` for assistive tech.
 */
export const ToastBanner: React.FC<ToastBannerProps> = ({ message, tone = 'success' }) => {
  const accentClasses =
    tone === 'error'
      ? 'border-red-400/35 bg-slate-900/95 dark:bg-slate-800/95'
      : tone === 'warning'
        ? 'border-amber-400/35 bg-slate-900/95 dark:bg-slate-800/95'
        : 'border-white/15 bg-slate-900/94 dark:bg-slate-800/95';

  const iconWrapClasses =
    tone === 'error'
      ? 'bg-red-500/20 text-red-300'
      : tone === 'warning'
        ? 'bg-amber-500/20 text-amber-300'
        : 'bg-teal-500/20 text-teal-300';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-app-toast="true"
      data-toast-tone={tone}
      className={`fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] left-1/2 z-[60] flex max-w-[calc(100vw-1.5rem)] sm:max-w-md -translate-x-1/2 items-center gap-2.5 rounded-2xl border px-3.5 py-3 sm:px-4 sm:py-2.5 text-[14.5px] sm:text-[13px] font-semibold text-white shadow-xl backdrop-blur-xl lg:bottom-6 ${accentClasses}`}
    >
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${iconWrapClasses}`}
        aria-hidden="true"
      >
        {tone === 'error' ? (
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : tone === 'warning' ? (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Check className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 line-clamp-2 leading-snug">{message}</span>
    </div>
  );
};
