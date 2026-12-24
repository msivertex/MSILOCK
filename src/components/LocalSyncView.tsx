import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileUp,
  History,
  KeyRound,
  Laptop,
  RefreshCw,
  ShieldCheck,
  Wifi,
  XCircle,
} from 'lucide-react';
import { QrCodeDisplay, QrScannerModal } from './QrSyncWidgets';
import { handleRovingKeyDown } from '../hooks/useDialogAccessibility';
import { formatTimestamp, type Translations } from '../i18n/translations';
import {
  MAX_SYNC_FILE_BYTES,
  createEncryptedSyncEnvelope,
  decodeLanSignalToken,
  decryptSyncEnvelope,
  encodeLanSignalToken,
  encodeSyncQrPayload,
  generatePairingPasskey,
  normalizePairingPasskey,
  parseSyncEnvelopeText,
  parseSyncQrPayload,
  waitForLanIceGathering,
  type SyncEnvelopeValidationErrorCode,
} from '../security/localSync';
import { getAuthFeatureVisibility, type AuthMode } from '../security/authMode';
import type {
  AppLanguage,
  ConflictResolutionChoice,
  SelfkeepSyncEnvelope,
  SyncConflictItem,
  SyncTransportMode,
  VaultPayload,
} from '../types/vault';

interface LocalSyncViewProps {
  t: Translations;
  language: AppLanguage;
  vault: VaultPayload;
  onCopy: (value: string) => Promise<void>;
  onNotify?: (message: string) => void;
  onUpdateDeviceName: (name: string) => Promise<void>;
  onApplyIncomingSync: (
    incoming: VaultPayload,
    peerDeviceName: string,
    transport: SyncTransportMode
  ) => Promise<void>;
  onRecordCancelledSync: (peerDeviceName: string, transport: SyncTransportMode) => Promise<void>;
  onResolveConflict: (conflictId: string, choice: ConflictResolutionChoice) => Promise<void>;
  authMode?: AuthMode;
}

type LanRole = 'idle' | 'host' | 'join';
type LanStatus = 'idle' | 'gathering' | 'awaiting_answer' | 'awaiting_host' | 'connected';

const PASSKEY_AUTO_HIDE_SECONDS = 20;

