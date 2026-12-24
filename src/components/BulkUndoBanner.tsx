import React from 'react';
import { Clock, RotateCcw, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { BulkUndoRecord } from '../security/bulkUndo';

interface BulkUndoBannerProps {
  t: Translations;
  record: BulkUndoRecord;
  remainingMs: number;
  onRequestUndo: () => void;
  onDismiss: () => void;
}

export const BulkUndoBanner: React.FC<BulkUndoBannerProps> = ({
  t,
  record,
  remainingMs,
  onRequestUndo,
  onDismiss,
}) => {
  const summaryParts: string[] = [];
  if (record.summary.addedEntries > 0) {
    summaryParts.push(t.bulkUndoSummaryEntriesAdded(record.summary.addedEntries));
  }
  if (record.summary.updatedEntries > 0) {
    summaryParts.push(t.bulkUndoSummaryEntriesChanged(record.summary.updatedEntries));
  }
  if (record.summary.addedTotp > 0) {
    summaryParts.push(t.bulkUndoSummaryTotpAdded(record.summary.addedTotp));
  }
  if (record.summary.updatedTotp > 0) {
    summaryParts.push(t.bulkUndoSummaryTotpChanged(record.summary.updatedTotp));
  }
  if (record.summary.addedCustomCategories > 0) {
    summaryParts.push(t.bulkUndoSummaryCategoriesAdded(record.summary.addedCustomCategories));
  }
  if (record.summary.updatedCustomCategories > 0) {
    summaryParts.push(t.bulkUndoSummaryCategoriesChanged(record.summary.updatedCustomCategories));
  }

  const remainingMinutes = Math.ceil(remainingMs / 60_000);
  const expiryText =
    remainingMs < 60_000
      ? t.bulkUndoExpiryUnderOneMinute
      : t.bulkUndoExpiryMinutes(remainingMinutes);

  return (
    <div
      role="region"
      aria-label={t.bulkUndoBannerRegionLabel}
      className="mb-3.5 sm:mb-4 flex flex-col gap-3 rounded-2xl border border-teal-300/80 bg-teal-50/95 p-3.5 sm:p-4 shadow-xs dark:border-teal-400/35 dark:bg-teal-500/15 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <RotateCcw
          className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300"
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-1">
          <p className="text-[15.5px] sm:text-sm font-bold leading-snug text-teal-950 dark:text-teal-100">
            {record.kind === 'ai_import'
              ? t.bulkUndoAiTitle
              : record.kind === 'csv_import'
                ? t.bulkUndoCsvTitle
                : t.bulkUndoBackupMergeTitle}
          </p>
          {summaryParts.length > 0 && (
            <p className="text-[13.5px] sm:text-xs font-medium leading-relaxed text-teal-900 dark:text-teal-200">
              {summaryParts.join(' · ')}
            </p>
          )}
          <p className="flex items-center gap-1.5 text-[13.5px] sm:text-xs text-teal-800 dark:text-teal-300/90">
            <Clock className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            <span>{expiryText}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onRequestUndo}
          className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 whitespace-nowrap"
        >
          <RotateCcw className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
          <span>{t.bulkUndoCta}</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t.bulkUndoDismissAria}
          className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-xl text-teal-800 transition-colors hover:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-400/15"
        >
          <X className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
