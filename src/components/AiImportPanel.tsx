import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Eye,
  EyeOff,
  FileUp,
  Image as ImageIcon,
  Info,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_DEFINITIONS, VAULT_CATEGORY_IDS } from '../data/categories';
import { handleRovingKeyDown } from '../hooks/useDialogAccessibility';
import { formatNumberForLanguage, type Translations } from '../i18n/translations';
import {
  buildCandidatesFromAiRawItems,
  buildVaultEntriesFromAiCandidates,
  extractAiImportCandidates,
  getAiImportCapability,
  MAX_AI_IMPORT_CANDIDATES,
  validateAiImportImageFile,
  validateAiImportTextFile,
  type AiConflictField,
  type AiImportCandidate,
  type RawAiImportItem,
} from '../security/aiImport';
import type {
  AppLanguage,
  CustomCategory,
  VaultCategoryId,
  VaultEntry,
} from '../types/vault';
import type { CsvImportCommitResult } from './CsvImportWizard';

export type AiImportInputMode = 'paste' | 'file' | 'photo';

interface AiImportPanelProps {
  t: Translations;
  language: AppLanguage;
  existingEntries: VaultEntry[];
  customCategories?: CustomCategory[];
  onImportEntries: (entries: VaultEntry[]) => Promise<CsvImportCommitResult>;
  initialInputMode?: AiImportInputMode;
  initialCandidates?: AiImportCandidate[] | null;
}

const INPUT_CLASS =
  'min-h-[48px] sm:min-h-[44px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/90 dark:bg-slate-950/65 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60';

const LOW_CONF_INPUT_CLASS =
  'min-h-[48px] sm:min-h-[44px] w-full rounded-xl border border-amber-500/75 dark:border-amber-400/55 bg-amber-50/55 dark:bg-amber-950/25 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-amber-600 dark:focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500/25 disabled:opacity-60';

function getCandidateSecretValue(cand: AiImportCandidate): string {
  if (cand.categoryId === 'bank') {
    return cand.fields.pinOrPassword ?? cand.fields.password ?? '';
  }
  if (cand.categoryId === 'code') {
    return cand.fields.secretValue ?? cand.fields.password ?? '';
  }
  return cand.fields.password ?? cand.fields.pinOrPassword ?? cand.fields.secretValue ?? '';
}

function updateCandidateSecret(cand: AiImportCandidate, value: string): AiImportCandidate {
  const nextFields = { ...cand.fields };
  if (cand.categoryId === 'bank') {
    nextFields.pinOrPassword = value;
    delete nextFields.password;
  } else if (cand.categoryId === 'code') {
    nextFields.secretValue = value;
    delete nextFields.password;
  } else {
    nextFields.password = value;
  }
  return { ...cand, fields: nextFields };
}

function maskSecretPreview(value: string): string {
  if (!value) return '••••';
  if (value.length <= 2) return '••••';
  return `${'•'.repeat(Math.min(8, Math.max(4, value.length - 2)))}${value.slice(-2)}`;
}

