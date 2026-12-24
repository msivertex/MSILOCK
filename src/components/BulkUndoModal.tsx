import React, { useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Clock, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import type { Translations } from '../i18n/translations';
import type { BulkUndoInspection, BulkUndoRecord } from '../security/bulkUndo';

interface BulkUndoModalProps {
  t: Translations;
  record: BulkUndoRecord;
  inspection: BulkUndoInspection;
  onCancel: () => void;
  onConfirmUndo: (allowOverwriteLaterEdits: boolean) => Promise<{ ok: boolean; error?: string }>;
}

export const BulkUndoModal: React.FC<BulkUndoModalProps> = ({
  t,
  record,
  inspection,
  onCancel,
  onConfirmUndo,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [ackOverwrite, setAckOverwrite] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDialogAccessibility({
    isOpen: true,
    containerRef: dialogRef,
    onClose: onCancel,
    disableClose: submitting,
  });

  const isExpired = inspection.status === 'expired' || inspection.status === 'wrong_vault';
  const hasLaterEdits = !isExpired && inspection.hasLaterEdits;

  const effectLines: string[] = [];
  if (inspection.plannedEffect.entriesToRemove > 0) {
    effectLines.push(t.bulkUndoEffectEntriesRemove(inspection.plannedEffect.entriesToRemove));
  }
  if (inspection.plannedEffect.entriesToRestore > 0) {
    effectLines.push(t.bulkUndoEffectEntriesRestore(inspection.plannedEffect.entriesToRestore));
  }
  if (inspection.plannedEffect.totpToRemove > 0) {
    effectLines.push(t.bulkUndoEffectTotpRemove(inspection.plannedEffect.totpToRemove));
  }
  if (inspection.plannedEffect.totpToRestore > 0) {
    effectLines.push(t.bulkUndoEffectTotpRestore(inspection.plannedEffect.totpToRestore));
  }
  if (inspection.plannedEffect.customCategoriesToRemove > 0) {
    effectLines.push(
      t.bulkUndoEffectCategoriesRemove(inspection.plannedEffect.customCategoriesToRemove)
    );
  }
  if (inspection.plannedEffect.customCategoriesToRestore > 0) {
    effectLines.push(
      t.bulkUndoEffectCategoriesRestore(inspection.plannedEffect.customCategoriesToRestore)
    );
  }
  if (inspection.plannedEffect.customCategoriesKeptBecauseInUse > 0) {
    effectLines.push(
      t.bulkUndoEffectCategoriesKeptInUse(
        inspection.plannedEffect.customCategoriesKeptBecauseInUse
      )
    );
  }

  const conflictLines: string[] = [];
  if (inspection.conflicts.editedEntries > 0) {
    conflictLines.push(t.bulkUndoConflictEditedEntries(inspection.conflicts.editedEntries));
  }
  if (inspection.conflicts.deletedEntries > 0) {
    conflictLines.push(t.bulkUndoConflictDeletedEntries(inspection.conflicts.deletedEntries));
  }
  if (inspection.conflicts.editedTotp > 0) {
    conflictLines.push(t.bulkUndoConflictEditedTotp(inspection.conflicts.editedTotp));
  }
  if (inspection.conflicts.deletedTotp > 0) {
    conflictLines.push(t.bulkUndoConflictDeletedTotp(inspection.conflicts.deletedTotp));
  }
  if (inspection.conflicts.editedCustomCategories > 0) {
    conflictLines.push(
      t.bulkUndoConflictEditedCategories(inspection.conflicts.editedCustomCategories)
    );
  }
  if (inspection.conflicts.deletedCustomCategories > 0) {
    conflictLines.push(
      t.bulkUndoConflictDeletedCategories(inspection.conflicts.deletedCustomCategories)
    );
  }
  if (inspection.conflicts.inUseAddedCustomCategories > 0) {
    conflictLines.push(
      t.bulkUndoConflictInUseCategories(inspection.conflicts.inUseAddedCustomCategories)
    );
  }

  const remainingMinutes = Math.ceil(inspection.remainingMs / 60_000);
  const expiryText =
    inspection.remainingMs < 60_000
      ? t.bulkUndoExpiryUnderOneMinute
      : t.bulkUndoExpiryMinutes(remainingMinutes);

  const canConfirm = !isExpired && !submitting && (!hasLaterEdits || ackOverwrite);

  const handleConfirmClick = async () => {
    if (!canConfirm) return;
    setError(null);
    setSubmitting(true);
    try {
      const result = await onConfirmUndo(hasLaterEdits && ackOverwrite);
      if (!result.ok) {
        setError(result.error || t.bulkUndoFailedError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 p-0 sm:p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-undo-modal-title"
        tabIndex={-1}
        data-modal-shell="true"
        className="glass-modal flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200/80 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 shadow-2xl focus:outline-none"
      >
        {/* Mobile grab-handle affordance */}
        <div
          data-modal-grab-handle="true"
          className="flex shrink-0 justify-center pt-2.5 sm:hidden"
          aria-hidden="true"
        >
          <span className="h-1.5 w-10 rounded-full bg-slate-300/90 dark:bg-white/20" />
        </div>

        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200/75 dark:border-white/10 px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className={`mt-0.5 flex h-10 w-10 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl ${
                hasLaterEdits
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                  : 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300'
              }`}
              aria-hidden="true"
            >
              {hasLaterEdits ? (
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="bulk-undo-modal-title"
                className="text-[18.5px] sm:text-base font-bold leading-snug text-slate-900 dark:text-white"
              >
                {record.kind === 'ai_import'
                  ? t.bulkUndoModalTitleAi
                  : record.kind === 'csv_import'
                    ? t.bulkUndoModalTitleCsv
                    : t.bulkUndoModalTitleBackupMerge}
              </h2>
              <p className="mt-1 text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {t.bulkUndoModalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label={t.close}
            className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-100/60 dark:bg-white/5 sm:border-transparent sm:bg-transparent text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-3.5 sm:space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {isExpired ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50/90 p-3.5 text-[14px] sm:text-xs text-amber-950 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-100"
            >
              <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.bulkUndoExpiredNotice}</span>
            </div>
          ) : (
            <>
              {/* Planned Undo Effects (Counts Only — Zero Secrets) */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-white/10 dark:bg-slate-800/60">
                <p className="text-[13.5px] sm:text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                  {t.bulkUndoEffectHeading}
                </p>
                <ul className="mt-2 space-y-1.5 text-[14px] sm:text-xs text-slate-800 dark:text-slate-100">
                  {effectLines.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <span className="mt-2 sm:mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600 dark:bg-teal-400" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 flex items-start gap-1.5 border-t border-slate-200/70 pt-2.5 text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:border-white/10 dark:text-slate-300">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{t.bulkUndoUnrelatedSafeNote}</span>
                </p>
              </div>

              {/* Later-Edit Conflict Guard */}
              {hasLaterEdits && (
                <div
                  role="alert"
                  className="space-y-3 rounded-2xl border border-amber-300/90 bg-amber-50/95 p-3.5 sm:p-4 dark:border-amber-400/40 dark:bg-amber-500/15"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle
                      className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-1">
                      <p className="text-[14.5px] sm:text-xs font-bold text-amber-950 dark:text-amber-100">
                        {t.bulkUndoLaterEditsTitle}
                      </p>
                      <p className="text-[14px] sm:text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                        {t.bulkUndoLaterEditsBody}
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-1.5 pl-7 text-[14px] sm:text-xs font-medium text-amber-950 dark:text-amber-100">
                    {conflictLines.map((line) => (
                      <li key={line} className="list-disc">
                        {line}
                      </li>
                    ))}
                  </ul>

                  <label className="flex min-h-[48px] sm:min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-amber-300/80 bg-white/85 px-3.5 py-2.5 text-[14px] sm:text-xs font-semibold text-amber-950 dark:border-amber-400/35 dark:bg-slate-950/60 dark:text-amber-100">
                    <input
                      type="checkbox"
                      checked={ackOverwrite}
                      disabled={submitting}
                      onChange={(e) => setAckOverwrite(e.target.checked)}
                      className="h-5 w-5 sm:h-4 sm:w-4 shrink-0 rounded border-amber-500 accent-amber-700 dark:accent-amber-400"
                    />
                    <span>{t.bulkUndoOverwriteAcknowledgeLabel}</span>
                  </label>
                </div>
              )}

              <p className="flex items-center gap-1.5 text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                <Clock className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                <span>{expiryText}</span>
              </p>
            </>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-300/80 bg-red-50/90 p-3 text-[13.5px] sm:text-xs font-medium text-red-800 dark:border-red-400/35 dark:bg-red-500/15 dark:text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200/75 dark:border-white/10 bg-white/70 dark:bg-slate-950/40 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-5 sm:py-3.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300/80 bg-white/85 px-4 py-2 text-[15px] sm:text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-white/15 dark:bg-slate-800/85 dark:text-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            {t.cancel}
          </button>
          {!isExpired && (
            <button
              type="button"
              onClick={() => void handleConfirmClick()}
              disabled={!canConfirm}
              className={`inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[15px] sm:text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                hasLaterEdits
                  ? 'bg-amber-700 text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400'
                  : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
              }`}
            >
              <RotateCcw className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {submitting
                  ? t.bulkUndoUndoingCta
                  : hasLaterEdits
                    ? t.bulkUndoConfirmOverwriteCta
                    : t.bulkUndoConfirmCta}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
