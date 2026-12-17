import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, ChevronRight, Trash2, X } from 'lucide-react';
import {
  getCustomCategoryIcon,
  getCustomCategoryTheme,
} from '../data/customCategoryVisuals';
import {
  handleRovingKeyDown,
  useDialogAccessibility,
} from '../hooks/useDialogAccessibility';
import type { Translations } from '../i18n/translations';
import {
  CUSTOM_CATEGORY_COLOR_IDS,
  CUSTOM_CATEGORY_ICON_IDS,
  DEFAULT_CUSTOM_CATEGORY_COLOR,
  DEFAULT_CUSTOM_CATEGORY_ICON,
  MAX_CUSTOM_CATEGORY_DESC_LENGTH,
  MAX_CUSTOM_CATEGORY_NAME_LENGTH,
  sanitizeCustomCategoryColorId,
  sanitizeCustomCategoryDescription,
  sanitizeCustomCategoryIconId,
  sanitizeCustomCategoryName,
} from '../security/customCategories';
import type {
  CustomCategory,
  CustomCategoryColorId,
  CustomCategoryIconId,
} from '../types/vault';

export interface CustomCategoryDraft {
  id?: string;
  name: string;
  description?: string;
  iconId: CustomCategoryIconId;
  colorId: CustomCategoryColorId;
}