export const LocalSyncView: React.FC<LocalSyncViewProps> = ({
  t,
  language,
  vault,
  onCopy,
  onNotify,
  onUpdateDeviceName,
  onApplyIncomingSync,
  onRecordCancelledSync,
  onResolveConflict,
  authMode = 'offline',
}) => {
  const authVisibility = getAuthFeatureVisibility(authMode);
  const [deviceNameInput, setDeviceNameInput] = useState(vault.deviceName);
  const [savingDeviceName, setSavingDeviceName] = useState(false);

  const [activeMode, setActiveMode] = useState<'lan' | 'package'>('lan');
  // Never pre-generate or reveal a pairing passkey when Sync opens.
  const [pairingPasskey, setPairingPasskey] = useState<string>('');
  const [confirmingHostStart, setConfirmingHostStart] = useState<boolean>(false);
  const [showHostPasskey, setShowHostPasskey] = useState<boolean>(false);
  const [hostPasskeySecondsLeft, setHostPasskeySecondsLeft] = useState<number>(0);

  const [joinPasskeyInput, setJoinPasskeyInput] = useState<string>('');
  const [showJoinPasskey, setShowJoinPasskey] = useState<boolean>(false);

  const [lanRole, setLanRole] = useState<LanRole>('idle');
  const [lanStatus, setLanStatus] = useState<LanStatus>('idle');
  const [peerDeviceLabel, setPeerDeviceLabel] = useState<string>('');
  const [localSignalToken, setLocalSignalToken] = useState<string>('');
  const [remoteSignalInput, setRemoteSignalInput] = useState<string>('');
  const [lanError, setLanError] = useState<string | null>(null);
  const [lanNotice, setLanNotice] = useState<string | null>(null);
  const [syncingNow, setSyncingNow] = useState(false);
  const [scannerMode, setScannerMode] = useState<'offer' | 'answer' | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const passkeyRef = useRef<string>('');
  const vaultRef = useRef<VaultPayload>(vault);

  const packageInputRef = useRef<HTMLInputElement | null>(null);
  const [pkgExportPasskey, setPkgExportPasskey] = useState<string>('');
  const [showPkgExportPasskey, setShowPkgExportPasskey] = useState<boolean>(false);
  const [pkgPasskeySecondsLeft, setPkgPasskeySecondsLeft] = useState<number>(0);
  const [exportingPkg, setExportingPkg] = useState(false);
  const [pkgFileName, setPkgFileName] = useState<string | null>(null);
  const [parsedPkg, setParsedPkg] = useState<SelfkeepSyncEnvelope | null>(null);
  const [pkgPasskeyInput, setPkgPasskeyInput] = useState('');
  const [showPkgImportPasskey, setShowPkgImportPasskey] = useState(false);
  const [pkgError, setPkgError] = useState<string | null>(null);
  const [applyingPkg, setApplyingPkg] = useState(false);

  const [resolvingId, setResolvingId] = useState<string | null>(null);

  useEffect(() => {
    if (lanRole === 'host') {
      passkeyRef.current = pairingPasskey;
    }
  }, [lanRole, pairingPasskey]);

  useEffect(() => {
    vaultRef.current = vault;
  }, [vault]);

  useEffect(() => {
    setDeviceNameInput(vault.deviceName);
  }, [vault.deviceName]);

  // Auto-hide revealed Host pairing passkey after a short period
  useEffect(() => {
    if (!showHostPasskey || !pairingPasskey) {
      setHostPasskeySecondsLeft(0);
      return;
    }

    setHostPasskeySecondsLeft(PASSKEY_AUTO_HIDE_SECONDS);
    const intervalId = window.setInterval(() => {
      setHostPasskeySecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          setShowHostPasskey(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [showHostPasskey, pairingPasskey]);

  // Auto-hide revealed Export Package passkey after a short period
  useEffect(() => {
    if (!showPkgExportPasskey || !pkgExportPasskey) {
      setPkgPasskeySecondsLeft(0);
      return;
    }

    setPkgPasskeySecondsLeft(PASSKEY_AUTO_HIDE_SECONDS);
    const intervalId = window.setInterval(() => {
      setPkgPasskeySecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          setShowPkgExportPasskey(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [showPkgExportPasskey, pkgExportPasskey]);

  // Immediately re-mask any visible passkeys if the tab/app is hidden or backgrounded
  useEffect(() => {
    const hideSecrets = () => {
      if (document.visibilityState === 'hidden') {
        setShowHostPasskey(false);
        setShowPkgExportPasskey(false);
        setShowJoinPasskey(false);
        setShowPkgImportPasskey(false);
      }
    };
    document.addEventListener('visibilitychange', hideSecrets);
    return () => {
      document.removeEventListener('visibilitychange', hideSecrets);
    };
  }, []);

  const cleanupPeerConnection = () => {
    try {
      dcRef.current?.close();
    } catch {
      // ignore
    }
    try {
      pcRef.current?.close();
    } catch {
      // ignore
    }
    dcRef.current = null;
    pcRef.current = null;
  };

  // Clear in-memory pairing secret and peer connection when leaving Sync or locking vault
  useEffect(() => {
    return () => {
      passkeyRef.current = '';
      cleanupPeerConnection();
    };
  }, []);

  const handleSwitchMode = (nextMode: 'lan' | 'package') => {
    setActiveMode(nextMode);
    setConfirmingHostStart(false);
    setShowHostPasskey(false);
    setShowPkgExportPasskey(false);
    setShowJoinPasskey(false);
    setShowPkgImportPasskey(false);
  };

  const handleSaveDeviceName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = deviceNameInput.trim();
    if (!trimmed || trimmed === vault.deviceName || savingDeviceName) return;
    setSavingDeviceName(true);
    try {
      await onUpdateDeviceName(trimmed);
    } finally {
      setSavingDeviceName(false);
    }
  };

  const getSyncEnvelopeErrorMessage = (code: SyncEnvelopeValidationErrorCode): string => {
    switch (code) {
      case 'file_too_large':
        return t.syncErrorFileTooLarge;
      case 'unsupported_schema':
        return t.restoreErrorUnsupportedSchema();
      case 'invalid_kdf_iterations':
        return t.syncErrorInvalidKdf;
      case 'invalid_cipher':
        return t.syncErrorInvalidCipher;
      case 'invalid_iv_or_salt':
        return t.syncErrorInvalidIvOrSalt;
      default:
        return t.syncInvalidPackageError;
    }
  };

  const attachDataChannel = (channel: RTCDataChannel, fallbackPeerName: string) => {
    dcRef.current = channel;

    channel.onopen = () => {
      setLanStatus('connected');
      setShowHostPasskey(false);
      setShowJoinPasskey(false);
      setLanError(null);
    };

    channel.onclose = () => {
      setLanStatus('idle');
      setLanRole('idle');
      setPairingPasskey('');
      setShowHostPasskey(false);
      setConfirmingHostStart(false);
      setJoinPasskeyInput('');
      setShowJoinPasskey(false);
      passkeyRef.current = '';
      setLocalSignalToken('');
      setRemoteSignalInput('');
      cleanupPeerConnection();
    };

    channel.onerror = () => {
      setLanError(t.syncLanConnectionError);
    };

    channel.onmessage = async (event) => {
      if (typeof event.data !== 'string') return;
      const parsed = parseSyncEnvelopeText(event.data);
      if (!parsed.ok) {
        setLanError(getSyncEnvelopeErrorMessage(parsed.code));
        return;
      }

      try {
        const decrypted = await decryptSyncEnvelope(parsed.envelope, passkeyRef.current);
        const senderName = parsed.envelope.senderDeviceName || fallbackPeerName || 'Local Peer';
        setPeerDeviceLabel(senderName);
        await onApplyIncomingSync(decrypted, senderName, 'lan-webrtc');
      } catch {
        setLanError(t.syncWrongPasskeyError);
      }
    };
  };

  const handleStartHostLan = async () => {
    setLanError(null);
    setLanNotice(null);
    setConfirmingHostStart(false);
    setShowHostPasskey(false);
    cleanupPeerConnection();
    if (typeof RTCPeerConnection === 'undefined') {
      setLanError(t.syncWebRtcUnavailable);
      return;
    }

    const freshPasskey = generatePairingPasskey();
    setPairingPasskey(freshPasskey);
    passkeyRef.current = freshPasskey;
    setLanRole('host');
    setLanStatus('gathering');
    setLocalSignalToken('');
    setRemoteSignalInput('');

    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      pcRef.current = pc;

      const channel = pc.createDataChannel('selfkeep-lan-sync', { ordered: true });
      attachDataChannel(channel, 'Peer Device');

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForLanIceGathering(pc, 1500);

      const sdp = pc.localDescription?.sdp ?? offer.sdp ?? '';
      const token = encodeLanSignalToken({
        type: 'offer',
        sdp,
        deviceName: vault.deviceName,
      });
      setLocalSignalToken(token);
      setLanStatus('awaiting_answer');
    } catch {
      cleanupPeerConnection();
      setPairingPasskey('');
      passkeyRef.current = '';
      setLanRole('idle');
      setLanStatus('idle');
      setLanError(t.syncLanConnectionError);
    }
  };

  const applyHostAnswerToken = async (tokenRaw: string) => {
    setLanError(null);
    setLanNotice(null);
    const pc = pcRef.current;
    if (!pc) return;

    const parsedQr = parseSyncQrPayload(tokenRaw);
    const decoded = parsedQr?.signal ?? decodeLanSignalToken(tokenRaw);
    if (!decoded || decoded.type !== 'answer') {
      setLanError(t.syncInvalidTokenError);
      return;
    }

    try {
      setPeerDeviceLabel(decoded.deviceName);
      await pc.setRemoteDescription({ type: 'answer', sdp: decoded.sdp });
    } catch {
      setLanError(t.syncLanConnectionError);
    }
  };

  const handleHostApplyAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    await applyHostAnswerToken(remoteSignalInput);
  };

  const joinWithOfferToken = async (tokenRaw: string, overridePasskey?: string) => {
    setLanError(null);
    setLanNotice(null);
    cleanupPeerConnection();

    if (typeof RTCPeerConnection === 'undefined') {
      setLanError(t.syncWebRtcUnavailable);
      return;
    }

    const parsedQr = parseSyncQrPayload(tokenRaw);
    const extractedPasskey = (overridePasskey ?? parsedQr?.passkey ?? joinPasskeyInput).toUpperCase();
    if (parsedQr?.passkey && !overridePasskey) {
      setJoinPasskeyInput(extractedPasskey);
      setShowJoinPasskey(false);
    }
    passkeyRef.current = extractedPasskey;

    if (normalizePairingPasskey(extractedPasskey).length < 6) {
      setLanError(t.syncPasskeyTooShortError);
      return;
    }

    const decoded = parsedQr?.signal ?? decodeLanSignalToken(tokenRaw);
    if (!decoded || decoded.type !== 'offer') {
      setLanError(t.syncInvalidTokenError);
      return;
    }

    setLanRole('join');
    setLanStatus('gathering');
    setPeerDeviceLabel(decoded.deviceName);

    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      pcRef.current = pc;

      pc.ondatachannel = (event) => {
        attachDataChannel(event.channel, decoded.deviceName);
      };

      await pc.setRemoteDescription({ type: 'offer', sdp: decoded.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForLanIceGathering(pc, 1500);

      const sdp = pc.localDescription?.sdp ?? answer.sdp ?? '';
      const answerToken = encodeLanSignalToken({
        type: 'answer',
        sdp,
        deviceName: vault.deviceName,
      });
      setLocalSignalToken(answerToken);
      setLanStatus('awaiting_host');
    } catch {
      cleanupPeerConnection();
      setLanRole('idle');
      setLanStatus('idle');
      setLanError(t.syncLanConnectionError);
    }
  };

  const handleJoinGenerateAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    await joinWithOfferToken(remoteSignalInput);
  };

  const handleQrDecoded = (decodedRaw: string) => {
    const mode = scannerMode;
    setScannerMode(null);
    setLanError(null);

    const parsed = parseSyncQrPayload(decodedRaw);
    if (!parsed) {
      setLanNotice(null);
      setLanError(t.syncQrInvalidCode);
      return;
    }

    if (mode === 'offer') {
      if (parsed.signal.type !== 'offer') {
        setLanNotice(null);
        setLanError(t.syncQrWrongTypeOfferError);
        return;
      }
      if (parsed.passkey) {
        const cleanPasskey = parsed.passkey.toUpperCase();
        setJoinPasskeyInput(cleanPasskey);
        setShowJoinPasskey(false);
        passkeyRef.current = cleanPasskey;
      }
      setRemoteSignalInput(parsed.token);
      setLanNotice(parsed.passkey ? t.syncQrOfferFilledNotice : t.syncQrOfferOnlyFilledNotice);
      onNotify?.(t.syncQrScannedToast);
    } else if (mode === 'answer') {
      if (parsed.signal.type !== 'answer') {
        setLanNotice(null);
        setLanError(t.syncQrWrongTypeAnswerError);
        return;
      }
      setRemoteSignalInput(parsed.token);
      setLanNotice(t.syncQrAnswerFilledNotice);
      onNotify?.(t.syncQrScannedToast);
    }
  };

  const handleLanSyncNow = async () => {
    const channel = dcRef.current;
    if (!channel || channel.readyState !== 'open' || syncingNow) return;
    setLanError(null);
    setSyncingNow(true);
    try {
      const { jsonText } = await createEncryptedSyncEnvelope(vaultRef.current, passkeyRef.current);
      channel.send(jsonText);
    } catch {
      setLanError(t.syncLanConnectionError);
    } finally {
      setSyncingNow(false);
    }
  };

  const handleCancelLanSession = async () => {
    const hadSession = lanRole !== 'idle';
    const label = peerDeviceLabel || 'Local Peer';
    cleanupPeerConnection();
    setLanRole('idle');
    setLanStatus('idle');
    setPairingPasskey('');
    setShowHostPasskey(false);
    setConfirmingHostStart(false);
    setJoinPasskeyInput('');
    setShowJoinPasskey(false);
    passkeyRef.current = '';
    setLocalSignalToken('');
    setRemoteSignalInput('');
    setLanError(null);
    setLanNotice(null);
    if (hadSession && lanStatus !== 'connected') {
      await onRecordCancelledSync(label, 'lan-webrtc');
    }
  };

  const handlePreparePkgPasskey = () => {
    setPkgError(null);
    setPkgExportPasskey(generatePairingPasskey());
    setShowPkgExportPasskey(false);
  };

  const handleExportSyncPackage = async () => {
    if (exportingPkg) return;
    setPkgError(null);
    if (normalizePairingPasskey(pkgExportPasskey).length < 6) {
      setPkgError(t.syncPasskeyTooShortError);
      return;
    }
    setExportingPkg(true);
    try {
      const { jsonText, filename } = await createEncryptedSyncEnvelope(vault, pkgExportPasskey);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setExportingPkg(false);
    }
  };

  const handlePackageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPkgError(null);
    setPkgFileName(file.name);
    setParsedPkg(null);

    if (file.size > MAX_SYNC_FILE_BYTES) {
      setPkgError(t.syncErrorFileTooLarge);
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseSyncEnvelopeText(text);
      if (!parsed.ok) {
        setPkgError(getSyncEnvelopeErrorMessage(parsed.code));
        return;
      }
      setParsedPkg(parsed.envelope);
    } catch {
      setPkgError(t.syncInvalidPackageError);
    }
  };

  const handleApplyPackageSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedPkg || applyingPkg) return;
    setPkgError(null);
    if (!pkgPasskeyInput.trim()) {
      setPkgError(t.syncWrongPasskeyError);
      return;
    }

    setApplyingPkg(true);
    try {
      const incoming = await decryptSyncEnvelope(parsedPkg, pkgPasskeyInput);
      await onApplyIncomingSync(incoming, parsedPkg.senderDeviceName, 'local-package');
      setParsedPkg(null);
      setPkgFileName(null);
      setPkgPasskeyInput('');
      setShowPkgImportPasskey(false);
    } catch {
      setPkgPasskeyInput('');
      setShowPkgImportPasskey(false);
      setPkgError(t.syncWrongPasskeyError);
    } finally {
      setApplyingPkg(false);
    }
  };

  const handleCancelPackage = async () => {
    const sender = parsedPkg?.senderDeviceName ?? 'Local Peer';
    setParsedPkg(null);
    setPkgFileName(null);
    setPkgPasskeyInput('');
    setShowPkgImportPasskey(false);
    setPkgError(null);
    await onRecordCancelledSync(sender, 'local-package');
  };

  const handleResolve = async (conflict: SyncConflictItem, choice: ConflictResolutionChoice) => {
    if (resolvingId) return;
    setResolvingId(conflict.id);
    try {
      await onResolveConflict(conflict.id, choice);
    } finally {
      setResolvingId(null);
    }
  };

  const pendingConflicts = vault.conflicts.filter((c) => c.status === 'pending');
  const resolvedConflicts = vault.conflicts.filter((c) => c.status === 'resolved').slice(0, 10);

  if (!authVisibility.showSharing) {
    return null;
  }

  return (
    <div className="w-full max-w-full min-w-0 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[24px] font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            {t.syncViewTitle}
          </h1>
          <span
            data-status-pill={pendingConflicts.length > 0 ? 'conflict' : 'up-to-date'}
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[13px] sm:text-xs font-semibold tabular-nums ${
              pendingConflicts.length > 0
                ? 'border-amber-500/35 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/14 dark:text-amber-200'
                : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300'
            }`}
          >
            {pendingConflicts.length > 0
              ? t.settingsSyncConflictsShort(pendingConflicts.length)
              : vault.syncHistory.length > 0
                ? t.settingsSyncHistoryCount(vault.syncHistory.length)
                : t.settingsSyncReadyShort}
          </span>
        </div>
        <p className="mt-1 max-w-2xl text-[15px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {t.syncViewSubtitle}
        </p>
      </div>

      {/* Device Identity, Status & Zero-Server LAN Guarantee */}
      <section
        data-sync-section="status"
        className="msi-card rounded-2xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300">
              <Laptop className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[13.5px] sm:text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.syncDeviceNameLabel}
              </p>
              <p className="truncate text-[16px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                {vault.deviceName}
              </p>
            </div>
          </div>

          {/* Device Name Editor */}
          <form onSubmit={handleSaveDeviceName} className="flex items-center gap-2 shrink-0 max-w-full">
            <div className="relative min-w-0 flex-1 sm:flex-none">
              <Laptop
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                autoComplete="off"
                value={deviceNameInput}
                onChange={(e) => setDeviceNameInput(e.target.value)}
                aria-label={t.syncDeviceNameLabel}
                placeholder={t.syncDeviceNameLabel}
                className="min-h-[48px] sm:min-h-[44px] w-full sm:w-56 rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/60 pl-10 pr-3 py-2 text-base sm:text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            {deviceNameInput.trim() && deviceNameInput.trim() !== vault.deviceName && (
              <button
                type="submit"
                disabled={savingDeviceName}
                className="min-h-[48px] sm:min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 whitespace-nowrap shrink-0"
              >
                {t.save}
              </button>
            )}
          </form>
        </div>

        {/* Zero-Server LAN Guarantee Note */}
        <div className="glass-inset flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-[14px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300"
            aria-hidden="true"
          />
          <span>{t.syncZeroCloudNote}</span>
        </div>
      </section>

      {/* Pending Conflicts Alert Section */}
      {pendingConflicts.length > 0 && (
        <section
          aria-labelledby="pending-conflicts-heading"
          data-sync-section="conflicts"
          className="msi-card rounded-2xl border-amber-300/75 dark:border-amber-400/30 bg-amber-50/85 dark:bg-amber-500/12 p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="msi-icon-tile h-10 w-10 shrink-0 bg-amber-500/15 text-amber-800 dark:bg-amber-400/18 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="pending-conflicts-heading"
                className="text-[17.5px] sm:text-base font-bold text-amber-950 dark:text-amber-100"
              >
                {t.syncPendingConflictsTitle(pendingConflicts.length)}
              </h2>
              <p className="mt-0.5 text-[14px] sm:text-xs text-amber-900 dark:text-amber-200/90">
                {t.syncPendingConflictsSubtitle}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {pendingConflicts.map((conflict) => {
              const busy = resolvingId === conflict.id;
              return (
                <div
                  key={conflict.id}
                  data-sync-conflict-row="true"
                  className="msi-card rounded-xl p-4 space-y-3 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
                        {conflict.title}
                      </p>
                      <p className="text-[13px] sm:text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums break-words">
                        {conflict.itemType === 'totp' ? t.navTotp : t.navNotes} ·{' '}
                        {conflict.peerDeviceName} · {formatTimestamp(conflict.detectedAt, language)}
                      </p>
                    </div>
                  </div>

                  {conflict.itemType === 'entry' &&
                    conflict.localEntry &&
                    conflict.incomingEntry && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-[14px] sm:text-xs">
                        <div className="glass-inset rounded-lg p-3 space-y-1 min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-slate-100">
                            {t.syncLocalVersion} · {t.revisionLabel(conflict.localEntry.revision)}
                          </p>
                          <p className="text-slate-600 dark:text-slate-300 line-clamp-2 break-words">
                            {conflict.localEntry.content || t.emptyNotePreview}
                          </p>
                          <p className="font-mono text-[12.5px] sm:text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatTimestamp(conflict.localEntry.updatedAt, language)}
                          </p>
                        </div>

                        <div className="rounded-lg border border-teal-300/70 dark:border-teal-400/30 bg-teal-50/70 dark:bg-teal-500/15 p-3 space-y-1 min-w-0">
                          <p className="font-semibold text-teal-900 dark:text-teal-200">
                            {t.syncIncomingVersion} ({conflict.peerDeviceName}) ·{' '}
                            {t.revisionLabel(conflict.incomingEntry.revision)}
                          </p>
                          <p className="text-slate-700 dark:text-slate-200 line-clamp-2 break-words">
                            {conflict.incomingEntry.content || t.emptyNotePreview}
                          </p>
                          <p className="font-mono text-[12.5px] sm:text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatTimestamp(conflict.incomingEntry.updatedAt, language)}
                          </p>
                        </div>
                      </div>
                    )}

                  {conflict.itemType === 'totp' && conflict.localTotp && conflict.incomingTotp && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-[14px] sm:text-xs">
                      <div className="glass-inset rounded-lg p-3 space-y-1 min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-100">
                          {t.syncLocalVersion}
                        </p>
                        <p className="text-slate-700 dark:text-slate-300 break-words">
                          {conflict.localTotp.issuer} · {conflict.localTotp.accountLabel}
                        </p>
                      </div>
                      <div className="rounded-lg border border-teal-300/70 dark:border-teal-400/30 bg-teal-50/70 dark:bg-teal-500/15 p-3 space-y-1 min-w-0">
                        <p className="font-semibold text-teal-900 dark:text-teal-200">
                          {t.syncIncomingVersion}
                        </p>
                        <p className="text-slate-700 dark:text-slate-200 break-words">
                          {conflict.incomingTotp.issuer} · {conflict.incomingTotp.accountLabel}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Resolution Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleResolve(conflict, 'keepLocal')}
                      className="min-h-[46px] sm:min-h-[44px] rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      {t.syncKeepLocal}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleResolve(conflict, 'acceptIncoming')}
                      className="min-h-[46px] sm:min-h-[44px] rounded-xl bg-teal-700 dark:bg-teal-500 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 hover:bg-teal-800 dark:hover:bg-teal-400 disabled:opacity-50 whitespace-nowrap"
                    >
                      {t.syncAcceptIncoming}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleResolve(conflict, 'keepBoth')}
                      className="min-h-[46px] sm:min-h-[44px] rounded-xl bg-slate-900 dark:bg-slate-100 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap"
                    >
                      {t.syncKeepBoth}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Local Sync Pairing & Transfer Workspace */}
      <section
        data-sync-section="transfer"
        className="msi-card rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 min-w-0"
      >
        {/* Responsive 2-column Sync Mode Tabs — zero clipping or truncation at 360px in EN/BN */}
        <div
          role="tablist"
          aria-label={t.syncViewTitle}
          className="glass-inset grid w-full grid-cols-2 gap-1 rounded-xl p-1 sm:inline-grid sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'lan'}
            tabIndex={activeMode === 'lan' ? 0 : -1}
            onClick={() => handleSwitchMode('lan')}
            onKeyDown={(e) =>
              handleRovingKeyDown(e, 0, 2, (nextIdx) =>
                handleSwitchMode(nextIdx === 0 ? 'lan' : 'package')
              )
            }
            className={`flex min-h-[48px] sm:min-h-[44px] w-full flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-center text-[13.5px] font-semibold leading-snug transition-all sm:flex-row sm:gap-1.5 sm:px-4 sm:py-2 sm:text-xs ${
              activeMode === 'lan'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Wifi className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            <span className="break-words [text-wrap:balance]">{t.syncModeLanTab}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'package'}
            tabIndex={activeMode === 'package' ? 0 : -1}
            onClick={() => handleSwitchMode('package')}
            onKeyDown={(e) =>
              handleRovingKeyDown(e, 1, 2, (nextIdx) =>
                handleSwitchMode(nextIdx === 0 ? 'lan' : 'package')
              )
            }
            className={`flex min-h-[48px] sm:min-h-[44px] w-full flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-center text-[13.5px] font-semibold leading-snug transition-all sm:flex-row sm:gap-1.5 sm:px-4 sm:py-2 sm:text-xs ${
              activeMode === 'package'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileUp className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            <span className="break-words [text-wrap:balance]">{t.syncModePackageTab}</span>
          </button>
        </div>

        {/* Mode A: Live Local Wi-Fi / Hotspot WebRTC Direct Sync */}
        {activeMode === 'lan' ? (
          <div className="space-y-4">
            <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t.syncLanDescription}
            </p>

            {lanStatus === 'idle' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Start as Host (Requires Explicit Readiness Confirmation Before Generating Passkey) */}
                <div className="glass-inset rounded-xl p-4 space-y-3 min-w-0">
                  <h3 className="text-[16px] sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    {t.syncHostTitle}
                  </h3>
                  <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {t.syncHostDesc}
                  </p>

                  {!confirmingHostStart ? (
                    <button
                      type="button"
                      onClick={() => {
                        setLanError(null);
                        setLanNotice(null);
                        setConfirmingHostStart(true);
                      }}
                      className="inline-flex min-h-[48px] sm:min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2.5 text-center text-[14.5px] sm:text-xs font-semibold leading-snug text-white dark:text-slate-950 shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                    >
                      <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t.syncStartHostCta}</span>
                    </button>
                  ) : (
                    <div className="rounded-xl border border-amber-300/70 dark:border-amber-400/30 bg-amber-50/85 dark:bg-amber-500/12 p-3.5 space-y-3">
                      <div className="flex items-start gap-2">
                        <ShieldCheck
                          className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 space-y-1">
                          <p className="text-[14.5px] sm:text-xs font-bold text-amber-950 dark:text-amber-100">
                            {t.syncHostConfirmTitle}
                          </p>
                          <p className="text-[13.5px] sm:text-[11px] leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                            {t.syncHostConfirmBody}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmingHostStart(false)}
                          className="min-h-[46px] sm:min-h-[44px] rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/90 dark:bg-slate-900/70 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleStartHostLan()}
                          className="inline-flex min-h-[46px] sm:min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 sm:px-3.5 py-2 text-center text-[14px] sm:text-xs font-semibold leading-snug text-white dark:text-slate-950 shadow-xs transition-colors"
                        >
                          <KeyRound className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.syncHostConfirmCta}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Join Existing Session */}
                <form
                  onSubmit={handleJoinGenerateAnswer}
                  className="glass-inset rounded-xl p-4 space-y-3 min-w-0"
                >
                  <h3 className="text-[16px] sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    {t.syncJoinTitle}
                  </h3>
                  <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {t.syncJoinDesc}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setLanError(null);
                      setScannerMode('offer');
                    }}
                    className="inline-flex min-h-[48px] sm:min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-teal-500/40 bg-teal-500/12 px-4 py-2.5 text-center text-[14.5px] sm:text-xs font-semibold leading-snug text-teal-800 dark:text-teal-200 transition-colors hover:bg-teal-500/20"
                  >
                    <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.syncScanHostQrCta}</span>
                  </button>

                  {/* Masked Host Passkey Input for Join */}
                  <div className="relative">
                    <input
                      type={showJoinPasskey ? 'text' : 'password'}
                      value={joinPasskeyInput}
                      onChange={(e) => {
                        setJoinPasskeyInput(e.target.value.toUpperCase());
                        if (lanError) setLanError(null);
                      }}
                      autoComplete="off"
                      aria-label={t.syncPasskeyLabel}
                      placeholder={t.syncJoinPasskeyPlaceholder}
                      className="min-h-[48px] sm:min-h-[44px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/60 pl-3.5 pr-12 py-2 font-mono text-base sm:text-xs uppercase tracking-wider text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowJoinPasskey((prev) => !prev)}
                      aria-label={showJoinPasskey ? t.syncPasskeyHideCta : t.syncPasskeyShowCta}
                      className="absolute right-0 top-1/2 flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-slate-100"
                    >
                      {showJoinPasskey ? (
                        <EyeOff className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <textarea
                    rows={2}
                    value={remoteSignalInput}
                    onChange={(e) => {
                      setRemoteSignalInput(e.target.value);
                      if (lanError) setLanError(null);
                    }}
                    aria-label={t.syncPasteOfferPlaceholder}
                    placeholder={t.syncPasteOfferPlaceholder}
                    className="w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/60 px-3.5 py-2.5 font-mono text-base sm:text-xs text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[48px] sm:min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 dark:bg-teal-500 px-4 py-2.5 text-center text-[14.5px] sm:text-xs font-semibold leading-snug text-white dark:text-slate-950 transition-colors hover:bg-teal-800 dark:hover:bg-teal-400"
                  >
                    <span>{t.syncGenerateAnswerCta}</span>
                  </button>
                </form>
              </div>
            )}

            {lanStatus === 'gathering' && (
              <div className="glass-inset rounded-xl p-4 text-[14px] sm:text-xs font-medium text-slate-700 dark:text-slate-200">
                {t.syncGatheringLan}
              </div>
            )}

            {lanStatus === 'awaiting_answer' && (
              <div className="glass-inset space-y-4 rounded-xl p-4">
                {/* Masked-by-default Host Session Pairing Passkey */}
                {pairingPasskey && (
                  <div className="rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-900/75 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[14px] sm:text-xs font-bold text-slate-900 dark:text-slate-100">
                        <KeyRound
                          className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-teal-600 dark:text-teal-400 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{t.syncPasskeyLabel}</span>
                      </span>
                      {showHostPasskey && hostPasskeySecondsLeft > 0 && (
                        <span className="font-mono text-[13px] sm:text-[11px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                          {t.syncPasskeyAutoHideCountdown(hostPasskeySecondsLeft)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div
                        className="flex min-h-[46px] sm:min-h-[44px] min-w-[132px] flex-1 items-center rounded-lg border border-slate-300/80 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/70 px-3 py-1.5 font-mono text-[15.5px] sm:text-sm font-bold tracking-widest text-slate-900 dark:text-teal-200 select-none"
                      >
                        {showHostPasskey ? pairingPasskey : '••••-••••'}
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowHostPasskey((prev) => !prev)}
                        className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white dark:bg-slate-800 px-3.5 sm:px-3 py-1.5 text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        {showHostPasskey ? (
                          <EyeOff className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{showHostPasskey ? t.syncPasskeyHideCta : t.syncPasskeyShowCta}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void onCopy(pairingPasskey)}
                        className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white dark:bg-slate-800 px-3.5 sm:px-3 py-1.5 text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.copy}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = generatePairingPasskey();
                          setPairingPasskey(next);
                          passkeyRef.current = next;
                          setShowHostPasskey(false);
                        }}
                        aria-label={t.generatorRegenerate}
                        className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-lg border border-slate-200/80 dark:border-white/15 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        <RefreshCw className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {!showHostPasskey && (
                      <p className="text-[13px] sm:text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {t.syncPasskeyMaskedHint}
                      </p>
                    )}
                  </div>
                )}

                <QrCodeDisplay
                  value={encodeSyncQrPayload(localSignalToken, pairingPasskey)}
                  title={t.syncShowQrTitle}
                  hint={t.syncShowQrHint}
                />

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] sm:text-xs font-bold text-slate-900 dark:text-slate-100">
                      {t.syncOfferReadyLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => void onCopy(localSignalToken)}
                      className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-3.5 sm:px-3 py-1.5 text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.syncCopyOfferCta}</span>
                    </button>
                  </div>
                  <textarea
                    readOnly
                    rows={2}
                    aria-label={t.syncOfferReadyLabel}
                    value={localSignalToken}
                    className="w-full rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-950/70 px-3 py-2 font-mono text-[13px] sm:text-[11px] text-slate-700 dark:text-slate-300"
                  />
                </div>

                <form
                  onSubmit={handleHostApplyAnswer}
                  className="space-y-2.5 border-t border-slate-200/70 dark:border-white/10 pt-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="lan-answer-input"
                      className="block text-[14px] sm:text-xs font-bold text-slate-900 dark:text-slate-100"
                    >
                      {t.syncPasteAnswerLabel}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setLanError(null);
                        setScannerMode('answer');
                      }}
                      className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/12 px-3.5 sm:px-3 py-1.5 text-[14px] sm:text-xs font-semibold text-teal-800 dark:text-teal-200 hover:bg-teal-500/20 whitespace-nowrap"
                    >
                      <Camera className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.syncScanAnswerQrCta}</span>
                    </button>
                  </div>
                  <textarea
                    id="lan-answer-input"
                    rows={2}
                    value={remoteSignalInput}
                    onChange={(e) => {
                      setRemoteSignalInput(e.target.value);
                      if (lanError) setLanError(null);
                    }}
                    placeholder={t.syncPasteAnswerPlaceholder}
                    className="w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/60 px-3.5 py-2.5 font-mono text-base sm:text-xs text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCancelLanSession()}
                      className="min-h-[46px] sm:min-h-[44px] rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 py-2 text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="submit"
                      className="min-h-[46px] sm:min-h-[44px] rounded-xl bg-teal-700 dark:bg-teal-500 px-4 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 hover:bg-teal-800 dark:hover:bg-teal-400"
                    >
                      {t.syncConnectPeerCta}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {lanStatus === 'awaiting_host' && (
              <div className="glass-inset space-y-4 rounded-xl p-4">
                <QrCodeDisplay
                  value={encodeSyncQrPayload(localSignalToken)}
                  title={t.syncAnswerQrTitle}
                  hint={t.syncAnswerQrHint}
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[14px] sm:text-xs font-bold text-slate-900 dark:text-slate-100">
                    {t.syncAnswerReadyLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onCopy(localSignalToken)}
                    className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-lg bg-teal-700 dark:bg-teal-500 px-3.5 sm:px-3 py-1.5 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 hover:bg-teal-800 dark:hover:bg-teal-400 whitespace-nowrap"
                  >
                    <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.syncCopyAnswerCta}</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={2}
                  aria-label={t.syncAnswerReadyLabel}
                  value={localSignalToken}
                  className="w-full rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-950/70 px-3 py-2 font-mono text-[13px] sm:text-[11px] text-slate-700 dark:text-slate-300"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
                    {t.syncWaitingHostComplete}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCancelLanSession()}
                    className="min-h-[46px] sm:min-h-[44px] rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 sm:px-3.5 py-1.5 text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                  >
                    {t.cancel}
                  </button>
                </div>
              </div>
            )}

            {lanStatus === 'connected' && (
              <div className="flex flex-col gap-3 rounded-xl border border-emerald-300/70 dark:border-emerald-400/30 bg-emerald-50/90 dark:bg-emerald-500/15 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Check
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-[15.5px] sm:text-sm font-bold text-emerald-950 dark:text-emerald-100">
                      {t.syncConnectedPeer(peerDeviceLabel || 'Local Peer')}
                    </p>
                    <p className="text-[14px] sm:text-xs text-emerald-900 dark:text-emerald-200/90">
                      {t.syncConnectedHint}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={syncingNow}
                    onClick={() => void handleLanSyncNow()}
                    className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 shadow-xs transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{syncingNow ? t.syncingNowLabel : t.syncNowCta}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCancelLanSession()}
                    className="min-h-[46px] sm:min-h-[44px] rounded-xl border border-emerald-300/80 dark:border-emerald-400/35 bg-white/85 dark:bg-slate-900/60 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-white dark:hover:bg-slate-900 whitespace-nowrap"
                  >
                    {t.syncDisconnectCta}
                  </button>
                </div>
              </div>
            )}

            {lanNotice && !lanError && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2 rounded-xl border border-emerald-300/70 dark:border-emerald-400/30 bg-emerald-50/90 dark:bg-emerald-500/15 p-3.5 sm:p-3 text-[14px] sm:text-xs font-medium text-emerald-900 dark:text-emerald-200"
              >
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>{lanNotice}</span>
              </div>
            )}

            {lanError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 sm:p-3 text-[14px] sm:text-xs text-red-800 dark:text-red-200"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                  aria-hidden="true"
                />
                <span>{lanError}</span>
              </div>
            )}
          </div>
        ) : (
          /* Mode B: Encrypted Local Sync Package */
          <div className="grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-2">
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-3 min-w-0">
              <h3 className="text-[16px] sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                {t.syncPkgExportTitle}
              </h3>
              <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t.syncPkgExportDesc}
              </p>

              {!pkgExportPasskey ? (
                <button
                  type="button"
                  onClick={handlePreparePkgPasskey}
                  className="inline-flex min-h-[48px] sm:min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2.5 text-center text-[14.5px] sm:text-xs font-semibold leading-snug text-white dark:text-slate-950 shadow-xs transition-colors"
                >
                  <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.syncPkgPreparePasskeyCta}</span>
                </button>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-900/75 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[14px] sm:text-xs font-bold text-slate-900 dark:text-slate-100">
                        {t.syncPasskeyLabel}
                      </span>
                      {showPkgExportPasskey && pkgPasskeySecondsLeft > 0 && (
                        <span className="font-mono text-[13px] sm:text-[11px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                          {t.syncPasskeyAutoHideCountdown(pkgPasskeySecondsLeft)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:gap-1.5">
                      <div
                        className="flex min-h-[46px] sm:min-h-[44px] min-w-[124px] flex-1 items-center rounded-lg border border-slate-300/80 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/70 px-3 sm:px-2.5 py-1.5 sm:py-1 font-mono text-[14.5px] sm:text-xs font-bold tracking-widest text-slate-900 dark:text-teal-200 select-none"
                      >
                        {showPkgExportPasskey ? pkgExportPasskey : '••••-••••'}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPkgExportPasskey((prev) => !prev)}
                        className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 sm:gap-1 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white dark:bg-slate-800 px-3 sm:px-2.5 py-2 sm:py-1.5 text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        {showPkgExportPasskey ? (
                          <EyeOff className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {showPkgExportPasskey ? t.syncPasskeyHideCta : t.syncPasskeyShowCta}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onCopy(pkgExportPasskey)}
                        className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 sm:gap-1 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white dark:bg-slate-800 px-3 sm:px-2.5 py-2 sm:py-1.5 text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.copy}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handlePreparePkgPasskey}
                        aria-label={t.generatorRegenerate}
                        className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] items-center justify-center rounded-lg border border-slate-200/80 dark:border-white/15 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                      >
                        <RefreshCw className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {!showPkgExportPasskey && (
                      <p className="text-[13px] sm:text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {t.syncPasskeyMaskedHint}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={exportingPkg}
                    onClick={() => void handleExportSyncPackage()}
                    className="inline-flex min-h-[48px] sm:min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2.5 text-center text-[14.5px] sm:text-xs font-semibold leading-snug text-white dark:text-slate-950 shadow-xs transition-colors disabled:opacity-50"
                  >
                    <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{exportingPkg ? t.exportingCta : t.syncPkgExportCta}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-3 min-w-0">
              <h3 className="text-[16px] sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                {t.syncPkgImportTitle}
              </h3>
              <p className="text-[14px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t.syncPkgImportDesc}
              </p>

              <input
                ref={packageInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handlePackageSelected(e)}
                className="sr-only"
              />

              {!parsedPkg ? (
                <button
                  type="button"
                  onClick={() => packageInputRef.current?.click()}
                  className="inline-flex min-h-[48px] sm:min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 py-2.5 text-center text-[14.5px] sm:text-xs font-semibold leading-snug text-slate-800 dark:text-slate-100 transition-colors hover:bg-white dark:hover:bg-slate-800"
                >
                  <FileUp
                    className="h-4 w-4 text-teal-700 dark:text-teal-300 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t.syncPkgPickCta}</span>
                </button>
              ) : (
                <form onSubmit={handleApplyPackageSync} className="space-y-3">
                  <div className="rounded-lg border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-900/70 px-3 py-2.5 sm:py-2 text-[14px] sm:text-xs">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {parsedPkg.senderDeviceName} · {pkgFileName}
                    </p>
                    <p className="font-mono text-[13px] sm:text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      Schema v{parsedPkg.schemaVersion} ·{' '}
                      {formatTimestamp(parsedPkg.createdAt, language)}
                    </p>
                  </div>

                  <div className="relative">
                    <input
                      type={showPkgImportPasskey ? 'text' : 'password'}
                      value={pkgPasskeyInput}
                      onChange={(e) => {
                        setPkgPasskeyInput(e.target.value.toUpperCase());
                        if (pkgError) setPkgError(null);
                      }}
                      autoComplete="off"
                      aria-label={t.syncPasskeyLabel}
                      placeholder={t.syncPkgEnterPasskeyPlaceholder}
                      className="min-h-[48px] sm:min-h-[44px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/60 pl-3.5 pr-12 py-2.5 sm:py-2 font-mono text-base sm:text-xs uppercase tracking-wider text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPkgImportPasskey((prev) => !prev)}
                      aria-label={showPkgImportPasskey ? t.syncPasskeyHideCta : t.syncPasskeyShowCta}
                      className="absolute right-0 top-1/2 flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-slate-100"
                    >
                      {showPkgImportPasskey ? (
                        <EyeOff className="h-4.5 w-4.5 sm:h-4 sm:w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4.5 w-4.5 sm:h-4 sm:w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCancelPackage()}
                      disabled={applyingPkg}
                      className="min-h-[46px] sm:min-h-[44px] rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={applyingPkg}
                      className="flex min-h-[46px] sm:min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 dark:bg-teal-500 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-white dark:text-slate-950 hover:bg-teal-800 dark:hover:bg-teal-400 disabled:opacity-50 whitespace-nowrap"
                    >
                      <RefreshCw className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                      <span>{applyingPkg ? t.syncingNowLabel : t.syncNowCta}</span>
                    </button>
                  </div>
                </form>
              )}

              {pkgError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3 sm:p-2.5 text-[14px] sm:text-xs leading-relaxed text-red-800 dark:text-red-200"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                    aria-hidden="true"
                  />
                  <span>{pkgError}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Sync History & Resolved Conflict Log */}
      <section
        aria-labelledby="sync-history-heading"
        data-sync-section="history"
        className="msi-card rounded-2xl p-4 sm:p-6 space-y-3.5 sm:space-y-4 min-w-0"
      >
        <div className="flex items-center gap-3">
          <div className="msi-icon-tile h-10 w-10 shrink-0 bg-slate-500/10 text-slate-700 dark:bg-white/10 dark:text-slate-300">
            <History className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2
            id="sync-history-heading"
            className="text-[17.5px] sm:text-base font-bold text-slate-900 dark:text-slate-50"
          >
            {t.syncHistoryTitle}
          </h2>
        </div>

        {vault.syncHistory.length === 0 ? (
          <p
            data-sync-empty-state="history"
            className="glass-inset rounded-xl px-4 py-3.5 text-[14px] sm:text-xs text-slate-600 dark:text-slate-400"
          >
            {t.syncHistoryEmpty}
          </p>
        ) : (
          <ul className="divide-y divide-slate-200/70 dark:divide-white/10">
            {vault.syncHistory.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1 sm:space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.status === 'success' ? (
                      <Check
                        className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : item.status === 'conflict' ? (
                      <AlertTriangle
                        className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-[15px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {item.peerDeviceName}
                    </span>
                    <span
                      data-status-pill={
                        item.status === 'success'
                          ? 'up-to-date'
                          : item.status === 'conflict'
                            ? 'conflict'
                            : 'pending'
                      }
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[12.5px] sm:text-[11px] font-semibold shrink-0 ${
                        item.status === 'success'
                          ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300'
                          : item.status === 'conflict'
                            ? 'border-amber-500/30 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/14 dark:text-amber-200'
                            : 'border-slate-300/70 bg-slate-100/80 text-slate-700 dark:border-white/12 dark:bg-white/5 dark:text-slate-300'
                      }`}
                    >
                      {item.status === 'success'
                        ? t.syncStatusSuccess
                        : item.status === 'conflict'
                          ? t.syncStatusConflict
                          : t.syncStatusCancelled}
                    </span>
                  </div>
                  <p className="text-[13.5px] sm:text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums break-words">
                    {t.syncHistorySummary(
                      item.addedEntries,
                      item.updatedEntries,
                      item.mergedTotp,
                      item.conflictCount
                    )}
                  </p>
                </div>

                <span className="text-[13px] sm:text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums shrink-0">
                  {formatTimestamp(item.timestamp, language)}
                </span>
              </li>
            ))}
          </ul>
        )}

        {resolvedConflicts.length > 0 && (
          <div className="border-t border-slate-200/70 dark:border-white/10 pt-3.5 sm:pt-4 space-y-2">
            <h3 className="text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.syncResolvedConflictsTitle}
            </h3>
            <ul className="space-y-2 sm:space-y-1.5 text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
              {resolvedConflicts.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="truncate">
                    {c.title} ·{' '}
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {c.resolution === 'keepLocal'
                        ? t.syncKeepLocal
                        : c.resolution === 'acceptIncoming'
                          ? t.syncAcceptIncoming
                          : t.syncKeepBoth}
                    </span>
                  </span>
                  {c.resolvedAt && (
                    <span className="font-mono text-[13px] sm:text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {formatTimestamp(c.resolvedAt, language)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {scannerMode && (
        <QrScannerModal
          t={t}
          title={
            scannerMode === 'offer' ? t.syncQrModalTitleHost : t.syncQrModalTitleAnswer
          }
          onScan={handleQrDecoded}
          onClose={() => setScannerMode(null)}
          onSwitchToFileSync={() => {
            setScannerMode(null);
            handleSwitchMode('package');
          }}
        />
      )}
    </div>
  );
};
