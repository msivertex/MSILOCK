import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileUp,
  KeyRound,
  Printer,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { CATEGORY_DEFINITIONS, VAULT_CATEGORY_IDS } from '../data/categories';
import {
  formatNumberForLanguage,
  formatTimestamp,
  type Translations,
} from '../i18n/translations';
import {
  analyzeBackupMergePreview,
  createEncryptedBackupFile,
  decryptBackupArchive,
  MAX_BACKUP_FILE_BYTES,
  parseBackupFileText,
  type BackupDuplicateReason,
  type BackupMergePolicy,
  type BackupReminderState,
  type DecryptedBackupPreview,
} from '../security/backup';
import { evaluatePasswordStrength } from '../security/crypto';
import {
  formatRecoveryKey,
  generateRecoveryKey,
  isValidRecoveryKeyFormat,
  normalizeRecoveryKey,
  pickVerificationGroupIndices,
  splitRecoveryKeyGroups,
} from '../security/recoveryKey';
import {
  evaluateLastBackupStatus,
  formatRelativeBackupAge,
} from '../security/securityChecklist';
import { getAuthFeatureVisibility, type AuthMode } from '../security/authMode';
import type {
  AppLanguage,
  CustomCategory,
  SelfkeepBackupFile,
  VaultEntry,
  VaultMetadata,
  VaultPayload,
} from '../types/vault';
import { AiImportPanel } from './AiImportPanel';
import { CsvImportWizard, type CsvImportCommitResult } from './CsvImportWizard';

export interface RestoreApplyResult {
  ok: boolean;
  added: number;
  updated: number;
  skipped: number;
  addedTotp: number;
  error?: string;
}

interface RestorePostSummary {
  mode: 'merge' | 'overwrite';
  added: number;
  updated: number;
  skipped: number;
  addedTotp: number;
  failed: number;
}

function formatBackupDupReasons(reasons: BackupDuplicateReason[], t: Translations): string {
  return reasons
    .map((r) => {
      if (r === 'same_id_unchanged') return t.importDupReasonSameIdUnchanged;
      if (r === 'title_identity') return t.importDupReasonTitleIdentity;
      if (r === 'website_identity') return t.importDupReasonWebsiteIdentity;
      return t.importDupReasonSameSecret;
    })
    .join(' · ');
}

interface BackupRecoveryViewProps {
  t: Translations;
  language: AppLanguage;
  metadata: VaultMetadata;
  vault: VaultPayload;
  reminderState: BackupReminderState;
  onCopy: (text: string) => Promise<void>;
  onActivateRecoveryKey: (formattedRecoveryKey: string) => Promise<void>;
  onTestRecoveryKey: (candidateKey: string) => Promise<boolean>;
  onRecordBackupExport: (exportedAt: number) => Promise<void>;
  onSnoozeReminder: () => Promise<void>;
  onApplyRestore: (
    preview: DecryptedBackupPreview,
    mode: 'merge' | 'overwrite',
    mergePolicy: BackupMergePolicy
  ) => Promise<RestoreApplyResult>;
  onImportCsvEntries: (entries: VaultEntry[]) => Promise<CsvImportCommitResult>;
  onImportAiEntries?: (entries: VaultEntry[]) => Promise<CsvImportCommitResult>;
  customCategories?: CustomCategory[];
  authMode?: AuthMode;
}

const INPUT_CLASS =
  'min-h-[50px] sm:min-h-[46px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/60 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60';

