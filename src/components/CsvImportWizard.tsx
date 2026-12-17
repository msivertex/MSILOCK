import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileUp,
  Lock,
  ShieldAlert,
  X,
} from 'lucide-react';
import { VAULT_CATEGORY_IDS } from '../data/categories';
import { formatNumberForLanguage, type Translations } from '../i18n/translations';
import {
  analyzeCsvImportRows,
  autoDetectColumnMapping,
  buildSafeCsvRowPreview,
  CSV_TARGET_FIELDS,
  MAX_CSV_BYTES,
  parseCsvText,
  resolveCsvImportPlan,
  type CsvDuplicatePolicy,
  type CsvRowDecision,
  type CsvTargetField,
  type DuplicateMatchReason,
  type ParsedCsvTable,
} from '../security/csvImport';
import type { AppLanguage, VaultCategoryId, VaultEntry } from '../types/vault';

export interface CsvImportCommitResult {
  ok: boolean;
  added: number;
  error?: string;
}

interface CsvPostImportSummary {
  added: number;
  skipped: number;
  failed: number;
}

interface CsvImportWizardProps {
  t: Translations;
  language?: AppLanguage;
  existingEntries: VaultEntry[];
  onImportEntries: (entries: VaultEntry[]) => Promise<CsvImportCommitResult>;
  onMakeBackupFirst?: () => void;
}

type WizardStep = 'upload' | 'map' | 'review';

const INITIAL_PREVIEW_LIMIT = 25;

const SENSITIVE_CSV_HEADER_PATTERN =
  /pass|pwd|pin|secret|token|key|cvv|cvc|otp|totp|seed|recovery|backup|code|card|account|iban|routing|note|extra|পাসওয়ার্ড|পিন|সিক্রেট|টোকেন|কার্ড|অ্যাকাউন্ট|নোট/i;

function isSensitiveCsvSampleColumn(header: string, target: CsvTargetField): boolean {
  if (target === 'password' || target === 'accountNumber' || target === 'notes') {
    return true;
  }
  return SENSITIVE_CSV_HEADER_PATTERN.test(header);
}

function formatDuplicateReasons(reasons: DuplicateMatchReason[], t: Translations): string {
  const labels = reasons.map((r) => {
    if (r === 'title_identity') return t.importDupReasonTitleIdentity;
    if (r === 'website_identity') return t.importDupReasonWebsiteIdentity;
    return t.importDupReasonSameSecret;
  });
  return labels.join(' · ');
}