interface CustomCategoryModalProps {
  t: Translations;
  category: CustomCategory | null;
  existingCategories: CustomCategory[];
  affectedEntriesCount: number;
  onClose: () => void;
  onSave: (draft: CustomCategoryDraft) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const INPUT_CLASS =
  'mt-1.5 min-h-[50px] sm:min-h-[46px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/95 dark:bg-slate-950/65 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60 transition-colors';

export const CustomCategoryModal: React.FC<CustomCategoryModalProps> = ({
  t,
  category,
  existingCategories,
  affectedEntriesCount,
  onClose,
  onSave,
  onDelete,
}) => {
  const isNew = category === null;
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(category?.name ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
  const [iconId, setIconId] = useState<CustomCategoryIconId>(() =>
    sanitizeCustomCategoryIconId(category?.iconId ?? DEFAULT_CUSTOM_CATEGORY_ICON)
  );
  const [colorId, setColorId] = useState<CustomCategoryColorId>(() =>
    sanitizeCustomCategoryColorId(category?.colorId ?? DEFAULT_CUSTOM_CATEGORY_COLOR)
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useDialogAccessibility({
    isOpen: true,
    containerRef: dialogRef,
    onClose,
    disableClose: saving || deleting,
    initialFocusRef: nameInputRef,
  });

  const previewTheme = useMemo(() => getCustomCategoryTheme(colorId), [colorId]);
  const PreviewIcon = useMemo(() => getCustomCategoryIcon(iconId), [iconId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || deleting) return;
    setError(null);

    const cleanedName = sanitizeCustomCategoryName(name);
    if (!cleanedName) {
      setError(t.customCategoryNameRequiredError);
      return;
    }

    const normalizedLower = cleanedName.toLocaleLowerCase();
    const hasDuplicate = existingCategories.some(
      (c) => c.id !== category?.id && c.name.trim().toLocaleLowerCase() === normalizedLower
    );
    if (hasDuplicate) {
      setError(t.customCategoryNameDuplicateError);
      return;
    }

    const cleanedDesc = sanitizeCustomCategoryDescription(description);

    setSaving(true);
    try {
      await onSave({
        id: category?.id,
        name: cleanedName,
        description: cleanedDesc,
        iconId: sanitizeCustomCategoryIconId(iconId),
        colorId: sanitizeCustomCategoryColorId(colorId),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t.storageSaveFailedNotice);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!category || !onDelete || deleting) return;
    setError(null);
    setDeleting(true);
    try {
      await onDelete(category.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t.storageSaveFailedNotice);
    } finally {
      setDeleting(false);
    }
  };

  const displayPreviewName = sanitizeCustomCategoryName(name) || t.customCategoryPreviewFallbackName;
  const displayPreviewDesc =
    sanitizeCustomCategoryDescription(description) || t.customCategoryDefaultDescription;

  return (
    <div
      className="fixed inset-0 z-[55] flex items-end justify-center bg-slate-950/55 pt-[env(safe-area-inset-top,0px)] backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-category-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving && !deleting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-modal-shell="true"
        className="glass-modal flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl sm:max-h-[88dvh] sm:max-w-lg sm:rounded-2xl focus:outline-none"
      >
        {/* Mobile grab-handle affordance */}
        <div
          data-modal-grab-handle="true"
          className="flex shrink-0 justify-center pt-2.5 sm:hidden"
          aria-hidden="true"
        >
          <span className="h-1.5 w-10 rounded-full bg-slate-300/90 dark:bg-white/20" />
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 px-4 py-3 sm:px-6 sm:py-4">
          <h2
            id="custom-category-modal-title"
            className="text-[19px] sm:text-base font-bold leading-snug text-slate-900 dark:text-slate-50"
          >
            {isNew ? t.customCategoryCreateTitle : t.customCategoryEditTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-100/60 dark:bg-white/5 sm:border-transparent sm:bg-transparent text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-teal-500"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden" noValidate>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pt-4 pb-5 sm:px-6 sm:pt-5 sm:pb-6">
            {/* Section 1: Calm Live Row Preview */}
            <section data-custom-cat-section="preview" className="space-y-1.5">
              <span className="msi-section-title block px-1">
                {t.customCategoryPreviewLabel}
              </span>
              <div
                className="msi-card flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`msi-icon-tile h-10 w-10 shrink-0 ${previewTheme.visualTheme.circleIconClass}`}
                    aria-hidden="true"
                  >
                    <PreviewIcon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {displayPreviewName}
                    </p>
                    <p className="truncate text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                      {displayPreviewDesc}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
                  aria-hidden="true"
                />
              </div>
            </section>

            {/* Section 2: Name & Description (Batch-8 grouped card) */}
            <section data-custom-cat-section="details" className="space-y-1.5">
              <div className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3.5 sm:space-y-4">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <label
                      htmlFor="custom-category-name"
                      className="block text-[15px] sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {t.customCategoryNameLabel}
                      <span className="ml-0.5 text-red-600 dark:text-red-400" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <span className="font-mono text-[13px] sm:text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {Array.from(name.trim()).length}/{MAX_CUSTOM_CATEGORY_NAME_LENGTH}
                    </span>
                  </div>
                  <input
                    ref={nameInputRef}
                    id="custom-category-name"
                    type="text"
                    autoComplete="off"
                    value={name}
                    maxLength={MAX_CUSTOM_CATEGORY_NAME_LENGTH + 4}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={t.customCategoryNamePlaceholder}
                    disabled={saving}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'custom-category-error' : undefined}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <label
                      htmlFor="custom-category-desc"
                      className="block text-[15px] sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {t.customCategoryDescLabel}
                    </label>
                    <span className="font-mono text-[13px] sm:text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {Array.from(description.trim()).length}/{MAX_CUSTOM_CATEGORY_DESC_LENGTH}
                    </span>
                  </div>
                  <input
                    id="custom-category-desc"
                    type="text"
                    autoComplete="off"
                    value={description}
                    maxLength={MAX_CUSTOM_CATEGORY_DESC_LENGTH + 4}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t.customCategoryDescPlaceholder}
                    disabled={saving}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Calm Color & Icon Pickers (Batch-8 grouped card) */}
            <section data-custom-cat-section="appearance" className="space-y-1.5">
              <div className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-4">
                <div>
                  <span
                    id="custom-category-color-label"
                    className="block text-[15px] sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100"
                  >
                    {t.customCategoryColorLabel}
                  </span>
                  <div
                    role="radiogroup"
                    aria-labelledby="custom-category-color-label"
                    className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4"
                  >
                    {CUSTOM_CATEGORY_COLOR_IDS.map((cid, idx) => {
                      const bundle = getCustomCategoryTheme(cid);
                      const selected = colorId === cid;
                      const label = t.customCategoryColorLabels[cid];
                      return (
                        <button
                          key={cid}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          aria-label={label}
                          tabIndex={selected ? 0 : -1}
                          disabled={saving}
                          onClick={() => setColorId(cid)}
                          onKeyDown={(e) =>
                            handleRovingKeyDown(
                              e,
                              idx,
                              CUSTOM_CATEGORY_COLOR_IDS.length,
                              (nextIdx) => setColorId(CUSTOM_CATEGORY_COLOR_IDS[nextIdx]),
                              { orientation: 'both' }
                            )
                          }
                          className={`flex min-h-[46px] sm:min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-[14px] sm:text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 ${bundle.visualTheme.focusRingClass} ${
                            selected
                              ? bundle.visualTheme.vaultSelectedCardClass
                              : 'border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                          }`}
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full shadow-xs ${bundle.swatchClass} ${
                              selected ? bundle.swatchSelectedRingClass : ''
                            }`}
                            aria-hidden="true"
                          >
                            {selected && (
                              <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />
                            )}
                          </span>
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span
                    id="custom-category-icon-label"
                    className="block text-[15px] sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100"
                  >
                    {t.customCategoryIconLabel}
                  </span>
                  <div
                    role="radiogroup"
                    aria-labelledby="custom-category-icon-label"
                    className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-8"
                  >
                    {CUSTOM_CATEGORY_ICON_IDS.map((iid, idx) => {
                      const IconComp = getCustomCategoryIcon(iid);
                      const selected = iconId === iid;
                      const label = t.customCategoryIconLabels[iid];
                      return (
                        <button
                          key={iid}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          aria-label={label}
                          title={label}
                          tabIndex={selected ? 0 : -1}
                          disabled={saving}
                          onClick={() => setIconId(iid)}
                          onKeyDown={(e) =>
                            handleRovingKeyDown(
                              e,
                              idx,
                              CUSTOM_CATEGORY_ICON_IDS.length,
                              (nextIdx) => setIconId(CUSTOM_CATEGORY_ICON_IDS[nextIdx]),
                              { orientation: 'both' }
                            )
                          }
                          className={`flex min-h-[48px] sm:min-h-[46px] min-w-[44px] items-center justify-center rounded-xl border transition focus-visible:outline-2 focus-visible:outline-offset-2 ${previewTheme.visualTheme.focusRingClass} ${
                            selected
                              ? previewTheme.visualTheme.selectorSelectedClass
                              : 'border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-white/25 hover:bg-white dark:hover:bg-slate-800'
                          }`}
                        >
                          <IconComp className="h-5 w-5 shrink-0" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {error && (
              <div
                id="custom-category-error"
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3 text-[13.5px] sm:text-xs text-red-800 dark:text-red-200"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-slate-200/70 dark:border-white/10 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-4">
            {confirmDelete ? (
              <div
                role="alertdialog"
                aria-labelledby="delete-custom-category-title"
                data-confirmation-dialog="delete-custom-category"
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <p
                    id="delete-custom-category-title"
                    className="text-[15px] sm:text-xs font-bold text-red-700 dark:text-red-400"
                  >
                    {t.customCategoryDeleteTitle}
                  </p>
                  <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                    {t.customCategoryDeleteBody(affectedEntriesCount)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                    className="min-h-[48px] sm:min-h-[44px] flex-1 sm:flex-initial rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={deleting}
                    className="min-h-[48px] sm:min-h-[44px] flex-1 sm:flex-initial rounded-xl bg-red-600 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {t.confirmDeleteAction}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                {!isNew && onDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-[14.5px] sm:text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-500/10 whitespace-nowrap"
                  >
                    <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.delete}</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/80 px-4 py-2 text-[15px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2 text-[15px] sm:text-xs font-semibold text-white dark:text-slate-950 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{saving ? t.savingNote : t.customCategorySaveCta}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
