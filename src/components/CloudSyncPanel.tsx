import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import { getCloudSyncCopy } from '../data/cloudSyncCopy';
import { formatTimestamp } from '../i18n/translations';
import type { AuthMode, GoogleSessionProfile } from '../security/authMode';
import {
  MAX_CLOUD_SYNC_ENVELOPE_BYTES,
  MIN_CLOUD_SYNC_PASSPHRASE_LENGTH,
  type CloudSyncUnlockMethod,
} from '../security/cloudSyncCrypto';
import type {
  CloudSyncConflictState,
  CloudSyncConflictStrategy,
  CloudSyncErrorCode,
  CloudSyncLocalPrefs,
} from '../security/cloudSyncService';
import {
  formatRecoveryKey,
  generateRecoveryKey,
  isValidRecoveryKeyFormat,
  normalizeRecoveryKey,
  pickVerificationGroupIndices,
  splitRecoveryKeyGroups,
} from '../security/recoveryKey';
import type { AppLanguage } from '../types/vault';

export interface CloudSyncPanelProps {
  authMode: AuthMode;
  language: AppLanguage;
  googleProfile: GoogleSessionProfile | null;
  isOnline: boolean;
  syncPrefs: CloudSyncLocalPrefs;
  isSessionUnlocked: boolean;
  remoteExists: boolean | null;
  busy: boolean;
  errorCode: CloudSyncErrorCode | null;
  statusNotice: string | null;
  conflictState: CloudSyncConflictState | null;
  onCheckRemote: () => Promise<void>;
  onSetupSync: (params: {
    syncPassphrase: string;
    recoveryKey: string;
  }) => Promise<{ ok: boolean; code?: CloudSyncErrorCode }>;
  onUnlockOrRestore: (params: {
    secret: string;
    method: CloudSyncUnlockMethod;
  }) => Promise<{ ok: boolean; code?: CloudSyncErrorCode }>;
  onSyncNow: () => Promise<void>;
  onDisableSync: () => void;
  onLockSession: () => void;
  onResolveConflict: (strategy: CloudSyncConflictStrategy) => Promise<void>;
  onChangePassphrase: (params: {
    currentSecret: string;
    currentMethod: CloudSyncUnlockMethod;
    newPassphrase: string;
  }) => Promise<{ ok: boolean; code?: CloudSyncErrorCode }>;
  onRotateRecoveryKey: (params: {
    currentSecret: string;
    currentMethod: CloudSyncUnlockMethod;
    newRecoveryKey: string;
  }) => Promise<{ ok: boolean; code?: CloudSyncErrorCode }>;
  onDeleteCloudCopy: () => Promise<{ ok: boolean; code?: CloudSyncErrorCode }>;
  onClearFeedback: () => void;
  onOpenPreviewPlayground?: () => void;
}

type ActiveSubView = 'main' | 'setup' | 'unlock' | 'change-passphrase' | 'rotate-recovery' | 'delete';

