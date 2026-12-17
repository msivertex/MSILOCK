import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_DEFINITIONS, CATEGORY_VISUAL_THEMES } from '../data/categories';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import { formatTimestamp, type Translations } from '../i18n/translations';
import { getTrashRemainingDays } from '../security/trash';
import type { AppLanguage, TrashItem } from '../types/vault';

interface TrashViewProps {
  t: Translations;
  language: AppLanguage;
  items: TrashItem[];
  initialConfirmEmpty?: boolean;
  onRestore: (trashId: string) => Promise<void>;
  onPermanentDelete: (trashId: string) => Promise<void>;
  onEmptyTrash: () => Promise<void>;
  onBackToSettings?: () => void;
}

type TrashFilter = 'all' | 'entry' | 'totp';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function localizeCount(value: number, language: AppLanguage): string {
  const raw = String(value);
  if (language !== 'bn') return raw;
  return raw.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export const TrashView: React.FC<TrashViewProps> = ({
  t,
  language,
  items,
  initialConfirmEmpty = false,
  onRestore,
  onPermanentDelete,
  onEmptyTrash,
  onBackToSettings,
}) => {
  const [filter, setFilter] = useState<TrashFilter>('all');
  const [confirmEmpty, setConfirmEmpty] = useState(initialConfirmEmpty);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [emptying, setEmptying] = useState(false);

  const confirmDialogRef = useRef<HTMLDivElement | null>(null);

  const confirmDeleteItem = useMemo(
    () => (confirmDeleteId ? items.find((item) => item.id === confirmDeleteId) ?? null : null),
    [items, confirmDeleteId]
  );
  const activeModalKind: 'empty' | 'delete' | null =
    confirmEmpty && items.length > 0
      ? 'empty'
      : confirmDeleteItem
        ? 'delete'
        : null;

  const closeActiveConfirm = () => {
    if (emptying || busyId !== null) return;
    setConfirmEmpty(false);
    setConfirmDeleteId(null);
  };

  useDialogAccessibility({
    isOpen: activeModalKind !== null,
    containerRef: confirmDialogRef,
    onClose: closeActiveConfirm,
    disableClose: emptying || busyId !== null,
  });

  const counts = useMemo(() => {
    let entries = 0;
    let totp = 0;
    for (const item of items) {
      if (item.itemType === 'totp') totp += 1;
      else entries += 1;
    }
    return { all: items.length, entries, totp };
  }, [items]);

  const filteredItems = useMemo(() => {
    const sorted = [...items].sort((a, b) => b.deletedAt - a.deletedAt);
    if (filter === 'all') return sorted;
    return sorted.filter((item) => item.itemType === filter);
  }, [items, filter]);

  const handleRestore = async (id: string) => {
    setBusyId(id);
    try {
      await onRestore(id);
      if (confirmDeleteId === id) setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onPermanentDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleEmptyTrash = async () => {
    setEmptying(true);
    try {
      await onEmptyTrash();
      setConfirmEmpty(false);
      setConfirmDeleteId(null);
    } finally {
      setEmptying(false);
    }
  };

  const confirmDeleteTitle = confirmDeleteItem
    ? confirmDeleteItem.itemType === 'entry' && confirmDeleteItem.entry
      ? confirmDeleteItem.entry.title.trim() || t.untitledNote
      : confirmDeleteItem.totp?.issuer || t.navTotp
    : '';

  return (
    <>
      <div className="w-full max-w-full min-w-0 space-y-4 sm:space-y-5">
        {onBackToSettings && (
          <div>
            <button
              type="button"
              onClick={onBackToSettings}
              data-trash-back-to-settings="true"
              className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-800/80 px-3.5 sm:px-3 py-2 text-[14.5px] sm:text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.trashBackToSettings}</span>
            </button>
          </div>
        )}

        {/* Calm Page Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight">
                {t.trashViewTitle}
              </h1>
              <span className="font-mono text-[13.5px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                {t.trashItemsCount(items.length)}
              </span>
            </div>
            <p className="mt-0.5 text-[14.5px] sm:text-sm text-slate-600 dark:text-slate-400">
              {t.trashViewSubtitle}
            </p>
          </div>

          {items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteId(null);
                setConfirmEmpty(true);
              }}
              className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl border border-red-300/75 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 px-4 py-2 text-[14.5px] sm:text-sm font-semibold text-red-700 dark:text-red-300 transition-colors hover:bg-red-100 dark:hover:bg-red-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.trashEmptyCta}</span>
            </button>
          )}
        </div>

        {/* Filter Bar when items exist */}
        {items.length > 0 && (counts.entries > 0 || counts.totp > 0) && (
          <div className="glass-inset inline-flex max-w-full overflow-x-auto no-scrollbar rounded-xl p-1">
            {(
              [
                { id: 'all', label: t.filterAll, count: counts.all },
                { id: 'entry', label: t.navNotes, count: counts.entries },
                { id: 'totp', label: t.navTotp, count: counts.totp },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(tab.id)}
                  className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-teal-700 text-white dark:bg-teal-500/25 dark:text-teal-200'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[13px] sm:text-[11px] font-semibold tabular-nums ${
                      active ? 'text-teal-100 dark:text-teal-200' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {localizeCount(tab.count, language)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Minimal Empty State */}
        {items.length === 0 ? (
          <div
            data-trash-empty-state="true"
            className="msi-card rounded-2xl px-4 py-10 sm:px-6 sm:py-12 text-center"
          >
            <div className="msi-icon-tile mx-auto h-12 w-12 rounded-2xl bg-slate-200/75 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3.5 text-[17px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
              {t.trashEmptyTitle}
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-[14.5px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {t.trashEmptyBody}
            </p>
          </div>
        ) : (
          /* Minimal Serial Trash Rows */
          <div
            data-trash-list="true"
            className="msi-list-group overflow-hidden divide-y divide-slate-200/70 dark:divide-white/8 rounded-2xl"
          >
            {filteredItems.map((item) => {
              const daysLeft = getTrashRemainingDays(item.deletedAt);
              const isExpiringSoon = daysLeft <= 5;
              const isBusy = busyId === item.id;

              const isEntry = item.itemType === 'entry' && item.entry;
              const catDef = isEntry ? CATEGORY_DEFINITIONS[item.entry!.categoryId] : null;
              const visualTheme = isEntry ? CATEGORY_VISUAL_THEMES[item.entry!.categoryId] : null;
              const CatIcon = catDef?.icon ?? ShieldCheck;
              const title = isEntry
                ? item.entry!.title.trim() || t.untitledNote
                : item.totp?.issuer || t.navTotp;
              const subtitle = isEntry
                ? item.entry!.fields.email ||
                  item.entry!.fields.username ||
                  item.entry!.fields.bankName ||
                  item.entry!.content.slice(0, 80) ||
                  t.emptyNotePreview
                : item.totp?.accountLabel ||
                  `${item.totp?.digits ?? 6}-digit · ${item.totp?.period ?? 30}s`;
              const categoryName = isEntry
                ? t.categories[item.entry!.categoryId].name
                : t.navTotp;

              return (
                <article
                  key={item.id}
                  data-trash-row={item.id}
                  className="flex flex-col gap-3 px-3.5 py-3.5 sm:px-4 sm:py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={`msi-icon-tile mt-0.5 h-10 w-10 shrink-0 ${
                        visualTheme
                          ? visualTheme.circleIconClass
                          : 'bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300'
                      }`}
                      aria-hidden="true"
                    >
                      <CatIcon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {title}
                      </h3>
                      <p className="mt-0.5 truncate text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                        {subtitle}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] sm:text-xs text-slate-600 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {categoryName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {t.trashDeletedPrefix} {formatTimestamp(item.deletedAt, language)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums ${
                            isExpiringSoon
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5 sm:h-3 sm:w-3 shrink-0" aria-hidden="true" />
                          <span>{t.trashDaysRemaining(daysLeft)}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Labeled Primary Restore + Separated Danger Delete Forever Actions */}
                  <div className="flex flex-wrap items-center gap-2 pl-[52px] sm:pl-0 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleRestore(item.id)}
                      disabled={isBusy || emptying}
                      className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 whitespace-nowrap"
                    >
                      <RotateCcw className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.trashRestoreCta}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setConfirmEmpty(false);
                        setConfirmDeleteId(item.id);
                      }}
                      disabled={isBusy || emptying}
                      className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-200/85 dark:border-red-400/25 bg-white/90 dark:bg-slate-800/80 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-red-700 dark:text-red-400 transition-colors hover:bg-red-500/10 hover:border-red-400/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.trashPermanentDeleteCta}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Batch-9-Consistent Confirmation AlertDialog Modal (Empty Trash / Delete Forever) */}
      {activeModalKind !== null && (() => {
        const dialogShell = (
          <div
            ref={confirmDialogRef}
            tabIndex={-1}
            data-modal-shell="true"
            className="glass-modal flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl sm:max-w-md sm:rounded-2xl focus:outline-none"
          >
            {/* Mobile grab-handle affordance */}
            <div
              data-modal-grab-handle="true"
              className="flex shrink-0 justify-center pt-2.5 sm:hidden"
              aria-hidden="true"
            >
              <span className="h-1.5 w-10 rounded-full bg-slate-300/90 dark:bg-white/20" />
            </div>

            <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 px-4 py-3.5 sm:px-6 sm:py-4">
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className="msi-icon-tile mt-0.5 h-10 w-10 shrink-0 bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300"
                  aria-hidden="true"
                >
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2
                    id={
                      activeModalKind === 'empty'
                        ? 'empty-trash-confirm-title'
                        : 'permanent-delete-confirm-title'
                    }
                    className="text-[18px] sm:text-base font-bold leading-snug text-slate-900 dark:text-slate-50"
                  >
                    {activeModalKind === 'empty'
                      ? t.trashEmptyConfirmTitle
                      : t.trashPermanentDeleteCta}
                  </h2>
                  {activeModalKind === 'delete' && confirmDeleteTitle && (
                    <p className="mt-0.5 truncate text-[13.5px] sm:text-xs font-medium text-slate-600 dark:text-slate-400">
                      {confirmDeleteTitle}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={closeActiveConfirm}
                disabled={emptying || busyId !== null}
                aria-label={t.close}
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="px-4 py-4 sm:px-6">
              <p className="text-[15px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {activeModalKind === 'empty'
                  ? t.trashEmptyConfirmBody
                  : t.trashPermanentDeleteConfirm}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200/70 dark:border-white/10 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-4">
              <button
                type="button"
                onClick={closeActiveConfirm}
                disabled={emptying || busyId !== null}
                className="min-h-[48px] sm:min-h-[44px] flex-1 sm:flex-initial rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/90 dark:bg-slate-800/85 px-4 py-2 text-[15px] sm:text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeModalKind === 'empty') {
                    void handleEmptyTrash();
                  } else if (confirmDeleteItem) {
                    void handlePermanentDelete(confirmDeleteItem.id);
                  }
                }}
                disabled={emptying || busyId !== null}
                className="min-h-[48px] sm:min-h-[44px] flex-1 sm:flex-initial rounded-xl bg-red-600 px-4 py-2 text-[15px] sm:text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-50 whitespace-nowrap"
              >
                {activeModalKind === 'empty'
                  ? t.trashEmptyConfirmAction
                  : t.trashPermanentDeleteCta}
              </button>
            </div>
          </div>
        );

        return activeModalKind === 'empty' ? (
          <div
            className="fixed inset-0 z-[55] flex items-end justify-center bg-slate-950/55 pt-[env(safe-area-inset-top,0px)] backdrop-blur-sm sm:items-center sm:p-4"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="empty-trash-confirm-title"
            data-confirmation-dialog="empty-trash"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeActiveConfirm();
            }}
          >
            {dialogShell}
          </div>
        ) : (
          <div
            className="fixed inset-0 z-[55] flex items-end justify-center bg-slate-950/55 pt-[env(safe-area-inset-top,0px)] backdrop-blur-sm sm:items-center sm:p-4"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="permanent-delete-confirm-title"
            data-confirmation-dialog="permanent-delete"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeActiveConfirm();
            }}
          >
            {dialogShell}
          </div>
        );
      })()}
    </>
  );
};