export const AiImportPanel: React.FC<AiImportPanelProps> = ({
  t,
  language,
  existingEntries,
  customCategories = [],
  onImportEntries,
  initialInputMode = 'paste',
  initialCandidates = null,
}) => {
  const capability = useMemo(() => getAiImportCapability(), []);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoUploadInputRef = useRef<HTMLInputElement | null>(null);
  const photoCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [inputMode, setInputMode] = useState<AiImportInputMode>(initialInputMode);
  const [pasteText, setPasteText] = useState('');
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [selectedPhotoFile, setSelectedPhotoFile] = useState<File | null>(null);
  const [selectedPhotoName, setSelectedPhotoName] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [smartRefining, setSmartRefining] = useState(false);
  const [smartAppliedNotice, setSmartAppliedNotice] = useState(false);
  const [lastRawSourceText, setLastRawSourceText] = useState<string | null>(null);
  const [lastSourceKind, setLastSourceKind] = useState<'paste' | 'file' | 'photo'>('paste');
  const [lastEngine, setLastEngine] = useState<'local_fallback' | 'gemini_vision' | 'gemini_smart'>('local_fallback');
  const [error, setError] = useState<string | null>(null);

  const [candidates, setCandidates] = useState<AiImportCandidate[] | null>(initialCandidates);
  const [truncated, setTruncated] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);

  const inputTabs: readonly {
    id: AiImportInputMode;
    label: string;
    icon: React.FC<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  }[] = [
    { id: 'paste', label: t.aiImportTabPaste, icon: ClipboardPaste },
    { id: 'file', label: t.aiImportTabFile, icon: FileUp },
    { id: 'photo', label: t.aiImportTabPhoto, icon: ImageIcon },
  ];

  const activeCandidates = useMemo(
    () => (candidates ?? []).filter((c) => c.included),
    [candidates]
  );

  const duplicateCount = useMemo(
    () => activeCandidates.filter((c) => c.isDuplicate).length,
    [activeCandidates]
  );
  const uncertainCount = useMemo(
    () => activeCandidates.filter((c) => c.isUncertain).length,
    [activeCandidates]
  );

  const mapParseError = (code: string): string => {
    switch (code) {
      case 'empty_input':
      case 'empty_file':
        return t.aiImportErrorEmpty;
      case 'input_too_large':
      case 'file_too_large':
        return t.aiImportErrorTooLarge;
      case 'unsupported_file_type':
        return t.aiImportErrorUnsupportedFile;
      case 'invalid_json':
        return t.aiImportErrorInvalidJson;
      case 'image_too_large':
        return t.aiImportErrorImageTooLarge;
      case 'unsupported_image_type':
        return t.aiImportErrorUnsupportedImage;
      case 'gemini_not_configured':
        return t.aiImportPhotoErrorNotConfigured;
      case 'gemini_quota_exceeded':
        return t.aiImportPhotoErrorQuotaExceeded;
      case 'gemini_billing_or_key_error':
        return t.aiImportPhotoErrorBillingOrKey;
      case 'rate_limited':
        return t.aiImportPhotoErrorRateLimited;
      case 'extraction_failed':
      case 'invalid_request':
      case 'invalid_content_type':
      case 'method_not_allowed':
        return t.aiImportPhotoErrorFailed;
      default:
        return t.aiImportErrorNoEntries;
    }
  };

  const resetPreview = () => {
    setCandidates(null);
    setTruncated(false);
    setRevealedIds({});
    setError(null);
    setSmartAppliedNotice(false);
    setLastRawSourceText(null);
    setSelectedFileName(null);
    setSelectedPhotoFile(null);
    setSelectedPhotoName(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (photoUploadInputRef.current) photoUploadInputRef.current.value = '';
    if (photoCameraInputRef.current) photoCameraInputRef.current.value = '';
  };

  const handleAnalyzePaste = () => {
    setError(null);
    setSavedCount(null);
    setSmartAppliedNotice(false);
    setAnalyzing(true);
    try {
      const outcome = extractAiImportCandidates(
        { kind: 'paste', text: pasteText },
        existingEntries,
        customCategories
      );
      if (!outcome.ok) {
        setError(mapParseError(outcome.code));
        return;
      }
      setCandidates(outcome.candidates);
      setTruncated(outcome.truncated);
      setLastRawSourceText(pasteText);
      setLastSourceKind('paste');
      setLastEngine('local_fallback');
      setRevealedIds({});
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setError(null);
    setSavedCount(null);
    setSmartAppliedNotice(false);
    if (!file) return;

    const validation = validateAiImportTextFile(file);
    if (!validation.ok) {
      setSelectedFileName(null);
      setError(mapParseError(validation.code));
      e.target.value = '';
      return;
    }

    setAnalyzing(true);
    try {
      const text = await file.text();
      setSelectedFileName(file.name);
      const outcome = extractAiImportCandidates(
        { kind: 'file', text, fileName: file.name },
        existingEntries,
        customCategories
      );
      if (!outcome.ok) {
        setError(mapParseError(outcome.code));
        return;
      }
      setCandidates(outcome.candidates);
      setTruncated(outcome.truncated);
      setLastRawSourceText(text);
      setLastSourceKind('file');
      setLastEngine('local_fallback');
      setRevealedIds({});
    } catch {
      setError(t.aiImportErrorNoEntries);
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setError(null);
    setSavedCount(null);
    setSmartAppliedNotice(false);
    if (!file) return;

    const validation = validateAiImportImageFile(file);
    if (!validation.ok) {
      setSelectedPhotoFile(null);
      setSelectedPhotoName(null);
      setError(mapParseError(validation.code));
      e.target.value = '';
      return;
    }

    // Do NOT upload automatically on selection: wait for explicit user confirmation ("Extract from Photo").
    setSelectedPhotoFile(file);
    setSelectedPhotoName(file.name);
  };

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = typeof reader.result === 'string' ? reader.result : '';
        const comma = res.indexOf(',');
        resolve(comma >= 0 ? res.slice(comma + 1) : res);
      };
      reader.onerror = () => reject(new Error('read_failed'));
      reader.readAsDataURL(file);
    });

  const handleAnalyzePhoto = async () => {
    if (!selectedPhotoFile || analyzing) return;
    setError(null);
    setSavedCount(null);
    setSmartAppliedNotice(false);

    const validation = validateAiImportImageFile(selectedPhotoFile);
    if (!validation.ok) {
      setError(mapParseError(validation.code));
      return;
    }

    setAnalyzing(true);
    try {
      const imageBase64 = await readFileAsBase64(selectedPhotoFile);
      const mimeType =
        selectedPhotoFile.type && selectedPhotoFile.type.startsWith('image/')
          ? selectedPhotoFile.type
          : 'image/jpeg';

      const response = await fetch('/api/ai-import/photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          fileName: selectedPhotoFile.name,
        }),
      });

      let payload: {
        ok?: boolean;
        code?: string;
        entries?: RawAiImportItem[];
        truncated?: boolean;
      } | null = null;
      try {
        payload = (await response.json()) as {
          ok?: boolean;
          code?: string;
          entries?: RawAiImportItem[];
          truncated?: boolean;
        };
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.ok) {
        const fallbackCode =
          response.status === 413
            ? 'image_too_large'
            : response.status === 429
              ? 'rate_limited'
              : 'extraction_failed';
        setError(mapParseError(payload?.code ?? fallbackCode));
        return;
      }

      const rawEntries = Array.isArray(payload.entries) ? payload.entries : [];
      const outcome = buildCandidatesFromAiRawItems(
        rawEntries,
        existingEntries,
        customCategories,
        'photo',
        'gemini_vision',
        'photo',
        Boolean(payload.truncated)
      );
      if (!outcome.ok) {
        setError(mapParseError(outcome.code));
        return;
      }

      setCandidates(outcome.candidates);
      setTruncated(outcome.truncated);
      setLastRawSourceText(null);
      setLastSourceKind('photo');
      setLastEngine('gemini_vision');
      setRevealedIds({});
    } catch {
      setError(t.aiImportPhotoErrorFailed);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSmartRefine = async () => {
    if (!lastRawSourceText || smartRefining) return;
    setError(null);
    setSmartRefining(true);
    try {
      const response = await fetch('/api/ai-import/smart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: lastRawSourceText,
          sourceKind: lastSourceKind,
        }),
      });

      let payload: {
        ok?: boolean;
        code?: string;
        entries?: RawAiImportItem[];
        truncated?: boolean;
      } | null = null;
      try {
        payload = (await response.json()) as {
          ok?: boolean;
          code?: string;
          entries?: RawAiImportItem[];
          truncated?: boolean;
        };
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.ok) {
        setError(payload?.code ? mapParseError(payload.code) : t.aiImportSmartErrorFailed);
        return;
      }

      const rawEntries = Array.isArray(payload.entries) ? payload.entries : [];
      const outcome = buildCandidatesFromAiRawItems(
        rawEntries,
        existingEntries,
        customCategories,
        lastSourceKind,
        'gemini_smart',
        'text',
        Boolean(payload.truncated)
      );
      if (!outcome.ok) {
        setError(t.aiImportSmartErrorFailed);
        return;
      }

      setCandidates(outcome.candidates);
      setTruncated(outcome.truncated);
      setLastEngine('gemini_smart');
      setSmartAppliedNotice(true);
      setRevealedIds({});
    } catch {
      setError(t.aiImportSmartErrorFailed);
    } finally {
      setSmartRefining(false);
    }
  };

  const updateCandidate = (
    id: string,
    updater: (cand: AiImportCandidate) => AiImportCandidate
  ) => {
    setCandidates((prev) =>
      prev ? prev.map((c) => (c.id === id ? updater(c) : c)) : prev
    );
  };

  const handleResolveConflict = (
    candId: string,
    field: AiConflictField,
    selectedValue: string
  ) => {
    updateCandidate(candId, (cand) => {
      let updated: AiImportCandidate;
      if (field === 'password') {
        updated = updateCandidateSecret(cand, selectedValue);
      } else {
        updated = {
          ...cand,
          fields: {
            ...cand.fields,
            [field]: selectedValue,
          },
        };
      }
      const nextConfidence = { ...(updated.fieldConfidence ?? {}), [field]: 'high' as const };
      return {
        ...updated,
        fieldConfidence: nextConfidence,
      };
    });
  };

  const handleCategoryChange = (id: string, rawValue: string) => {
    updateCandidate(id, (cand) => {
      if (rawValue.startsWith('custom:')) {
        const customId = rawValue.slice('custom:'.length);
        return {
          ...cand,
          categoryId: 'note',
          customCategoryId: customId,
        };
      }
      return {
        ...cand,
        categoryId: rawValue as VaultCategoryId,
        customCategoryId: undefined,
      };
    });
  };

  const handleRemoveCandidate = (id: string) => {
    updateCandidate(id, (cand) => ({ ...cand, included: false }));
  };

  const handleConfirmSave = async () => {
    if (!candidates || saving) return;
    const entriesToSave = buildVaultEntriesFromAiCandidates(candidates);
    if (entriesToSave.length === 0) {
      setError(t.aiImportErrorNoEntries);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await onImportEntries(entriesToSave);
      if (!result.ok) {
        setError(result.error || t.aiImportFailedError);
        return;
      }
      setSavedCount(result.added);
      setPasteText('');
      setCandidates(null);
      setTruncated(false);
      setSmartAppliedNotice(false);
      setLastRawSourceText(null);
      setRevealedIds({});
      setSelectedFileName(null);
      setSelectedPhotoFile(null);
      setSelectedPhotoName(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (photoUploadInputRef.current) photoUploadInputRef.current.value = '';
      if (photoCameraInputRef.current) photoCameraInputRef.current.value = '';
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Escape' || saving) return;
    const targetTag = (e.target as HTMLElement | null)?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') {
      return;
    }
    e.preventDefault();
    resetPreview();
  };

  const renderFieldLabel = (
    htmlFor: string,
    labelText: string,
    isLowConf: boolean
  ) => (
    <div className="mb-1 flex items-center justify-between gap-2">
      <label
        htmlFor={htmlFor}
        className="block text-[13.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300"
      >
        {labelText}
      </label>
      {isLowConf && (
        <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/12 px-2 py-0.5 text-[13px] sm:text-xs font-semibold text-amber-900 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-200">
          {t.aiImportFieldNeedsReviewBadge}
        </span>
      )}
    </div>
  );

  const renderConflictPicker = (
    cand: AiImportCandidate,
    field: AiConflictField,
    currentVal: string,
    isSecret: boolean,
    isRevealed: boolean
  ) => {
    const conflict = (cand.fieldConflicts ?? []).find((c) => c.field === field);
    if (!conflict || conflict.values.length < 2) return null;

    return (
      <div
        data-ai-conflict-picker={field}
        className="mt-2 rounded-xl border border-amber-400/60 bg-amber-50/75 p-2.5 space-y-2 dark:border-amber-400/30 dark:bg-amber-950/35"
      >
        <p className="text-[13px] sm:text-xs font-semibold text-amber-950 dark:text-amber-100">
          {t.aiImportConflictPickPrompt}
        </p>
        <div className="flex flex-wrap gap-2">
          {conflict.values.map((val, optIdx) => {
            const isSelected = currentVal === val;
            const displayVal = isSecret && !isRevealed ? maskSecretPreview(val) : val;
            return (
              <button
                key={`${field}-${optIdx}`}
                type="button"
                aria-pressed={isSelected}
                aria-label={t.aiImportConflictOptionAria(optIdx + 1)}
                onClick={() => handleResolveConflict(cand.id, field, val)}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-[13px] sm:text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                  isSelected
                    ? 'border-teal-600 bg-teal-600 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                    : 'border-amber-400/70 bg-white/90 text-slate-900 hover:bg-white dark:border-amber-400/35 dark:bg-slate-900/80 dark:text-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                <span className="max-w-[220px] truncate">{displayVal}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section
      id="ai-import-section"
      data-ai-import-panel="true"
      aria-labelledby="ai-import-heading"
      className="msi-card rounded-2xl p-4 sm:p-6 space-y-4"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <span
            aria-hidden="true"
            className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300"
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="ai-import-heading"
                className="text-[18px] sm:text-base font-bold text-slate-900 dark:text-slate-50"
              >
                {t.aiImportSectionTitle}
              </h2>
              <span
                data-status-pill="true"
                className="inline-flex items-center rounded-full border border-teal-500/25 bg-teal-500/10 px-2.5 py-0.5 text-[13px] sm:text-xs font-semibold text-teal-800 dark:border-teal-400/25 dark:bg-teal-400/12 dark:text-teal-200"
              >
                {capability.supportsPhotoExtraction
                  ? t.aiImportBadgeReady
                  : t.aiImportBadgeLocalFallback}
              </span>
            </div>
            <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t.aiImportSectionSubtitle}
            </p>
          </div>
        </div>
      </div>

      {/* Pre-processing sensitive data warning */}
      <div
        role="note"
        data-ai-import-warning="true"
        className="flex items-start gap-2.5 rounded-xl border border-amber-300/75 bg-amber-50/85 p-3.5 text-[13.5px] sm:text-xs leading-relaxed text-amber-950 dark:border-amber-400/25 dark:bg-amber-950/35 dark:text-amber-100"
      >
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-0.5">
          <p className="font-bold">{t.aiImportPrivacyWarningTitle}</p>
          <p>{t.aiImportPrivacyWarningBody}</p>
        </div>
      </div>

      {/* Success Summary */}
      {savedCount !== null && (
        <div
          role="status"
          aria-live="polite"
          data-ai-import-success="true"
          className="flex flex-col gap-3 rounded-xl border border-emerald-300/80 bg-emerald-50/90 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-400/30 dark:bg-emerald-950/35"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-[15px] sm:text-sm font-bold text-emerald-950 dark:text-emerald-100">
                {t.aiImportSuccessTitle}
              </p>
              <p className="text-[14px] sm:text-xs text-emerald-900 dark:text-emerald-200">
                {t.aiImportSuccessSummary(savedCount)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSavedCount(null)}
            className="inline-flex min-h-[46px] sm:min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-emerald-400/50 bg-white/85 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-emerald-900 hover:bg-white dark:border-emerald-400/30 dark:bg-white/10 dark:text-emerald-100 dark:hover:bg-white/15 whitespace-nowrap"
          >
            {t.aiImportStartAnotherCta}
          </button>
        </div>
      )}

      {/* Stage 1: Input Selector (hidden while confirmation preview is open) */}
      {!candidates && (
        <div className="space-y-4">
          {/* Engine behavior notice */}
          <div className="flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 text-[13.5px] sm:text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300"
              aria-hidden="true"
            />
            <span>
              {capability.supportsPhotoExtraction
                ? t.aiImportEngineNoticeReady
                : t.aiImportPreviewEngineNotice}
            </span>
          </div>

          {/* 3 Input Source Tabs */}
          <div
            role="tablist"
            aria-label={t.aiImportTabListAria}
            className="glass-inset grid grid-cols-1 gap-1.5 rounded-2xl p-1.5 min-[360px]:grid-cols-3"
          >
            {inputTabs.map((tab, idx) => {
              const Icon = tab.icon;
              const isSelected = inputMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  data-ai-import-tab={tab.id}
                  onClick={() => {
                    setInputMode(tab.id);
                    setError(null);
                  }}
                  onKeyDown={(e) =>
                    handleRovingKeyDown(e, idx, inputTabs.length, (nextIdx) => {
                      setInputMode(inputTabs[nextIdx].id);
                      setError(null);
                    })
                  }
                  className={`flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-center text-[13.5px] sm:text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-teal-200 dark:ring-teal-400/35'
                      : 'text-slate-700 hover:bg-white/60 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Panel: Paste Text */}
          {inputMode === 'paste' && (
            <div className="space-y-3" data-ai-import-input="paste">
              <label
                htmlFor="ai-import-paste-textarea"
                className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                {t.aiImportPasteLabel}
              </label>
              <textarea
                id="ai-import-paste-textarea"
                rows={5}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={t.aiImportPastePlaceholder}
                className="min-h-[132px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/90 dark:bg-slate-950/65 p-3.5 text-base sm:text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <button
                type="button"
                disabled={analyzing || !pasteText.trim()}
                onClick={handleAnalyzePaste}
                className="inline-flex min-h-[48px] sm:min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-[15px] sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{analyzing ? t.aiImportAnalyzingCta : t.aiImportAnalyzeCta}</span>
              </button>
            </div>
          )}

          {/* Tab Panel: File Upload (.txt, .csv, .json) */}
          {inputMode === 'file' && (
            <div className="space-y-3" data-ai-import-input="file">
              <p className="text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200">
                {t.aiImportFileLabel}
              </p>
              <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t.aiImportFileHint}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.csv,.json,text/plain,text/csv,application/json"
                onChange={(e) => void handleFileChange(e)}
                aria-label={t.aiImportChooseFileCta}
                className="sr-only"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-[15px] sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  <FileUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{analyzing ? t.aiImportAnalyzingCta : t.aiImportChooseFileCta}</span>
                </button>
                {selectedFileName && (
                  <span className="truncate text-[13.5px] sm:text-xs font-medium text-slate-700 dark:text-slate-300">
                    {selectedFileName}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Tab Panel: Photo / Camera Upload */}
          {inputMode === 'photo' && (
            <div className="space-y-3" data-ai-import-input="photo">
              <p className="text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200">
                {t.aiImportPhotoLabel}
              </p>
              <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t.aiImportPhotoHint}
              </p>

              <div
                role="note"
                data-ai-import-photo-ready="true"
                className="flex items-start gap-2.5 rounded-xl border border-slate-300/80 bg-slate-50/90 p-3.5 text-[13.5px] sm:text-xs leading-relaxed text-slate-800 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-200"
              >
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300"
                  aria-hidden="true"
                />
                <span>{t.aiImportPhotoReadyNote}</span>
              </div>

              <input
                ref={photoUploadInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                aria-label={t.aiImportChoosePhotoCta}
                className="sr-only"
              />
              <input
                ref={photoCameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoChange}
                aria-label={t.aiImportTakePhotoCta}
                className="sr-only"
              />

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => photoUploadInputRef.current?.click()}
                  className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300/80 bg-white px-4 py-2.5 text-[14.5px] sm:text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 dark:border-white/15 dark:bg-slate-800/85 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.aiImportChoosePhotoCta}</span>
                </button>
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => photoCameraInputRef.current?.click()}
                  className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300/80 bg-white px-4 py-2.5 text-[14.5px] sm:text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 dark:border-white/15 dark:bg-slate-800/85 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.aiImportTakePhotoCta}</span>
                </button>
                {selectedPhotoName && (
                  <span className="truncate text-[13.5px] sm:text-xs font-medium text-slate-700 dark:text-slate-300">
                    {selectedPhotoName}
                  </span>
                )}
              </div>

              <div>
                <button
                  type="button"
                  data-ai-import-photo-analyze="true"
                  disabled={analyzing || !selectedPhotoFile}
                  onClick={() => void handleAnalyzePhoto()}
                  className="inline-flex min-h-[48px] sm:min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-[15px] sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  {analyzing ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{analyzing ? t.aiImportAnalyzingCta : t.aiImportAnalyzePhotoCta}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          data-ai-import-error="true"
          className="flex items-start gap-2.5 rounded-xl border border-red-300/75 bg-red-50/90 p-3.5 text-[14px] sm:text-xs leading-relaxed text-red-800 dark:border-red-400/30 dark:bg-red-500/15 dark:text-red-200"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
            aria-hidden="true"
          />
          <span>{error}</span>
        </div>
      )}

      {/* Stage 2: Editable Confirmation Preview (NOTHING saved until Confirm & Save) */}
      {candidates && (
        <div
          data-ai-import-preview="true"
          onKeyDown={handlePreviewKeyDown}
          className="space-y-4 border-t border-slate-200/75 pt-4 dark:border-white/10"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-0.5">
              <h3 className="text-[16.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                {t.aiImportPreviewTitle}
              </h3>
              <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                {t.aiImportPreviewSubtitle(activeCandidates.length)}
              </p>
              <p className="font-mono text-[13px] sm:text-xs font-semibold tabular-nums text-teal-800 dark:text-teal-300">
                {t.aiImportPreviewSummary(
                  activeCandidates.length,
                  duplicateCount,
                  uncertainCount
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={resetPreview}
              aria-label={t.aiImportCancelCta}
              className="inline-flex min-h-[46px] sm:min-h-[44px] self-start items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-[14px] sm:text-xs font-semibold text-slate-700 hover:bg-white dark:border-white/12 dark:bg-slate-800/85 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.aiImportCancelCta}</span>
            </button>
          </div>

          {smartAppliedNotice && (
            <p className="rounded-xl border border-teal-300/75 bg-teal-50/85 px-3.5 py-2 text-[13.5px] sm:text-xs font-medium text-teal-950 dark:border-teal-400/30 dark:bg-teal-950/35 dark:text-teal-100">
              {t.aiImportSmartAppliedNote}
            </p>
          )}

          {/* Optional explicit Gemini smart refinement when local parsing flagged messy/uncertain entries */}
          {lastRawSourceText && lastEngine === 'local_fallback' && uncertainCount > 0 && (
            <div className="flex flex-col gap-2.5 rounded-xl border border-sky-300/75 bg-sky-50/85 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-sky-400/25 dark:bg-sky-950/30">
              <p className="text-[13.5px] sm:text-xs leading-relaxed text-sky-950 dark:text-sky-100">
                {t.aiImportEnhanceWithAiHint}
              </p>
              <button
                type="button"
                data-ai-import-smart-enhance="true"
                disabled={smartRefining || saving}
                onClick={() => void handleSmartRefine()}
                className="inline-flex min-h-[46px] sm:min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-white px-4 py-2 text-[13.5px] sm:text-xs font-semibold text-sky-900 shadow-xs transition-colors hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 dark:border-sky-400/35 dark:bg-slate-900/80 dark:text-sky-100 dark:hover:bg-slate-900 whitespace-nowrap"
              >
                {smartRefining ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {smartRefining ? t.aiImportEnhancingWithAiCta : t.aiImportEnhanceWithAiCta}
                </span>
              </button>
            </div>
          )}

          {truncated && (
            <p className="rounded-xl border border-amber-300/70 bg-amber-50/85 px-3.5 py-2 text-[13.5px] sm:text-xs text-amber-900 dark:border-amber-400/25 dark:bg-amber-950/35 dark:text-amber-200">
              {t.aiImportTruncatedNotice(MAX_AI_IMPORT_CANDIDATES)}
            </p>
          )}

          {/* Editable Candidate Cards */}
          <ul className="space-y-3" role="list">
            {activeCandidates.map((cand, index) => {
              const secretVal = getCandidateSecretValue(cand);
              const isSecretRevealed = Boolean(revealedIds[cand.id]);
              const selectValue = cand.customCategoryId
                ? `custom:${cand.customCategoryId}`
                : cand.categoryId;
              const isBank = cand.categoryId === 'bank';
              const lowConf = (key: string) => cand.fieldConfidence?.[key] === 'low';

              return (
                <li
                  key={cand.id}
                  data-ai-import-candidate={cand.categoryId}
                  className="rounded-2xl border border-slate-200/80 bg-white/85 p-3.5 sm:p-4 space-y-3 dark:border-white/12 dark:bg-slate-900/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-mono text-[13px] sm:text-xs font-bold text-slate-600 dark:text-slate-400 tabular-nums">
                        #{formatNumberForLanguage(index + 1, language)}
                      </span>
                      {cand.isDuplicate && (
                        <span
                          data-ai-candidate-flag="duplicate"
                          className="inline-flex items-center rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-0.5 text-[13px] sm:text-xs font-semibold text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200"
                        >
                          {t.aiImportDuplicateBadge}
                        </span>
                      )}
                      {cand.hasConflicts && (
                        <span
                          data-ai-candidate-flag="conflict"
                          className="inline-flex items-center rounded-full border border-amber-500/45 bg-amber-500/15 px-2.5 py-0.5 text-[13px] sm:text-xs font-semibold text-amber-950 dark:border-amber-400/40 dark:bg-amber-400/18 dark:text-amber-100"
                        >
                          {t.aiImportConflictBadge}
                        </span>
                      )}
                      {cand.isUncertain && (
                        <span
                          data-ai-candidate-flag="uncertain"
                          className="inline-flex items-center rounded-full border border-sky-500/35 bg-sky-500/12 px-2.5 py-0.5 text-[13px] sm:text-xs font-semibold text-sky-900 dark:border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-200"
                        >
                          {t.aiImportUncertainBadge}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveCandidate(cand.id)}
                      aria-label={t.aiImportRemoveItemAria(cand.title || `#${index + 1}`)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-200/80 bg-red-50/80 px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 dark:border-red-400/25 dark:bg-red-500/12 dark:text-red-300 dark:hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.aiImportRemoveItemCta}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {/* Category selector */}
                    <div>
                      {renderFieldLabel(
                        `ai-cand-cat-${cand.id}`,
                        t.aiImportCategoryLabel,
                        lowConf('category')
                      )}
                      <select
                        id={`ai-cand-cat-${cand.id}`}
                        value={selectValue}
                        onChange={(e) => handleCategoryChange(cand.id, e.target.value)}
                        className={lowConf('category') ? LOW_CONF_INPUT_CLASS : INPUT_CLASS}
                      >
                        {VAULT_CATEGORY_IDS.map((cid) => (
                          <option key={cid} value={cid}>
                            {t.categories[cid].name}
                          </option>
                        ))}
                        {customCategories.map((cc) => (
                          <option key={cc.id} value={`custom:${cc.id}`}>
                            {cc.name} ({CATEGORY_DEFINITIONS.note.id})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Title / Bank Name */}
                    <div>
                      {renderFieldLabel(
                        `ai-cand-title-${cand.id}`,
                        isBank ? t.fieldBankName : t.aiImportTitleFieldLabel,
                        lowConf('title') || lowConf('bankName')
                      )}
                      <input
                        id={`ai-cand-title-${cand.id}`}
                        type="text"
                        value={isBank ? cand.fields.bankName ?? cand.title : cand.title}
                        onChange={(e) =>
                          updateCandidate(cand.id, (c) =>
                            c.categoryId === 'bank'
                              ? {
                                  ...c,
                                  title: e.target.value,
                                  fields: { ...c.fields, bankName: e.target.value },
                                }
                              : { ...c, title: e.target.value }
                          )
                        }
                        className={lowConf('title') || lowConf('bankName') ? LOW_CONF_INPUT_CLASS : INPUT_CLASS}
                      />
                    </div>

                    {/* Bank-specific structured fields */}
                    {isBank ? (
                      <>
                        {/* Account Holder / Name */}
                        <div>
                          {renderFieldLabel(
                            `ai-cand-holder-${cand.id}`,
                            t.aiImportFieldAccountHolderLabel,
                            lowConf('accountHolder')
                          )}
                          <input
                            id={`ai-cand-holder-${cand.id}`}
                            type="text"
                            value={cand.fields.accountHolder ?? ''}
                            onChange={(e) =>
                              updateCandidate(cand.id, (c) => ({
                                ...c,
                                fields: { ...c.fields, accountHolder: e.target.value },
                              }))
                            }
                            className={lowConf('accountHolder') ? LOW_CONF_INPUT_CLASS : INPUT_CLASS}
                          />
                        </div>

                        {/* Account Number */}
                        <div>
                          {renderFieldLabel(
                            `ai-cand-acct-${cand.id}`,
                            t.aiImportFieldAccountNumberLabel,
                            lowConf('accountNumber')
                          )}
                          <input
                            id={`ai-cand-acct-${cand.id}`}
                            type="text"
                            data-ai-low-confidence={lowConf('accountNumber') ? 'accountNumber' : undefined}
                            value={cand.fields.accountNumber ?? ''}
                            onChange={(e) =>
                              updateCandidate(cand.id, (c) => ({
                                ...c,
                                fields: { ...c.fields, accountNumber: e.target.value },
                              }))
                            }
                            className={`${lowConf('accountNumber') ? LOW_CONF_INPUT_CLASS : INPUT_CLASS} font-mono`}
                          />
                          {renderConflictPicker(
                            cand,
                            'accountNumber',
                            cand.fields.accountNumber ?? '',
                            false,
                            true
                          )}
                        </div>

                        {/* Routing Number */}
                        <div>
                          {renderFieldLabel(
                            `ai-cand-routing-${cand.id}`,
                            t.aiImportFieldRoutingNumberLabel,
                            lowConf('routingNumber')
                          )}
                          <input
                            id={`ai-cand-routing-${cand.id}`}
                            type="text"
                            data-ai-low-confidence={lowConf('routingNumber') ? 'routingNumber' : undefined}
                            value={cand.fields.routingNumber ?? ''}
                            onChange={(e) =>
                              updateCandidate(cand.id, (c) => ({
                                ...c,
                                fields: { ...c.fields, routingNumber: e.target.value },
                              }))
                            }
                            className={`${lowConf('routingNumber') ? LOW_CONF_INPUT_CLASS : INPUT_CLASS} font-mono`}
                          />
                          {renderConflictPicker(
                            cand,
                            'routingNumber',
                            cand.fields.routingNumber ?? '',
                            false,
                            true
                          )}
                        </div>

                        {/* Branch */}
                        <div>
                          {renderFieldLabel(
                            `ai-cand-branch-${cand.id}`,
                            t.aiImportFieldBranchLabel,
                            lowConf('routingOrBranch')
                          )}
                          <input
                            id={`ai-cand-branch-${cand.id}`}
                            type="text"
                            value={cand.fields.routingOrBranch ?? ''}
                            onChange={(e) =>
                              updateCandidate(cand.id, (c) => ({
                                ...c,
                                fields: { ...c.fields, routingOrBranch: e.target.value },
                              }))
                            }
                            className={INPUT_CLASS}
                          />
                        </div>

                        {/* IBAN (shown if detected) */}
                        {cand.fields.iban && (
                          <div>
                            {renderFieldLabel(
                              `ai-cand-iban-${cand.id}`,
                              t.aiImportFieldIbanLabel,
                              lowConf('iban')
                            )}
                            <input
                              id={`ai-cand-iban-${cand.id}`}
                              type="text"
                              value={cand.fields.iban}
                              onChange={(e) =>
                                updateCandidate(cand.id, (c) => ({
                                  ...c,
                                  fields: { ...c.fields, iban: e.target.value },
                                }))
                              }
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                        )}

                        {/* SWIFT/BIC (shown if detected) */}
                        {cand.fields.swiftBic && (
                          <div>
                            {renderFieldLabel(
                              `ai-cand-swift-${cand.id}`,
                              t.aiImportFieldSwiftLabel,
                              lowConf('swiftBic')
                            )}
                            <input
                              id={`ai-cand-swift-${cand.id}`}
                              type="text"
                              value={cand.fields.swiftBic}
                              onChange={(e) =>
                                updateCandidate(cand.id, (c) => ({
                                  ...c,
                                  fields: { ...c.fields, swiftBic: e.target.value },
                                }))
                              }
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                        )}

                        {/* Card Number (shown if detected) */}
                        {cand.fields.cardNumber && (
                          <div>
                            {renderFieldLabel(
                              `ai-cand-card-${cand.id}`,
                              t.aiImportFieldCardNumberLabel,
                              lowConf('cardNumber')
                            )}
                            <input
                              id={`ai-cand-card-${cand.id}`}
                              type="text"
                              value={cand.fields.cardNumber}
                              onChange={(e) =>
                                updateCandidate(cand.id, (c) => ({
                                  ...c,
                                  fields: { ...c.fields, cardNumber: e.target.value },
                                }))
                              }
                              className={`${INPUT_CLASS} font-mono`}
                            />
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        {/* Email */}
                        <div>
                          {renderFieldLabel(
                            `ai-cand-email-${cand.id}`,
                            t.aiImportFieldEmailLabel,
                            lowConf('email')
                          )}
                          <input
                            id={`ai-cand-email-${cand.id}`}
                            type="email"
                            data-ai-low-confidence={lowConf('email') ? 'email' : undefined}
                            value={cand.fields.email ?? ''}
                            onChange={(e) =>
                              updateCandidate(cand.id, (c) => ({
                                ...c,
                                fields: { ...c.fields, email: e.target.value },
                              }))
                            }
                            className={lowConf('email') ? LOW_CONF_INPUT_CLASS : INPUT_CLASS}
                          />
                          {renderConflictPicker(
                            cand,
                            'email',
                            cand.fields.email ?? '',
                            false,
                            true
                          )}
                        </div>

                        {/* Username / Handle */}
                        <div>
                          {renderFieldLabel(
                            `ai-cand-user-${cand.id}`,
                            t.aiImportFieldUsernameLabel,
                            lowConf('username')
                          )}
                          <input
                            id={`ai-cand-user-${cand.id}`}
                            type="text"
                            data-ai-low-confidence={lowConf('username') ? 'username' : undefined}
                            value={cand.fields.username ?? ''}
                            onChange={(e) =>
                              updateCandidate(cand.id, (c) => ({
                                ...c,
                                fields: { ...c.fields, username: e.target.value },
                              }))
                            }
                            className={lowConf('username') ? LOW_CONF_INPUT_CLASS : INPUT_CLASS}
                          />
                          {renderConflictPicker(
                            cand,
                            'username',
                            cand.fields.username ?? '',
                            false,
                            true
                          )}
                        </div>
                      </>
                    )}

                    {/* Masked Secret (Password / PIN / Secret) with Reveal toggle & conflict picker */}
                    <div>
                      {renderFieldLabel(
                        `ai-cand-secret-${cand.id}`,
                        t.aiImportSecretFieldLabel,
                        lowConf('password')
                      )}
                      <div className="relative">
                        <input
                          id={`ai-cand-secret-${cand.id}`}
                          type={isSecretRevealed ? 'text' : 'password'}
                          autoComplete="off"
                          data-ai-low-confidence={lowConf('password') ? 'password' : undefined}
                          value={secretVal}
                          onChange={(e) =>
                            updateCandidate(cand.id, (c) =>
                              updateCandidateSecret(c, e.target.value)
                            )
                          }
                          className={`${lowConf('password') ? LOW_CONF_INPUT_CLASS : INPUT_CLASS} pr-12 font-mono`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({
                              ...prev,
                              [cand.id]: !prev[cand.id],
                            }))
                          }
                          aria-label={isSecretRevealed ? t.hidePassword : t.showPassword}
                          className="absolute inset-y-0 right-0 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-r-xl text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                        >
                          {isSecretRevealed ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      {renderConflictPicker(
                        cand,
                        'password',
                        secretVal,
                        true,
                        isSecretRevealed
                      )}
                    </div>

                    {/* Phone (shown when detected) */}
                    {cand.fields.phoneNumber && (
                      <div>
                        {renderFieldLabel(
                          `ai-cand-phone-${cand.id}`,
                          t.aiImportFieldPhoneLabel,
                          lowConf('phoneNumber')
                        )}
                        <input
                          id={`ai-cand-phone-${cand.id}`}
                          type="tel"
                          value={cand.fields.phoneNumber}
                          onChange={(e) =>
                            updateCandidate(cand.id, (c) => ({
                              ...c,
                              fields: { ...c.fields, phoneNumber: e.target.value },
                            }))
                          }
                          className={`${lowConf('phoneNumber') ? LOW_CONF_INPUT_CLASS : INPUT_CLASS} font-mono`}
                        />
                        {renderConflictPicker(
                          cand,
                          'phoneNumber',
                          cand.fields.phoneNumber,
                          false,
                          true
                        )}
                      </div>
                    )}

                    {/* Website URL (shown if present or login category) */}
                    {(cand.fields.website || cand.categoryId === 'social' || cand.categoryId === 'email') && (
                      <div>
                        {renderFieldLabel(
                          `ai-cand-url-${cand.id}`,
                          t.aiImportWebsiteFieldLabel,
                          lowConf('website')
                        )}
                        <input
                          id={`ai-cand-url-${cand.id}`}
                          type="url"
                          value={cand.fields.website ?? ''}
                          onChange={(e) =>
                            updateCandidate(cand.id, (c) => ({
                              ...c,
                              fields: { ...c.fields, website: e.target.value },
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                    )}

                    {/* Notes (explicitly shows ONLY genuinely unassigned leftover text) */}
                    <div className="sm:col-span-2">
                      {renderFieldLabel(`ai-cand-notes-${cand.id}`, t.aiImportNotesFieldLabel, false)}
                      <input
                        id={`ai-cand-notes-${cand.id}`}
                        type="text"
                        value={cand.content}
                        placeholder={t.aiImportNotesEmptyPlaceholder}
                        onChange={(e) =>
                          updateCandidate(cand.id, (c) => ({ ...c, content: e.target.value }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Explicit Confirmation Footer */}
          <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t.aiImportNothingSavedYetNote}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={resetPreview}
              className="min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300/80 bg-white/90 px-4 py-2.5 text-[15px] sm:text-sm font-semibold text-slate-700 hover:bg-white dark:border-white/15 dark:bg-slate-800/85 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {t.aiImportCancelCta}
            </button>

            <button
              type="button"
              disabled={saving || activeCandidates.length === 0}
              onClick={() => void handleConfirmSave()}
              data-ai-import-confirm="true"
              className="inline-flex min-h-[48px] sm:min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-[15px] sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 whitespace-nowrap"
            >
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {saving
                  ? t.aiImportSavingCta
                  : t.aiImportConfirmSaveCta(activeCandidates.length)}
              </span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