export const CsvImportWizard: React.FC<CsvImportWizardProps> = ({
  t,
  language = 'en',
  existingEntries,
  onImportEntries,
  onMakeBackupFirst,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<WizardStep>('upload');
  const [fileName, setFileName] = useState<string>('');
  const [table, setTable] = useState<ParsedCsvTable | null>(null);
  const [mapping, setMapping] = useState<CsvTargetField[]>([]);
  const [defaultCategory, setDefaultCategory] = useState<VaultCategoryId>('social');
  const [duplicatePolicy, setDuplicatePolicy] = useState<CsvDuplicatePolicy>('skip');
  const [rowOverrides, setRowOverrides] = useState<Record<number, CsvRowDecision>>({});
  const [showAllRows, setShowAllRows] = useState(false);
  const [revealSensitiveSamples, setRevealSensitiveSamples] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [postImportSummary, setPostImportSummary] = useState<CsvPostImportSummary | null>(null);

  const preview = useMemo(() => {
    if (!table) return null;
    return analyzeCsvImportRows(table, mapping, defaultCategory, existingEntries);
  }, [table, mapping, defaultCategory, existingEntries]);

  const commitPlan = useMemo(() => {
    if (!preview) return null;
    return resolveCsvImportPlan(preview, duplicatePolicy, rowOverrides);
  }, [preview, duplicatePolicy, rowOverrides]);

  const safeRowPreviews = useMemo(() => {
    if (!preview) return [];
    return preview.candidates.map((c) => buildSafeCsvRowPreview(c));
  }, [preview]);

  const hasAnyMappedColumn = useMemo(
    () => mapping.some((m) => m !== 'ignore'),
    [mapping]
  );

  const handlePickFile = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setPostImportSummary(null);
    if (file.size > MAX_CSV_BYTES) {
      setError(t.csvErrorTooLarge);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseCsvText(text);
      if (!parsed.ok) {
        if (parsed.code === 'empty') setError(t.csvErrorEmpty);
        else if (parsed.code === 'no_rows') setError(t.csvErrorNoRows);
        else if (parsed.code === 'malformed_quotes') setError(t.csvErrorMalformed);
        else setError(t.csvErrorTooLarge);
        return;
      }
      setFileName(file.name);
      setTable(parsed.table);
      setMapping(autoDetectColumnMapping(parsed.table.headers));
      setDuplicatePolicy('skip');
      setRowOverrides({});
      setShowAllRows(false);
      setRevealSensitiveSamples(false);
      setStep('map');
    } catch {
      setError(t.csvErrorMalformed);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const resetWizard = () => {
    setStep('upload');
    setFileName('');
    setTable(null);
    setMapping([]);
    setDuplicatePolicy('skip');
    setRowOverrides({});
    setShowAllRows(false);
    setRevealSensitiveSamples(false);
    setError(null);
  };

  const handleBulkPolicyChange = (nextPolicy: CsvDuplicatePolicy) => {
    setDuplicatePolicy(nextPolicy);
    setRowOverrides({});
  };

  const toggleRowDecision = (rowIndex: number, currentDecision: CsvRowDecision) => {
    const nextDecision: CsvRowDecision = currentDecision === 'import' ? 'skip' : 'import';
    setRowOverrides((prev) => ({
      ...prev,
      [rowIndex]: nextDecision,
    }));
  };

  const handleConfirmImport = async () => {
    if (!commitPlan || commitPlan.entries.length === 0 || importing) return;
    setImporting(true);
    setError(null);
    try {
      const result = await onImportEntries(commitPlan.entries);
      if (!result.ok) {
        setError(result.error || t.csvImportFailedError);
        return;
      }
      const totalSkipped =
        commitPlan.skippedDuplicatesCount +
        commitPlan.skippedInvalidCount +
        commitPlan.skippedManualCount;
      resetWizard();
      setPostImportSummary({
        added: result.added,
        skipped: totalSkipped,
        failed: 0,
      });
    } catch {
      setError(t.csvImportFailedError);
    } finally {
      setImporting(false);
    }
  };

  const getFieldLabel = (field: CsvTargetField): string => t.csvFieldLabels[field];
  const duplicateCount = preview
    ? preview.duplicateExistingCount + preview.duplicateInCsvCount
    : 0;
  const missingInfoCount = preview
    ? preview.missingTitleCount + preview.missingUsernameCount
    : 0;
  const visibleRows = showAllRows
    ? safeRowPreviews
    : safeRowPreviews.slice(0, INITIAL_PREVIEW_LIMIT);

  return (
    <section
      data-backup-section="csv"
      className="msi-card rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 min-w-0"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300">
            <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <h2 className="text-[18.5px] sm:text-lg font-bold text-slate-900 dark:text-slate-50">
              {t.csvTitle}
            </h2>
            <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t.csvSubtitle}
            </p>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="inline-flex items-center gap-1.5 font-mono text-[13px] sm:text-xs text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
          {(['upload', 'map', 'review'] as const).map((s, idx) => {
            const active = step === s;
            const passed =
              (step === 'map' && idx === 0) || (step === 'review' && idx < 2);
            return (
              <span
                key={s}
                className={`rounded-lg px-2.5 sm:px-2 py-1 font-semibold ${
                  active
                    ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950'
                    : passed
                      ? 'bg-teal-500/15 text-teal-800 dark:text-teal-200'
                      : 'bg-slate-200/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400'
                }`}
              >
                {idx + 1}/3
              </span>
            );
          })}
        </div>
      </div>

      {/* Zero-Server Privacy Note */}
      <div className="glass-inset flex items-start gap-2.5 rounded-xl px-3.5 py-3 sm:py-2.5 text-[14px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
        <Lock
          className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300"
          aria-hidden="true"
        />
        <span>{t.csvPrivacyNote}</span>
      </div>

      {/* Plaintext CSV Safety Warning + Make Backup First CTA */}
      <div className="rounded-xl border border-amber-300/70 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-500/15 p-3.5 space-y-2.5">
        <div className="flex items-start gap-2.5">
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
            aria-hidden="true"
          />
          <div className="space-y-1 min-w-0">
            <p className="text-[14.5px] sm:text-xs font-bold text-amber-950 dark:text-amber-100">
              {t.importSafetyPlaintextTitle}
            </p>
            <p className="text-[14px] sm:text-xs leading-relaxed text-amber-900 dark:text-amber-200/90">
              {t.importSafetyPlaintextBody}
            </p>
          </div>
        </div>
        {onMakeBackupFirst && (
          <div>
            <button
              type="button"
              onClick={onMakeBackupFirst}
              className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400/70 dark:border-amber-400/40 bg-white/90 dark:bg-slate-900/70 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-amber-950 dark:text-amber-200 transition-colors hover:bg-white dark:hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 whitespace-nowrap"
            >
              <Download className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.importSafetyBackupFirstCta}</span>
            </button>
          </div>
        )}
      </div>

      {/* Post-Import Summary Banner */}
      {postImportSummary && step === 'upload' && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300/70 dark:border-emerald-400/30 bg-emerald-50/90 dark:bg-emerald-500/15 p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300"
                aria-hidden="true"
              />
              <h3 className="text-[15.5px] sm:text-sm font-bold text-emerald-950 dark:text-emerald-100">
                {t.importSummaryTitle}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setPostImportSummary(null)}
              className="inline-flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-lg text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              aria-label={t.importSummaryDismissCta}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[13.5px] sm:text-xs">
            <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-3 py-2">
              <p className="text-[12.5px] sm:text-[11px] text-slate-600 dark:text-slate-400">{t.importSummaryAdded}</p>
              <p className="font-mono text-lg sm:text-base font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">
                {postImportSummary.added}
              </p>
            </div>
            <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-3 py-2">
              <p className="text-[12.5px] sm:text-[11px] text-slate-600 dark:text-slate-400">{t.importSummarySkipped}</p>
              <p className="font-mono text-lg sm:text-base font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                {postImportSummary.skipped}
              </p>
            </div>
            <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-3 py-2">
              <p className="text-[12.5px] sm:text-[11px] text-slate-600 dark:text-slate-400">{t.importSummaryFailed}</p>
              <p className="font-mono text-lg sm:text-base font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                {postImportSummary.failed}
              </p>
            </div>
          </div>

          <p className="text-[14px] sm:text-xs font-semibold text-amber-900 dark:text-amber-200">
            {t.importSummaryDeleteCsvReminder}
          </p>
          <p className="text-[13px] sm:text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
            {t.importSafetyNoUndoNote}
          </p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 text-[14px] sm:text-xs font-medium text-red-800 dark:text-red-200"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
            aria-hidden="true"
          />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: Select CSV */}
      {step === 'upload' && (
        <div className="glass-inset rounded-2xl border-dashed px-4 sm:px-5 py-6 sm:py-8 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/85 dark:bg-slate-800/85 border border-slate-200/80 dark:border-white/12 text-teal-700 dark:text-teal-300">
            <FileUp className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-[16px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.csvPickHeading}
            </p>
            <p className="mx-auto max-w-md text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t.csvPickHint}
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv,text/plain"
            onChange={(e) => void handlePickFile(e.target.files?.[0] ?? null)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-5 py-2.5 text-[15px] sm:text-sm font-semibold text-white dark:text-slate-950 shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap"
          >
            <FileUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.csvPickCta}</span>
          </button>
        </div>
      )}

      {/* STEP 2: Map Columns & Target Category */}
      {step === 'map' && table && (
        <div className="space-y-4 sm:space-y-5">
          <div className="glass-inset flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-[14px] sm:text-xs">
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900 dark:text-slate-100">{fileName}</p>
              <p className="mt-0.5 font-mono text-[13px] sm:text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                {t.csvDetectedSummary(table.headers.length, table.rows.length)}
              </p>
            </div>
            <button
              type="button"
              onClick={resetWizard}
              className="min-h-[46px] sm:min-h-[44px] rounded-lg border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-3.5 sm:px-3 py-1.5 text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap"
            >
              {t.restoreClearSelection}
            </button>
          </div>

          {/* Default Category */}
          <div className="space-y-1.5">
            <label
              htmlFor="csv-default-category"
              className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              {t.csvDefaultCategoryLabel}
            </label>
            <select
              id="csv-default-category"
              value={defaultCategory}
              onChange={(e) => {
                setDefaultCategory(e.target.value as VaultCategoryId);
                setRowOverrides({});
              }}
              className="min-h-[50px] sm:min-h-[44px] w-full sm:w-72 rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-900/90 px-3.5 py-2 text-base sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            >
              {VAULT_CATEGORY_IDS.map((catId) => (
                <option key={catId} value={catId}>
                  {t.categories[catId].name}
                </option>
              ))}
            </select>
            <p className="text-[13px] sm:text-[11px] text-slate-500 dark:text-slate-400">
              {t.csvDefaultCategoryHint}
            </p>
          </div>

          {/* Column Mapping Rows (S3: sensitive sample values masked by default) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200">
                {t.csvColumnMappingTitle}
              </p>
              <button
                type="button"
                onClick={() => setRevealSensitiveSamples((prev) => !prev)}
                className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-3.5 sm:px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap"
              >
                {revealSensitiveSamples ? (
                  <EyeOff className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {revealSensitiveSamples ? t.csvHideSamplesCta : t.csvRevealSamplesCta}
                </span>
              </button>
            </div>
            <div className="glass-inset divide-y divide-slate-200/70 dark:divide-white/10 rounded-xl">
              {table.headers.map((header, idx) => {
                const sampleVal =
                  table.rows.find((r) => (r[idx] ?? '').trim().length > 0)?.[idx] ?? '';
                const isSecretCol = isSensitiveCsvSampleColumn(header, mapping[idx] ?? 'ignore');
                return (
                  <div
                    key={`${header}-${idx}`}
                    className="flex flex-col gap-2 p-3.5 sm:p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {header}
                      </p>
                      <p className="truncate font-mono text-[13.5px] sm:text-xs text-slate-500 dark:text-slate-400">
                        {sampleVal
                          ? isSecretCol && !revealSensitiveSamples
                            ? '••••••••'
                            : sampleVal.slice(0, 60)
                          : '—'}
                      </p>
                    </div>
                    <select
                      aria-label={header}
                      value={mapping[idx] ?? 'ignore'}
                      onChange={(e) => {
                        const next = [...mapping];
                        next[idx] = e.target.value as CsvTargetField;
                        setMapping(next);
                        setRowOverrides({});
                      }}
                      className="min-h-[48px] sm:min-h-[44px] w-full sm:w-56 rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-900/90 px-3 py-2 text-base sm:text-xs font-semibold text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    >
                      {CSV_TARGET_FIELDS.map((field) => (
                        <option key={field} value={field}>
                          {getFieldLabel(field)}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={resetWizard}
              className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 py-2 text-[15px] sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.cancel}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!hasAnyMappedColumn) {
                  setError(t.csvErrorNoMappedColumns);
                  return;
                }
                setError(null);
                setStep('review');
              }}
              className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-5 py-2 text-[15px] sm:text-sm font-semibold text-white dark:text-slate-950 shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap"
            >
              <span>{t.csvContinueReviewCta}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Pre-Import Masked Review, Warnings, Duplicates & Per-Row Controls */}
      {step === 'review' && preview && commitPlan && (
        <div className="space-y-4 sm:space-y-5">
          {/* Metrics Summary */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-5">
            <div className="glass-inset rounded-xl p-3">
              <p className="text-[13px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t.importStatToAdd}
              </p>
              <p className="mt-1 font-mono text-xl sm:text-lg font-bold text-teal-800 dark:text-teal-300 tabular-nums">
                {formatNumberForLanguage(commitPlan.toAddCount, language)}
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3">
              <p className="text-[13px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t.csvStatDuplicates}
              </p>
              <p className="mt-1 font-mono text-xl sm:text-lg font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                {formatNumberForLanguage(duplicateCount, language)}
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3">
              <p className="text-[13px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t.csvStatWeak}
              </p>
              <p className="mt-1 font-mono text-xl sm:text-lg font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                {formatNumberForLanguage(preview.weakPasswordCount, language)}
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3">
              <p className="text-[13px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t.importStatMissingInfo}
              </p>
              <p className="mt-1 font-mono text-xl sm:text-lg font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                {formatNumberForLanguage(missingInfoCount, language)}
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3 col-span-2 sm:col-span-1">
              <p className="text-[13px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t.importStatInvalidSkipped}
              </p>
              <p className="mt-1 font-mono text-xl sm:text-lg font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                {formatNumberForLanguage(preview.invalidRowCount, language)}
              </p>
            </div>
          </div>

          {/* Secondary Metadata: Categories, New Tags, 2FA hints, Masked Guarantee */}
          <div className="glass-inset rounded-xl px-3.5 py-3 sm:py-2.5 space-y-1 text-[14px] sm:text-xs text-slate-600 dark:text-slate-300">
            <p className="font-medium text-slate-700 dark:text-slate-200">
              {t.importSafetySecretsMaskedNote}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] sm:text-[11px] text-slate-600 dark:text-slate-400">
              {preview.categoriesUsed.length > 0 && (
                <span>{t.importMetaCategoriesUsed(preview.categoriesUsed.length)}</span>
              )}
              {preview.totpHintCount > 0 && (
                <span className="font-semibold text-teal-800 dark:text-teal-300">
                  {t.importMetaTotpHints(preview.totpHintCount)}
                </span>
              )}
              {preview.newTagsToCreate.length > 0 && (
                <span>
                  {t.importMetaNewTags(
                    preview.newTagsToCreate.slice(0, 8).join(', ') +
                      (preview.newTagsToCreate.length > 8
                        ? ` (+${preview.newTagsToCreate.length - 8})`
                        : '')
                  )}
                </span>
              )}
            </div>
          </div>

          {/* Bulk Duplicate Handling Control */}
          {duplicateCount > 0 && (
            <div className="rounded-xl border border-amber-300/70 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-500/15 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="text-[14.5px] sm:text-xs font-semibold text-amber-950 dark:text-amber-200">
                    {t.csvDuplicatesDetectedTitle(duplicateCount)}
                  </p>
                  <p className="text-[14px] sm:text-xs leading-relaxed text-amber-900 dark:text-amber-300/90">
                    {t.csvDuplicatesDetectedHint}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleBulkPolicyChange('skip')}
                  className={`min-h-[46px] sm:min-h-[44px] rounded-xl border px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap ${
                    duplicatePolicy === 'skip'
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-amber-300/80 dark:border-amber-400/35 bg-white/85 dark:bg-slate-900/60 text-slate-800 dark:text-slate-100 hover:bg-amber-100/60'
                  }`}
                >
                  {t.csvPolicySkipDuplicates}
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkPolicyChange('import_all')}
                  className={`min-h-[46px] sm:min-h-[44px] rounded-xl border px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap ${
                    duplicatePolicy === 'import_all'
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                      : 'border-amber-300/80 dark:border-amber-400/35 bg-white/85 dark:bg-slate-900/60 text-slate-800 dark:text-slate-100 hover:bg-amber-100/60'
                  }`}
                >
                  {t.csvPolicyImportAll}
                </button>
              </div>
            </div>
          )}

          {/* Masked Row-by-Row Preview with Per-Row Import/Skip Controls */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200">
                {t.csvPreviewSampleTitle(visibleRows.length, safeRowPreviews.length)}
              </p>
              {safeRowPreviews.length > INITIAL_PREVIEW_LIMIT && (
                <button
                  type="button"
                  onClick={() => setShowAllRows((prev) => !prev)}
                  className="min-h-[44px] text-[13.5px] sm:text-xs font-semibold text-teal-800 dark:text-teal-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-md px-2"
                >
                  {showAllRows
                    ? t.importShowFewerRowsCta
                    : t.importShowAllRowsCta(safeRowPreviews.length)}
                </button>
              )}
            </div>

            <div className="glass-inset max-h-96 overflow-y-auto divide-y divide-slate-200/70 dark:divide-white/10 rounded-xl">
              {visibleRows.map((row) => {
                const isDup = row.isDuplicateExisting || row.isDuplicateInCsv;
                const defaultDecision: CsvRowDecision =
                  row.isInvalid || row.isBlank || (duplicatePolicy === 'skip' && isDup)
                    ? 'skip'
                    : 'import';
                const effectiveDecision: CsvRowDecision =
                  row.isInvalid || row.isBlank
                    ? 'skip'
                    : (rowOverrides[row.rowIndex] ?? defaultDecision);
                const willSkip = effectiveDecision === 'skip';

                return (
                  <div
                    key={row.rowIndex}
                    className={`flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between ${
                      willSkip ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono text-[13px] sm:text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          #{row.rowIndex}
                        </span>
                        <p className="truncate text-[15px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {row.title}
                        </p>
                        {row.hasPassword && !row.isInvalid && (
                          <span className="font-mono text-[13px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                            ••••••••
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[13.5px] sm:text-xs text-slate-500 dark:text-slate-400">
                        {t.categories[row.categoryId].name}
                        {row.nonSecretSubtitle ? ` · ${row.nonSecretSubtitle}` : ''}
                      </p>

                      {/* Warning / Status Text Labels (zero pills) */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] sm:text-[11px]">
                        {row.isInvalid && (
                          <span className="font-semibold text-red-700 dark:text-red-400">
                            {row.invalidReason === 'cell_too_large'
                              ? t.importBadgeInvalidOversized
                              : t.importBadgeInvalidBlank}
                          </span>
                        )}
                        {isDup && !row.isInvalid && (
                          <span className="font-semibold text-amber-800 dark:text-amber-300">
                            {t.csvDuplicateBadge}: {formatDuplicateReasons(row.duplicateReasons, t)}
                          </span>
                        )}
                        {row.hasWeakPassword && (
                          <span className="font-semibold text-amber-800 dark:text-amber-300">
                            {t.healthWeakBadge}
                          </span>
                        )}
                        {row.missingTitle && (
                          <span className="font-medium text-slate-600 dark:text-slate-400">
                            {t.importBadgeMissingTitle}
                          </span>
                        )}
                        {row.missingUsername && (
                          <span className="font-medium text-slate-600 dark:text-slate-400">
                            {t.importBadgeMissingUsername}
                          </span>
                        )}
                        {row.hasTotpHint && (
                          <span className="font-medium text-teal-800 dark:text-teal-300">
                            {t.importBadgeTotpHint}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {row.isInvalid || row.isBlank ? (
                        <span className="text-[13.5px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {t.importBadgeSkipped}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleRowDecision(row.rowIndex, effectiveDecision)}
                          aria-pressed={effectiveDecision === 'import'}
                          className={`inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 sm:px-3 py-2 sm:py-1.5 text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap ${
                            effectiveDecision === 'import'
                              ? 'border-teal-600/60 dark:border-teal-400/50 bg-teal-500/15 text-teal-900 dark:text-teal-200 hover:bg-teal-500/25'
                              : 'border-slate-300/80 dark:border-white/15 bg-white/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                          }`}
                        >
                          {effectiveDecision === 'import' && (
                            <CheckCircle2 className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {effectiveDecision === 'import'
                              ? t.importRowDecisionImport
                              : t.importRowDecisionSkip}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Honest No-Undo Note */}
          <p className="text-[13px] sm:text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {t.importSafetyNoUndoNote}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setStep('map')}
                disabled={importing}
                className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 py-2 text-[15px] sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.back}</span>
              </button>
              <button
                type="button"
                onClick={resetWizard}
                disabled={importing}
                className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 py-2 text-[15px] sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap"
              >
                <span>{t.cancel}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleConfirmImport()}
              disabled={importing || commitPlan.toAddCount === 0}
              className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 dark:bg-teal-500 px-5 py-2 text-[15px] sm:text-sm font-semibold text-white dark:text-slate-950 transition-colors hover:bg-teal-800 dark:hover:bg-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {importing
                  ? t.csvImportingCta
                  : t.csvConfirmImportCta(commitPlan.toAddCount)}
              </span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