export const BackupRecoveryView: React.FC<BackupRecoveryViewProps> = ({
  t,
  language,
  metadata,
  vault,
  reminderState,
  onCopy,
  onActivateRecoveryKey,
  onTestRecoveryKey,
  onRecordBackupExport,
  onSnoozeReminder,
  onApplyRestore,
  onImportCsvEntries,
  onImportAiEntries,
  customCategories,
  authMode = 'offline',
}) => {
  const authVisibility = getAuthFeatureVisibility(authMode);
  const exportSectionRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Recovery Key Setup / Regeneration state
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [verifyIndices, setVerifyIndices] = useState<[number, number]>([2, 5]);
  const [verifyInput1, setVerifyInput1] = useState('');
  const [verifyInput2, setVerifyInput2] = useState('');
  const [replaceKeyConfirmInput, setReplaceKeyConfirmInput] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [savingRecoveryKey, setSavingRecoveryKey] = useState(false);

  // Re-verify existing Recovery Key state
  const [showReverify, setShowReverify] = useState(false);
  const [reverifyInput, setReverifyInput] = useState('');
  const [reverifyChecking, setReverifyChecking] = useState(false);
  const [reverifyResult, setReverifyResult] = useState<'ok' | 'fail' | null>(null);

  // Encrypted Backup Export state
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [exportConfirm, setExportConfirm] = useState('');
  const [showExportPass, setShowExportPass] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Encrypted Backup Restore state
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [parsedBackup, setParsedBackup] = useState<SelfkeepBackupFile | null>(null);
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [showRestorePass, setShowRestorePass] = useState(false);
  const [decryptingRestore, setDecryptingRestore] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restorePreview, setRestorePreview] = useState<DecryptedBackupPreview | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'overwrite'>('merge');
  const [mergePolicy, setMergePolicy] = useState<BackupMergePolicy>('skip_duplicates');
  const [showAllMergeRows, setShowAllMergeRows] = useState(false);
  const [overwriteConfirmInput, setOverwriteConfirmInput] = useState('');
  const [applyingRestore, setApplyingRestore] = useState(false);
  const [postRestoreSummary, setPostRestoreSummary] = useState<RestorePostSummary | null>(null);

  const exportStrength = useMemo(
    () => evaluatePasswordStrength(exportPassphrase),
    [exportPassphrase]
  );

  const mergeAnalysis = useMemo(() => {
    if (!restorePreview) return null;
    return analyzeBackupMergePreview(vault, restorePreview);
  }, [vault, restorePreview]);

  const barColors: Record<number, string> = {
    1: 'bg-red-500',
    2: 'bg-amber-500',
    3: 'bg-teal-500',
    4: 'bg-emerald-500',
  };

  const labelColors: Record<number, string> = {
    0: 'text-slate-500 dark:text-slate-400',
    1: 'text-red-700 dark:text-red-400',
    2: 'text-amber-700 dark:text-amber-400',
    3: 'text-teal-700 dark:text-teal-300',
    4: 'text-emerald-700 dark:text-emerald-300',
  };

  const normalizedReplaceKeyInput = replaceKeyConfirmInput.trim();
  const isReplaceKeyConfirmed =
    !metadata.recoveryKeyConfigured ||
    normalizedReplaceKeyInput.toUpperCase() === 'REPLACE' ||
    normalizedReplaceKeyInput === 'প্রতিস্থাপন';

  const normalizedOverwriteInput = overwriteConfirmInput.trim();
  const isOverwriteConfirmed =
    restoreMode !== 'overwrite' ||
    normalizedOverwriteInput.toUpperCase() === 'OVERWRITE' ||
    normalizedOverwriteInput === 'ওভাররাইট';

  const startRecoveryKeyFlow = () => {
    setPendingKey(generateRecoveryKey());
    setVerifyIndices(pickVerificationGroupIndices());
    setVerifyInput1('');
    setVerifyInput2('');
    setReplaceKeyConfirmInput('');
    setVerifyError(null);
    setShowReverify(false);
    setReverifyResult(null);
  };

  const cancelRecoveryKeyFlow = () => {
    setPendingKey(null);
    setVerifyInput1('');
    setVerifyInput2('');
    setReplaceKeyConfirmInput('');
    setVerifyError(null);
  };

  const handleVerifyAndActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingKey || savingRecoveryKey || !isReplaceKeyConfirmed) return;
    setVerifyError(null);

    const groups = splitRecoveryKeyGroups(pendingKey);
    const expected1 = groups[verifyIndices[0] - 1];
    const expected2 = groups[verifyIndices[1] - 1];

    if (
      normalizeRecoveryKey(verifyInput1) !== expected1 ||
      normalizeRecoveryKey(verifyInput2) !== expected2
    ) {
      setVerifyError(t.recoveryVerifyMismatchError);
      return;
    }

    setSavingRecoveryKey(true);
    try {
      await onActivateRecoveryKey(pendingKey);
      setPendingKey(null);
      setVerifyInput1('');
      setVerifyInput2('');
      setReplaceKeyConfirmInput('');
    } catch (err) {
      setVerifyError(
        err instanceof Error && err.message ? err.message : t.storageSaveFailedNotice
      );
    } finally {
      setSavingRecoveryKey(false);
    }
  };

  const handleReverifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reverifyChecking) return;
    setReverifyResult(null);
    if (!isValidRecoveryKeyFormat(reverifyInput)) {
      setReverifyInput('');
      setReverifyResult('fail');
      return;
    }
    setReverifyChecking(true);
    try {
      const ok = await onTestRecoveryKey(reverifyInput);
      setReverifyResult(ok ? 'ok' : 'fail');
      setReverifyInput('');
    } finally {
      setReverifyChecking(false);
    }
  };

  const handleExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exporting) return;
    setExportError(null);

    if (exportPassphrase.length < 8) {
      setExportError(t.exportPassphraseShortError);
      return;
    }
    if (exportPassphrase !== exportConfirm) {
      setExportError(t.exportPassphraseMismatchError);
      return;
    }

    setExporting(true);
    try {
      const { file, jsonText, filename } = await createEncryptedBackupFile(vault, exportPassphrase);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      setExportPassphrase('');
      setExportConfirm('');
      await onRecordBackupExport(file.exportedAt);
    } finally {
      setExporting(false);
    }
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setRestoreError(null);
    setRestorePreview(null);
    setPostRestoreSummary(null);
    setMergePolicy('skip_duplicates');
    setShowAllMergeRows(false);
    setRestorePassphrase('');
    setSelectedFileName(file.name);

    if (file.size > MAX_BACKUP_FILE_BYTES) {
      setParsedBackup(null);
      setRestoreError(t.restoreErrorFileTooLarge);
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseBackupFileText(text);
      if (!parsed.ok) {
        setParsedBackup(null);
        if (parsed.code === 'file_too_large') {
          setRestoreError(t.restoreErrorFileTooLarge);
        } else if (parsed.code === 'invalid_json') {
          setRestoreError(t.restoreErrorInvalidJson);
        } else if (parsed.code === 'invalid_format') {
          setRestoreError(t.restoreErrorInvalidFormat);
        } else if (parsed.code === 'unsupported_schema') {
          setRestoreError(t.restoreErrorUnsupportedSchema(parsed.detectedVersion));
        } else if (parsed.code === 'invalid_kdf_iterations') {
          setRestoreError(t.restoreErrorInvalidKdf);
        } else if (parsed.code === 'invalid_cipher') {
          setRestoreError(t.restoreErrorInvalidCipher);
        } else if (parsed.code === 'invalid_iv_or_salt') {
          setRestoreError(t.restoreErrorInvalidIvOrSalt);
        } else {
          setRestoreError(t.restoreErrorCorrupted);
        }
        return;
      }
      setParsedBackup(parsed.backup);
    } catch {
      setParsedBackup(null);
      setRestoreError(t.restoreErrorInvalidJson);
    }
  };

  const handleDecryptPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedBackup || decryptingRestore) return;
    setRestoreError(null);

    if (!restorePassphrase) {
      setRestoreError(t.restoreErrorWrongPassphrase);
      return;
    }

    setDecryptingRestore(true);
    try {
      const preview = await decryptBackupArchive(parsedBackup, restorePassphrase);
      setRestorePreview(preview);
      setMergePolicy('skip_duplicates');
      setShowAllMergeRows(false);
      setRestorePassphrase('');
      setShowRestorePass(false);
      setOverwriteConfirmInput('');
    } catch {
      setRestorePassphrase('');
      setShowRestorePass(false);
      setRestoreError(t.restoreErrorWrongPassphrase);
    } finally {
      setDecryptingRestore(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restorePreview || applyingRestore || !isOverwriteConfirmed) return;
    setApplyingRestore(true);
    setRestoreError(null);
    try {
      const result = await onApplyRestore(restorePreview, restoreMode, mergePolicy);
      if (!result.ok) {
        setRestoreError(result.error || t.restoreFailedError);
        return;
      }
      const modeApplied = restoreMode;
      setRestorePreview(null);
      setParsedBackup(null);
      setSelectedFileName(null);
      setRestorePassphrase('');
      setOverwriteConfirmInput('');
      setMergePolicy('skip_duplicates');
      setShowAllMergeRows(false);
      setRestoreError(null);
      setPostRestoreSummary({
        mode: modeApplied,
        added: result.added,
        updated: result.updated,
        skipped: result.skipped,
        addedTotp: result.addedTotp,
        failed: 0,
      });
    } catch {
      setRestoreError(t.restoreFailedError);
    } finally {
      setApplyingRestore(false);
    }
  };

  const resetRestoreSelection = () => {
    setSelectedFileName(null);
    setParsedBackup(null);
    setRestorePassphrase('');
    setShowRestorePass(false);
    setRestorePreview(null);
    setMergePolicy('skip_duplicates');
    setShowAllMergeRows(false);
    setOverwriteConfirmInput('');
    setRestoreError(null);
  };

  const scrollToExport = () => {
    exportSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pendingGroups = pendingKey ? splitRecoveryKeyGroups(pendingKey) : [];
  const lastBackupStatus = evaluateLastBackupStatus(metadata.lastBackupAt);
  const relativeBackupAge = formatRelativeBackupAge(lastBackupStatus, t);
  const formattedLastBackup = lastBackupStatus.lastBackupAt
    ? formatTimestamp(lastBackupStatus.lastBackupAt, language)
    : null;

  if (
    !authVisibility.showExport &&
    !authVisibility.showImport &&
    !authVisibility.showRecovery
  ) {
    return null;
  }

  return (
    <div className="w-full max-w-full min-w-0 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="min-w-0">
        <h1 className="text-[24px] font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
          {t.backupViewTitle}
        </h1>
        <p className="mt-1 max-w-2xl text-[15px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {t.backupViewSubtitle}
        </p>
      </div>

      {/* Calm 30-Day Backup Reminder Card */}
      {reminderState.shouldRemind && (
        <section
          role="status"
          data-backup-section="reminder"
          className="msi-card flex flex-col gap-3.5 sm:gap-4 rounded-2xl border-amber-300/75 dark:border-amber-400/30 bg-amber-50/85 dark:bg-amber-500/12 p-4 sm:p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="msi-icon-tile h-10 w-10 shrink-0 bg-amber-500/15 text-amber-800 dark:bg-amber-400/18 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1 min-w-0">
              <h2 className="text-[15.5px] sm:text-sm font-bold text-amber-950 dark:text-amber-100">
                {reminderState.reason === 'overdue' && reminderState.daysSinceBackup !== null
                  ? t.reminderBannerOverdueTitle(reminderState.daysSinceBackup)
                  : t.reminderBannerNeverTitle}
              </h2>
              <p className="text-[14px] sm:text-xs leading-relaxed text-amber-900 dark:text-amber-200/90">
                {reminderState.reason === 'overdue'
                  ? t.reminderBannerOverdueBody
                  : t.reminderBannerNeverBody}
              </p>
              <p className="text-[13px] sm:text-[11px] font-mono tabular-nums text-amber-800 dark:text-amber-300">
                {t.lastBackupLabel}:{' '}
                {formattedLastBackup
                  ? t.lastBackupTimestampLine(formattedLastBackup, relativeBackupAge)
                  : t.lastBackupNever}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={scrollToExport}
              className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-white dark:text-slate-950 shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.reminderExportNow}</span>
            </button>
            <button
              type="button"
              onClick={() => void onSnoozeReminder()}
              className="min-h-[48px] sm:min-h-[44px] rounded-xl border border-amber-300/80 dark:border-amber-400/35 bg-white/90 dark:bg-slate-900/70 px-4 sm:px-3.5 py-2 text-[14.5px] sm:text-xs font-semibold text-amber-900 dark:text-amber-200 transition-colors hover:bg-white dark:hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-teal-500 whitespace-nowrap"
            >
              {t.reminderLater}
            </button>
          </div>
        </section>
      )}

      {/* Local Protection Status Strip */}
      <section
        aria-label={t.backupStatusTitle}
        data-backup-section="status"
        className="msi-card grid grid-cols-1 gap-3.5 sm:gap-4 sm:grid-cols-2 rounded-2xl p-4 sm:p-5"
      >
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`msi-icon-tile h-10 w-10 shrink-0 ${
              metadata.recoveryKeyConfigured
                ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/16 dark:text-emerald-300'
                : 'bg-amber-500/14 text-amber-700 dark:bg-amber-400/18 dark:text-amber-300'
            }`}
          >
            {metadata.recoveryKeyConfigured ? (
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1 min-w-0 flex-1">
            <p className="text-[13.5px] sm:text-xs font-medium text-slate-600 dark:text-slate-400">
              {t.recoveryStatusLabel}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-status-pill={metadata.recoveryKeyConfigured ? 'up-to-date' : 'pending'}
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[13.5px] sm:text-xs font-semibold ${
                  metadata.recoveryKeyConfigured
                    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300'
                    : 'border-amber-500/30 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/14 dark:text-amber-200'
                }`}
              >
                {metadata.recoveryKeyConfigured
                  ? t.recoveryStatusVerified
                  : t.recoveryStatusNotSet}
              </span>
            </div>
            {metadata.recoveryKeyVerifiedAt && (
              <p className="text-[13px] sm:text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                {t.recoveryVerifiedAtPrefix}{' '}
                {formatTimestamp(metadata.recoveryKeyVerifiedAt, language)}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-start gap-3 border-t border-slate-200/70 dark:border-white/10 pt-3.5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5 min-w-0">
          <div
            className={`msi-icon-tile h-10 w-10 shrink-0 ${
              lastBackupStatus.status === 'fresh'
                ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/16 dark:text-emerald-300'
                : lastBackupStatus.status === 'overdue'
                  ? 'bg-red-500/12 text-red-700 dark:bg-red-400/16 dark:text-red-300'
                  : 'bg-amber-500/14 text-amber-700 dark:bg-amber-400/18 dark:text-amber-300'
            }`}
          >
            <Download className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[13.5px] sm:text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.lastBackupLabel}
              </p>
              <span
                data-status-pill={
                  lastBackupStatus.status === 'fresh'
                    ? 'up-to-date'
                    : lastBackupStatus.status === 'overdue'
                      ? 'overdue'
                      : 'pending'
                }
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[13px] sm:text-[11px] font-semibold ${
                  lastBackupStatus.status === 'fresh'
                    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300'
                    : lastBackupStatus.status === 'overdue'
                      ? 'border-red-500/25 bg-red-500/10 text-red-800 dark:border-red-400/25 dark:bg-red-400/12 dark:text-red-300'
                      : 'border-amber-500/30 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/14 dark:text-amber-200'
                }`}
              >
                {lastBackupStatus.status === 'fresh'
                  ? t.lastBackupFreshTag
                  : lastBackupStatus.status === 'overdue'
                    ? t.lastBackupOverdueTag
                    : t.lastBackupNeverShort}
              </span>
            </div>
            <p className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums break-words">
              {formattedLastBackup ?? t.lastBackupNever}
            </p>
            <p className="text-[13px] sm:text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              {formattedLastBackup ? `${relativeBackupAge} · ` : ''}Schema v{metadata.schemaVersion}
            </p>
          </div>
        </div>
      </section>

      {/* Section 1: 24-Character Recovery Key */}
      <section
        aria-labelledby="recovery-key-heading"
        data-backup-section="recovery"
        className="msi-card rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            <div className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1 min-w-0">
              <h2
                id="recovery-key-heading"
                className="text-[18.5px] sm:text-lg font-bold text-slate-900 dark:text-slate-50"
              >
                {t.recoverySectionTitle}
              </h2>
              <p className="text-[14.5px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {t.recoverySectionSubtitle}
              </p>
            </div>
          </div>

          {!pendingKey && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {metadata.recoveryKeyConfigured && (
                <button
                  type="button"
                  onClick={() => {
                    setShowReverify((prev) => !prev);
                    setReverifyResult(null);
                    setReverifyInput('');
                  }}
                  className="min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-500 whitespace-nowrap"
                >
                  {t.recoveryReverifyCta}
                </button>
              )}
              <button
                type="button"
                onClick={startRecoveryKeyFlow}
                className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-white dark:text-slate-950 shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap"
              >
                <RefreshCw className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {metadata.recoveryKeyConfigured
                    ? t.recoveryRegenerateCta
                    : t.recoveryGenerateCta}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Honest Zero-Knowledge Warning */}
        <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
          <p className="text-[14.5px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100">
            {t.recoveryWarningTitle}
          </p>
          <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t.recoveryWarningBody}
          </p>
        </div>

        {/* Active configured note */}
        {metadata.recoveryKeyConfigured && !pendingKey && (
          <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t.recoveryConfiguredNotice}
          </p>
        )}

        {/* Re-verify existing Recovery Key form */}
        {metadata.recoveryKeyConfigured && showReverify && !pendingKey && (
          <form onSubmit={handleReverifySubmit} className="glass-inset rounded-xl p-4 space-y-3">
            <div>
              <h3 className="text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.recoveryReverifyTitle}
              </h3>
              <p className="mt-0.5 text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
                {t.recoveryReverifySubtitle}
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:gap-2 sm:flex-row">
              <input
                type="text"
                autoComplete="off"
                spellCheck={false}
                aria-label={t.recoveryReverifyTitle}
                aria-invalid={reverifyResult === 'fail' ? true : undefined}
                aria-describedby={reverifyResult ? 'recovery-reverify-feedback' : undefined}
                value={reverifyInput}
                onChange={(e) => {
                  setReverifyInput(formatRecoveryKey(e.target.value));
                  setReverifyResult(null);
                }}
                placeholder={t.recoveryKeyInputPlaceholder}
                className="min-h-[50px] sm:min-h-[46px] flex-1 rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/60 px-3.5 py-2.5 font-mono text-base sm:text-sm tracking-wider text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <button
                type="submit"
                disabled={reverifyChecking}
                className="min-h-[50px] sm:min-h-[46px] rounded-xl bg-teal-700 dark:bg-teal-500 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-white dark:text-slate-950 transition-colors hover:bg-teal-800 dark:hover:bg-teal-400 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {reverifyChecking ? t.recoveryReverifyChecking : t.recoveryReverifyButton}
              </button>
            </div>

            {reverifyResult === 'ok' && (
              <p
                id="recovery-reverify-feedback"
                role="status"
                aria-live="polite"
                className="flex items-center gap-1.5 text-[14px] sm:text-xs font-semibold text-emerald-700 dark:text-emerald-300"
              >
                <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>{t.recoveryReverifySuccess}</span>
              </p>
            )}
            {reverifyResult === 'fail' && (
              <p
                id="recovery-reverify-feedback"
                role="alert"
                className="flex items-center gap-1.5 text-[14px] sm:text-xs font-semibold text-red-700 dark:text-red-400"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                <span>{t.recoveryReverifyFailure}</span>
              </p>
            )}
          </form>
        )}

        {/* Active Setup / Verification Flow */}
        {pendingKey && (
          <div className="space-y-4 sm:space-y-5 border-t border-slate-200/70 dark:border-white/10 pt-4 sm:pt-5">
            <p className="text-[14px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {t.recoveryStepSaveHint}
            </p>

            {/* 6 Groups of 4 Display */}
            <div className="rounded-2xl border border-slate-700/80 bg-slate-950/95 p-4 sm:p-5 text-white shadow-lg">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {pendingGroups.map((group, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-white/10 bg-slate-900/90 px-3 py-2.5 text-center"
                  >
                    <span className="block text-[13px] sm:text-[11px] font-medium text-slate-300 font-mono tabular-nums">
                      {formatNumberForLanguage(idx + 1, language)}
                    </span>
                    <span className="mt-0.5 block font-mono text-[17px] sm:text-base font-bold tracking-widest text-teal-300 select-all">
                      {group}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void onCopy(pendingKey)}
                  className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white transition-colors hover:bg-white/15 whitespace-nowrap"
                >
                  <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.recoveryCopyKeyCta}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white transition-colors hover:bg-white/15 whitespace-nowrap"
                >
                  <Printer className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.recoveryPrintCta}</span>
                </button>
              </div>
            </div>

            {/* Verification Form */}
            <form onSubmit={handleVerifyAndActivate} className="space-y-4">
              <div>
                <h3 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t.recoveryVerifyHeading}
                </h3>
                <p className="mt-0.5 text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
                  {t.recoveryVerifyHint(verifyIndices[0], verifyIndices[1])}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="verify-group-1"
                    className="block text-[14.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.recoveryGroupLabel(verifyIndices[0])}
                  </label>
                  <input
                    id="verify-group-1"
                    type="text"
                    maxLength={4}
                    autoComplete="off"
                    spellCheck={false}
                    value={verifyInput1}
                    onChange={(e) => {
                      setVerifyInput1(normalizeRecoveryKey(e.target.value).slice(0, 4));
                      if (verifyError) setVerifyError(null);
                    }}
                    placeholder="XXXX"
                    className={`${INPUT_CLASS} mt-1.5 font-mono uppercase tracking-widest`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="verify-group-2"
                    className="block text-[14.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.recoveryGroupLabel(verifyIndices[1])}
                  </label>
                  <input
                    id="verify-group-2"
                    type="text"
                    maxLength={4}
                    autoComplete="off"
                    spellCheck={false}
                    value={verifyInput2}
                    onChange={(e) => {
                      setVerifyInput2(normalizeRecoveryKey(e.target.value).slice(0, 4));
                      if (verifyError) setVerifyError(null);
                    }}
                    placeholder="XXXX"
                    className={`${INPUT_CLASS} mt-1.5 font-mono uppercase tracking-widest`}
                  />
                </div>
              </div>

              {metadata.recoveryKeyConfigured && (
                <div className="rounded-xl border border-amber-300/70 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-500/15 p-3.5 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
                      aria-hidden="true"
                    />
                    <div className="space-y-0.5">
                      <p className="text-[14.5px] sm:text-xs font-bold text-amber-950 dark:text-amber-100">
                        {t.recoveryReplaceConfirmTitle}
                      </p>
                      <label
                        htmlFor="replace-recovery-confirm-input"
                        className="block text-[14px] sm:text-xs leading-relaxed text-amber-900 dark:text-amber-200"
                      >
                        {t.recoveryReplaceConfirmBody}
                      </label>
                    </div>
                  </div>
                  <input
                    id="replace-recovery-confirm-input"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={replaceKeyConfirmInput}
                    onChange={(e) => setReplaceKeyConfirmInput(e.target.value)}
                    placeholder={t.recoveryReplaceKeyword}
                    className="min-h-[48px] sm:min-h-[44px] w-full sm:max-w-xs rounded-xl border border-amber-300/80 dark:border-amber-400/35 bg-white/90 dark:bg-slate-950/70 px-3.5 py-2 font-mono text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-amber-600 dark:focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              )}

              {verifyError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 sm:p-3 text-[14px] sm:text-xs text-red-800 dark:text-red-200"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                    aria-hidden="true"
                  />
                  <span>{verifyError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={cancelRecoveryKeyFlow}
                  disabled={savingRecoveryKey}
                  className="min-h-[46px] sm:min-h-[44px] rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-800/80 px-4 py-2 text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingRecoveryKey || !isReplaceKeyConfirmed}
                  className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 dark:bg-teal-500 px-4 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 transition-colors hover:bg-teal-800 dark:hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {savingRecoveryKey ? t.recoverySavingKey : t.recoveryVerifySubmitCta}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}
      </section>

      {/* Section 2 & 3: Encrypted Backup Export + Restore Grid */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2 lg:items-start">
        {/* Export Encrypted Backup */}
        <section
          id="backup-export-section"
          ref={exportSectionRef}
          aria-labelledby="export-backup-heading"
          data-backup-section="export"
          className="msi-card rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 min-w-0"
        >
          <div className="flex items-start gap-3">
            <div className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300">
              <Download className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1 min-w-0">
              <h2
                id="export-backup-heading"
                className="text-[18.5px] sm:text-lg font-bold text-slate-900 dark:text-slate-50"
              >
                {t.exportSectionTitle}
              </h2>
              <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t.exportSectionSubtitle}
              </p>
            </div>
          </div>

          <form onSubmit={handleExportSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="export-backup-pass"
                className="block text-[15px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                {t.exportPassphraseLabel}
              </label>
              <div className="relative mt-1.5">
                <input
                  id="export-backup-pass"
                  type={showExportPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={exportPassphrase}
                  onChange={(e) => {
                    setExportPassphrase(e.target.value);
                    if (exportError) setExportError(null);
                  }}
                  placeholder={t.exportPassphrasePlaceholder}
                  disabled={exporting}
                  className={`${INPUT_CLASS} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowExportPass((prev) => !prev)}
                  aria-label={showExportPass ? t.hidePassword : t.showPassword}
                  className="absolute inset-y-0 right-0 flex min-w-[46px] sm:min-w-[44px] items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                >
                  {showExportPass ? (
                    <EyeOff className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              {exportPassphrase && (
                <div className="mt-2 space-y-1.5" aria-live="polite">
                  <div className="flex items-center justify-between text-[13.5px] sm:text-xs">
                    <span className="text-slate-500 dark:text-slate-400">{t.strengthLabel}</span>
                    <span className={`font-semibold ${labelColors[exportStrength.score]}`}>
                      {t.strengthLevels[exportStrength.level]}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5" role="presentation">
                    {[1, 2, 3, 4].map((seg) => (
                      <div
                        key={seg}
                        className={`h-2 sm:h-1.5 rounded-full transition-colors ${
                          exportStrength.score >= seg
                            ? barColors[exportStrength.score]
                            : 'bg-slate-200 dark:bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="export-backup-confirm"
                className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                {t.exportConfirmLabel}
              </label>
              <input
                id="export-backup-confirm"
                type={showExportPass ? 'text' : 'password'}
                autoComplete="new-password"
                value={exportConfirm}
                onChange={(e) => {
                  setExportConfirm(e.target.value);
                  if (exportError) setExportError(null);
                }}
                placeholder={t.exportConfirmPlaceholder}
                disabled={exporting}
                className={`${INPUT_CLASS} mt-1.5`}
              />
            </div>

            {exportError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 sm:p-3 text-[14px] sm:text-xs text-red-800 dark:text-red-200"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                  aria-hidden="true"
                />
                <span>{exportError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={exporting}
              className="flex min-h-[50px] sm:min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2.5 text-[15px] sm:text-sm font-semibold text-white dark:text-slate-950 shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{exporting ? t.exportingCta : t.exportCta}</span>
            </button>
          </form>
        </section>

        {/* Restore from Encrypted Backup */}
        <section
          aria-labelledby="restore-backup-heading"
          data-backup-section="restore"
          className="msi-card rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 min-w-0"
        >
          <div className="flex items-start gap-3">
            <div className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300">
              <FileUp className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1 min-w-0">
              <h2
                id="restore-backup-heading"
                className="text-[18.5px] sm:text-lg font-bold text-slate-900 dark:text-slate-50"
              >
                {t.restoreSectionTitle}
              </h2>
              <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t.restoreSectionSubtitle}
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleBackupFileSelected(e)}
            className="sr-only"
          />

          {!parsedBackup ? (
            <div className="space-y-3">
              {/* Trusted source & backup-first guidance */}
              <div className="glass-inset rounded-xl p-3.5 sm:p-3 space-y-2.5 sm:space-y-2 text-[14px] sm:text-xs text-slate-600 dark:text-slate-300">
                <p className="leading-relaxed">{t.importSafetyTrustedSourceNote}</p>
                <button
                  type="button"
                  onClick={scrollToExport}
                  className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-900/60 px-3.5 sm:px-3 py-2 sm:py-1.5 text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap"
                >
                  <Download className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                  <span>{t.importSafetyBackupFirstCta}</span>
                </button>
              </div>

              {/* Post-Restore Summary */}
              {postRestoreSummary && (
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
                      onClick={() => setPostRestoreSummary(null)}
                      aria-label={t.importSummaryDismissCta}
                      className="inline-flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-lg text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[14px] sm:text-xs sm:grid-cols-4">
                    <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2.5 py-2">
                      <p className="text-[12.5px] sm:text-[11px] text-slate-600 dark:text-slate-400">
                        {t.importSummaryAdded}
                      </p>
                      <p className="font-mono text-lg sm:text-base font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">
                        {postRestoreSummary.added}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2.5 py-2">
                      <p className="text-[12.5px] sm:text-[11px] text-slate-600 dark:text-slate-400">
                        {t.importSummaryUpdated}
                      </p>
                      <p className="font-mono text-lg sm:text-base font-bold text-teal-800 dark:text-teal-300 tabular-nums">
                        {postRestoreSummary.updated}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2.5 py-2">
                      <p className="text-[12.5px] sm:text-[11px] text-slate-600 dark:text-slate-400">
                        {t.importSummarySkipped}
                      </p>
                      <p className="font-mono text-lg sm:text-base font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                        {postRestoreSummary.skipped}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 px-2.5 py-2">
                      <p className="text-[12.5px] sm:text-[11px] text-slate-600 dark:text-slate-400">
                        {t.importSummaryTotpAdded}
                      </p>
                      <p className="font-mono text-lg sm:text-base font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                        {postRestoreSummary.addedTotp}
                      </p>
                    </div>
                  </div>
                  <p className="text-[13px] sm:text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {t.importSafetyNoUndoNote}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[50px] sm:min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-teal-600/35 dark:border-teal-400/35 bg-teal-500/10 dark:bg-teal-500/14 px-4 py-3 text-[15px] sm:text-sm font-semibold text-teal-900 dark:text-teal-200 transition-colors hover:bg-teal-500/18 dark:hover:bg-teal-500/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap"
              >
                <FileUp
                  className="h-4 w-4 text-teal-700 dark:text-teal-300 shrink-0"
                  aria-hidden="true"
                />
                <span>{t.restorePickFileCta}</span>
              </button>

              {selectedFileName && restoreError && (
                <p className="text-[13.5px] sm:text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                  {selectedFileName}
                </p>
              )}

              {restoreError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 sm:p-3 text-[14px] sm:text-xs text-red-800 dark:text-red-200"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                    aria-hidden="true"
                  />
                  <span>{restoreError}</span>
                </div>
              )}
            </div>
          ) : !restorePreview ? (
            <form onSubmit={handleDecryptPreview} className="space-y-4" noValidate>
              <div className="glass-inset rounded-xl p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {selectedFileName ?? t.restoreSelectedFileLabel}
                  </span>
                  <button
                    type="button"
                    onClick={resetRestoreSelection}
                    className="inline-flex min-h-[44px] items-center rounded-lg px-2 -mr-2 text-[14px] sm:text-xs font-semibold text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap shrink-0"
                  >
                    {t.restoreClearSelection}
                  </button>
                </div>
                <p className="text-[13px] sm:text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {t.restoreFileMeta(
                    parsedBackup.schemaVersion,
                    formatTimestamp(parsedBackup.exportedAt, language)
                  )}
                </p>
              </div>

              <div>
                <label
                  htmlFor="restore-backup-pass"
                  className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  {t.restorePassphraseLabel}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="restore-backup-pass"
                    type={showRestorePass ? 'text' : 'password'}
                    autoComplete="off"
                    value={restorePassphrase}
                    onChange={(e) => {
                      setRestorePassphrase(e.target.value);
                      if (restoreError) setRestoreError(null);
                    }}
                    placeholder={t.restorePassphrasePlaceholder}
                    disabled={decryptingRestore}
                    className={`${INPUT_CLASS} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowRestorePass((prev) => !prev)}
                    aria-label={showRestorePass ? t.hidePassword : t.showPassword}
                    className="absolute inset-y-0 right-0 flex min-w-[46px] sm:min-w-[44px] items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                  >
                    {showRestorePass ? (
                      <EyeOff className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {restoreError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 sm:p-3 text-[14px] sm:text-xs text-red-800 dark:text-red-200"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                    aria-hidden="true"
                  />
                  <span>{restoreError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={decryptingRestore}
                className="flex min-h-[50px] sm:min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 dark:bg-teal-500 px-4 py-2.5 text-[15px] sm:text-sm font-semibold text-white dark:text-slate-950 transition-colors hover:bg-teal-800 dark:hover:bg-teal-400 disabled:opacity-50 whitespace-nowrap"
              >
                <span>
                  {decryptingRestore ? t.restoreDecryptingCta : t.restoreDecryptPreviewCta}
                </span>
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-teal-300/70 dark:border-teal-400/30 bg-teal-50/80 dark:bg-teal-500/15 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                      {t.restorePreviewTitle}
                    </h3>
                    <p className="mt-0.5 text-[13.5px] sm:text-xs font-mono font-semibold text-teal-900 dark:text-teal-200 tabular-nums">
                      {t.restorePreviewSummary(
                        restorePreview.totalEntries,
                        restorePreview.favoritesCount
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetRestoreSelection}
                    disabled={applyingRestore}
                    className="inline-flex min-h-[44px] items-center rounded-lg px-2 -mr-2 -mt-2 text-[14px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
                  >
                    {t.cancel}
                  </button>
                </div>

                {/* Category counts preview */}
                <div className="grid grid-cols-2 gap-2 border-t border-teal-200/70 dark:border-teal-400/20 pt-3 text-[13.5px] sm:text-xs sm:grid-cols-3">
                  {VAULT_CATEGORY_IDS.map((cid) => {
                    const Icon = CATEGORY_DEFINITIONS[cid].icon;
                    return (
                      <div
                        key={cid}
                        className="flex items-center justify-between gap-1.5 rounded-lg bg-white/80 dark:bg-slate-900/60 px-2.5 py-2 sm:py-1.5 text-slate-700 dark:text-slate-200"
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <Icon
                            className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-slate-500 dark:text-slate-400"
                            aria-hidden="true"
                          />
                          <span className="truncate">{t.categories[cid].name}</span>
                        </span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          {restorePreview.countsByCategory[cid]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Merge vs Overwrite mode choice */}
              <div className="space-y-2">
                <p className="text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {t.restoreModeLabel}
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRestoreMode('merge');
                      setOverwriteConfirmInput('');
                    }}
                    className={`min-h-[48px] rounded-xl border p-3.5 text-left transition-colors ${
                      restoreMode === 'merge'
                        ? 'border-teal-600 dark:border-teal-400 bg-teal-50/70 dark:bg-teal-500/15'
                        : 'border-slate-200/80 dark:border-white/12 bg-white/75 dark:bg-slate-900/50 hover:bg-white dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <p className="text-[15px] sm:text-xs font-bold text-slate-900 dark:text-slate-100">
                      {t.restoreModeMergeTitle}
                    </p>
                    <p className="mt-0.5 text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {t.restoreModeMergeDesc}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRestoreMode('overwrite');
                      setOverwriteConfirmInput('');
                    }}
                    className={`min-h-[48px] rounded-xl border p-3.5 text-left transition-colors ${
                      restoreMode === 'overwrite'
                        ? 'border-red-500 bg-red-50/70 dark:bg-red-500/15'
                        : 'border-slate-200/80 dark:border-white/12 bg-white/75 dark:bg-slate-900/50 hover:bg-white dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <p className="text-[15px] sm:text-xs font-bold text-red-900 dark:text-red-300">
                      {t.restoreModeOverwriteTitle}
                    </p>
                    <p className="mt-0.5 text-[14px] sm:text-xs leading-relaxed text-red-800/85 dark:text-red-300/80">
                      {t.restoreModeOverwriteDesc}
                    </p>
                  </button>
                </div>
              </div>

              {/* Merge Pre-Import Analysis, Warnings, Duplicate Policy & Masked Row Preview */}
              {restoreMode === 'merge' && mergeAnalysis && (
                <div className="space-y-3 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/70 dark:bg-slate-900/50 p-3.5">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 text-[13.5px] sm:text-xs">
                    <div className="rounded-lg bg-white/85 dark:bg-slate-950/60 px-2.5 py-2">
                      <p className="text-[12.5px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                        {t.importStatToAdd}
                      </p>
                      <p className="font-mono text-lg sm:text-base font-bold text-teal-800 dark:text-teal-300 tabular-nums">
                        {formatNumberForLanguage(
                          mergePolicy === 'skip_duplicates'
                            ? mergeAnalysis.newEntriesCount
                            : mergeAnalysis.newEntriesCount +
                                mergeAnalysis.likelyDuplicateEntriesCount,
                          language
                        )}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/85 dark:bg-slate-950/60 px-2.5 py-2">
                      <p className="text-[12.5px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                        {t.importStatToUpdate}
                      </p>
                      <p className="font-mono text-lg sm:text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatNumberForLanguage(mergeAnalysis.updatedEntriesCount, language)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/85 dark:bg-slate-950/60 px-2.5 py-2">
                      <p className="text-[12.5px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                        {t.csvStatDuplicates}
                      </p>
                      <p className="font-mono text-lg sm:text-base font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                        {formatNumberForLanguage(mergeAnalysis.likelyDuplicateEntriesCount, language)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/85 dark:bg-slate-950/60 px-2.5 py-2">
                      <p className="text-[12.5px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                        {t.csvStatWeak}
                      </p>
                      <p className="font-mono text-lg sm:text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatNumberForLanguage(mergeAnalysis.weakPasswordCount, language)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/85 dark:bg-slate-950/60 px-2.5 py-2">
                      <p className="text-[12.5px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                        {t.importStatMissingInfo}
                      </p>
                      <p className="font-mono text-lg sm:text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatNumberForLanguage(
                          mergeAnalysis.missingTitleCount + mergeAnalysis.missingUsernameCount,
                          language
                        )}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/85 dark:bg-slate-950/60 px-2.5 py-2">
                      <p className="text-[12.5px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                        {t.importStatTotpCount}
                      </p>
                      <p className="font-mono text-lg sm:text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatNumberForLanguage(mergeAnalysis.totpAccountsToAddCount, language)}
                        {mergeAnalysis.totpDuplicatesSkippedCount > 0 &&
                        mergePolicy === 'skip_duplicates'
                          ? ` (+${formatNumberForLanguage(mergeAnalysis.totpDuplicatesSkippedCount, language)} ${t.importBadgeSkipped.toLowerCase()})`
                          : ''}
                      </p>
                    </div>
                  </div>

                  {/* Secondary metadata: invalid rows, new tags, new custom categories, masked guarantee */}
                  <div className="space-y-1 text-[13px] sm:text-[11px] text-slate-600 dark:text-slate-300">
                    <p className="font-medium text-slate-700 dark:text-slate-200">
                      {t.importSafetySecretsMaskedNote}
                    </p>
                    {mergeAnalysis.invalidEntriesCount > 0 && (
                      <p className="font-semibold text-red-700 dark:text-red-400">
                        {t.importStatInvalidSkipped}:{' '}
                        {formatNumberForLanguage(mergeAnalysis.invalidEntriesCount, language)}
                      </p>
                    )}
                    {mergeAnalysis.newTagsToCreate.length > 0 && (
                      <p>
                        {t.importMetaNewTags(
                          mergeAnalysis.newTagsToCreate.slice(0, 8).join(', ') +
                            (mergeAnalysis.newTagsToCreate.length > 8
                              ? ` (+${mergeAnalysis.newTagsToCreate.length - 8})`
                              : '')
                        )}
                      </p>
                    )}
                    {mergeAnalysis.newCustomCategoriesToCreate.length > 0 && (
                      <p>
                        {t.importMetaNewCategories(
                          mergeAnalysis.newCustomCategoriesToCreate.slice(0, 6).join(', ') +
                            (mergeAnalysis.newCustomCategoriesToCreate.length > 6
                              ? ` (+${mergeAnalysis.newCustomCategoriesToCreate.length - 6})`
                              : '')
                        )}
                      </p>
                    )}
                  </div>

                  {/* Duplicate policy control (defaults to skip_duplicates) */}
                  {(mergeAnalysis.likelyDuplicateEntriesCount > 0 ||
                    mergeAnalysis.totpDuplicatesSkippedCount > 0) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setMergePolicy('skip_duplicates')}
                        className={`min-h-[46px] sm:min-h-[44px] rounded-xl border px-3.5 sm:px-3 py-2 sm:py-1.5 text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap ${
                          mergePolicy === 'skip_duplicates'
                            ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                            : 'border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-900/60 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {t.restoreMergePolicySkipDuplicates}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMergePolicy('import_all')}
                        className={`min-h-[46px] sm:min-h-[44px] rounded-xl border px-3.5 sm:px-3 py-2 sm:py-1.5 text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap ${
                          mergePolicy === 'import_all'
                            ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                            : 'border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-900/60 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {t.restoreMergePolicyImportAll}
                      </button>
                    </div>
                  )}

                  {/* Strictly masked preview rows */}
                  {mergeAnalysis.rows.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13.5px] sm:text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          {t.restoreMergePreviewListTitle(
                            showAllMergeRows
                              ? mergeAnalysis.rows.length
                              : Math.min(12, mergeAnalysis.rows.length),
                            mergeAnalysis.rows.length
                          )}
                        </p>
                        {mergeAnalysis.rows.length > 12 && (
                          <button
                            type="button"
                            onClick={() => setShowAllMergeRows((prev) => !prev)}
                            className="inline-flex min-h-[44px] items-center rounded px-2 text-[13.5px] sm:text-[11px] font-semibold text-teal-800 dark:text-teal-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                          >
                            {showAllMergeRows
                              ? t.importShowFewerRowsCta
                              : t.importShowAllRowsCta(mergeAnalysis.rows.length)}
                          </button>
                        )}
                      </div>
                      <div className="max-h-56 overflow-y-auto divide-y divide-slate-200/70 dark:divide-white/10 rounded-lg border border-slate-200/70 dark:border-white/10 bg-white/80 dark:bg-slate-950/50">
                        {(showAllMergeRows
                          ? mergeAnalysis.rows
                          : mergeAnalysis.rows.slice(0, 12)
                        ).map((row) => {
                          const willSkip =
                            row.kind === 'invalid' ||
                            (row.kind === 'duplicate' && mergePolicy === 'skip_duplicates');
                          return (
                            <div
                              key={row.entryId}
                              className={`flex items-start justify-between gap-2 px-3 py-2.5 sm:py-2 text-[14px] sm:text-xs ${
                                willSkip ? 'opacity-60' : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-x-1.5">
                                  <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                                    {row.title}
                                  </span>
                                  {row.hasPassword && (
                                    <span className="font-mono text-[12px] sm:text-[10px] text-slate-500 dark:text-slate-400">
                                      ••••••••
                                    </span>
                                  )}
                                </div>
                                {row.nonSecretSubtitle && (
                                  <p className="truncate text-[13px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                                    {row.nonSecretSubtitle}
                                  </p>
                                )}
                                <div className="flex flex-wrap gap-x-2 text-[12px] sm:text-[10px]">
                                  {row.kind === 'duplicate' && row.duplicateReasons.length > 0 && (
                                    <span className="font-semibold text-amber-800 dark:text-amber-300">
                                      {formatBackupDupReasons(row.duplicateReasons, t)}
                                    </span>
                                  )}
                                  {row.hasWeakPassword && (
                                    <span className="font-semibold text-amber-800 dark:text-amber-300">
                                      {t.healthWeakBadge}
                                    </span>
                                  )}
                                  {row.missingTitle && (
                                    <span className="text-slate-500 dark:text-slate-400">
                                      {t.importBadgeMissingTitle}
                                    </span>
                                  )}
                                  {row.missingUsername && (
                                    <span className="text-slate-500 dark:text-slate-400">
                                      {t.importBadgeMissingUsername}
                                    </span>
                                  )}
                                  {row.hasLinkedTotp && (
                                    <span className="font-medium text-teal-800 dark:text-teal-300">
                                      {t.totpShortBadge}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 text-[13px] sm:text-[11px] font-semibold ${
                                  row.kind === 'invalid'
                                    ? 'text-red-700 dark:text-red-400'
                                    : willSkip
                                      ? 'text-slate-500 dark:text-slate-400'
                                      : row.kind === 'update'
                                        ? 'text-teal-800 dark:text-teal-300'
                                        : 'text-emerald-800 dark:text-emerald-300'
                                }`}
                              >
                                {row.kind === 'invalid'
                                  ? t.importBadgeSkipped
                                  : willSkip
                                    ? t.importBadgeSkipped
                                    : row.kind === 'update'
                                      ? t.importBadgeUpdateNewer
                                      : t.importBadgeNew}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {restoreMode === 'overwrite' && (
                <div className="rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                      aria-hidden="true"
                    />
                    <label
                      htmlFor="overwrite-restore-confirm-input"
                      className="text-[14px] sm:text-xs font-semibold leading-relaxed text-red-900 dark:text-red-200"
                    >
                      {t.restoreOverwriteConfirmPrompt}
                    </label>
                  </div>
                  <input
                    id="overwrite-restore-confirm-input"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={overwriteConfirmInput}
                    onChange={(e) => setOverwriteConfirmInput(e.target.value)}
                    placeholder={t.restoreOverwriteKeyword}
                    className="min-h-[48px] sm:min-h-[44px] w-full sm:max-w-xs rounded-xl border border-red-300/80 dark:border-red-400/35 bg-white/90 dark:bg-slate-950/70 px-3.5 py-2 font-mono text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-red-600 dark:focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                  />
                </div>
              )}

              {restoreError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 sm:p-3 text-[14px] sm:text-xs text-red-800 dark:text-red-200"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                    aria-hidden="true"
                  />
                  <span>{restoreError}</span>
                </div>
              )}

              <p className="text-[13px] sm:text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                {t.importSafetyNoUndoNote}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={resetRestoreSelection}
                  disabled={applyingRestore}
                  className="min-h-[50px] sm:min-h-[48px] rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 py-2.5 text-[15px] sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 whitespace-nowrap"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  disabled={applyingRestore || !isOverwriteConfirmed}
                  onClick={() => void handleConfirmRestore()}
                  className={`flex min-h-[50px] sm:min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[15px] sm:text-sm font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap ${
                    restoreMode === 'overwrite'
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950'
                  }`}
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {applyingRestore
                      ? t.restoreApplyingCta
                      : restoreMode === 'overwrite'
                        ? t.restoreConfirmOverwriteCta
                        : t.restoreConfirmMergeCta}
                  </span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Offline-Only AI Import (hidden completely in Google mode) */}
      {authVisibility.showAiImport && (
        <AiImportPanel
          t={t}
          language={language}
          existingEntries={vault.notes}
          customCategories={customCategories ?? vault.customCategories ?? []}
          onImportEntries={onImportAiEntries ?? onImportCsvEntries}
        />
      )}

      {/* Step 5 / Batch 8: Client-Side CSV Import Wizard */}
      {authVisibility.showImport && (
        <CsvImportWizard
          t={t}
          language={language}
          existingEntries={vault.notes}
          onImportEntries={onImportCsvEntries}
          onMakeBackupFirst={scrollToExport}
        />
      )}
    </div>
  );
};
