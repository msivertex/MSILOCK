import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  FileKey2,
  GitCompareArrows,
  Image as ImageIcon,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import {
  ROADMAP_PREVIEW_TABS,
  getRoadmapPreviewContent,
  type RoadmapPreviewTabId,
} from '../data/roadmapPreviews';
import {
  handleRovingKeyDown,
  useDialogAccessibility,
} from '../hooks/useDialogAccessibility';
import {
  DUMMY_AUTOFILL_PRESET,
  detectWebAutofillCapabilities,
  evaluateSimulatedSavePrompt,
  type DummyAutofillItem,
  type SimulatedSavePromptAction,
} from '../security/autofillFeasibility';
import {
  DUMMY_LOCAL_SYNC_VAULT,
  DUMMY_REMOTE_SYNC_VAULT,
  DUMMY_SYNC_PASSPHRASE,
  decryptDummySyncEnvelope,
  encryptDummySyncEnvelope,
  resolveDummySyncConflict,
  verifyZeroPlaintextLeakage,
  type CloudSyncConflictResolution,
  type CloudSyncPreviewStage,
  type DummyEncryptedCloudEnvelope,
  type DummySyncVaultSnapshot,
} from '../security/cloudSyncPreview';
import type { AppLanguage } from '../types/vault';
import { BrandMark } from './BrandMark';

interface RoadmapPreviewModalProps {
  open: boolean;
  initialTab: RoadmapPreviewTabId;
  language: AppLanguage;
  onClose: () => void;
}

const TAB_ICONS: Record<
  RoadmapPreviewTabId,
  React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
> = {
  'cloud-sync': Cloud,
  'photo-key': ImageIcon,
  autofill: KeyRound,
};