function formatKb(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return '—';
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export const CloudSyncPanel: React.FC<CloudSyncPanelProps> = ({
  authMode,
  language,
  googleProfile,
  isOnline,
  syncPrefs,
  isSessionUnlocked,
  remoteExists,
  busy,
  errorCode,
  statusNotice,
  conflictState,
  onCheckRemote,
  onSetupSync,
  onUnlockOrRestore,
  onSyncNow,
  onDisableSync,
  onLockSession,
  onResolveConflict,
  onChangePassphrase,
  onRotateRecoveryKey,
  onDeleteCloudCopy,
  onClearFeedback,
  onOpenPreviewPlayground,
}) => {
  const copy = useMemo(() => getCloudSyncCopy(language), [language]);
  const [subView, setSubView] = useState<ActiveSubView>('main');

  // Setup wizard state
  const [setupPassphrase, setSetupPassphrase] = useState('');
  const [setupPassphraseConfirm, setSetupPassphraseConfirm] = useState('');
  const [showSecrets, setShowSecrets] = useState(false);
  const [generatedKey, setGeneratedKey] = useState<string>(() => generateRecoveryKey());
  const [verifyIndices, setVerifyIndices] = useState<[number, number]>(() =>
    pickVerificationGroupIndices()
  );
  const [verifyGroupA, setVerifyGroupA] = useState('');
  const [verifyGroupB, setVerifyGroupB] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [zeroKnowledgeConsent, setZeroKnowledgeConsent] = useState(false);
  const [localFormError, setLocalFormError] = useState<string | null>(null);

  // Unlock / Restore state
  const [unlockMethod, setUnlockMethod] = useState<CloudSyncUnlockMethod>('passphrase');
  const [unlockSecret, setUnlockSecret] = useState('');

  // Key management state
  const [mgmtMethod, setMgmtMethod] = useState<CloudSyncUnlockMethod>('passphrase');
  const [mgmtCurrentSecret, setMgmtCurrentSecret] = useState('');
  const [mgmtNewPassphrase, setMgmtNewPassphrase] = useState('');
  const [mgmtConfirmPassphrase, setMgmtConfirmPassphrase] = useState('');
  const [rotatedKey, setRotatedKey] = useState<string>(() => generateRecoveryKey());
  const [rotatedVerifyIndices, setRotatedVerifyIndices] = useState<[number, number]>(() =>
    pickVerificationGroupIndices()
  );
  const [rotatedVerifyA, setRotatedVerifyA] = useState('');
  const [rotatedVerifyB, setRotatedVerifyB] = useState('');
  const [copiedRotatedKey, setCopiedRotatedKey] = useState(false);

  // Delete cloud copy state
  const [deleteChecked, setDeleteChecked] = useState(false);
  const [deleteKeywordInput, setDeleteKeywordInput] = useState('');

  const resetAllLocalForms = () => {
    setSetupPassphrase('');
    setSetupPassphraseConfirm('');
    setVerifyGroupA('');
    setVerifyGroupB('');
    setZeroKnowledgeConsent(false);
    setUnlockSecret('');
    setMgmtCurrentSecret('');
    setMgmtNewPassphrase('');
    setMgmtConfirmPassphrase('');
    setRotatedVerifyA('');
    setRotatedVerifyB('');
    setDeleteChecked(false);
    setDeleteKeywordInput('');
    setShowSecrets(false);
    setLocalFormError(null);
    onClearFeedback();
  };

  const openSetupWizard = () => {
    resetAllLocalForms();
    setGeneratedKey(generateRecoveryKey());
    setVerifyIndices(pickVerificationGroupIndices());
    setCopiedKey(false);
    setSubView('setup');
  };

  const openUnlockForm = () => {
    resetAllLocalForms();
    setUnlockMethod('passphrase');
    setSubView('unlock');
  };

  const openRotateRecoveryForm = () => {
    resetAllLocalForms();
    setRotatedKey(generateRecoveryKey());
    setRotatedVerifyIndices(pickVerificationGroupIndices());
    setCopiedRotatedKey(false);
    setSubView('rotate-recovery');
  };

  const handleCopyText = async (text: string, which: 'setup' | 'rotate') => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'setup') {
        setCopiedKey(true);
        window.setTimeout(() => setCopiedKey(false), 2500);
      } else {
        setCopiedRotatedKey(true);
        window.setTimeout(() => setCopiedRotatedKey(false), 2500);
      }
    } catch {
      // Clipboard blocked in restricted browser contexts; user can still select/copy manually
    }
  };

  // Offline Mode: strictly local-only explanation (never exposes Google sync controls)
  if (authMode !== 'google') {
    return (
      <section
        data-cloud-sync-panel="true"
        data-cloud-sync-mode="offline"
        aria-label={copy.sectionTitle}
        className="msi-card rounded-2xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="msi-icon-tile h-10 w-10 shrink-0 bg-slate-500/12 dark:bg-slate-400/15 text-slate-700 dark:text-slate-300"
            >
              <CloudOff className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[16px] sm:text-base font-semibold text-slate-900 dark:text-slate-50">
                {copy.offlineTitle}
              </h2>
              <p className="mt-1 text-[14px] sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {copy.offlineBody}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[13.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300">
            {copy.offlineBadge}
          </span>
        </div>

        <ul className="space-y-1.5 text-[14px] sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
          <li>{copy.offlineBullet1}</li>
          <li>{copy.offlineBullet2}</li>
          <li>{copy.offlineBullet3}</li>
        </ul>

        {onOpenPreviewPlayground && (
          <button
            type="button"
            onClick={onOpenPreviewPlayground}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Cloud className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            {copy.offlineOpenPreviewBtn}
          </button>
        )}
      </section>
    );
  }

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalFormError(null);
    onClearFeedback();

    if (setupPassphrase.trim().length < MIN_CLOUD_SYNC_PASSPHRASE_LENGTH) {
      setLocalFormError(copy.passphraseTooShort);
      return;
    }
    if (setupPassphrase !== setupPassphraseConfirm) {
      setLocalFormError(copy.passphraseMismatch);
      return;
    }
    const groups = splitRecoveryKeyGroups(generatedKey);
    const expectedA = groups[verifyIndices[0] - 1] ?? '';
    const expectedB = groups[verifyIndices[1] - 1] ?? '';
    if (
      normalizeRecoveryKey(verifyGroupA) !== expectedA ||
      normalizeRecoveryKey(verifyGroupB) !== expectedB
    ) {
      setLocalFormError(copy.verifyGroupMismatch);
      return;
    }
    if (!zeroKnowledgeConsent) {
      setLocalFormError(copy.consentRequiredError);
      return;
    }

    const res = await onSetupSync({
      syncPassphrase: setupPassphrase,
      recoveryKey: generatedKey,
    });
    if (res.ok) {
      resetAllLocalForms();
      setSubView('main');
    } else if (res.code === 'remote_already_exists') {
      setSubView('unlock');
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalFormError(null);
    onClearFeedback();

    if (unlockMethod === 'passphrase' && unlockSecret.trim().length < MIN_CLOUD_SYNC_PASSPHRASE_LENGTH) {
      setLocalFormError(copy.errors.invalid_passphrase);
      return;
    }
    if (unlockMethod === 'recovery' && !isValidRecoveryKeyFormat(unlockSecret)) {
      setLocalFormError(copy.errors.invalid_recovery_key);
      return;
    }

    const res = await onUnlockOrRestore({
      secret: unlockMethod === 'recovery' ? formatRecoveryKey(unlockSecret) : unlockSecret,
      method: unlockMethod,
    });
    if (res.ok) {
      setUnlockSecret('');
      setSubView('main');
    }
  };

  const handleChangePassphraseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalFormError(null);
    onClearFeedback();

    if (!mgmtCurrentSecret.trim()) {
      setLocalFormError(copy.errors.wrong_secret);
      return;
    }
    if (mgmtNewPassphrase.trim().length < MIN_CLOUD_SYNC_PASSPHRASE_LENGTH) {
      setLocalFormError(copy.passphraseTooShort);
      return;
    }
    if (mgmtNewPassphrase !== mgmtConfirmPassphrase) {
      setLocalFormError(copy.passphraseMismatch);
      return;
    }

    const res = await onChangePassphrase({
      currentSecret:
        mgmtMethod === 'recovery' ? formatRecoveryKey(mgmtCurrentSecret) : mgmtCurrentSecret,
      currentMethod: mgmtMethod,
      newPassphrase: mgmtNewPassphrase,
    });
    if (res.ok) {
      resetAllLocalForms();
      setSubView('main');
    }
  };

  const handleRotateRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalFormError(null);
    onClearFeedback();

    if (!mgmtCurrentSecret.trim()) {
      setLocalFormError(copy.errors.wrong_secret);
      return;
    }
    const groups = splitRecoveryKeyGroups(rotatedKey);
    const expectedA = groups[rotatedVerifyIndices[0] - 1] ?? '';
    const expectedB = groups[rotatedVerifyIndices[1] - 1] ?? '';
    if (
      normalizeRecoveryKey(rotatedVerifyA) !== expectedA ||
      normalizeRecoveryKey(rotatedVerifyB) !== expectedB
    ) {
      setLocalFormError(copy.verifyGroupMismatch);
      return;
    }

    const res = await onRotateRecoveryKey({
      currentSecret:
        mgmtMethod === 'recovery' ? formatRecoveryKey(mgmtCurrentSecret) : mgmtCurrentSecret,
      currentMethod: mgmtMethod,
      newRecoveryKey: rotatedKey,
    });
    if (res.ok) {
      resetAllLocalForms();
      setSubView('main');
    }
  };

  const handleDeleteConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteChecked || deleteKeywordInput.trim().toUpperCase() !== copy.deleteConfirmKeyword) {
      return;
    }
    const res = await onDeleteCloudCopy();
    if (res.ok) {
      resetAllLocalForms();
      setSubView('main');
    }
  };

  const statusBadge = (() => {
    if (busy) {
      return {
        label: copy.syncingBadge,
        cls: 'bg-teal-100 text-teal-900 dark:bg-teal-900/40 dark:text-teal-200',
      };
    }
    if (conflictState) {
      return {
        label: copy.conflictBadge,
        cls: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
      };
    }
    if (!syncPrefs.enabled) {
      return {
        label: copy.offBadge,
        cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
      };
    }
    if (!isOnline || syncPrefs.pendingOfflineSync) {
      return {
        label: copy.pendingOfflineBadge,
        cls: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
      };
    }
    if (!isSessionUnlocked) {
      return {
        label: copy.lockedBadge,
        cls: 'bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-200',
      };
    }
    return {
      label: copy.onBadge,
      cls: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200',
    };
  })();

  const maxCapKb = Math.floor(MAX_CLOUD_SYNC_ENVELOPE_BYTES / 1024);

  return (
    <div
      data-cloud-sync-panel="true"
      data-cloud-sync-mode="google"
      data-cloud-sync-enabled={syncPrefs.enabled ? 'true' : 'false'}
      className="space-y-4"
    >
      {/* Header & Opt-In Toggle Card */}
      <section className="msi-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span
              aria-hidden="true"
              className="msi-icon-tile h-11 w-11 shrink-0 bg-teal-500/12 dark:bg-teal-400/15 text-teal-700 dark:text-teal-300"
            >
              <Cloud className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[17px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
                {copy.sectionTitle}
              </h2>
              <p className="mt-1 text-[14px] sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {copy.sectionSubtitle}
              </p>
              {googleProfile?.email && (
                <p className="mt-1 text-[13.5px] sm:text-xs font-medium text-slate-600 dark:text-slate-400 break-all">
                  {googleProfile.email}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[13.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300">
              {copy.freeTierBadge}
            </span>
            <span
              data-cloud-sync-status-badge="true"
              className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[13.5px] sm:text-xs font-semibold ${statusBadge.cls}`}
            >
              {statusBadge.label}
            </span>
          </div>
        </div>

        {/* Opt-in Toggle Row */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[15px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
              {copy.toggleLabel}
            </p>
            <p className="mt-0.5 text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {syncPrefs.enabled ? copy.toggleHintOn : copy.toggleHintOff}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={syncPrefs.enabled}
            aria-label={copy.toggleLabel}
            data-cloud-sync-toggle="true"
            disabled={busy}
            onClick={() => {
              if (syncPrefs.enabled) {
                onDisableSync();
                setSubView('main');
              } else if (remoteExists === true) {
                openUnlockForm();
              } else {
                openSetupWizard();
              }
            }}
            className={`relative inline-flex min-h-[44px] min-w-[76px] shrink-0 items-center justify-center rounded-xl px-3.5 text-[14px] sm:text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
              syncPrefs.enabled
                ? 'bg-teal-600 text-white hover:bg-teal-700'
                : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {syncPrefs.enabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Zero-Knowledge Callout */}
        <div
          data-cloud-sync-zero-knowledge="true"
          className="rounded-xl border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 space-y-1.5"
        >
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-semibold text-[14.5px] sm:text-sm">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.zeroKnowledgeTitle}</span>
          </div>
          <p className="text-[13.5px] sm:text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
            {copy.zeroKnowledgeBody}
          </p>
          <p className="text-[13.5px] sm:text-xs font-semibold text-amber-950 dark:text-amber-100 leading-relaxed">
            {copy.zeroKnowledgeUnrecoverable}
          </p>
        </div>

        {/* Feedback banners */}
        {(errorCode || localFormError) && (
          <div
            role="alert"
            data-cloud-sync-error="true"
            className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3.5 flex items-start gap-2.5 text-[14px] sm:text-sm text-red-900 dark:text-red-200"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{localFormError ?? (errorCode ? copy.errors[errorCode] : '')}</span>
          </div>
        )}

        {statusNotice && !errorCode && !localFormError && (
          <div
            role="status"
            aria-live="polite"
            data-cloud-sync-notice="true"
            className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 flex items-start gap-2.5 text-[14px] sm:text-sm text-emerald-900 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Remote existence discovery hint when OFF */}
        {!syncPrefs.enabled && remoteExists === true && subView === 'main' && (
          <div className="rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 p-3.5 text-[14px] sm:text-sm text-sky-950 dark:text-sky-100">
            {copy.remoteDetectedBanner}
          </div>
        )}
        {!syncPrefs.enabled && remoteExists === false && subView === 'main' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5 text-[14px] sm:text-sm text-slate-700 dark:text-slate-300">
            {copy.noRemoteFoundBanner}
          </div>
        )}

        {/* Primary actions when OFF & on main view */}
        {!syncPrefs.enabled && subView === 'main' && !conflictState && (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              data-cloud-sync-start-setup="true"
              onClick={openSetupWizard}
              className="inline-flex min-h-[46px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-[14.5px] sm:text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60 transition-colors"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {copy.startSetupBtn}
            </button>
            <button
              type="button"
              disabled={busy}
              data-cloud-sync-open-restore="true"
              onClick={openUnlockForm}
              className="inline-flex min-h-[46px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-[14.5px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              <Unlock className="h-4 w-4" aria-hidden="true" />
              {copy.restoreExistingBtn}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onCheckRemote()}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-[14px] sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
              {copy.checkCloudBtn}
            </button>
          </div>
        )}
      </section>

      {/* CONFLICT PROMPT — ALWAYS EXPLICIT, NEVER SILENT OVERWRITE */}
      {conflictState && (
        <section
          role="alert"
          data-cloud-sync-conflict-prompt="true"
          className="msi-card rounded-2xl border-2 border-amber-400 dark:border-amber-600 p-4 sm:p-5 space-y-4"
        >
          <div className="space-y-1">
            <h3 className="text-[16.5px] sm:text-base font-bold text-amber-950 dark:text-amber-100 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>{copy.conflictTitle}</span>
            </h3>
            <p className="text-[14px] sm:text-sm text-slate-700 dark:text-slate-300">
              {copy.conflictSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 space-y-1">
              <p className="text-[14px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                {copy.conflictLocalLabel}
              </p>
              <p className="text-[14px] sm:text-sm text-teal-800 dark:text-teal-300 font-medium">
                {copy.conflictEntriesCount(conflictState.localEntryCount, conflictState.localTotpCount)}
              </p>
              <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                {copy.conflictUpdatedAt(formatTimestamp(conflictState.localUpdatedAt, language))}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 space-y-1">
              <p className="text-[14px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                {copy.conflictRemoteLabel} (Rev {conflictState.remoteRevision})
              </p>
              <p className="text-[14px] sm:text-sm text-teal-800 dark:text-teal-300 font-medium">
                {copy.conflictEntriesCount(conflictState.remoteEntryCount, conflictState.remoteTotpCount)}
              </p>
              <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                {copy.conflictUpdatedAt(formatTimestamp(conflictState.remoteUpdatedAt, language))}
              </p>
            </div>
          </div>

          <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {copy.conflictMergeExplain} {copy.conflictNeverSilentNote}
          </p>

          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              data-cloud-sync-conflict-action="merge_both"
              onClick={() => void onResolveConflict('merge_both')}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-teal-600 px-4 py-2.5 text-[14.5px] sm:text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {copy.conflictMergeBtn}
            </button>
            <button
              type="button"
              disabled={busy}
              data-cloud-sync-conflict-action="keep_local"
              onClick={() => void onResolveConflict('keep_local')}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              {copy.conflictKeepLocalBtn}
            </button>
            <button
              type="button"
              disabled={busy}
              data-cloud-sync-conflict-action="keep_remote"
              onClick={() => void onResolveConflict('keep_remote')}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              {copy.conflictKeepRemoteBtn}
            </button>
          </div>
        </section>
      )}

      {/* SETUP WIZARD */}
      {subView === 'setup' && (
        <form
          onSubmit={handleSetupSubmit}
          data-cloud-sync-setup-form="true"
          className="msi-card rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div>
            <h3 className="text-[16.5px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
              {copy.setupTitle}
            </h3>
            <p className="mt-1 text-[14px] sm:text-sm text-slate-600 dark:text-slate-400">
              {copy.setupSubtitle}
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="cloud-sync-passphrase"
                  className="text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  {copy.passphraseLabel}
                </label>
                <button
                  type="button"
                  onClick={() => setShowSecrets((v) => !v)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 text-[13.5px] sm:text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                >
                  {showSecrets ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  {showSecrets ? copy.hideSecretsLabel : copy.showSecretsLabel}
                </button>
              </div>
              <input
                id="cloud-sync-passphrase"
                type={showSecrets ? 'text' : 'password'}
                autoComplete="new-password"
                value={setupPassphrase}
                onChange={(e) => setSetupPassphrase(e.target.value)}
                placeholder={copy.passphrasePlaceholder}
                className="w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-base sm:text-sm text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <p className="mt-1 text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                {copy.passphraseHint}
              </p>
            </div>

            <div>
              <label
                htmlFor="cloud-sync-passphrase-confirm"
                className="block mb-1 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                {copy.passphraseConfirmLabel}
              </label>
              <input
                id="cloud-sync-passphrase-confirm"
                type={showSecrets ? 'text' : 'password'}
                autoComplete="new-password"
                value={setupPassphraseConfirm}
                onChange={(e) => setSetupPassphraseConfirm(e.target.value)}
                placeholder={copy.passphraseConfirmPlaceholder}
                className="w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-base sm:text-sm text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {/* 24-Char Recovery Key Generation + Verification */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-3.5 sm:p-4 space-y-3">
            <div className="flex items-center gap-2 text-[14.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-100">
              <KeyRound className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
              <span>{copy.recoveryKeyTitle}</span>
            </div>
            <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {copy.recoveryKeyHint}
            </p>
            <div
              data-cloud-sync-generated-key="true"
              className="rounded-xl border border-teal-300/70 dark:border-teal-800 bg-white dark:bg-slate-950 p-3 font-mono text-[15px] sm:text-sm font-bold tracking-wider text-center text-slate-900 dark:text-teal-200 break-all select-all"
            >
              {generatedKey}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopyText(generatedKey, 'setup')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {copiedKey ? <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copiedKey ? copy.copiedRecoveryKeyBtn : copy.copyRecoveryKeyBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGeneratedKey(generateRecoveryKey());
                  setVerifyIndices(pickVerificationGroupIndices());
                  setVerifyGroupA('');
                  setVerifyGroupB('');
                  setCopiedKey(false);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-[14px] sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {copy.regenerateKeyBtn}
              </button>
            </div>

            <div className="pt-1 space-y-2">
              <p className="text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                {copy.verifyGroupsTitle}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="cloud-sync-verify-a"
                    className="block mb-1 text-[13.5px] sm:text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {copy.verifyGroupLabel(verifyIndices[0])}
                  </label>
                  <input
                    id="cloud-sync-verify-a"
                    type="text"
                    maxLength={4}
                    value={verifyGroupA}
                    onChange={(e) => setVerifyGroupA(e.target.value.toUpperCase())}
                    placeholder="XXXX"
                    className="w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 font-mono text-base sm:text-sm uppercase text-slate-900 dark:text-slate-50"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cloud-sync-verify-b"
                    className="block mb-1 text-[13.5px] sm:text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {copy.verifyGroupLabel(verifyIndices[1])}
                  </label>
                  <input
                    id="cloud-sync-verify-b"
                    type="text"
                    maxLength={4}
                    value={verifyGroupB}
                    onChange={(e) => setVerifyGroupB(e.target.value.toUpperCase())}
                    placeholder="XXXX"
                    className="w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 font-mono text-base sm:text-sm uppercase text-slate-900 dark:text-slate-50"
                  />
                </div>
              </div>
            </div>
          </div>

          <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
            <input
              type="checkbox"
              checked={zeroKnowledgeConsent}
              onChange={(e) => setZeroKnowledgeConsent(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-teal-600"
            />
            <span className="text-[14px] sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {copy.consentCheckboxLabel}
            </span>
          </label>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-[14.5px] sm:text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {busy ? copy.setupSubmittingBtn : copy.setupSubmitBtn}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                resetAllLocalForms();
                setSubView('main');
              }}
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-[14px] sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copy.cancelBtn}
            </button>
          </div>
        </form>
      )}

      {/* UNLOCK / NEW-DEVICE RESTORE FORM */}
      {(subView === 'unlock' || (syncPrefs.enabled && !isSessionUnlocked && subView === 'main' && !conflictState)) && (
        <form
          onSubmit={handleUnlockSubmit}
          data-cloud-sync-unlock-form="true"
          className="msi-card rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div>
            <h3 className="text-[16.5px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
              {syncPrefs.enabled ? copy.unlockTitle : copy.restoreTitle}
            </h3>
            <p className="mt-1 text-[14px] sm:text-sm text-slate-600 dark:text-slate-400">
              {syncPrefs.enabled ? copy.unlockSubtitle : copy.restoreSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label={copy.currentSecretMethodLabel}>
            <button
              type="button"
              aria-pressed={unlockMethod === 'passphrase'}
              onClick={() => {
                setUnlockMethod('passphrase');
                setUnlockSecret('');
                setLocalFormError(null);
              }}
              className={`min-h-[44px] flex-1 rounded-xl px-3.5 text-[14px] sm:text-sm font-semibold transition-colors ${
                unlockMethod === 'passphrase'
                  ? 'bg-teal-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
              }`}
            >
              {copy.methodPassphraseTab}
            </button>
            <button
              type="button"
              aria-pressed={unlockMethod === 'recovery'}
              onClick={() => {
                setUnlockMethod('recovery');
                setUnlockSecret('');
                setLocalFormError(null);
              }}
              className={`min-h-[44px] flex-1 rounded-xl px-3.5 text-[14px] sm:text-sm font-semibold transition-colors ${
                unlockMethod === 'recovery'
                  ? 'bg-teal-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
              }`}
            >
              {copy.methodRecoveryTab}
            </button>
          </div>

          <div>
            <label
              htmlFor="cloud-sync-unlock-secret"
              className="block mb-1 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              {unlockMethod === 'passphrase' ? copy.unlockPassphraseLabel : copy.unlockRecoveryLabel}
            </label>
            <input
              id="cloud-sync-unlock-secret"
              type={unlockMethod === 'passphrase' && !showSecrets ? 'password' : 'text'}
              value={unlockSecret}
              onChange={(e) => setUnlockSecret(e.target.value)}
              placeholder={
                unlockMethod === 'passphrase'
                  ? copy.unlockPassphrasePlaceholder
                  : copy.unlockRecoveryPlaceholder
              }
              className={`w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-base sm:text-sm text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                unlockMethod === 'recovery' ? 'font-mono uppercase' : ''
              }`}
            />
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-[14.5px] sm:text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              <Unlock className="h-4 w-4" aria-hidden="true" />
              {busy ? copy.unlockingBtn : copy.unlockSubmitBtn}
            </button>
            {subView === 'unlock' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  resetAllLocalForms();
                  setSubView('main');
                }}
                className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-[14px] sm:text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                {copy.cancelBtn}
              </button>
            )}
          </div>
        </form>
      )}

      {/* ACTIVE STATUS & CONTROLS */}
      {syncPrefs.enabled && subView === 'main' && (
        <section
          data-cloud-sync-status-card="true"
          className="msi-card rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[16px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
              {copy.statusCardTitle}
            </h3>
            <span className="text-[13.5px] sm:text-xs font-medium text-slate-600 dark:text-slate-400">
              {copy.providerBadge}
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3">
              <dt className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                {copy.lastSyncedLabel}
              </dt>
              <dd className="mt-0.5 text-[14.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                {syncPrefs.lastSyncedAt
                  ? formatTimestamp(syncPrefs.lastSyncedAt, language)
                  : copy.neverSyncedValue}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3">
              <dt className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                {copy.revisionLabel}
              </dt>
              <dd className="mt-0.5 text-[14.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                {syncPrefs.lastSyncedRevision !== null ? `Rev ${syncPrefs.lastSyncedRevision}` : '—'}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3">
              <dt className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                {copy.payloadSizeLabel}
              </dt>
              <dd className="mt-0.5 text-[14.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                {formatKb(syncPrefs.lastPayloadBytes)} / {maxCapKb} KB
              </dd>
            </div>
          </dl>

          <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {copy.freeTierCapNote} {copy.toggleDisableNote}
          </p>

          <div className="flex flex-wrap gap-2.5">
            {isSessionUnlocked && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  data-cloud-sync-now-btn="true"
                  onClick={() => void onSyncNow()}
                  className="inline-flex min-h-[46px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-[14.5px] sm:text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
                  {busy ? copy.syncingNowBtn : copy.syncNowBtn}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onLockSession}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  {copy.lockSessionBtn}
                </button>
              </>
            )}
          </div>
        </section>
      )}

      {/* KEY MAINTENANCE (Re-Wrap Only) */}
      {(syncPrefs.enabled || remoteExists === true) && subView === 'main' && (
        <section className="msi-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-[16px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
              {copy.keyMgmtTitle}
            </h3>
            <p className="mt-0.5 text-[14px] sm:text-sm text-slate-600 dark:text-slate-400">
              {copy.keyMgmtSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              data-cloud-sync-open-change-passphrase="true"
              onClick={() => {
                resetAllLocalForms();
                setSubView('change-passphrase');
              }}
              className="inline-flex min-h-[46px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <KeyRound className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              {copy.changePassphraseToggleBtn}
            </button>
            <button
              type="button"
              disabled={busy}
              data-cloud-sync-open-rotate-recovery="true"
              onClick={openRotateRecoveryForm}
              className="inline-flex min-h-[46px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              {copy.rotateRecoveryToggleBtn}
            </button>
          </div>
        </section>
      )}

      {/* CHANGE PASSPHRASE FORM (Re-wrap only) */}
      {subView === 'change-passphrase' && (
        <form
          onSubmit={handleChangePassphraseSubmit}
          data-cloud-sync-change-passphrase-form="true"
          className="msi-card rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div>
            <h3 className="text-[16.5px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
              {copy.changePassphraseHeading}
            </h3>
            <p className="mt-1 text-[14px] sm:text-sm text-slate-600 dark:text-slate-400">
              {copy.changePassphraseNote}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMgmtMethod('passphrase')}
              className={`min-h-[44px] flex-1 rounded-xl px-3.5 text-[14px] sm:text-sm font-semibold ${
                mgmtMethod === 'passphrase'
                  ? 'bg-teal-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}
            >
              {copy.methodPassphraseTab}
            </button>
            <button
              type="button"
              onClick={() => setMgmtMethod('recovery')}
              className={`min-h-[44px] flex-1 rounded-xl px-3.5 text-[14px] sm:text-sm font-semibold ${
                mgmtMethod === 'recovery'
                  ? 'bg-teal-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}
            >
              {copy.methodRecoveryTab}
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="cloud-sync-mgmt-current"
                className="block mb-1 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                {copy.currentSecretLabel}
              </label>
              <input
                id="cloud-sync-mgmt-current"
                type={mgmtMethod === 'passphrase' && !showSecrets ? 'password' : 'text'}
                value={mgmtCurrentSecret}
                onChange={(e) => setMgmtCurrentSecret(e.target.value)}
                className="w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-base sm:text-sm text-slate-900 dark:text-slate-50"
              />
            </div>
            <div>
              <label
                htmlFor="cloud-sync-mgmt-new-pass"
                className="block mb-1 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                {copy.newPassphraseLabel}
              </label>
              <input
                id="cloud-sync-mgmt-new-pass"
                type={showSecrets ? 'text' : 'password'}
                value={mgmtNewPassphrase}
                onChange={(e) => setMgmtNewPassphrase(e.target.value)}
                placeholder={copy.passphrasePlaceholder}
                className="w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-base sm:text-sm text-slate-900 dark:text-slate-50"
              />
            </div>
            <div>
              <label
                htmlFor="cloud-sync-mgmt-confirm-pass"
                className="block mb-1 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                {copy.confirmNewPassphraseLabel}
              </label>
              <input
                id="cloud-sync-mgmt-confirm-pass"
                type={showSecrets ? 'text' : 'password'}
                value={mgmtConfirmPassphrase}
                onChange={(e) => setMgmtConfirmPassphrase(e.target.value)}
                className="w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-base sm:text-sm text-slate-900 dark:text-slate-50"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-teal-600 px-5 text-[14.5px] sm:text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {copy.changePassphraseSubmitBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                resetAllLocalForms();
                setSubView('main');
              }}
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-[14px] sm:text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              {copy.cancelBtn}
            </button>
          </div>
        </form>
      )}

      {/* ROTATE RECOVERY KEY FORM (Re-wrap only) */}
      {subView === 'rotate-recovery' && (
        <form
          onSubmit={handleRotateRecoverySubmit}
          data-cloud-sync-rotate-recovery-form="true"
          className="msi-card rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div>
            <h3 className="text-[16.5px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
              {copy.rotateRecoveryHeading}
            </h3>
            <p className="mt-1 text-[14px] sm:text-sm text-slate-600 dark:text-slate-400">
              {copy.rotateRecoveryNote}
            </p>
          </div>

          <div>
            <label
              htmlFor="cloud-sync-rotate-current"
              className="block mb-1 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              {copy.currentSecretLabel}
            </label>
            <input
              id="cloud-sync-rotate-current"
              type={mgmtMethod === 'passphrase' && !showSecrets ? 'password' : 'text'}
              value={mgmtCurrentSecret}
              onChange={(e) => setMgmtCurrentSecret(e.target.value)}
              className="w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-base sm:text-sm text-slate-900 dark:text-slate-50"
            />
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 space-y-3">
            <p className="text-[14px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
              {copy.newRecoveryKeyLabel}
            </p>
            <div className="rounded-xl border border-teal-300/70 dark:border-teal-800 bg-white dark:bg-slate-950 p-3 font-mono text-[15px] sm:text-sm font-bold tracking-wider text-center text-slate-900 dark:text-teal-200 break-all select-all">
              {rotatedKey}
            </div>
            <button
              type="button"
              onClick={() => void handleCopyText(rotatedKey, 'rotate')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-[14px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100"
            >
              {copiedRotatedKey ? <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copiedRotatedKey ? copy.copiedRecoveryKeyBtn : copy.copyRecoveryKeyBtn}
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cloud-sync-rotate-verify-a"
                  className="block mb-1 text-[13.5px] sm:text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {copy.verifyGroupLabel(rotatedVerifyIndices[0])}
                </label>
                <input
                  id="cloud-sync-rotate-verify-a"
                  type="text"
                  maxLength={4}
                  value={rotatedVerifyA}
                  onChange={(e) => setRotatedVerifyA(e.target.value.toUpperCase())}
                  placeholder="XXXX"
                  className="w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 font-mono text-base sm:text-sm uppercase text-slate-900 dark:text-slate-50"
                />
              </div>
              <div>
                <label
                  htmlFor="cloud-sync-rotate-verify-b"
                  className="block mb-1 text-[13.5px] sm:text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {copy.verifyGroupLabel(rotatedVerifyIndices[1])}
                </label>
                <input
                  id="cloud-sync-rotate-verify-b"
                  type="text"
                  maxLength={4}
                  value={rotatedVerifyB}
                  onChange={(e) => setRotatedVerifyB(e.target.value.toUpperCase())}
                  placeholder="XXXX"
                  className="w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 font-mono text-base sm:text-sm uppercase text-slate-900 dark:text-slate-50"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-teal-600 px-5 text-[14.5px] sm:text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {copy.rotateRecoverySubmitBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                resetAllLocalForms();
                setSubView('main');
              }}
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-[14px] sm:text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              {copy.cancelBtn}
            </button>
          </div>
        </form>
      )}

      {/* SEPARATE CONFIRMED DELETE CLOUD COPY DANGER SECTION */}
      {(syncPrefs.enabled || remoteExists === true) && (
        <section className="msi-card rounded-2xl border border-red-300/70 dark:border-red-900/60 p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-[16px] sm:text-base font-bold text-red-800 dark:text-red-300 flex items-center gap-2">
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.deleteSectionTitle}</span>
            </h3>
            <p className="mt-1 text-[14px] sm:text-sm text-slate-600 dark:text-slate-400">
              {copy.deleteSectionBody}
            </p>
          </div>

          {subView !== 'delete' ? (
            <button
              type="button"
              disabled={busy}
              data-cloud-sync-open-delete="true"
              onClick={() => {
                resetAllLocalForms();
                setSubView('delete');
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 px-4 text-[14px] sm:text-sm font-semibold text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-950/50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {copy.deleteOpenBtn}
            </button>
          ) : (
            <form
              onSubmit={handleDeleteConfirmSubmit}
              data-cloud-sync-delete-form="true"
              className="space-y-3 pt-1"
            >
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteChecked}
                  onChange={(e) => setDeleteChecked(e.target.checked)}
                  className="mt-1 h-5 w-5 shrink-0 accent-red-600"
                />
                <span className="text-[14px] sm:text-sm text-slate-800 dark:text-slate-200">
                  {copy.deleteConfirmCheckbox}
                </span>
              </label>

              <div>
                <label
                  htmlFor="cloud-sync-delete-confirm"
                  className="block mb-1 text-[14px] sm:text-sm font-semibold text-red-800 dark:text-red-300"
                >
                  {copy.deleteConfirmInputLabel}
                </label>
                <input
                  id="cloud-sync-delete-confirm"
                  type="text"
                  value={deleteKeywordInput}
                  onChange={(e) => setDeleteKeywordInput(e.target.value)}
                  placeholder={copy.deleteConfirmPlaceholder}
                  className="w-full min-h-[48px] sm:min-h-[44px] rounded-xl border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 px-3.5 text-base sm:text-sm text-slate-900 dark:text-slate-50"
                />
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="submit"
                  disabled={
                    busy ||
                    !deleteChecked ||
                    deleteKeywordInput.trim().toUpperCase() !== copy.deleteConfirmKeyword
                  }
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-[14.5px] sm:text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {busy ? copy.deletingBtn : copy.deleteConfirmBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetAllLocalForms();
                    setSubView('main');
                  }}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-[14px] sm:text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  {copy.cancelBtn}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Optional link to isolated local dummy playground */}
      {onOpenPreviewPlayground && subView === 'main' && (
        <div className="pt-1">
          <button
            type="button"
            onClick={onOpenPreviewPlayground}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 text-[13.5px] sm:text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-900"
          >
            <Cloud className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            {copy.openPreviewPlaygroundBtn}
          </button>
        </div>
      )}
    </div>
  );
};
