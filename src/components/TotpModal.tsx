import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  ImageUp,
  Link2,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import type { Translations } from '../i18n/translations';
import {
  findDuplicateTotpAccounts,
  parseOtpAuthUriStrict,
  validateBase32Secret,
  type DuplicateTotpReason,
  type OtpAuthParseErrorCode,
} from '../security/totp';
import { normalizeTags } from '../security/tagSearch';
import type {
  TotpAccount,
  TotpAlgorithm,
  TrashItem,
  VaultCategoryId,
  VaultEntry,
} from '../types/vault';
import { decodeQrFromImageFile, QrScannerModal } from './QrSyncWidgets';
import { TagInput } from './TagInput';

export interface TotpDraft {
  id?: string;
  issuer: string;
  accountLabel: string;
  secretBase32: string;
  algorithm: TotpAlgorithm;
  digits: 6 | 8;
  period: number;
  linkedEntryId?: string;
  tags?: string[];
}

interface TotpModalProps {
  t: Translations;
  account: TotpAccount | null;
  existingAccounts: TotpAccount[];
  entries: VaultEntry[];
  trashedEntries?: TrashItem[];
  existingTags?: string[];
  initialLinkedEntryId?: string;
  initialIssuer?: string;
  initialAccountLabel?: string;
  onClose: () => void;
  onSave: (draft: TotpDraft) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const LOGIN_PRIORITY_CATEGORIES: ReadonlySet<VaultCategoryId> = new Set([
  'social',
  'email',
  'bank',
  'code',
]);

const INPUT_CLASS =
  'mt-1.5 min-h-[50px] sm:min-h-[46px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/60 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60';

function mapOtpAuthError(
  t: Translations,
  code: OtpAuthParseErrorCode,
  detail?: string
): string {
  switch (code) {
    case 'unsupported_type':
      return t.totpQrErrorUnsupportedType(detail || 'unknown');
    case 'missing_secret':
      return t.totpSecretRequiredError;
    case 'invalid_secret_chars':
      return t.totpSecretInvalidCharsError;
    case 'secret_too_short':
      return t.totpSecretTooShortError;
    case 'unsupported_algorithm':
      return t.totpQrErrorUnsupportedAlgorithm(detail || 'unknown');
    case 'unsupported_digits':
      return t.totpQrErrorUnsupportedDigits(detail || 'unknown');
    case 'unsupported_period':
      return t.totpQrErrorUnsupportedPeriod(detail || 'unknown');
    case 'invalid_uri':
    default:
      return t.totpQrErrorInvalidUri;
  }
}

function getEntryOptionLabel(entry: VaultEntry, t: Translations): string {
  const title = entry.title.trim() || t.untitledNote;
  const sub =
    entry.fields.username ||
    entry.fields.email ||
    entry.fields.platform ||
    entry.fields.bankName ||
    '';
  return sub && !title.toLowerCase().includes(sub.toLowerCase())
    ? `${title} — ${sub}`
    : title;
}

export const TotpModal: React.FC<TotpModalProps> = ({
  t,
  account,
  existingAccounts,
  entries,
  trashedEntries = [],
  existingTags = [],
  initialLinkedEntryId,
  initialIssuer,
  initialAccountLabel,
  onClose,
  onSave,
  onDelete,
}) => {
  const isNew = account === null;
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const issuerInputRef = useRef<HTMLInputElement | null>(null);
  const qrImageInputRef = useRef<HTMLInputElement | null>(null);

  const [issuer, setIssuer] = useState(account?.issuer ?? initialIssuer ?? '');
  const [accountLabel, setAccountLabel] = useState(
    account?.accountLabel ?? initialAccountLabel ?? ''
  );
  const [secretInput, setSecretInput] = useState(account?.secretBase32 ?? '');
  const [showSecret, setShowSecret] = useState(isNew);
  const [algorithm, setAlgorithm] = useState<TotpAlgorithm>(account?.algorithm ?? 'SHA-1');
  const [digits, setDigits] = useState<6 | 8>(account?.digits ?? 6);
  const [period, setPeriod] = useState<number>(account?.period ?? 30);
  const [linkedEntryId, setLinkedEntryId] = useState<string>(
    account?.linkedEntryId ?? initialLinkedEntryId ?? ''
  );
  const [tags, setTags] = useState<string[]>(() => normalizeTags(account?.tags));

  const [showQrScanner, setShowQrScanner] = useState(false);
  const [qrPrefilledNotice, setQrPrefilledNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<{
    reason: DuplicateTotpReason;
    existingName: string;
    signature: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useDialogAccessibility({
    isOpen: true,
    containerRef: dialogRef,
    onClose,
    disableClose: showQrScanner || saving || deleting,
    initialFocusRef: issuerInputRef,
  });

  const sortedLinkableEntries = useMemo(() => {
    return [...entries].sort((a, b) => {
      const aLogin = LOGIN_PRIORITY_CATEGORIES.has(a.categoryId) ? 0 : 1;
      const bLogin = LOGIN_PRIORITY_CATEGORIES.has(b.categoryId) ? 0 : 1;
      if (aLogin !== bLogin) return aLogin - bLogin;
      return (a.title || '').localeCompare(b.title || '');
    });
  }, [entries]);

  const missingLinkStatus = useMemo<'active' | 'trashed' | 'removed' | null>(() => {
    if (!linkedEntryId) return null;
    if (entries.some((e) => e.id === linkedEntryId)) return 'active';
    const inTrash = trashedEntries.some(
      (item) => item.itemType === 'entry' && item.entry?.id === linkedEntryId
    );
    return inTrash ? 'trashed' : 'removed';
  }, [linkedEntryId, entries, trashedEntries]);

  const clearFeedback = () => {
    if (error) setError(null);
    if (duplicateWarning) setDuplicateWarning(null);
  };

  /**
   * Parses a scanned, uploaded, or pasted `otpauth://` URI strictly locally.
   * NEVER auto-saves — only pre-fills the form fields for user review.
   */
  const applyParsedOtpAuth = (rawPayload: string, fromQrSource: boolean): boolean => {
    const parsed = parseOtpAuthUriStrict(rawPayload);
    if (!parsed.ok) {
      setQrPrefilledNotice(null);
      setError(mapOtpAuthError(t, parsed.code, parsed.detail));
      return false;
    }

    setError(null);
    setDuplicateWarning(null);
    if (parsed.data.issuer) {
      setIssuer(parsed.data.issuer);
    }
    if (parsed.data.accountLabel) {
      setAccountLabel(parsed.data.accountLabel);
    }
    setSecretInput(parsed.data.secretBase32);
    setAlgorithm(parsed.data.algorithm);
    setDigits(parsed.data.digits);
    setPeriod(parsed.data.period);
    if (fromQrSource) {
      setQrPrefilledNotice(t.totpQrPrefilledNotice);
    }
    return true;
  };

  const handleSecretChange = (value: string) => {
    clearFeedback();
    setQrPrefilledNotice(null);
    if (value.trim().toLowerCase().startsWith('otpauth://')) {
      const applied = applyParsedOtpAuth(value, true);
      if (!applied) {
        setSecretInput(value);
      }
      return;
    }
    setSecretInput(value);
  };

  const handleQrScanned = (decodedText: string) => {
    setShowQrScanner(false);
    applyParsedOtpAuth(decodedText, true);
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    clearFeedback();
    setQrPrefilledNotice(null);

    const decoded = await decodeQrFromImageFile(file);
    if (!decoded.ok) {
      setError(decoded.code === 'too_large' ? t.totpQrErrorTooLarge : t.totpQrErrorNotFound);
      return;
    }

    applyParsedOtpAuth(decoded.text, true);
  };

  const commitSave = async (bypassDuplicateWarning: boolean) => {
    if (saving) return;
    setError(null);

    const trimmedIssuer = issuer.trim();
    const trimmedLabel = accountLabel.trim();

    if (!trimmedIssuer) {
      setError(t.totpIssuerRequiredError);
      return;
    }

    const validation = validateBase32Secret(secretInput);
    if (!validation.valid) {
      if (validation.reason === 'invalid_chars') {
        setError(t.totpSecretInvalidCharsError);
      } else if (validation.reason === 'too_short') {
        setError(t.totpSecretTooShortError);
      } else {
        setError(t.totpSecretRequiredError);
      }
      return;
    }

    const draftSignature = `${trimmedIssuer.toLowerCase()}|${trimmedLabel.toLowerCase()}|${validation.normalized}`;
    if (!bypassDuplicateWarning) {
      const dupCheck = findDuplicateTotpAccounts(
        {
          id: account?.id,
          issuer: trimmedIssuer,
          accountLabel: trimmedLabel,
          secretBase32: validation.normalized,
        },
        existingAccounts
      );
      if (dupCheck.matches.length > 0 && dupCheck.reason) {
        const first = dupCheck.matches[0];
        const existingName = first.accountLabel
          ? `${first.issuer} (${first.accountLabel})`
          : first.issuer;
        setDuplicateWarning({
          reason: dupCheck.reason,
          existingName,
          signature: draftSignature,
        });
        return;
      }
    }

    setDuplicateWarning(null);
    setSaving(true);
    try {
      await onSave({
        id: account?.id,
        issuer: trimmedIssuer,
        accountLabel: trimmedLabel,
        secretBase32: validation.normalized,
        algorithm,
        digits,
        period,
        linkedEntryId: linkedEntryId.trim() || undefined,
        tags: normalizeTags(tags),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t.storageSaveFailedNotice);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await commitSave(false);
  };

  const handleDelete = async () => {
    if (!account || !onDelete || deleting) return;
    setError(null);
    setDeleting(true);
    try {
      await onDelete(account.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t.storageSaveFailedNotice);
    } finally {
      setDeleting(false);
    }
  };

  const periodOptions = useMemo(() => {
    const base = [30, 60];
    if (!base.includes(period) && Number.isInteger(period) && period >= 15 && period <= 120) {
      return [...base, period].sort((a, b) => a - b);
    }
    return base;
  }, [period]);

  return (
    <>
      <div
        className="fixed inset-0 z-[55] flex items-end justify-center bg-slate-950/55 backdrop-blur-sm sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="totp-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget && !saving && !deleting) onClose();
        }}
      >
        <div
          ref={dialogRef}
          tabIndex={-1}
          data-modal-shell="true"
          className="glass-modal flex max-h-[92dvh] w-full flex-col rounded-t-3xl sm:max-h-[88dvh] sm:max-w-lg sm:rounded-2xl overflow-hidden focus:outline-none"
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
            <h2 id="totp-modal-title" className="text-[19px] sm:text-base font-bold leading-snug text-slate-900 dark:text-slate-50">
              {isNew ? t.totpAddTitle : t.totpEditTitle}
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

          <input
            ref={qrImageInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleQrImageUpload(e)}
            className="sr-only"
          />

          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden" noValidate>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pt-4 pb-5 sm:px-6 sm:pt-5 sm:pb-6">
              {/* Group 1: Quick Local QR Scan & QR Image Upload */}
              <div data-totp-form-section="qr" className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setQrPrefilledNotice(null);
                      setShowQrScanner(true);
                    }}
                    disabled={saving}
                    className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-teal-500/35 bg-teal-500/10 dark:bg-teal-500/15 px-3 py-2 text-center text-[14px] sm:text-xs font-semibold leading-snug text-teal-800 dark:text-teal-200 transition hover:bg-teal-500/18 focus-visible:outline-2 focus-visible:outline-teal-500 disabled:opacity-50"
                  >
                    <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 break-words">{t.totpScanQrCta}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setQrPrefilledNotice(null);
                      qrImageInputRef.current?.click();
                    }}
                    disabled={saving}
                    className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/85 dark:bg-slate-800/80 px-3 py-2 text-center text-[14px] sm:text-xs font-semibold leading-snug text-slate-800 dark:text-slate-100 transition hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-500 disabled:opacity-50"
                  >
                    <ImageUp className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                    <span className="min-w-0 break-words">{t.totpUploadQrCta}</span>
                  </button>
                </div>

                {qrPrefilledNotice && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-start gap-2 rounded-xl border border-teal-500/35 bg-teal-500/10 p-3 text-[13.5px] sm:text-xs text-teal-900 dark:text-teal-200"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400"
                      aria-hidden="true"
                    />
                    <span>{qrPrefilledNotice}</span>
                  </div>
                )}
              </div>

              {/* Group 2: Account & Secret */}
              <div data-totp-form-section="account" className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3.5">
                <div>
                  <label
                    htmlFor="totp-issuer"
                    className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {t.totpIssuerLabel}
                  </label>
                  <input
                    ref={issuerInputRef}
                    id="totp-issuer"
                    type="text"
                    autoComplete="off"
                    value={issuer}
                    onChange={(e) => {
                      setIssuer(e.target.value);
                      clearFeedback();
                    }}
                    placeholder={t.totpIssuerPlaceholder}
                    disabled={saving}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'totp-form-error' : undefined}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="totp-account"
                    className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {t.totpAccountLabel}
                  </label>
                  <input
                    id="totp-account"
                    type="text"
                    autoComplete="off"
                    value={accountLabel}
                    onChange={(e) => {
                      setAccountLabel(e.target.value);
                      clearFeedback();
                    }}
                    placeholder={t.totpAccountPlaceholder}
                    disabled={saving}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="totp-secret"
                    className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {t.totpSecretLabel}
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="totp-secret"
                      type={showSecret ? 'text' : 'password'}
                      autoComplete="off"
                      spellCheck={false}
                      value={secretInput}
                      onChange={(e) => handleSecretChange(e.target.value)}
                      placeholder={t.totpSecretPlaceholder}
                      disabled={saving}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'totp-secret-hint totp-form-error' : 'totp-secret-hint'}
                      className="min-h-[50px] sm:min-h-[46px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/60 pl-3.5 pr-12 py-2.5 font-mono text-base sm:text-sm uppercase tracking-wider text-slate-900 dark:text-slate-100 placeholder:normal-case placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecret((prev) => !prev)}
                      aria-label={showSecret ? t.hideValue : t.revealValue}
                      className="absolute inset-y-0 right-0 flex min-w-[46px] sm:min-w-[44px] items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-500 rounded-r-xl"
                    >
                      {showSecret ? (
                        <EyeOff className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <p id="totp-secret-hint" className="mt-1.5 text-[13px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {t.totpSecretHint}
                  </p>
                </div>
              </div>

              {/* Group 3: Parameters, Entry Linking & Tags */}
              <div data-totp-form-section="options" className="msi-card rounded-2xl p-3.5 sm:p-4 space-y-3.5">
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  <div>
                    <label
                      htmlFor="totp-algo"
                      className="block text-[13.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {t.totpAlgorithmLabel}
                    </label>
                    <select
                      id="totp-algo"
                      value={algorithm}
                      onChange={(e) => setAlgorithm(e.target.value as TotpAlgorithm)}
                      disabled={saving}
                      className="mt-1.5 min-h-[48px] sm:min-h-[44px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-900/90 px-2.5 py-2 text-base sm:text-xs font-mono font-medium text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    >
                      <option value="SHA-1">SHA-1</option>
                      <option value="SHA-256">SHA-256</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="totp-digits"
                      className="block text-[13.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {t.totpDigitsLabel}
                    </label>
                    <select
                      id="totp-digits"
                      value={digits}
                      onChange={(e) => setDigits(Number(e.target.value) === 8 ? 8 : 6)}
                      disabled={saving}
                      className="mt-1.5 min-h-[48px] sm:min-h-[44px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-900/90 px-2.5 py-2 text-base sm:text-xs font-mono font-medium text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    >
                      <option value={6}>6</option>
                      <option value={8}>8</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="totp-period"
                      className="block text-[13.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {t.totpPeriodLabel}
                    </label>
                    <select
                      id="totp-period"
                      value={period}
                      onChange={(e) => setPeriod(Number(e.target.value))}
                      disabled={saving}
                      className="mt-1.5 min-h-[48px] sm:min-h-[44px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-900/90 px-2.5 py-2 text-base sm:text-xs font-mono font-medium text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    >
                      {periodOptions.map((sec) => (
                        <option key={sec} value={sec}>
                          {sec === 30 || sec === 60 ? `${sec}s` : t.totpPeriodCustomOption(sec)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Optional Link to a Login Entry */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="totp-linked-entry"
                      className="inline-flex items-center gap-1.5 text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      <Link2 className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                      <span>{t.totpLinkedEntryLabel}</span>
                    </label>
                    {linkedEntryId && (
                      <button
                        type="button"
                        onClick={() => setLinkedEntryId('')}
                        disabled={saving}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[13px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-teal-500"
                      >
                        <Unlink className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
                        <span>{t.totpUnlinkCta}</span>
                      </button>
                    )}
                  </div>

                  <select
                    id="totp-linked-entry"
                    value={missingLinkStatus === 'active' || !linkedEntryId ? linkedEntryId : ''}
                    onChange={(e) => setLinkedEntryId(e.target.value)}
                    disabled={saving}
                    className="mt-1.5 min-h-[50px] sm:min-h-[46px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-900/90 px-3 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  >
                    <option value="">{t.totpLinkedEntryNone}</option>
                    {sortedLinkableEntries.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {getEntryOptionLabel(entry, t)}
                      </option>
                    ))}
                  </select>

                  {(missingLinkStatus === 'trashed' || missingLinkStatus === 'removed') && (
                    <p className="mt-1.5 text-[13.5px] sm:text-xs font-medium text-amber-700 dark:text-amber-300">
                      {missingLinkStatus === 'trashed'
                        ? t.totpLinkedEntryInTrash
                        : t.totpLinkedEntryRemoved}
                    </p>
                  )}
                  <p className="mt-1.5 text-[13px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {t.totpLinkedEntryHint}
                  </p>
                </div>

                {/* Optional Tags */}
                <TagInput
                  id="totp-tags-input"
                  t={t}
                  tags={tags}
                  onChange={setTags}
                  suggestions={existingTags}
                  disabled={saving}
                />
              </div>

              {/* Duplicate 2FA Warning Callout */}
              {duplicateWarning && (
                <div
                  role="alert"
                  className="space-y-2.5 rounded-xl border border-amber-400/50 bg-amber-50/95 dark:bg-amber-500/15 p-3.5 text-[13.5px] sm:text-xs text-amber-950 dark:text-amber-100"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <p className="font-bold">{t.totpDuplicateWarningTitle}</p>
                      <p className="leading-relaxed">
                        {duplicateWarning.reason === 'both'
                          ? t.totpDuplicateWarningBoth(duplicateWarning.existingName)
                          : duplicateWarning.reason === 'secret'
                            ? t.totpDuplicateWarningSecret(duplicateWarning.existingName)
                            : t.totpDuplicateWarningIdentity(duplicateWarning.existingName)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDuplicateWarning(null)}
                      disabled={saving}
                      className="min-h-[46px] sm:min-h-[44px] rounded-xl border border-amber-400/40 bg-white/80 dark:bg-slate-900/70 px-4 py-2 text-[14px] sm:text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-white dark:hover:bg-slate-900"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={() => void commitSave(true)}
                      disabled={saving}
                      className="min-h-[46px] sm:min-h-[44px] rounded-xl bg-amber-600 dark:bg-amber-500 px-4 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 hover:bg-amber-700 dark:hover:bg-amber-400 disabled:opacity-50"
                    >
                      {t.totpDuplicateSaveAnywayCta}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div
                  id="totp-form-error"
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

            <div className="shrink-0 border-t border-slate-200/70 dark:border-white/10 bg-white/70 dark:bg-slate-950/40 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-4">
              {confirmDelete ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[14px] sm:text-xs font-semibold text-red-700 dark:text-red-400">
                    {t.totpConfirmDeleteTitle}
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      disabled={deleting}
                      className="min-h-[48px] sm:min-h-[44px] flex-1 sm:flex-initial rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-800/80 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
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
                      <span>{saving ? t.savingNote : t.totpSaveCta}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </form>
        </div>
      </div>

      {showQrScanner && (
        <QrScannerModal
          t={t}
          title={t.totpScanQrModalTitle}
          hint={t.totpScanQrModalHint}
          manualFallbackLabel={t.totpScanQrManualFallbackCta}
          zIndexClassName="z-[60]"
          onScan={handleQrScanned}
          onClose={() => setShowQrScanner(false)}
        />
      )}
    </>
  );
};