export const RoadmapPreviewModal: React.FC<RoadmapPreviewModalProps> = ({
  open,
  initialTab,
  language,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<RoadmapPreviewTabId>(initialTab);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  // --- Cloud Sync Preview Simulator state (strictly in-memory dummy data) ---
  const [providerPreview, setProviderPreview] = useState<
    'firebase-firestore' | 'google-drive-appdata'
  >('firebase-firestore');
  const [syncStage, setSyncStage] = useState<CloudSyncPreviewStage>('idle');
  const [syncBusy, setSyncBusy] = useState(false);
  const [localSnapshot, setLocalSnapshot] = useState<DummySyncVaultSnapshot>(
    DUMMY_LOCAL_SYNC_VAULT
  );
  const [cloudEnvelope, setCloudEnvelope] = useState<DummyEncryptedCloudEnvelope | null>(null);
  const [zeroPlaintextOk, setZeroPlaintextOk] = useState<boolean>(false);
  const [decryptedSnapshot, setDecryptedSnapshot] = useState<DummySyncVaultSnapshot | null>(null);
  const [conflictActive, setConflictActive] = useState(false);

  // --- Autofill Simulated Web Save-Prompt state (strictly in-memory dummy data) ---
  const [simSite, setSimSite] = useState(DUMMY_AUTOFILL_PRESET.site);
  const [simUsername, setSimUsername] = useState('');
  const [simPassword, setSimPassword] = useState('');
  const [simStoredItems, setSimStoredItems] = useState<DummyAutofillItem[]>([]);
  const [simPendingPrompt, setSimPendingPrompt] = useState<SimulatedSavePromptAction | null>(null);
  const [simNeverDemo, setSimNeverDemo] = useState(false);
  const [simStatusNote, setSimStatusNote] = useState<string | null>(null);

  const webCapabilities = useMemo(() => detectWebAutofillCapabilities(), []);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useDialogAccessibility({
    isOpen: open,
    containerRef: dialogRef,
    onClose,
  });

  if (!open) return null;

  const content = getRoadmapPreviewContent(language);

  const handleEncryptDummy = async () => {
    setSyncBusy(true);
    try {
      const envelope = await encryptDummySyncEnvelope(
        localSnapshot,
        DUMMY_SYNC_PASSPHRASE,
        providerPreview
      );
      setCloudEnvelope(envelope);
      setZeroPlaintextOk(verifyZeroPlaintextLeakage(envelope, localSnapshot));
      setDecryptedSnapshot(null);
      setConflictActive(false);
      setSyncStage('encrypted_local');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSimulateUpload = async () => {
    setSyncBusy(true);
    try {
      let currentEnvelope = cloudEnvelope;
      if (!currentEnvelope) {
        currentEnvelope = await encryptDummySyncEnvelope(
          localSnapshot,
          DUMMY_SYNC_PASSPHRASE,
          providerPreview
        );
        setCloudEnvelope(currentEnvelope);
        setZeroPlaintextOk(verifyZeroPlaintextLeakage(currentEnvelope, localSnapshot));
      }
      setConflictActive(false);
      setSyncStage('uploaded_preview');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSimulateDownloadDecrypt = async () => {
    setSyncBusy(true);
    try {
      let currentEnvelope = cloudEnvelope;
      if (!currentEnvelope) {
        currentEnvelope = await encryptDummySyncEnvelope(
          localSnapshot,
          DUMMY_SYNC_PASSPHRASE,
          providerPreview
        );
        setCloudEnvelope(currentEnvelope);
        setZeroPlaintextOk(verifyZeroPlaintextLeakage(currentEnvelope, localSnapshot));
      }
      const decrypted = await decryptDummySyncEnvelope(currentEnvelope, DUMMY_SYNC_PASSPHRASE);
      if (decrypted.ok) {
        setDecryptedSnapshot(decrypted.snapshot);
        setConflictActive(false);
        setSyncStage('downloaded_verified');
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSimulateConflict = () => {
    setConflictActive(true);
    setSyncStage('conflict_detected');
  };

  const handleResolveConflict = async (strategy: CloudSyncConflictResolution) => {
    setSyncBusy(true);
    try {
      const resolved = resolveDummySyncConflict(
        localSnapshot,
        DUMMY_REMOTE_SYNC_VAULT,
        strategy
      );
      const envelope = await encryptDummySyncEnvelope(
        resolved,
        DUMMY_SYNC_PASSPHRASE,
        providerPreview
      );
      setLocalSnapshot(resolved);
      setCloudEnvelope(envelope);
      setZeroPlaintextOk(verifyZeroPlaintextLeakage(envelope, resolved));
      setDecryptedSnapshot(resolved);
      setConflictActive(false);
      setSyncStage('conflict_resolved');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleResetSyncPreview = () => {
    setLocalSnapshot(DUMMY_LOCAL_SYNC_VAULT);
    setCloudEnvelope(null);
    setZeroPlaintextOk(false);
    setDecryptedSnapshot(null);
    setConflictActive(false);
    setSyncStage('idle');
  };

  const syncStageText = (() => {
    switch (syncStage) {
      case 'encrypted_local':
        return content.cloudSync.statusEncrypted;
      case 'uploaded_preview':
        return content.cloudSync.statusUploaded;
      case 'downloaded_verified':
        return content.cloudSync.statusDownloaded;
      case 'conflict_detected':
        return content.cloudSync.statusConflict;
      case 'conflict_resolved':
        return content.cloudSync.statusResolved;
      default:
        return content.cloudSync.statusIdle;
    }
  })();

  const handleFillDummyLogin = () => {
    setSimSite(DUMMY_AUTOFILL_PRESET.site);
    setSimUsername(DUMMY_AUTOFILL_PRESET.username);
    setSimPassword(DUMMY_AUTOFILL_PRESET.password);
    setSimStatusNote(null);
  };

  const handleSimulatedLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUser = simUsername.trim();
    const trimmedPass = simPassword.trim();
    if (!trimmedUser || !trimmedPass) return;

    if (simNeverDemo) {
      setSimPendingPrompt(null);
      setSimStatusNote(content.autofill.simNeverNotice);
      return;
    }

    const action = evaluateSimulatedSavePrompt(
      { site: simSite, username: trimmedUser, password: trimmedPass },
      simStoredItems
    );

    if (action === 'already_saved') {
      setSimPendingPrompt(null);
      setSimStatusNote(content.autofill.simAlreadySavedMsg);
      return;
    }

    setSimPendingPrompt(action);
    setSimStatusNote(null);
  };

  const handleSaveSimulatedEntry = () => {
    const candidate: DummyAutofillItem = {
      site: simSite.trim() || DUMMY_AUTOFILL_PRESET.site,
      username: simUsername.trim(),
      password: simPassword,
    };
    setSimStoredItems((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.site.toLowerCase() === candidate.site.toLowerCase() &&
          item.username.toLowerCase() === candidate.username.toLowerCase()
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = candidate;
        return next;
      }
      return [...prev, candidate];
    });
    setSimPendingPrompt(null);
    setSimStatusNote(content.autofill.simSavedNotice);
  };

  const handleDismissSimulatedPrompt = () => {
    setSimPendingPrompt(null);
    setSimStatusNote(content.autofill.simDismissedNotice);
  };

  const handleNeverSimulatedPrompt = () => {
    setSimNeverDemo(true);
    setSimPendingPrompt(null);
    setSimStatusNote(content.autofill.simNeverNotice);
  };

  const handleClearSimulatedRam = () => {
    setSimStoredItems([]);
    setSimNeverDemo(false);
    setSimPendingPrompt(null);
    setSimStatusNote(null);
  };

  const capabilityRows: Array<{ label: string; available: boolean }> = [
    { label: content.autofill.capSecureContext, available: webCapabilities.isSecureContext },
    { label: content.autofill.capCredentialsApi, available: webCapabilities.hasCredentialsApi },
    {
      label: content.autofill.capPasswordCredential,
      available: webCapabilities.hasPasswordCredential,
    },
    {
      label: content.autofill.capPasskeysWebAuthn,
      available: webCapabilities.hasPublicKeyCredential,
    },
    { label: content.autofill.capStandalonePwa, available: webCapabilities.isStandalonePwa },
    {
      label: content.autofill.capSystemProvider,
      available: webCapabilities.canActAsSystemAutofillProvider,
    },
  ];

  const criteriaKeys: Array<keyof typeof content.cloudSync.criteriaLabels> = [
    'whatLeavesDevice',
    'clientSideE2ee',
    'keyOwnershipRecovery',
    'conflictHandling',
    'offlineBehavior',
    'accountSignIn',
    'deletionExport',
    'privacyTermsImpact',
    'costBillingTriggers',
    'risksLimitations',
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 sm:items-center sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="roadmap-preview-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-modal-shell="true"
        data-roadmap-preview-modal="true"
        className="glass-modal flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200/80 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 shadow-2xl focus:outline-none"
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
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark className="h-9 w-9 sm:h-8 sm:w-8 shrink-0" />
            <div className="min-w-0">
              <h2
                id="roadmap-preview-modal-title"
                className="truncate text-[18.5px] sm:text-base font-bold leading-snug text-slate-900 dark:text-slate-50"
              >
                {content.modalTitle}
              </h2>
              <p className="mt-0.5 text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                {content.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={content.closeLabel}
            className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-100/60 dark:bg-white/5 sm:border-transparent sm:bg-transparent text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label={content.modalTitle}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-200/75 dark:border-white/10 px-3.5 sm:px-5 py-2 sm:py-2.5 bg-slate-50/70 dark:bg-slate-950/40"
        >
          {ROADMAP_PREVIEW_TABS.map((tabId, tabIdx) => {
            const Icon = TAB_ICONS[tabId];
            const selected = activeTab === tabId;
            return (
              <button
                key={tabId}
                id={`roadmap-tab-${tabId}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`roadmap-panel-${tabId}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) =>
                  handleRovingKeyDown(e, tabIdx, ROADMAP_PREVIEW_TABS.length, (nextIdx) =>
                    setActiveTab(ROADMAP_PREVIEW_TABS[nextIdx])
                  )
                }
                className={`inline-flex min-h-[46px] sm:min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap ${
                  selected
                    ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden={true} />
                <span>{content.tabs[tabId]}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div
          id={`roadmap-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`roadmap-tab-${activeTab}`}
          data-roadmap-panel={activeTab}
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5 space-y-4 text-[15px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300"
        >
          {/* ================= TAB 1: CLOUD SYNC DECISION PREP + PREVIEW ================= */}
          {activeTab === 'cloud-sync' && (
            <div className="space-y-4" data-cloud-sync-preview="true">
              {/* Preview-only disclaimer */}
              <div className="msi-card border-amber-500/35 dark:border-amber-400/25 bg-amber-50/75 dark:bg-amber-500/10 p-4 space-y-1.5">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-[15.5px] sm:text-sm font-bold text-amber-950 dark:text-amber-100">
                      {content.cloudSync.bannerTitle}
                    </h3>
                    <p className="text-[14px] sm:text-xs leading-relaxed text-amber-950/90 dark:text-amber-100/90">
                      {content.cloudSync.bannerBody}
                    </p>
                  </div>
                </div>
              </div>

              {/* Interactive Dummy Encrypted Sync Simulator */}
              <section
                data-cloud-sync-simulator="true"
                className="msi-card p-4 sm:p-5 space-y-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[16px] sm:text-sm font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
                      <Lock
                        className="h-4.5 w-4.5 shrink-0 text-teal-700 dark:text-teal-300"
                        aria-hidden="true"
                      />
                      <span>{content.cloudSync.simulatorTitle}</span>
                    </h3>
                    <span className="font-mono text-[13px] sm:text-xs font-semibold text-teal-800 dark:text-teal-300">
                      {content.cloudSync.dummyDataTag}
                    </span>
                  </div>
                  <p className="text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
                    {content.cloudSync.simulatorSubtitle}
                  </p>
                </div>

                {/* Envelope Provider Target Selector */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {content.cloudSync.providerPreviewLabel}:
                  </span>
                  <button
                    type="button"
                    onClick={() => setProviderPreview('firebase-firestore')}
                    className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                      providerPreview === 'firebase-firestore'
                        ? 'border-teal-600 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {content.cloudSync.providerFirebaseShort}
                  </button>
                  <button
                    type="button"
                    onClick={() => setProviderPreview('google-drive-appdata')}
                    className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-[14px] sm:text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                      providerPreview === 'google-drive-appdata'
                        ? 'border-teal-600 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {content.cloudSync.providerDriveShort}
                  </button>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handleEncryptDummy}
                    className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                  >
                    <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{content.cloudSync.btnEncrypt}</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handleSimulateUpload}
                    className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                  >
                    <CloudUpload className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{content.cloudSync.btnUpload}</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handleSimulateDownloadDecrypt}
                    className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                  >
                    <CloudDownload className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{content.cloudSync.btnDownload}</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handleSimulateConflict}
                    className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-500/45 bg-amber-50/75 dark:bg-amber-500/10 hover:bg-amber-100/70 dark:hover:bg-amber-500/20 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-amber-950 dark:text-amber-100 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
                  >
                    <GitCompareArrows className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{content.cloudSync.btnConflict}</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handleResetSyncPreview}
                    className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-white/5 hover:bg-slate-200/70 dark:hover:bg-white/10 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                  >
                    <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{content.cloudSync.btnReset}</span>
                  </button>
                </div>

                {/* Live Status Readout */}
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/90 dark:bg-slate-950/60 p-3 space-y-1"
                >
                  <p className="text-[13.5px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {content.cloudSync.statusLabel}: <span className="font-normal">{syncStageText}</span>
                  </p>
                  <p className="text-[13px] sm:text-xs text-slate-600 dark:text-slate-400">
                    {content.cloudSync.networkZeroNotice}
                  </p>
                </div>

                {/* Dummy Local Records */}
                <div className="space-y-2">
                  <h4 className="text-[14px] sm:text-xs font-bold text-slate-900 dark:text-slate-100">
                    {content.cloudSync.localSnapshotHeading} (Rev {localSnapshot.revision})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {localSnapshot.entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/60 p-3 space-y-0.5"
                      >
                        <p className="text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {entry.title}
                        </p>
                        <p className="font-mono text-[13px] sm:text-xs text-slate-600 dark:text-slate-400 break-all">
                          {entry.identifier}
                        </p>
                        <p className="font-mono text-[13px] sm:text-xs text-teal-800 dark:text-teal-300">
                          •••••• ({entry.category})
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Encrypted Envelope Preview */}
                {cloudEnvelope && (
                  <div
                    data-cloud-envelope-preview="true"
                    className="rounded-xl border border-teal-500/30 dark:border-teal-400/25 bg-teal-50/45 dark:bg-teal-500/10 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-[14px] sm:text-xs font-bold text-teal-950 dark:text-teal-100">
                        {content.cloudSync.envelopeHeading}
                      </h4>
                      {zeroPlaintextOk && (
                        <span className="inline-flex items-center gap-1 text-[13px] sm:text-xs font-semibold text-teal-800 dark:text-teal-200">
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>AES-256-GCM</span>
                        </span>
                      )}
                    </div>
                    {zeroPlaintextOk && (
                      <p className="text-[13.5px] sm:text-xs text-teal-900 dark:text-teal-200">
                        {content.cloudSync.zeroPlaintextPassed}
                      </p>
                    )}
                    <pre className="overflow-x-auto rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-950 p-3 font-mono text-[13px] sm:text-xs text-teal-200 leading-snug">
                      {JSON.stringify(
                        {
                          format: cloudEnvelope.format,
                          providerPreview: cloudEnvelope.providerPreview,
                          networkSent: cloudEnvelope.networkSent,
                          revision: cloudEnvelope.revision,
                          cipher: 'AES-256-GCM',
                          kdf: `PBKDF2-SHA256 (${cloudEnvelope.kdf.iterations})`,
                          ivBase64: cloudEnvelope.ivBase64,
                          saltBase64: cloudEnvelope.kdf.saltBase64,
                          sha256Prefix: cloudEnvelope.sha256Prefix,
                          ciphertextBytes: cloudEnvelope.ciphertextBytes,
                          ciphertextPreview: `${cloudEnvelope.ciphertextBase64.slice(0, 64)}…`,
                        },
                        null,
                        2
                      )}
                    </pre>
                  </div>
                )}

                {/* Decrypted Verification Box */}
                {decryptedSnapshot && !conflictActive && (
                  <div
                    data-cloud-decrypted-preview="true"
                    className="rounded-xl border border-emerald-500/35 bg-emerald-50/55 dark:bg-emerald-500/10 p-3.5 space-y-1.5"
                  >
                    <h4 className="text-[14px] sm:text-xs font-bold text-emerald-950 dark:text-emerald-100 flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {content.cloudSync.decryptedHeading} (Rev {decryptedSnapshot.revision} ·{' '}
                        {decryptedSnapshot.entries.length})
                      </span>
                    </h4>
                    <ul className="list-disc pl-5 space-y-1 text-[13.5px] sm:text-xs text-emerald-950/90 dark:text-emerald-100/90">
                      {decryptedSnapshot.entries.map((item) => (
                        <li key={item.id}>
                          <span className="font-semibold">{item.title}</span> — {item.identifier}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Conflict Simulator Panel */}
                {conflictActive && (
                  <div
                    data-cloud-conflict-panel="true"
                    className="rounded-xl border border-amber-500/40 bg-amber-50/65 dark:bg-amber-500/10 p-3.5 space-y-3"
                  >
                    <div className="space-y-1">
                      <h4 className="text-[14.5px] sm:text-xs font-bold text-amber-950 dark:text-amber-100">
                        {content.cloudSync.conflictHeading}
                      </h4>
                      <p className="text-[13.5px] sm:text-xs text-amber-950/90 dark:text-amber-100/90">
                        {content.cloudSync.conflictExplanation}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="rounded-lg border border-amber-500/25 bg-white/90 dark:bg-slate-900/70 p-3 space-y-1">
                        <p className="text-[13.5px] sm:text-xs font-bold text-slate-900 dark:text-slate-100">
                          {content.cloudSync.localDeviceLabel}
                        </p>
                        {localSnapshot.entries.map((entry) => (
                          <p
                            key={entry.id}
                            className="text-[13px] sm:text-xs text-slate-700 dark:text-slate-300"
                          >
                            • {entry.title} ({entry.identifier})
                          </p>
                        ))}
                      </div>
                      <div className="rounded-lg border border-amber-500/25 bg-white/90 dark:bg-slate-900/70 p-3 space-y-1">
                        <p className="text-[13.5px] sm:text-xs font-bold text-slate-900 dark:text-slate-100">
                          {content.cloudSync.remoteDeviceLabel}
                        </p>
                        {DUMMY_REMOTE_SYNC_VAULT.entries.map((entry) => (
                          <p
                            key={entry.id}
                            className="text-[13px] sm:text-xs text-slate-700 dark:text-slate-300"
                          >
                            • {entry.title} ({entry.identifier})
                          </p>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={() => handleResolveConflict('keep_local')}
                        className="min-h-[44px] rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-800 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                      >
                        {content.cloudSync.btnKeepLocal}
                      </button>
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={() => handleResolveConflict('keep_remote')}
                        className="min-h-[44px] rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-800 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                      >
                        {content.cloudSync.btnKeepRemote}
                      </button>
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={() => handleResolveConflict('merge_both')}
                        className="min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                      >
                        {content.cloudSync.btnMergeBoth}
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* 3-Option Comparison Matrix */}
              <section className="space-y-3" data-cloud-sync-comparison="true">
                <div className="space-y-1">
                  <h3 className="text-[16px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                    {content.cloudSync.comparisonHeading}
                  </h3>
                  <p className="text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
                    {content.cloudSync.comparisonIntro}
                  </p>
                </div>

                <div className="space-y-3">
                  {content.cloudSync.options.map((option) => (
                    <article
                      key={option.id}
                      data-cloud-option={option.id}
                      className="msi-card p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200/75 dark:border-white/10 pb-2.5">
                        <div className="min-w-0">
                          <h4 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                            {option.name}
                          </h4>
                          <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                            {option.tagline}
                          </p>
                        </div>
                        <span className="font-mono text-[13px] sm:text-xs font-semibold text-teal-800 dark:text-teal-300">
                          {option.fitLabel}
                        </span>
                      </div>

                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
                        {criteriaKeys.map((key) => (
                          <div key={key} className="space-y-0.5">
                            <dt className="text-[13.5px] sm:text-xs font-bold text-slate-800 dark:text-slate-200">
                              {content.cloudSync.criteriaLabels[key]}
                            </dt>
                            <dd className="text-[14px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                              {option[key]}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </article>
                  ))}
                </div>
              </section>

              {/* Recommendation + Decision Questions */}
              <section
                data-cloud-sync-recommendation="true"
                className="msi-card border-teal-500/30 dark:border-teal-400/25 bg-teal-50/55 dark:bg-teal-500/10 p-4 space-y-2.5"
              >
                <h3 className="text-[15.5px] sm:text-sm font-bold text-teal-950 dark:text-teal-100">
                  {content.cloudSync.recommendationTitle}
                </h3>
                <p className="text-[14px] sm:text-xs text-teal-950/90 dark:text-teal-100/90">
                  {content.cloudSync.recommendationBody}
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-[14px] sm:text-xs text-teal-950/90 dark:text-teal-100/90">
                  {content.cloudSync.recommendationBullets.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              <section
                data-cloud-sync-questions="true"
                className="msi-card p-4 space-y-2.5"
              >
                <h3 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                  {content.cloudSync.decisionQuestionsTitle}
                </h3>
                <p className="text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
                  {content.cloudSync.decisionQuestionsIntro}
                </p>
                <ol className="space-y-1.5 text-[14px] sm:text-xs text-slate-800 dark:text-slate-200">
                  {content.cloudSync.decisionQuestions.map((question) => (
                    <li key={question} className="leading-relaxed">
                      {question}
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          )}

          {/* ================= TAB 2: PHOTO KEY SETUP GUIDE ================= */}
          {activeTab === 'photo-key' && (
            <div className="space-y-4" data-photo-key-guide="true">
              {/* Guide-only disclaimer */}
              <div className="msi-card border-amber-500/35 dark:border-amber-400/25 bg-amber-50/75 dark:bg-amber-500/10 p-4 space-y-1.5">
                <div className="flex items-start gap-2.5">
                  <FileKey2
                    className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-[15.5px] sm:text-sm font-bold text-amber-950 dark:text-amber-100">
                      {content.photoKey.bannerTitle}
                    </h3>
                    <p className="text-[14px] sm:text-xs leading-relaxed text-amber-950/90 dark:text-amber-100/90">
                      {content.photoKey.bannerBody}
                    </p>
                  </div>
                </div>
              </div>

              {/* Dummy Visual Contrast: Exact Original vs Altered Copy */}
              <section
                data-photo-key-visual="true"
                className="msi-card p-4 space-y-3"
              >
                <div className="space-y-1">
                  <h3 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                    {content.photoKey.visualTitle}
                  </h3>
                  <p className="text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
                    {content.photoKey.visualSubtitle}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Original Dummy Card */}
                  <div className="rounded-xl border border-emerald-500/35 bg-emerald-50/50 dark:bg-emerald-500/10 p-3.5 space-y-2">
                    <div className="flex items-center gap-2.5">
                      <svg
                        viewBox="0 0 48 36"
                        className="h-10 w-12 shrink-0 rounded-lg border border-emerald-500/40 bg-emerald-100 dark:bg-emerald-950/70"
                        aria-hidden="true"
                      >
                        <rect x="4" y="5" width="40" height="26" rx="3" fill="currentColor" className="text-emerald-200 dark:text-emerald-900" />
                        <circle cx="15" cy="14" r="3.5" fill="currentColor" className="text-emerald-600 dark:text-emerald-400" />
                        <path d="M8 29 L19 18 L27 25 L33 20 L40 29 Z" fill="currentColor" className="text-emerald-700 dark:text-emerald-300" />
                      </svg>
                      <div className="min-w-0">
                        <p className="text-[14px] sm:text-xs font-bold text-emerald-950 dark:text-emerald-100">
                          {content.photoKey.visualOriginalTitle}
                        </p>
                        <p className="text-[13px] sm:text-xs text-emerald-900/80 dark:text-emerald-200/80">
                          {content.photoKey.visualOriginalSub}
                        </p>
                      </div>
                    </div>
                    <p className="rounded-lg bg-white/90 dark:bg-slate-950/70 px-2.5 py-1.5 font-mono text-[13px] sm:text-xs text-emerald-900 dark:text-emerald-200">
                      {content.photoKey.visualOriginalHash}
                    </p>
                    <p className="flex items-center gap-1.5 text-[13.5px] sm:text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{content.photoKey.visualOriginalResult}</span>
                    </p>
                  </div>

                  {/* Altered Dummy Card */}
                  <div className="rounded-xl border border-rose-500/35 bg-rose-50/50 dark:bg-rose-500/10 p-3.5 space-y-2">
                    <div className="flex items-center gap-2.5">
                      <svg
                        viewBox="0 0 48 36"
                        className="h-10 w-12 shrink-0 rounded-lg border border-rose-500/40 bg-rose-100 dark:bg-rose-950/70"
                        aria-hidden="true"
                      >
                        <rect x="6" y="7" width="36" height="22" rx="2" fill="currentColor" className="text-rose-200 dark:text-rose-900" />
                        <path d="M12 10 L36 26 M36 10 L12 26" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-rose-600 dark:text-rose-300" />
                      </svg>
                      <div className="min-w-0">
                        <p className="text-[14px] sm:text-xs font-bold text-rose-950 dark:text-rose-100">
                          {content.photoKey.visualAlteredTitle}
                        </p>
                        <p className="text-[13px] sm:text-xs text-rose-900/80 dark:text-rose-200/80">
                          {content.photoKey.visualAlteredSub}
                        </p>
                      </div>
                    </div>
                    <p className="rounded-lg bg-white/90 dark:bg-slate-950/70 px-2.5 py-1.5 font-mono text-[13px] sm:text-xs text-rose-900 dark:text-rose-200">
                      {content.photoKey.visualAlteredHash}
                    </p>
                    <p className="flex items-center gap-1.5 text-[13.5px] sm:text-xs font-semibold text-rose-900 dark:text-rose-200">
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{content.photoKey.visualAlteredResult}</span>
                    </p>
                  </div>
                </div>
              </section>

              {/* Accessible Numbered Steps */}
              <section className="space-y-2.5" data-photo-key-steps="true">
                <h3 className="text-[16px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                  {content.photoKey.stepsHeading}
                </h3>
                <ol className="space-y-2.5">
                  {content.photoKey.steps.map((step) => (
                    <li key={step.number} className="msi-card p-4 space-y-2">
                      <div className="flex items-start gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-[14px] sm:text-xs font-bold text-white dark:bg-teal-500 dark:text-slate-950">
                          {step.number}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <h4 className="text-[15px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                            {step.title}
                          </h4>
                          <p className="text-[14px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            {step.body}
                          </p>
                          {step.warning && (
                            <p className="rounded-lg border border-amber-500/35 bg-amber-50/75 dark:bg-amber-500/10 p-2.5 text-[13.5px] sm:text-xs font-medium text-amber-950 dark:text-amber-100">
                              {step.warning}
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              {/* Do / Don't Checklist */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <section className="msi-card p-4 space-y-2">
                  <h3 className="text-[15px] sm:text-sm font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{content.photoKey.doTitle}</span>
                  </h3>
                  <ul className="list-disc pl-5 space-y-1.5 text-[14px] sm:text-xs text-slate-700 dark:text-slate-300">
                    {content.photoKey.doItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
                <section className="msi-card p-4 space-y-2">
                  <h3 className="text-[15px] sm:text-sm font-bold text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                    <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{content.photoKey.dontTitle}</span>
                  </h3>
                  <ul className="list-disc pl-5 space-y-1.5 text-[14px] sm:text-xs text-slate-700 dark:text-slate-300">
                    {content.photoKey.dontItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* Lockout Recovery Rule */}
              <section
                data-photo-key-lockout="true"
                className="msi-card border-teal-500/30 dark:border-teal-400/25 bg-teal-50/55 dark:bg-teal-500/10 p-4 space-y-1.5"
              >
                <h3 className="text-[15.5px] sm:text-sm font-bold text-teal-950 dark:text-teal-100 flex items-center gap-2">
                  <ShieldAlert className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  <span>{content.photoKey.lockoutTitle}</span>
                </h3>
                <p className="text-[14px] sm:text-xs leading-relaxed text-teal-950/90 dark:text-teal-100/90">
                  {content.photoKey.lockoutBody}
                </p>
              </section>
            </div>
          )}

          {/* ================= TAB 3: AUTOFILL FEASIBILITY + SIMULATED PREVIEW ================= */}
          {activeTab === 'autofill' && (
            <div className="space-y-4" data-autofill-audit="true">
              {/* Honest PWA Reality Banner */}
              <div className="msi-card border-amber-500/35 dark:border-amber-400/25 bg-amber-50/75 dark:bg-amber-500/10 p-4 space-y-1.5">
                <div className="flex items-start gap-2.5">
                  <Smartphone
                    className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-[15.5px] sm:text-sm font-bold text-amber-950 dark:text-amber-100">
                      {content.autofill.bannerTitle}
                    </h3>
                    <p className="text-[14px] sm:text-xs leading-relaxed text-amber-950/90 dark:text-amber-100/90">
                      {content.autofill.bannerBody}
                    </p>
                  </div>
                </div>
              </div>

              {/* Read-only Live Browser Capability Check */}
              <section
                data-autofill-capabilities="true"
                className="msi-card p-4 space-y-2.5"
              >
                <div className="space-y-0.5">
                  <h3 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                    {content.autofill.browserCheckHeading}
                  </h3>
                  <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                    {content.autofill.browserCheckNote}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {capabilityRows.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-slate-950/40 px-3 py-2.5"
                    >
                      <span className="text-[13.5px] sm:text-xs font-medium text-slate-800 dark:text-slate-200">
                        {row.label}
                      </span>
                      <span
                        className={`shrink-0 font-mono text-[13px] sm:text-xs font-bold ${
                          row.available
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {row.available ? content.autofill.yesLabel : content.autofill.noLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Platform Matrix: Android / iOS / Web */}
              <section className="space-y-3" data-autofill-matrix="true">
                <div className="space-y-1">
                  <h3 className="text-[16px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                    {content.autofill.matrixHeading}
                  </h3>
                  <p className="text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
                    {content.autofill.matrixIntro}
                  </p>
                </div>

                {content.autofill.platforms.map((item) => (
                  <article
                    key={item.id}
                    data-autofill-platform={item.id}
                    className="msi-card p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/75 dark:border-white/10 pb-2">
                      <h4 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                        {item.platform}
                      </h4>
                      <span className="font-mono text-[13px] sm:text-xs font-semibold text-teal-800 dark:text-teal-300">
                        {item.verdict}
                      </span>
                    </div>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                      <div className="space-y-0.5">
                        <dt className="text-[13.5px] sm:text-xs font-bold text-slate-800 dark:text-slate-200">
                          {content.autofill.labelPwaReality}
                        </dt>
                        <dd className="text-[14px] sm:text-xs text-slate-700 dark:text-slate-300">
                          {item.possibleInPwa}
                        </dd>
                      </div>
                      <div className="space-y-0.5">
                        <dt className="text-[13.5px] sm:text-xs font-bold text-slate-800 dark:text-slate-200">
                          {content.autofill.labelNativeReq}
                        </dt>
                        <dd className="text-[14px] sm:text-xs text-slate-700 dark:text-slate-300">
                          {item.nativeRequirement}
                        </dd>
                      </div>
                      <div className="space-y-0.5">
                        <dt className="text-[13.5px] sm:text-xs font-bold text-slate-800 dark:text-slate-200">
                          {content.autofill.labelMechanism}
                        </dt>
                        <dd className="text-[14px] sm:text-xs text-slate-700 dark:text-slate-300">
                          {item.mechanism}
                        </dd>
                      </div>
                      <div className="space-y-0.5">
                        <dt className="text-[13.5px] sm:text-xs font-bold text-slate-800 dark:text-slate-200">
                          {content.autofill.labelSecurity}
                        </dt>
                        <dd className="text-[14px] sm:text-xs text-slate-700 dark:text-slate-300">
                          {item.securityNotes}
                        </dd>
                      </div>
                      <div className="space-y-0.5 sm:col-span-2">
                        <dt className="text-[13.5px] sm:text-xs font-bold text-slate-800 dark:text-slate-200">
                          {content.autofill.labelApprovals}
                        </dt>
                        <dd className="text-[14px] sm:text-xs text-slate-700 dark:text-slate-300">
                          {item.approvalsNeeded}
                        </dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </section>

              {/* Simulated Web Save-Prompt Preview */}
              <section
                data-autofill-simulator="true"
                className="msi-card p-4 sm:p-5 space-y-3.5"
              >
                <div className="space-y-1">
                  <h3 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                    {content.autofill.simHeading}
                  </h3>
                  <p className="text-[14px] sm:text-xs text-slate-600 dark:text-slate-400">
                    {content.autofill.simSubtitle}
                  </p>
                  <p className="rounded-lg border border-amber-500/35 bg-amber-50/70 dark:bg-amber-500/10 px-3 py-2 text-[13.5px] sm:text-xs font-semibold text-amber-950 dark:text-amber-100">
                    {content.autofill.simDisclaimer}
                  </p>
                </div>

                <form onSubmit={handleSimulatedLoginSubmit} className="space-y-3" noValidate>
                  <div className="space-y-1">
                    <label
                      htmlFor="sim-autofill-site"
                      className="block text-[13.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {content.autofill.simSiteLabel}
                    </label>
                    <input
                      id="sim-autofill-site"
                      name="website"
                      type="url"
                      autoComplete="url"
                      value={simSite}
                      onChange={(e) => setSimSite(e.target.value)}
                      className="w-full min-h-[46px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-950/60 px-3.5 py-2 text-[15px] sm:text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="sim-autofill-username"
                        className="block text-[13.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                      >
                        {content.autofill.simUsernameLabel}
                      </label>
                      <input
                        id="sim-autofill-username"
                        name="username"
                        type="email"
                        autoComplete="username"
                        value={simUsername}
                        onChange={(e) => setSimUsername(e.target.value)}
                        placeholder={DUMMY_AUTOFILL_PRESET.username}
                        className="w-full min-h-[46px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-950/60 px-3.5 py-2 text-[15px] sm:text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="sim-autofill-password"
                        className="block text-[13.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                      >
                        {content.autofill.simPasswordLabel}
                      </label>
                      <input
                        id="sim-autofill-password"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        value={simPassword}
                        onChange={(e) => setSimPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full min-h-[46px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-950/60 px-3.5 py-2 text-[15px] sm:text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleFillDummyLogin}
                      className="min-h-[46px] sm:min-h-[44px] rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                    >
                      {content.autofill.simFillDummyBtn}
                    </button>
                    <button
                      type="submit"
                      className="min-h-[46px] sm:min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                    >
                      {content.autofill.simSubmitBtn}
                    </button>
                  </div>
                </form>

                {/* Simulated Save Prompt Banner */}
                {simPendingPrompt && (
                  <div
                    role="region"
                    aria-live="polite"
                    data-simulated-save-prompt="true"
                    className="rounded-xl border border-teal-500/40 bg-teal-50/75 dark:bg-teal-500/15 p-3.5 space-y-2.5"
                  >
                    <div className="space-y-1">
                      <p className="text-[14.5px] sm:text-xs font-bold text-teal-950 dark:text-teal-100">
                        {simPendingPrompt === 'prompt_update'
                          ? content.autofill.simPromptUpdateTitle
                          : content.autofill.simPromptSaveTitle}
                      </p>
                      <p className="text-[13.5px] sm:text-xs text-teal-900 dark:text-teal-200">
                        {content.autofill.simPromptBody}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleSaveSimulatedEntry}
                        className="min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                      >
                        {content.autofill.simSaveBtn}
                      </button>
                      <button
                        type="button"
                        onClick={handleDismissSimulatedPrompt}
                        className="min-h-[44px] rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-800 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                      >
                        {content.autofill.simNotNowBtn}
                      </button>
                      <button
                        type="button"
                        onClick={handleNeverSimulatedPrompt}
                        className="min-h-[44px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-white/5 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                      >
                        {content.autofill.simNeverBtn}
                      </button>
                    </div>
                  </div>
                )}

                {simStatusNote && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="text-[13.5px] sm:text-xs font-medium text-teal-800 dark:text-teal-200"
                  >
                    {simStatusNote}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/75 dark:border-white/10 pt-2.5">
                  <span className="font-mono text-[13px] sm:text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    {content.autofill.simStoredCountLabel}: {simStoredItems.length}
                  </span>
                  {(simStoredItems.length > 0 || simNeverDemo) && (
                    <button
                      type="button"
                      onClick={handleClearSimulatedRam}
                      className="min-h-[44px] rounded-xl border border-slate-200 dark:border-white/10 px-3 py-1.5 text-[13.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                    >
                      {content.autofill.simClearStoredBtn}
                    </button>
                  )}
                </div>
              </section>

              {/* Security Constraints + Native Approvals */}
              <section className="msi-card p-4 space-y-2">
                <h3 className="text-[15.5px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                  {content.autofill.securityHeading}
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-[14px] sm:text-xs text-slate-700 dark:text-slate-300">
                  {content.autofill.securityBullets.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              <section className="msi-card border-teal-500/30 dark:border-teal-400/25 bg-teal-50/55 dark:bg-teal-500/10 p-4 space-y-2">
                <h3 className="text-[15.5px] sm:text-sm font-bold text-teal-950 dark:text-teal-100">
                  {content.autofill.nextStepsHeading}
                </h3>
                <ol className="space-y-1.5 text-[14px] sm:text-xs text-teal-950/90 dark:text-teal-100/90">
                  {content.autofill.nextStepsBullets.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ol>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-slate-200/75 dark:border-white/10 bg-slate-50/80 dark:bg-slate-950/50 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-5 sm:py-3">
          <p className="flex items-center gap-1.5 text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
            <WifiOff
              className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-teal-700 dark:text-teal-300"
              aria-hidden="true"
            />
            <span>{content.footerNotice}</span>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] sm:min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-5 py-2 text-[15px] sm:text-xs font-semibold text-white dark:text-slate-950 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap"
          >
            {content.closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
