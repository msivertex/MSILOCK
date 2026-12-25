import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  FileText,
  FolderKanban,
  HardDriveDownload,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  getOpeningSoundEnabled,
  setOpeningSoundEnabled as persistOpeningSoundEnabled,
  startOpeningSound,
  type OpeningSoundController,
} from './audio/openingSound';
import { AppHeader } from './components/AppHeader';
import { BackupRecoveryView } from './components/BackupRecoveryView';
import { BrandMark } from './components/BrandMark';
import { BulkUndoBanner } from './components/BulkUndoBanner';
import { BulkUndoModal } from './components/BulkUndoModal';
import { CategoriesView } from './components/CategoriesView';
import {
  CustomCategoryModal,
  type CustomCategoryDraft,
} from './components/CustomCategoryModal';
import { EntryModal, type EntryDraft } from './components/EntryModal';
import { LocalSyncView } from './components/LocalSyncView';
import { LockScreen } from './components/LockScreen';
import { NotesWorkspace } from './components/NotesWorkspace';
import { OpeningIntro } from './components/OpeningIntro';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  SettingsView,
  type SettingsCategoryId,
  type SettingsCloudSyncController,
} from './components/SettingsView';
import { SetupScreen } from './components/SetupScreen';
import { ToastBanner, type ToastTone } from './components/ToastBanner';
import { TotpModal, type TotpDraft } from './components/TotpModal';
import { TotpView } from './components/TotpView';
import { TrashView } from './components/TrashView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useTheme } from './hooks/useTheme';
import { formatNumberForLanguage, getTranslations } from './i18n/translations';
import {
  consumePendingGoogleRedirect,
  signInWithGoogleAccount,
  signOutGoogleAccount,
  subscribeToGoogleAuthState,
  syncGoogleUserProfileMetadata,
  testFirestoreConnection,
  type GoogleAccountProfile,
  type GoogleSignInErrorCode,
} from './firebase';
import {
  canAccessNavSectionInAuthMode,
  canAccessSettingsCategoryInAuthMode,
  createIsolatedGoogleSessionState,
  getAuthFeatureVisibility,
  getGoogleAuthStatus,
  isChecklistActionAllowedInAuthMode,
  type AuthMode,
  type GoogleSessionProfile,
} from './security/authMode';
import type {
  CloudSyncSessionMaterial,
  CloudSyncUnlockMethod,
} from './security/cloudSyncCrypto';
import {
  CLOUD_SYNC_DEBOUNCE_MS,
  CLOUD_SYNC_MANUAL_THROTTLE_MS,
  CLOUD_SYNC_MIN_AUTO_WRITE_INTERVAL_MS,
  DEFAULT_CLOUD_SYNC_LOCAL_PREFS,
  changeCloudSyncPassphraseRemote,
  createFirestoreCloudSyncStore,
  loadCloudSyncLocalPrefs,
  resolveCloudSyncConflict,
  rotateCloudSyncRecoveryKeyRemote,
  saveCloudSyncLocalPrefs,
  setupInitialCloudSync,
  syncLocalVaultToCloud,
  unlockAndInspectCloudSync,
  type CloudSyncConflictState,
  type CloudSyncConflictStrategy,
  type CloudSyncErrorCode,
  type CloudSyncLocalPrefs,
} from './security/cloudSyncService';
import {
  loadOrCreateEncryptedGoogleVault,
  saveEncryptedGoogleVault,
} from './security/googleVaultStorage';
import {
  evaluateBackupReminder,
  planBackupMerge,
  type BackupMergePolicy,
  type DecryptedBackupPreview,
} from './security/backup';
import {
  checkBiometricSupport,
  deriveBiometricKek,
  registerBiometricPasskey,
  verifyBiometricPasskey,
  type BiometricVerifyErrorCode,
} from './security/biometrics';
import {
  applyBulkUndo,
  captureBulkUndoRecord,
  inspectBulkUndo,
  type BulkUndoRecord,
} from './security/bulkUndo';
import { getCooldownMsForAttempts, getRemainingCooldownSeconds } from './security/cooldown';
import {
  AES_GCM_IV_LENGTH,
  createDefaultKdfParams,
  decryptVaultPayload,
  deriveVaultKey,
  encryptVaultPayload,
  generateRawAesKeyBytes,
  importNonExtractableAesKey,
  unwrapRawKeyBytes,
  wrapRawKeyBytes,
} from './security/crypto';
import {
  createCustomCategoryId,
  sanitizeCustomCategories,
  sanitizeCustomCategoryColorId,
  sanitizeCustomCategoryDescription,
  sanitizeCustomCategoryIconId,
  sanitizeCustomCategoryId,
  sanitizeCustomCategoryName,
} from './security/customCategories';
import { buildDuplicatedEntryDraft } from './security/entryDetailHelpers';
import { hasMeaningfulEntryContent, validateEntryInput } from './security/entryValidation';
import { collectAllVaultTags, normalizeTags } from './security/tagSearch';
import { applyConflictResolution, reconcileSyncPayloads } from './security/localSync';
import { resolvePasswordUpdatedAtOnSave } from './security/passwordChangeTracking';
import { analyzeVaultPasswordHealth } from './security/passwordTools';
import { normalizeRecoveryKey } from './security/recoveryKey';
import {
  deriveSecurityChecklist,
  getHomeSecurityReminderDismissedAt,
  setHomeSecurityReminderDismissedAt,
  shouldShowFirstRunOnboarding,
  shouldShowHomeSecurityReminder,
  type SecurityChecklistActionId,
} from './security/securityChecklist';
import {
  emptyTrash,
  moveEntryToTrash,
  moveTotpToTrash,
  permanentlyDeleteTrashItem,
  purgeExpiredTrash,
  restoreTrashItem,
} from './security/trash';
import {
  loadLocalCardDensityPreference,
  sanitizeVaultCardDensity,
  saveLocalCardDensityPreference,
} from './security/vaultCardModel';
import { getDefaultDeviceName, migrateVaultPayload } from './storage/migrations';
import {
  DEFAULT_PREFERENCES,
  VaultStorageError,
  getEncryptedVault,
  getStorageHealth,
  getVaultMetadata,
  initializeLocalVault,
  isStorageQuotaError,
  requestPersistentStorage,
  saveEncryptedVault,
  saveVaultMetadata,
  updateLanguagePreference,
  wipeLocalVault,
  type StorageHealthInfo,
  type StoragePersistStatus,
} from './storage/vaultDb';
import {
  CURRENT_SCHEMA_VERSION,
  type AppLanguage,
  type ConflictResolutionChoice,
  type CustomCategory,
  type EncryptedVaultRecord,
  type NavSection,
  type NoteFilterOption,
  type SyncHistoryRecord,
  type SyncTransportMode,
  type TotpAccount,
  type VaultCardDensity,
  type VaultCategoryId,
  type VaultEntry,
  type VaultMetadata,
  type VaultPayload,
  type VaultPreferences,
  type WrappedKeyEnvelope,
} from './types/vault';

type VaultScreenState = 'loading' | 'setup' | 'locked' | 'unlocked';
type LockReason = 'manual' | 'inactivity' | 'hidden' | null;

const VAULT_SYNC_CHANNEL = 'selfkeep_vault_sync_v1';
type VaultTabMessage =
  | { type: 'vault_updated'; tabId: string; vaultUpdatedAt: number }
  | { type: 'vault_wiped'; tabId: string };

type OpeningIntroStage = 'playing' | 'revealing' | 'done';

/**
 * Module-scoped guard: guarantees the opening animation runs strictly once per
 * initial page/PWA load or reload, never repeating on lock/unlock cycles,
 * language/theme toggles, or internal navigation.
 */
let introCompletedForPageLoad = false;

export default function App() {
  const [introStage, setIntroStage] = useState<OpeningIntroStage>(() =>
    introCompletedForPageLoad ? 'done' : 'playing'
  );
  const [entryCardRise, setEntryCardRise] = useState(false);
  const [openingSoundEnabled, setOpeningSoundEnabled] = useState<boolean>(() =>
    getOpeningSoundEnabled()
  );
  const entryContainerRef = useRef<HTMLDivElement | null>(null);
  const openingSoundRef = useRef<OpeningSoundController | null>(null);
  const [screen, setScreen] = useState<VaultScreenState>('loading');
  const [authMode, setAuthMode] = useState<AuthMode>('offline');
  const [googleSession, setGoogleSession] = useState<GoogleSessionProfile | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const googleAuthStatus = useMemo(() => getGoogleAuthStatus(), []);
  const authVisibility = useMemo(() => getAuthFeatureVisibility(authMode), [authMode]);

  // Opt-in Google Encrypted Cloud Sync (OFF by default; keys held strictly in memory)
  const cloudSyncStoreRef = useRef(createFirestoreCloudSyncStore());
  const cloudSyncSessionRef = useRef<CloudSyncSessionMaterial | null>(null);
  const cloudSyncDebounceTimerRef = useRef<number | null>(null);
  const cloudSyncLastAutoWriteAtRef = useRef<number>(0);
  const cloudSyncLastManualSyncAtRef = useRef<number>(0);
  const [cloudSyncPrefs, setCloudSyncPrefs] = useState<CloudSyncLocalPrefs>(
    DEFAULT_CLOUD_SYNC_LOCAL_PREFS
  );
  const [cloudSyncSessionUnlocked, setCloudSyncSessionUnlocked] = useState(false);
  const [cloudSyncRemoteExists, setCloudSyncRemoteExists] = useState<boolean | null>(null);
  const [cloudSyncBusy, setCloudSyncBusy] = useState(false);
  const [cloudSyncError, setCloudSyncError] = useState<CloudSyncErrorCode | null>(null);
  const [cloudSyncNotice, setCloudSyncNotice] = useState<string | null>(null);
  const [cloudSyncConflict, setCloudSyncConflict] = useState<CloudSyncConflictState | null>(null);

  const [metadata, setMetadata] = useState<VaultMetadata | null>(null);
  const [language, setLanguage] = useState<AppLanguage>('en');
  const [lockReason, setLockReason] = useState<LockReason>(null);

  // Strictly in-memory while unlocked. Wiped immediately on lock.
  const [vault, setVault] = useState<VaultPayload | null>(null);
  const dataKeyRef = useRef<CryptoKey | null>(null);
  const masterKekRef = useRef<CryptoKey | null>(null);
  // Optional in-session non-extractable key handle for devices whose WebAuthn authenticator does not expose PRF.
  // Never persisted to IndexedDB/localStorage; cleared on vault reset, disable, or page unload.
  const sessionBioKeyRef = useRef<CryptoKey | null>(null);
  const [sessionBioArmed, setSessionBioArmed] = useState(false);

  // Workspace navigation, filters, modals & brief toast
  const [activeSection, setActiveSection] = useState<NavSection>('notes');
  const [settingsCategory, setSettingsCategory] = useState<SettingsCategoryId | null>(null);
  const [settingsHasPendingAnchor, setSettingsHasPendingAnchor] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [workspaceFilter, setWorkspaceFilter] = useState<NoteFilterOption>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<VaultEntry | null | undefined>(undefined);
  const [entryModalInitialMode, setEntryModalInitialMode] = useState<'view' | 'edit'>('view');
  const [entryModalOpenGenerator, setEntryModalOpenGenerator] = useState(false);
  const [editingTotp, setEditingTotp] = useState<TotpAccount | null | undefined>(undefined);
  const [editingCustomCategory, setEditingCustomCategory] = useState<
    CustomCategory | null | undefined
  >(undefined);
  const [totpLinkPreset, setTotpLinkPreset] = useState<{
    linkedEntryId: string;
    issuer?: string;
    accountLabel?: string;
  } | null>(null);
  const [draftCategory, setDraftCategory] = useState<VaultCategoryId | null>(null);
  const [draftCustomCategoryId, setDraftCustomCategoryId] = useState<string | null>(null);
  const [onboardingForcedOpen, setOnboardingForcedOpen] = useState(false);
  const [homeSecurityReminderDismissed, setHomeSecurityReminderDismissed] = useState(false);
  const [homeSecurityReminderLocalDismissedAt, setHomeSecurityReminderLocalDismissedAt] =
    useState<number | null>(() => getHomeSecurityReminderDismissedAt());
  const [storageHealth, setStorageHealth] = useState<StorageHealthInfo | null>(null);
  const [requestingPersist, setRequestingPersist] = useState(false);
  const [persistFeedback, setPersistFeedback] = useState<StoragePersistStatus | null>(null);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [toastState, setToastState] = useState<{ message: string; tone: ToastTone } | null>(null);
  const [staleTabWarning, setStaleTabWarning] = useState<'updated' | null>(null);
  const [storageErrorNotice, setStorageErrorNotice] = useState<{
    kind: 'quota' | 'generic';
    message: string;
  } | null>(null);
  // Bounded volatile memory-only journal for undoing the most recent CSV import or backup merge
  const [bulkUndoRecord, setBulkUndoRecord] = useState<BulkUndoRecord | null>(null);
  const [bulkUndoModalOpen, setBulkUndoModalOpen] = useState(false);
  const [bulkUndoClockNow, setBulkUndoClockNow] = useState<number>(() => Date.now());
  const consumedUndoIdsRef = useRef<Set<string>>(new Set());
  const undoInFlightRef = useRef<boolean>(false);
  const toastTimerRef = useRef<number | null>(null);
  const clipboardTimerRef = useRef<number | null>(null);
  const lastCopiedValueRef = useRef<string | null>(null);
  const clipboardOpIdRef = useRef<number>(0);
  const lastActivityAtRef = useRef<number>(Date.now());
  const lastKnownVaultUpdatedAtRef = useRef<number | null>(null);
  const screenRef = useRef<VaultScreenState>(screen);
  const authModeRef = useRef<AuthMode>(authMode);
  const activeGoogleUidRef = useRef<string | null>(null);
  const tabIdRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  const isOnline = useOnlineStatus();
  const { theme, setTheme, toggleTheme } = useTheme();
  const cryptoSupported = typeof window !== 'undefined' && Boolean(window.crypto?.subtle);
  const t = useMemo(() => getTranslations(language), [language]);

  const clipboardClearSeconds =
    metadata?.preferences.clipboardClearSeconds ?? DEFAULT_PREFERENCES.clipboardClearSeconds;

  useEffect(() => {
    screenRef.current = screen;
    if (screen === 'unlocked') {
      setEntryCardRise(false);
    }
  }, [screen]);

  useEffect(() => {
    authModeRef.current = authMode;
  }, [authMode]);

  // Keep entry screen strictly non-interactable/non-focusable while intro overlay is fading out
  useEffect(() => {
    const el = entryContainerRef.current;
    if (!el) return;
    el.inert = introStage !== 'done';
  }, [introStage, screen]);

  const stopOpeningSoundNow = useCallback(() => {
    openingSoundRef.current?.stop();
    openingSoundRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      stopOpeningSoundNow();
    };
  }, [stopOpeningSoundNow]);

  const handleSetOpeningSoundEnabled = useCallback(
    (enabled: boolean) => {
      persistOpeningSoundEnabled(enabled);
      setOpeningSoundEnabled(enabled);
      if (!enabled) {
        stopOpeningSoundNow();
      }
    },
    [stopOpeningSoundNow]
  );

  const handleIntroStart = useCallback(
    ({ reducedMotion }: { reducedMotion: boolean; totalDurationMs: number }) => {
      if (introCompletedForPageLoad) return;
      stopOpeningSoundNow();
      openingSoundRef.current = startOpeningSound({
        enabled: getOpeningSoundEnabled(),
        reducedMotion,
      });
    },
    [stopOpeningSoundNow]
  );

  const handleIntroRevealStart = useCallback(() => {
    setIntroStage((prev) => (prev === 'playing' ? 'revealing' : prev));
    setEntryCardRise(true);
  }, []);

  const handleIntroComplete = useCallback(() => {
    introCompletedForPageLoad = true;
    stopOpeningSoundNow();
    setIntroStage('done');
  }, [stopOpeningSoundNow]);

  const handleIntroSkip = useCallback(() => {
    introCompletedForPageLoad = true;
    stopOpeningSoundNow();
    setEntryCardRise(true);
    setIntroStage('done');
  }, [stopOpeningSoundNow]);

  // Guaranteed sound teardown on skip, completion, unmount, or page hide
  const handleIntroCleanup = useCallback(() => {
    stopOpeningSoundNow();
  }, [stopOpeningSoundNow]);

  // Keep HTML lang attribute aligned with active bilingual language
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const broadcastTabMessage = useCallback((msg: VaultTabMessage) => {
    try {
      broadcastChannelRef.current?.postMessage(msg);
    } catch {
      // Ignore BroadcastChannel errors in restricted contexts
    }
  }, []);

  const handleStorageWriteError = useCallback(
    (err: unknown): string => {
      if (err instanceof VaultStorageError && err.code === 'stale_vault') {
        setStaleTabWarning('updated');
        return t.multiTabConflictBody;
      }
      if (isStorageQuotaError(err)) {
        setStorageErrorNotice({
          kind: 'quota',
          message: t.storageQuotaExceededGuidance,
        });
        return t.storageQuotaExceededGuidance;
      }
      setStorageErrorNotice({
        kind: 'generic',
        message: t.storageSaveFailedNotice,
      });
      return t.storageSaveFailedNotice;
    },
    [t.multiTabConflictBody, t.storageQuotaExceededGuidance, t.storageSaveFailedNotice]
  );

  // Cleanup toast & clipboard timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (clipboardTimerRef.current) window.clearTimeout(clipboardTimerRef.current);
      lastCopiedValueRef.current = null;
      sessionBioKeyRef.current = null;
      undoInFlightRef.current = false;
    };
  }, []);

  // Auto-expire volatile bulk undo journal when its bounded session window elapses
  useEffect(() => {
    if (!bulkUndoRecord) return;
    const syncClock = () => {
      const now = Date.now();
      setBulkUndoClockNow(now);
      if (now >= bulkUndoRecord.expiresAt) {
        setBulkUndoRecord(null);
        setBulkUndoModalOpen(false);
      }
    };
    syncClock();
    const intervalId = window.setInterval(syncClock, 15_000);
    return () => window.clearInterval(intervalId);
  }, [bulkUndoRecord]);

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    setToastState({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastState(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  const clearClipboardIfUnchanged = useCallback(
    async (expectedValue: string): Promise<'cleared' | 'skipped_changed' | 'failed'> => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.clipboard ||
        typeof navigator.clipboard.writeText !== 'function'
      ) {
        return 'failed';
      }

      // Where clipboard can be read, avoid wiping unrelated content copied afterward
      if (typeof navigator.clipboard.readText === 'function') {
        try {
          const currentText = await navigator.clipboard.readText();
          if (currentText !== expectedValue) {
            return 'skipped_changed';
          }
        } catch {
          // Browsers without clipboard-read permission throw here; fall through to writeText('')
        }
      }

      try {
        await navigator.clipboard.writeText('');
        return 'cleared';
      } catch {
        return 'failed';
      }
    },
    []
  );

  const scheduleClipboardClear = useCallback(
    (copiedText: string) => {
      clipboardOpIdRef.current += 1;
      const opId = clipboardOpIdRef.current;

      if (clipboardTimerRef.current) {
        window.clearTimeout(clipboardTimerRef.current);
        clipboardTimerRef.current = null;
      }
      lastCopiedValueRef.current = copiedText;
      if (clipboardClearSeconds <= 0) return;

      clipboardTimerRef.current = window.setTimeout(() => {
        clipboardTimerRef.current = null;
        const expectedValue = lastCopiedValueRef.current;
        if (clipboardOpIdRef.current === opId) {
          lastCopiedValueRef.current = null;
        }
        if (expectedValue === null) return;

        void clearClipboardIfUnchanged(expectedValue).then((outcome) => {
          if (clipboardOpIdRef.current !== opId) return;
          lastCopiedValueRef.current = null;
          if (outcome === 'cleared') {
            showToast(t.clipboardClearedToast);
          } else if (outcome === 'failed' && document.visibilityState === 'visible') {
            showToast(t.clipboardAutoClearFailedToast, 'warning');
          }
        });
      }, clipboardClearSeconds * 1000);
    },
    [
      clipboardClearSeconds,
      clearClipboardIfUnchanged,
      showToast,
      t.clipboardClearedToast,
      t.clipboardAutoClearFailedToast,
    ]
  );

  const handleCopy = useCallback(
    async (value: string) => {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(value);
        } else {
          const textarea = document.createElement('textarea');
          textarea.value = value;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
        }
        scheduleClipboardClear(value);
        showToast(
          clipboardClearSeconds > 0
            ? t.copiedWithTimerToast(clipboardClearSeconds)
            : t.copiedToast
        );
      } catch {
        showToast(t.copyFailedToast, 'error');
      }
    },
    [clipboardClearSeconds, scheduleClipboardClear, showToast, t]
  );

  const mapGoogleError = useCallback(
    (code: GoogleSignInErrorCode): string => {
      switch (code) {
        case 'popup_closed':
          return t.googleErrorPopupClosed;
        case 'popup_blocked':
          return t.googleErrorPopupBlocked;
        case 'unauthorized_domain':
          return t.googleErrorUnauthorizedDomain;
        case 'network_error':
          return t.googleErrorNetwork;
        case 'provider_not_enabled':
        case 'not_configured':
          return t.googleErrorProviderNotEnabled;
        case 'sign_in_timeout':
          return t.googleErrorTimeout;
        default:
          return t.googleErrorUnknown;
      }
    },
    [t]
  );

  const activateGoogleAccountSession = useCallback(
    async (profile: GoogleAccountProfile, announceToast = false) => {
      // Idempotency guard when onAuthStateChanged and popup completion both fire for the same UID
      if (
        authModeRef.current === 'google' &&
        screenRef.current === 'unlocked' &&
        activeGoogleUidRef.current === profile.uid
      ) {
        setGoogleBusy(false);
        setGoogleError(null);
        return;
      }

      const sessionProfile: GoogleSessionProfile = {
        uid: profile.uid,
        displayName: profile.displayName || profile.email || t.googleModeBadgeLabel,
        email: profile.email,
        photoURL: profile.photoURL,
        provider: 'google',
        signedInAt: Date.now(),
      };

      const { vault: googleVault } = await loadOrCreateEncryptedGoogleVault(
        profile.uid,
        sessionProfile.displayName
      );

      // Strictly isolated: clear offline in-memory keys without touching offline IndexedDB
      dataKeyRef.current = null;
      masterKekRef.current = null;
      sessionBioKeyRef.current = null;
      activeGoogleUidRef.current = profile.uid;
      setSessionBioArmed(false);
      setBulkUndoModalOpen(false);
      setBulkUndoRecord(null);
      setStaleTabWarning(null);
      setStorageErrorNotice(null);

      const isolated = createIsolatedGoogleSessionState(
        language,
        sessionProfile,
        Date.now(),
        googleVault
      );
      setGoogleSession(isolated.profile);
      setAuthMode('google');
      setMetadata(isolated.metadata);
      setVault(isolated.payload);
      setActiveSection('notes');
      setSettingsCategory(null);
      setSettingsHasPendingAnchor(false);
      setSelectedCategory('all');
      setWorkspaceFilter('all');
      setSelectedTag(null);
      setLockReason(null);
      setGoogleBusy(false);
      setGoogleError(null);
      setScreen('unlocked');

      // Sync ONLY non-secret profile metadata to Firestore under strict owner-only rules
      void syncGoogleUserProfileMetadata(profile).catch(() => {});

      if (announceToast) {
        showToast(t.googleSignedInToast(sessionProfile.email || sessionProfile.displayName));
      }
    },
    [language, showToast, t]
  );

  const activateGoogleAccountSessionRef = useRef(activateGoogleAccountSession);
  useEffect(() => {
    activateGoogleAccountSessionRef.current = activateGoogleAccountSession;
  }, [activateGoogleAccountSession]);

  const handleContinueWithGoogle = useCallback(async () => {
    if (googleBusy) return;
    setGoogleBusy(true);
    setGoogleError(null);
    try {
      const outcome = await signInWithGoogleAccount();
      if (outcome.status === 'signed_in') {
        await activateGoogleAccountSessionRef.current(outcome.profile, true);
      } else if (outcome.status === 'error') {
        setGoogleError(mapGoogleError(outcome.code));
      }
      // If status === 'redirecting', browser navigates and resumes via consumePendingGoogleRedirect
    } catch {
      setGoogleError(t.googleErrorUnknown);
    } finally {
      setGoogleBusy(false);
    }
  }, [googleBusy, mapGoogleError, t.googleErrorUnknown]);

  // Boot: read non-secret offline metadata + test Firestore connectivity + restore persisted Google session
  useEffect(() => {
    let mounted = true;
    void testFirestoreConnection();

    (async () => {
      try {
        const redirectOutcome = await consumePendingGoogleRedirect();
        if (!mounted) return;
        if (redirectOutcome.status === 'signed_in') {
          await activateGoogleAccountSessionRef.current(redirectOutcome.profile, true);
          return;
        }
        if (redirectOutcome.status === 'error') {
          setGoogleError(mapGoogleError(redirectOutcome.code));
        }

        const [meta, enc] = await Promise.all([getVaultMetadata(), getEncryptedVault()]);
        if (!mounted) return;
        if (meta && enc) {
          setMetadata(meta);
          setLanguage(meta.preferences.language);
          setScreen((prev) => (prev === 'unlocked' ? prev : 'locked'));
        } else {
          setScreen((prev) => (prev === 'unlocked' ? prev : 'setup'));
        }
      } catch {
        if (mounted) {
          setScreen((prev) => (prev === 'unlocked' ? prev : 'setup'));
        }
      }
    })();

    const unsubscribe = subscribeToGoogleAuthState((profile) => {
      if (!mounted) return;
      if (profile) {
        // Only auto-restore / complete Google session if not currently unlocked in Offline mode
        if (dataKeyRef.current === null) {
          void activateGoogleAccountSessionRef.current(profile, false).catch(() => {
            if (mounted) setGoogleBusy(false);
          });
        }
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // Immediately wipes decrypted payload & non-extractable CryptoKeys from memory
  const lockVaultNow = useCallback(
    (reason: LockReason = 'manual', options?: { clearSessionBiometric?: boolean }) => {
      stopOpeningSoundNow();
      clipboardOpIdRef.current += 1;
      if (clipboardTimerRef.current) {
        window.clearTimeout(clipboardTimerRef.current);
        clipboardTimerRef.current = null;
      }
      const pendingCopied = lastCopiedValueRef.current;
      lastCopiedValueRef.current = null;
      if (pendingCopied !== null) {
        void clearClipboardIfUnchanged(pendingCopied);
      }

      dataKeyRef.current = null;
      masterKekRef.current = null;
      if (reason === 'manual' || options?.clearSessionBiometric) {
        sessionBioKeyRef.current = null;
        setSessionBioArmed(false);
      }
      lastKnownVaultUpdatedAtRef.current = null;
      setStaleTabWarning(null);
      setStorageErrorNotice(null);
      setBulkUndoRecord(null);
      setBulkUndoModalOpen(false);
      undoInFlightRef.current = false;
      setVault(null);
      setEditingEntry(undefined);
      setEntryModalInitialMode('view');
      setEntryModalOpenGenerator(false);
      setEditingTotp(undefined);
      setEditingCustomCategory(undefined);
      setTotpLinkPreset(null);
      setDraftCategory(null);
      setDraftCustomCategoryId(null);
      setOnboardingForcedOpen(false);
      setPersistFeedback(null);
      setActiveSection('notes');
      setSettingsCategory(null);
      setSettingsHasPendingAnchor(false);
      setSelectedCategory('all');
      setWorkspaceFilter('all');
      setSelectedTag(null);
      setToastState(null);
      setLockReason(reason);
      setScreen((prev) => (prev === 'unlocked' ? 'locked' : prev));
    },
    [clearClipboardIfUnchanged, stopOpeningSoundNow]
  );

  const handleLockAndReloadLatest = useCallback(async () => {
    lockVaultNow('manual');
    try {
      const [meta, enc] = await Promise.all([getVaultMetadata(), getEncryptedVault()]);
      if (meta && enc) {
        setMetadata(meta);
        setLanguage(meta.preferences.language);
        setScreen('locked');
      } else {
        setMetadata(null);
        setScreen('setup');
      }
    } catch {
      // Lock screen already shown
    }
  }, [lockVaultNow]);

  // F-06 + F-01: Wipe unlocked plaintext, keys, and session biometric on pagehide (Offline mode)
  useEffect(() => {
    const handlePageHide = () => {
      if (authModeRef.current === 'google') return;
      lockVaultNow('hidden', { clearSessionBiometric: true });
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [lockVaultNow]);

  // F-10(c): Multi-tab concurrency protection via BroadcastChannel + focus/visibility freshness check (Offline mode)
  useEffect(() => {
    const checkFreshnessFromDb = async () => {
      const getCurrentAuthMode = (): AuthMode => authModeRef.current;
      if (screenRef.current !== 'unlocked' || getCurrentAuthMode() === 'google') return;
      try {
        const enc = await getEncryptedVault();
        if (screenRef.current !== 'unlocked' || getCurrentAuthMode() === 'google') return;
        if (!enc) {
          lockVaultNow('manual');
          setMetadata(null);
          setScreen('setup');
          return;
        }
        if (
          lastKnownVaultUpdatedAtRef.current !== null &&
          enc.updatedAt > lastKnownVaultUpdatedAtRef.current
        ) {
          setStaleTabWarning('updated');
        }
      } catch {
        // Ignore transient IndexedDB read errors during focus check
      }
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(VAULT_SYNC_CHANNEL);
        broadcastChannelRef.current = channel;
        channel.onmessage = (event: MessageEvent<VaultTabMessage>) => {
          const msg = event.data;
          if (!msg || typeof msg !== 'object' || msg.tabId === tabIdRef.current) return;
          if (authModeRef.current === 'google') return;

          if (msg.type === 'vault_wiped') {
            lockVaultNow('manual');
            setMetadata(null);
            setScreen('setup');
            return;
          }

          if (msg.type === 'vault_updated') {
            if (screenRef.current === 'unlocked') {
              if (
                lastKnownVaultUpdatedAtRef.current !== null &&
                msg.vaultUpdatedAt > lastKnownVaultUpdatedAtRef.current
              ) {
                setStaleTabWarning('updated');
              }
            } else if (screenRef.current === 'locked') {
              void getVaultMetadata()
                .then((freshMeta) => {
                  if (freshMeta && screenRef.current === 'locked') {
                    setMetadata(freshMeta);
                  }
                })
                .catch(() => {});
            }
          }
        };
      } catch {
        channel = null;
      }
    }

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkFreshnessFromDb();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      if (channel) {
        try {
          channel.close();
        } catch {
          // ignore
        }
      }
      if (broadcastChannelRef.current === channel) {
        broadcastChannelRef.current = null;
      }
    };
  }, [lockVaultNow]);

  // Configurable inactivity auto-lock timer (wall-clock based so sleep/throttling cannot extend sessions)
  const autoLockMinutes = metadata?.preferences.autoLockMinutes ?? DEFAULT_PREFERENCES.autoLockMinutes;
  const lockOnHide = metadata?.preferences.lockOnHide ?? DEFAULT_PREFERENCES.lockOnHide;

  useEffect(() => {
    if (screen !== 'unlocked' || authMode === 'google' || autoLockMinutes <= 0) return;

    const timeoutMs = autoLockMinutes * 60 * 1000;
    lastActivityAtRef.current = Date.now();
    let timerId: number | null = null;

    const checkWallClockDeadline = (): boolean => {
      if (Date.now() - lastActivityAtRef.current >= timeoutMs) {
        lockVaultNow('inactivity');
        return true;
      }
      return false;
    };

    const scheduleNextCheck = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      const remainingMs = Math.max(0, timeoutMs - (Date.now() - lastActivityAtRef.current));
      if (remainingMs === 0) {
        lockVaultNow('inactivity');
        return;
      }
      timerId = window.setTimeout(() => {
        if (!checkWallClockDeadline()) {
          scheduleNextCheck();
        }
      }, remainingMs);
    };

    const handleUserActivity = () => {
      if (checkWallClockDeadline()) return;
      lastActivityAtRef.current = Date.now();
      scheduleNextCheck();
    };

    const handleResumeCheck = () => {
      if (document.visibilityState === 'hidden') return;
      if (!checkWallClockDeadline()) {
        scheduleNextCheck();
      }
    };

    scheduleNextCheck();
    const heartbeatId = window.setInterval(() => {
      if (!checkWallClockDeadline()) {
        scheduleNextCheck();
      }
    }, 15_000);

    const activityEvents: (keyof WindowEventMap)[] = [
      'pointerdown',
      'keydown',
      'touchstart',
      'scroll',
    ];
    activityEvents.forEach((evt) =>
      window.addEventListener(evt, handleUserActivity, { passive: true })
    );
    document.addEventListener('visibilitychange', handleResumeCheck);
    window.addEventListener('focus', handleResumeCheck);
    window.addEventListener('pageshow', handleResumeCheck);

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      window.clearInterval(heartbeatId);
      activityEvents.forEach((evt) => window.removeEventListener(evt, handleUserActivity));
      document.removeEventListener('visibilitychange', handleResumeCheck);
      window.removeEventListener('focus', handleResumeCheck);
      window.removeEventListener('pageshow', handleResumeCheck);
    };
  }, [screen, authMode, autoLockMinutes, lockVaultNow]);

  // Lock when tab/app becomes hidden (visibilitychange) when lockOnHide preference is enabled (Offline mode)
  useEffect(() => {
    if (screen !== 'unlocked' || authMode === 'google' || !lockOnHide) return;

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        lockVaultNow('hidden');
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [screen, authMode, lockOnHide, lockVaultNow]);

  // Select or toggle Bengali / English cleanly in all states
  const handleSelectLanguage = useCallback(
    async (nextLang: AppLanguage) => {
      if (nextLang === language) return;
      setLanguage(nextLang);
      if (metadata) {
        if (authMode === 'google') {
          setMetadata({
            ...metadata,
            preferences: {
              ...metadata.preferences,
              language: nextLang,
            },
          });
          return;
        }
        try {
          const updated = await updateLanguagePreference(metadata, nextLang);
          setMetadata(updated);
        } catch {
          // Keep UI responsive even if IDB write fails
        }
      }
    },
    [language, metadata, authMode]
  );

  const handleToggleLanguage = useCallback(async () => {
    await handleSelectLanguage(language === 'en' ? 'bn' : 'en');
  }, [handleSelectLanguage, language]);

  // First-time Master Password setup & initial encrypted vault creation (Schema v3)
  const handleCreateVault = useCallback(
    async (masterPassword: string) => {
      const now = Date.now();
      const kdf = createDefaultKdfParams();
      const masterKek = await deriveVaultKey(masterPassword, kdf);

      const initialPayload: VaultPayload = {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        vaultId: crypto.randomUUID(),
        deviceName: getDefaultDeviceName(),
        createdAt: now,
        updatedAt: now,
        notes: [],
        totpAccounts: [],
        syncHistory: [],
        conflicts: [],
        trash: [],
      };

      const { ivBase64, ciphertextBase64 } = await encryptVaultPayload(masterKek, initialPayload);

      const nextMeta: VaultMetadata = {
        id: 'meta',
        schemaVersion: CURRENT_SCHEMA_VERSION,
        kdf,
        cipher: {
          algorithm: 'AES-GCM',
          keyLength: 256,
          ivBytes: AES_GCM_IV_LENGTH,
        },
        createdAt: now,
        updatedAt: now,
        lastUnlockedAt: now,
        failedAttempts: 0,
        lockedUntil: null,
        recoveryKeyConfigured: false,
        recoveryKeyVerifiedAt: null,
        lastBackupAt: null,
        backupReminderDismissedAt: null,
        masterEnvelope: null,
        recoveryEnvelope: null,
        preferences: {
          ...DEFAULT_PREFERENCES,
          language,
        },
      };

      const encryptedRecord: EncryptedVaultRecord = {
        id: 'primary',
        schemaVersion: CURRENT_SCHEMA_VERSION,
        ivBase64,
        ciphertextBase64,
        updatedAt: now,
      };

      await initializeLocalVault(nextMeta, encryptedRecord);
      void requestPersistentStorage();

      lastKnownVaultUpdatedAtRef.current = encryptedRecord.updatedAt;
      broadcastTabMessage({
        type: 'vault_updated',
        tabId: tabIdRef.current,
        vaultUpdatedAt: encryptedRecord.updatedAt,
      });

      dataKeyRef.current = masterKek;
      masterKekRef.current = masterKek;
      sessionBioKeyRef.current = null;
      setSessionBioArmed(false);
      setStaleTabWarning(null);
      setStorageErrorNotice(null);
      setMetadata(nextMeta);
      setVault(initialPayload);
      setLockReason(null);
      setActiveSection('notes');
      setScreen('unlocked');
    },
    [language, broadcastTabMessage]
  );

  // Unlock existing vault via Master Password with safe v1 -> v2 -> v3 migration
  const handleUnlock = useCallback(
    async (masterPassword: string): Promise<{ ok: boolean; error?: string }> => {
      const [freshMeta, encRecord] = await Promise.all([getVaultMetadata(), getEncryptedVault()]);
      const currentMeta = freshMeta ?? metadata;
      if (!currentMeta || !encRecord) {
        setScreen('setup');
        return { ok: false, error: t.wrongPasswordError };
      }

      const remaining = getRemainingCooldownSeconds(currentMeta.lockedUntil);
      if (remaining > 0) {
        return { ok: false, error: t.cooldownWaitMessage(remaining) };
      }

      try {
        const masterKek = await deriveVaultKey(masterPassword, currentMeta.kdf);
        let activeDataKey = masterKek;

        // If Recovery Key envelope wrapping is enabled, unwrap the Vault Data Key
        if (currentMeta.masterEnvelope) {
          const rawDek = await unwrapRawKeyBytes(
            masterKek,
            currentMeta.masterEnvelope.ivBase64,
            currentMeta.masterEnvelope.wrappedKeyBase64
          );
          try {
            activeDataKey = await importNonExtractableAesKey(rawDek);
          } finally {
            rawDek.fill(0);
          }
        }

        const rawPayload = await decryptVaultPayload(
          activeDataKey,
          encRecord.ivBase64,
          encRecord.ciphertextBase64
        );

        const sourceVersion =
          typeof (rawPayload as { schemaVersion?: unknown })?.schemaVersion === 'number'
            ? (rawPayload as { schemaVersion: number }).schemaVersion
            : encRecord.schemaVersion;

        const { payload: migratedPayload, migrated } = migrateVaultPayload(
          rawPayload,
          sourceVersion,
          CURRENT_SCHEMA_VERSION
        );

        const now = Date.now();
        // Step 5: Automatically purge trashed items older than 30 days on unlock
        const { activeTrash, purgedCount } = purgeExpiredTrash(migratedPayload.trash, now);
        const cleanPayload: VaultPayload =
          purgedCount > 0
            ? { ...migratedPayload, trash: activeTrash, updatedAt: now }
            : migratedPayload;

        const unlockedMeta: VaultMetadata = {
          ...currentMeta,
          schemaVersion: CURRENT_SCHEMA_VERSION,
          failedAttempts: 0,
          lockedUntil: null,
          lastUnlockedAt: now,
          updatedAt: now,
        };

        let knownVaultUpdatedAt = encRecord.updatedAt;
        try {
          if (migrated || purgedCount > 0 || currentMeta.schemaVersion !== CURRENT_SCHEMA_VERSION) {
            const reEncrypted = await encryptVaultPayload(activeDataKey, cleanPayload);
            knownVaultUpdatedAt = await saveEncryptedVault(
              {
                id: 'primary',
                schemaVersion: CURRENT_SCHEMA_VERSION,
                ivBase64: reEncrypted.ivBase64,
                ciphertextBase64: reEncrypted.ciphertextBase64,
                updatedAt: now,
              },
              unlockedMeta,
              { expectedVaultUpdatedAt: encRecord.updatedAt }
            );
            broadcastTabMessage({
              type: 'vault_updated',
              tabId: tabIdRef.current,
              vaultUpdatedAt: knownVaultUpdatedAt,
            });
          } else {
            await saveVaultMetadata(unlockedMeta);
          }
          setStorageErrorNotice(null);
        } catch (saveErr) {
          // Unlock still succeeds so the user can export an encrypted backup even under quota pressure
          handleStorageWriteError(saveErr);
        }

        void requestPersistentStorage();

        lastKnownVaultUpdatedAtRef.current = knownVaultUpdatedAt;
        setStaleTabWarning(null);
        dataKeyRef.current = activeDataKey;
        masterKekRef.current = masterKek;
        if (unlockedMeta.biometric?.enabled && !unlockedMeta.biometric.prfEnabled) {
          sessionBioKeyRef.current = activeDataKey;
          setSessionBioArmed(true);
        } else {
          sessionBioKeyRef.current = null;
          setSessionBioArmed(false);
        }
        setMetadata(unlockedMeta);
        setLanguage(unlockedMeta.preferences.language);
        setVault(cleanPayload);
        setLockReason(null);
        setScreen('unlocked');
        if (purgedCount > 0) {
          showToast(t.trashAutoPurgedToast(purgedCount));
        }
        return { ok: true };
      } catch {
        const nextFailed = currentMeta.failedAttempts + 1;
        const cooldownMs = getCooldownMsForAttempts(nextFailed);
        const nextLockedUntil = cooldownMs > 0 ? Date.now() + cooldownMs : null;

        const updatedMeta: VaultMetadata = {
          ...currentMeta,
          failedAttempts: nextFailed,
          lockedUntil: nextLockedUntil,
          updatedAt: Date.now(),
        };

        try {
          await saveVaultMetadata(updatedMeta);
        } catch {
          // still update UI state
        }
        setMetadata(updatedMeta);

        return { ok: false, error: t.wrongPasswordError };
      }
    },
    [metadata, t, broadcastTabMessage, handleStorageWriteError, showToast]
  );

  // Unlock & Reset Master Password locally using the verified 24-character Recovery Key
  const handleRecoverWithKey = useCallback(
    async (
      recoveryKey: string,
      newMasterPassword: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const [freshMeta, encRecord] = await Promise.all([getVaultMetadata(), getEncryptedVault()]);
      const currentMeta = freshMeta ?? metadata;
      if (!currentMeta || !encRecord || !currentMeta.recoveryEnvelope?.kdf) {
        return { ok: false, error: t.recoveryNotConfiguredNote };
      }

      const remaining = getRemainingCooldownSeconds(currentMeta.lockedUntil);
      if (remaining > 0) {
        return { ok: false, error: t.cooldownWaitMessage(remaining) };
      }

      try {
        const normalizedKey = normalizeRecoveryKey(recoveryKey);
        const recoveryKek = await deriveVaultKey(normalizedKey, currentMeta.recoveryEnvelope.kdf);

        // Unwrap existing DEK and decrypt current vault payload
        const oldRawDek = await unwrapRawKeyBytes(
          recoveryKek,
          currentMeta.recoveryEnvelope.ivBase64,
          currentMeta.recoveryEnvelope.wrappedKeyBase64
        );
        let oldDataKey: CryptoKey;
        try {
          oldDataKey = await importNonExtractableAesKey(oldRawDek);
        } finally {
          oldRawDek.fill(0);
        }

        const rawPayload = await decryptVaultPayload(
          oldDataKey,
          encRecord.ivBase64,
          encRecord.ciphertextBase64
        );

        const sourceVersion =
          typeof (rawPayload as { schemaVersion?: unknown })?.schemaVersion === 'number'
            ? (rawPayload as { schemaVersion: number }).schemaVersion
            : encRecord.schemaVersion;

        const { payload: migratedPayload } = migrateVaultPayload(
          rawPayload,
          sourceVersion,
          CURRENT_SCHEMA_VERSION
        );

        // Rotate Master KDF salt + fresh Vault DEK wrapped under BOTH new Master Password & Recovery Key
        const now = Date.now();
        const freshMasterKdf = createDefaultKdfParams();
        const newMasterKek = await deriveVaultKey(newMasterPassword, freshMasterKdf);

        const freshRawDek = generateRawAesKeyBytes();
        let freshDataKey: CryptoKey;
        let newMasterEnvelope: WrappedKeyEnvelope;
        let newRecoveryEnvelope: WrappedKeyEnvelope;

        try {
          const masterWrapped = await wrapRawKeyBytes(newMasterKek, freshRawDek);
          const recoveryWrapped = await wrapRawKeyBytes(recoveryKek, freshRawDek);
          freshDataKey = await importNonExtractableAesKey(freshRawDek);

          newMasterEnvelope = {
            ivBase64: masterWrapped.ivBase64,
            wrappedKeyBase64: masterWrapped.wrappedKeyBase64,
            createdAt: now,
          };
          newRecoveryEnvelope = {
            ivBase64: recoveryWrapped.ivBase64,
            wrappedKeyBase64: recoveryWrapped.wrappedKeyBase64,
            kdf: currentMeta.recoveryEnvelope.kdf,
            createdAt: now,
          };
        } finally {
          freshRawDek.fill(0);
        }

        const { activeTrash } = purgeExpiredTrash(migratedPayload.trash, now);
        const stampedPayload: VaultPayload = {
          ...migratedPayload,
          trash: activeTrash,
          schemaVersion: CURRENT_SCHEMA_VERSION,
          updatedAt: now,
        };

        const reEncrypted = await encryptVaultPayload(freshDataKey, stampedPayload);

        const updatedMeta: VaultMetadata = {
          ...currentMeta,
          schemaVersion: CURRENT_SCHEMA_VERSION,
          kdf: freshMasterKdf,
          masterEnvelope: newMasterEnvelope,
          recoveryEnvelope: newRecoveryEnvelope,
          biometricEnvelope: null,
          recoveryKeyConfigured: true,
          failedAttempts: 0,
          lockedUntil: null,
          lastUnlockedAt: now,
          updatedAt: now,
        };

        const savedUpdatedAt = await saveEncryptedVault(
          {
            id: 'primary',
            schemaVersion: CURRENT_SCHEMA_VERSION,
            ivBase64: reEncrypted.ivBase64,
            ciphertextBase64: reEncrypted.ciphertextBase64,
            updatedAt: now,
          },
          updatedMeta,
          { expectedVaultUpdatedAt: encRecord.updatedAt }
        );

        void requestPersistentStorage();

        lastKnownVaultUpdatedAtRef.current = savedUpdatedAt;
        broadcastTabMessage({
          type: 'vault_updated',
          tabId: tabIdRef.current,
          vaultUpdatedAt: savedUpdatedAt,
        });
        setStaleTabWarning(null);
        setStorageErrorNotice(null);

        dataKeyRef.current = freshDataKey;
        masterKekRef.current = newMasterKek;
        if (updatedMeta.biometric?.enabled && !updatedMeta.biometric.prfEnabled) {
          sessionBioKeyRef.current = freshDataKey;
          setSessionBioArmed(true);
        } else {
          sessionBioKeyRef.current = null;
          setSessionBioArmed(false);
        }
        setMetadata(updatedMeta);
        setLanguage(updatedMeta.preferences.language);
        setVault(stampedPayload);
        setLockReason(null);
        setScreen('unlocked');
        showToast(t.recoveryResetSuccessToast);
        return { ok: true };
      } catch (err) {
        if (isStorageQuotaError(err)) {
          return { ok: false, error: t.storageQuotaExceededGuidance };
        }
        if (err instanceof VaultStorageError && err.code === 'stale_vault') {
          return { ok: false, error: t.multiTabConflictBody };
        }
        const nextFailed = currentMeta.failedAttempts + 1;
        const cooldownMs = getCooldownMsForAttempts(nextFailed);
        const nextLockedUntil = cooldownMs > 0 ? Date.now() + cooldownMs : null;

        const updatedMeta: VaultMetadata = {
          ...currentMeta,
          failedAttempts: nextFailed,
          lockedUntil: nextLockedUntil,
          updatedAt: Date.now(),
        };

        try {
          await saveVaultMetadata(updatedMeta);
        } catch {
          // ignore IDB write error
        }
        setMetadata(updatedMeta);
        return { ok: false, error: t.recoveryUnlockFailedError };
      }
    },
    [metadata, showToast, t, broadcastTabMessage]
  );

  // Activate or Regenerate 24-Character Recovery Key while unlocked
  const handleActivateRecoveryKey = useCallback(
    async (formattedRecoveryKey: string) => {
      const masterKek = masterKekRef.current;
      if (!masterKek || !vault || !metadata) {
        lockVaultNow('manual');
        return;
      }

      const now = Date.now();
      const recoveryKdf = createDefaultKdfParams();
      const recoveryKek = await deriveVaultKey(
        normalizeRecoveryKey(formattedRecoveryKey),
        recoveryKdf
      );

      // Generate brand-new 256-bit DEK so any prior Recovery Key is immediately invalidated
      const freshRawDek = generateRawAesKeyBytes();
      let freshDataKey: CryptoKey;
      let masterEnvelope: WrappedKeyEnvelope;
      let recoveryEnvelope: WrappedKeyEnvelope;

      try {
        const masterWrapped = await wrapRawKeyBytes(masterKek, freshRawDek);
        const recoveryWrapped = await wrapRawKeyBytes(recoveryKek, freshRawDek);
        freshDataKey = await importNonExtractableAesKey(freshRawDek);

        masterEnvelope = {
          ivBase64: masterWrapped.ivBase64,
          wrappedKeyBase64: masterWrapped.wrappedKeyBase64,
          createdAt: now,
        };
        recoveryEnvelope = {
          ivBase64: recoveryWrapped.ivBase64,
          wrappedKeyBase64: recoveryWrapped.wrappedKeyBase64,
          kdf: recoveryKdf,
          createdAt: now,
        };
      } finally {
        freshRawDek.fill(0);
      }

      const stampedPayload: VaultPayload = {
        ...vault,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        updatedAt: now,
      };

      const encrypted = await encryptVaultPayload(freshDataKey, stampedPayload);
      const updatedMeta: VaultMetadata = {
        ...metadata,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        recoveryKeyConfigured: true,
        recoveryKeyVerifiedAt: now,
        masterEnvelope,
        recoveryEnvelope,
        biometricEnvelope: null,
        updatedAt: now,
      };

      if (staleTabWarning === 'updated') {
        throw new Error(t.multiTabConflictBody);
      }

      let savedUpdatedAt: number;
      try {
        savedUpdatedAt = await saveEncryptedVault(
          {
            id: 'primary',
            schemaVersion: CURRENT_SCHEMA_VERSION,
            ivBase64: encrypted.ivBase64,
            ciphertextBase64: encrypted.ciphertextBase64,
            updatedAt: now,
          },
          updatedMeta,
          { expectedVaultUpdatedAt: lastKnownVaultUpdatedAtRef.current ?? undefined }
        );
      } catch (err) {
        const msg = handleStorageWriteError(err);
        throw new Error(msg);
      }

      lastKnownVaultUpdatedAtRef.current = savedUpdatedAt;
      broadcastTabMessage({
        type: 'vault_updated',
        tabId: tabIdRef.current,
        vaultUpdatedAt: savedUpdatedAt,
      });
      setStorageErrorNotice(null);

      dataKeyRef.current = freshDataKey;
      if (updatedMeta.biometric?.enabled && !updatedMeta.biometric.prfEnabled) {
        sessionBioKeyRef.current = freshDataKey;
        setSessionBioArmed(true);
      } else {
        sessionBioKeyRef.current = null;
        setSessionBioArmed(false);
      }
      setMetadata(updatedMeta);
      setVault(stampedPayload);
      showToast(t.recoverySavedToast);
    },
    [
      vault,
      metadata,
      staleTabWarning,
      lockVaultNow,
      showToast,
      t.recoverySavedToast,
      t.multiTabConflictBody,
      handleStorageWriteError,
      broadcastTabMessage,
    ]
  );

  // Test/re-verify that a user's saved 24-character Recovery Key genuinely unwraps recoveryEnvelope
  const handleTestRecoveryKey = useCallback(
    async (candidateKey: string): Promise<boolean> => {
      if (!metadata?.recoveryEnvelope?.kdf) return false;
      try {
        const candidateKek = await deriveVaultKey(
          normalizeRecoveryKey(candidateKey),
          metadata.recoveryEnvelope.kdf
        );
        const raw = await unwrapRawKeyBytes(
          candidateKek,
          metadata.recoveryEnvelope.ivBase64,
          metadata.recoveryEnvelope.wrappedKeyBase64
        );
        raw.fill(0);
        return true;
      } catch {
        return false;
      }
    },
    [metadata]
  );

  const getBiometricVerifyErrorMessage = useCallback(
    (code: BiometricVerifyErrorCode): string => {
      switch (code) {
        case 'cancelled':
          return t.biometricCancelledError;
        case 'credential_mismatch':
          return t.biometricCredentialMismatchError;
        case 'origin_mismatch':
          return t.biometricOriginMismatchError;
        case 'challenge_mismatch':
          return t.biometricChallengeMismatchError;
        case 'user_verification_failed':
          return t.biometricUserVerificationError;
        case 'assertion_invalid':
          return t.biometricAssertionInvalidError;
        default:
          return t.biometricFailedError;
      }
    },
    [t]
  );

  // Enable optional WebAuthn Biometric (Fingerprint / Face) local unlock gate
  const handleEnableBiometric = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const activeDataKey = dataKeyRef.current;
    const masterKek = masterKekRef.current;
    if (!activeDataKey || !vault || !metadata) {
      return { ok: false, error: t.biometricFailedError };
    }

    const reg = await registerBiometricPasskey(vault.vaultId);
    if (!reg.ok) {
      return {
        ok: false,
        error: reg.cancelled ? t.biometricCancelledError : t.biometricFailedError,
      };
    }

    const now = Date.now();
    let prfBytes: Uint8Array | null = null;
    if (reg.prfSupported && masterKek) {
      const verifyForPrf = await verifyBiometricPasskey(reg.credentialIdBase64, reg.prfSaltBase64);
      if (!verifyForPrf.ok) {
        return {
          ok: false,
          error: getBiometricVerifyErrorMessage(verifyForPrf.errorCode),
        };
      }
      if (verifyForPrf.prfOutputBytes) {
        prfBytes = verifyForPrf.prfOutputBytes;
      }
    }

    const bioConfig = {
      enabled: true,
      credentialIdBase64: reg.credentialIdBase64,
      prfSaltBase64: reg.prfSaltBase64,
      prfEnabled: Boolean(prfBytes),
      registeredAt: now,
    };

    let updatedMeta: VaultMetadata = {
      ...metadata,
      biometric: bioConfig,
      biometricEnvelope: null,
      updatedAt: now,
    };

    try {
      // If hardware authenticator produced WebAuthn PRF bytes and we have Master KEK, wrap DEK under PRF
      if (prfBytes && masterKek) {
        const bioKek = await deriveBiometricKek(prfBytes);
        prfBytes.fill(0);
        let rawDekToWrap: Uint8Array | null = null;
        let freshDataKey: CryptoKey | null = null;
        let nextMasterEnvelope = metadata.masterEnvelope;

        try {
          if (metadata.masterEnvelope) {
            rawDekToWrap = await unwrapRawKeyBytes(
              masterKek,
              metadata.masterEnvelope.ivBase64,
              metadata.masterEnvelope.wrappedKeyBase64
            );
          } else {
            // Upgrade vault to DEK-wrapped envelope so both Master Password and Biometric PRF can unwrap it
            rawDekToWrap = generateRawAesKeyBytes();
            const masterWrapped = await wrapRawKeyBytes(masterKek, rawDekToWrap);
            nextMasterEnvelope = {
              ivBase64: masterWrapped.ivBase64,
              wrappedKeyBase64: masterWrapped.wrappedKeyBase64,
              createdAt: now,
            };
            freshDataKey = await importNonExtractableAesKey(rawDekToWrap);
          }

          const bioWrapped = await wrapRawKeyBytes(bioKek, rawDekToWrap);
          const bioEnvelope: WrappedKeyEnvelope = {
            ivBase64: bioWrapped.ivBase64,
            wrappedKeyBase64: bioWrapped.wrappedKeyBase64,
            createdAt: now,
          };

          updatedMeta = {
            ...updatedMeta,
            masterEnvelope: nextMasterEnvelope,
            biometricEnvelope: bioEnvelope,
          };

          if (freshDataKey) {
            if (staleTabWarning === 'updated') {
              return { ok: false, error: t.multiTabConflictBody };
            }
            const reEncrypted = await encryptVaultPayload(freshDataKey, vault);
            const savedUpdatedAt = await saveEncryptedVault(
              {
                id: 'primary',
                schemaVersion: CURRENT_SCHEMA_VERSION,
                ivBase64: reEncrypted.ivBase64,
                ciphertextBase64: reEncrypted.ciphertextBase64,
                updatedAt: now,
              },
              updatedMeta,
              { expectedVaultUpdatedAt: lastKnownVaultUpdatedAtRef.current ?? undefined }
            );
            lastKnownVaultUpdatedAtRef.current = savedUpdatedAt;
            broadcastTabMessage({
              type: 'vault_updated',
              tabId: tabIdRef.current,
              vaultUpdatedAt: savedUpdatedAt,
            });
            dataKeyRef.current = freshDataKey;
          } else {
            await saveVaultMetadata(updatedMeta);
          }
          // PRF-capable biometric devices never retain an in-session key handle
          sessionBioKeyRef.current = null;
          setSessionBioArmed(false);
        } finally {
          if (rawDekToWrap) rawDekToWrap.fill(0);
        }
      } else {
        await saveVaultMetadata(updatedMeta);
        sessionBioKeyRef.current = activeDataKey;
        setSessionBioArmed(true);
      }

      setStorageErrorNotice(null);
      setMetadata(updatedMeta);
      showToast(t.biometricEnabledToast);
      return { ok: true };
    } catch (err) {
      if (prfBytes) prfBytes.fill(0);
      if (
        isStorageQuotaError(err) ||
        (err instanceof VaultStorageError && err.code === 'stale_vault')
      ) {
        return { ok: false, error: handleStorageWriteError(err) };
      }
      return { ok: false, error: t.biometricFailedError };
    }
  }, [
    metadata,
    vault,
    staleTabWarning,
    showToast,
    t,
    broadcastTabMessage,
    handleStorageWriteError,
    getBiometricVerifyErrorMessage,
  ]);

  const handleDisableBiometric = useCallback(async () => {
    if (!metadata) return;
    const updatedMeta: VaultMetadata = {
      ...metadata,
      biometric: null,
      biometricEnvelope: null,
      updatedAt: Date.now(),
    };
    try {
      await saveVaultMetadata(updatedMeta);
      sessionBioKeyRef.current = null;
      setSessionBioArmed(false);
      setMetadata(updatedMeta);
      showToast(t.biometricDisabledToast);
    } catch (err) {
      handleStorageWriteError(err);
    }
  }, [metadata, showToast, t.biometricDisabledToast, handleStorageWriteError]);

  const handleBiometricUnlock = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const [freshMeta, encRecord] = await Promise.all([getVaultMetadata(), getEncryptedVault()]);
    const currentMeta = freshMeta ?? metadata;
    if (!currentMeta || !encRecord || !currentMeta.biometric?.enabled) {
      return { ok: false, error: t.biometricFailedError };
    }

    const remaining = getRemainingCooldownSeconds(currentMeta.lockedUntil);
    if (remaining > 0) {
      return { ok: false, error: t.cooldownWaitMessage(remaining) };
    }

    const verification = await verifyBiometricPasskey(
      currentMeta.biometric.credentialIdBase64,
      currentMeta.biometric.prfSaltBase64
    );
    if (!verification.ok) {
      return {
        ok: false,
        error: getBiometricVerifyErrorMessage(verification.errorCode),
      };
    }

    try {
      const isPrfBiometric = Boolean(currentMeta.biometric.prfEnabled);
      let activeDataKey: CryptoKey | null = null;

      if (isPrfBiometric) {
        // PRF-capable biometric devices always unwrap via hardware PRF; never use sessionBioKeyRef
        if (verification.prfOutputBytes && currentMeta.biometricEnvelope) {
          let bioKek: CryptoKey;
          try {
            bioKek = await deriveBiometricKek(verification.prfOutputBytes);
          } finally {
            verification.prfOutputBytes.fill(0);
          }
          const rawDek = await unwrapRawKeyBytes(
            bioKek,
            currentMeta.biometricEnvelope.ivBase64,
            currentMeta.biometricEnvelope.wrappedKeyBase64
          );
          try {
            activeDataKey = await importNonExtractableAesKey(rawDek);
          } finally {
            rawDek.fill(0);
          }
        } else if (verification.prfOutputBytes) {
          verification.prfOutputBytes.fill(0);
        }
      } else if (sessionBioKeyRef.current) {
        if (verification.prfOutputBytes) verification.prfOutputBytes.fill(0);
        activeDataKey = sessionBioKeyRef.current;
      }

      if (!activeDataKey) {
        return {
          ok: false,
          error: isPrfBiometric ? t.biometricFailedError : t.biometricSessionExpiredNote,
        };
      }

      const rawPayload = await decryptVaultPayload(
        activeDataKey,
        encRecord.ivBase64,
        encRecord.ciphertextBase64
      );
      const sourceVersion =
        typeof (rawPayload as { schemaVersion?: unknown })?.schemaVersion === 'number'
          ? (rawPayload as { schemaVersion: number }).schemaVersion
          : encRecord.schemaVersion;
      const { payload: migratedPayload, migrated } = migrateVaultPayload(
        rawPayload,
        sourceVersion,
        CURRENT_SCHEMA_VERSION
      );
      const now = Date.now();
      const { activeTrash, purgedCount } = purgeExpiredTrash(migratedPayload.trash, now);
      const cleanPayload: VaultPayload =
        purgedCount > 0 ? { ...migratedPayload, trash: activeTrash, updatedAt: now } : migratedPayload;

      const unlockedMeta: VaultMetadata = {
        ...currentMeta,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        failedAttempts: 0,
        lockedUntil: null,
        lastUnlockedAt: now,
        updatedAt: now,
      };

      // F-10(a): Persist re-encrypted vault whenever biometric unlock migrated schema or purged expired trash
      let knownVaultUpdatedAt = encRecord.updatedAt;
      try {
        if (migrated || purgedCount > 0 || currentMeta.schemaVersion !== CURRENT_SCHEMA_VERSION) {
          const reEncrypted = await encryptVaultPayload(activeDataKey, cleanPayload);
          knownVaultUpdatedAt = await saveEncryptedVault(
            {
              id: 'primary',
              schemaVersion: CURRENT_SCHEMA_VERSION,
              ivBase64: reEncrypted.ivBase64,
              ciphertextBase64: reEncrypted.ciphertextBase64,
              updatedAt: now,
            },
            unlockedMeta,
            { expectedVaultUpdatedAt: encRecord.updatedAt }
          );
          broadcastTabMessage({
            type: 'vault_updated',
            tabId: tabIdRef.current,
            vaultUpdatedAt: knownVaultUpdatedAt,
          });
        } else {
          await saveVaultMetadata(unlockedMeta);
        }
        setStorageErrorNotice(null);
      } catch (saveErr) {
        // Still allow unlock so user can export an encrypted backup even under quota pressure
        handleStorageWriteError(saveErr);
      }

      void requestPersistentStorage();

      lastKnownVaultUpdatedAtRef.current = knownVaultUpdatedAt;
      setStaleTabWarning(null);
      dataKeyRef.current = activeDataKey;
      if (isPrfBiometric) {
        sessionBioKeyRef.current = null;
        setSessionBioArmed(false);
      } else {
        sessionBioKeyRef.current = activeDataKey;
        setSessionBioArmed(true);
      }
      setMetadata(unlockedMeta);
      setLanguage(unlockedMeta.preferences.language);
      setVault(cleanPayload);
      setLockReason(null);
      setScreen('unlocked');
      if (purgedCount > 0) {
        showToast(t.trashAutoPurgedToast(purgedCount));
      }
      return { ok: true };
    } catch {
      return { ok: false, error: t.biometricFailedError };
    }
  }, [metadata, showToast, t, broadcastTabMessage, handleStorageWriteError]);

  // Encrypt & persist updated vault payload with fresh random 12-byte IV + multi-tab & quota guards
  const persistVaultPayload = useCallback(
    async (
      nextPayload: VaultPayload,
      metadataPatch?: Partial<VaultMetadata>
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (authMode === 'google' && googleSession?.uid && metadata) {
        const now = Date.now();
        const stamped: VaultPayload = {
          ...nextPayload,
          schemaVersion: CURRENT_SCHEMA_VERSION,
          updatedAt: now,
        };
        try {
          const { updatedAt } = await saveEncryptedGoogleVault(
            googleSession.uid,
            stamped,
            metadata.createdAt
          );
          setStorageErrorNotice(null);
          setMetadata({
            ...metadata,
            ...metadataPatch,
            schemaVersion: CURRENT_SCHEMA_VERSION,
            updatedAt,
          });
          setVault(stamped);
          if (cloudSyncPrefs.enabled) {
            scheduleCloudSyncAfterLocalSaveRef.current(stamped);
          }
          return { ok: true };
        } catch (err) {
          const msg = handleStorageWriteError(err);
          return { ok: false, error: msg };
        }
      }

      const key = dataKeyRef.current;
      if (!key || !metadata) {
        lockVaultNow('manual');
        return { ok: false, error: t.storageSaveFailedNotice };
      }

      if (staleTabWarning === 'updated') {
        return { ok: false, error: t.multiTabConflictBody };
      }

      const now = Date.now();
      const stamped: VaultPayload = {
        ...nextPayload,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        updatedAt: now,
      };

      try {
        const { ivBase64, ciphertextBase64 } = await encryptVaultPayload(key, stamped);

        const updatedMeta: VaultMetadata = {
          ...metadata,
          ...metadataPatch,
          schemaVersion: CURRENT_SCHEMA_VERSION,
          updatedAt: now,
        };

        const savedUpdatedAt = await saveEncryptedVault(
          {
            id: 'primary',
            schemaVersion: CURRENT_SCHEMA_VERSION,
            ivBase64,
            ciphertextBase64,
            updatedAt: now,
          },
          updatedMeta,
          { expectedVaultUpdatedAt: lastKnownVaultUpdatedAtRef.current ?? undefined }
        );

        lastKnownVaultUpdatedAtRef.current = savedUpdatedAt;
        broadcastTabMessage({
          type: 'vault_updated',
          tabId: tabIdRef.current,
          vaultUpdatedAt: savedUpdatedAt,
        });
        setStorageErrorNotice(null);
        setMetadata({
          ...updatedMeta,
          updatedAt: Math.max(updatedMeta.updatedAt, savedUpdatedAt),
        });
        setVault(stamped);
        return { ok: true };
      } catch (err) {
        const errorMessage = handleStorageWriteError(err);
        return { ok: false, error: errorMessage };
      }
    },
    [
      authMode,
      googleSession,
      metadata,
      cloudSyncPrefs.enabled,
      staleTabWarning,
      lockVaultNow,
      t.multiTabConflictBody,
      t.storageSaveFailedNotice,
      broadcastTabMessage,
      handleStorageWriteError,
    ]
  );

  // Record successful encrypted backup export timestamp
  const handleRecordBackupExport = useCallback(
    async (exportedAt: number) => {
      if (!metadata) return;
      const updatedMeta: VaultMetadata = {
        ...metadata,
        lastBackupAt: exportedAt,
        backupReminderDismissedAt: null,
        updatedAt: Date.now(),
      };
      try {
        await saveVaultMetadata(updatedMeta);
        setMetadata(updatedMeta);
        showToast(t.exportSuccessToast);
      } catch (err) {
        handleStorageWriteError(err);
      }
    },
    [metadata, showToast, t.exportSuccessToast, handleStorageWriteError]
  );

  // Snooze 30-day backup reminder for 7 days
  const handleSnoozeReminder = useCallback(async () => {
    if (!metadata) return;
    const updatedMeta: VaultMetadata = {
      ...metadata,
      backupReminderDismissedAt: Date.now(),
      updatedAt: Date.now(),
    };
    try {
      await saveVaultMetadata(updatedMeta);
      setMetadata(updatedMeta);
      showToast(t.reminderSnoozedToast);
    } catch (err) {
      handleStorageWriteError(err);
    }
  }, [metadata, showToast, t.reminderSnoozedToast, handleStorageWriteError]);

  // Apply decrypted backup restore (Merge or Overwrite) and re-encrypt into IndexedDB atomically
  const handleApplyRestore = useCallback(
    async (
      preview: DecryptedBackupPreview,
      mode: 'merge' | 'overwrite',
      mergePolicy: BackupMergePolicy = 'skip_duplicates'
    ): Promise<{
      ok: boolean;
      added: number;
      updated: number;
      skipped: number;
      addedTotp: number;
      error?: string;
    }> => {
      if (!vault) {
        return {
          ok: false,
          added: 0,
          updated: 0,
          skipped: 0,
          addedTotp: 0,
          error: t.restoreFailedError,
        };
      }

      if (mode === 'merge') {
        const planned = planBackupMerge(vault, preview, mergePolicy);
        const sanitizedCustomCategories = sanitizeCustomCategories(
          planned.nextPayload.customCategories
        );
        const nextPayload: VaultPayload = {
          ...planned.nextPayload,
        };
        if (sanitizedCustomCategories.length > 0) {
          nextPayload.customCategories = sanitizedCustomCategories;
        } else {
          delete nextPayload.customCategories;
        }
        const undoSnapshot = captureBulkUndoRecord('backup_merge', vault, nextPayload);
        const saved = await persistVaultPayload(nextPayload);
        if (!saved.ok) {
          return {
            ok: false,
            added: 0,
            updated: 0,
            skipped: 0,
            addedTotp: 0,
            error: saved.error || t.restoreFailedError,
          };
        }
        setBulkUndoModalOpen(false);
        setBulkUndoRecord(undoSnapshot);
        setBulkUndoClockNow(Date.now());
        showToast(t.restoreSuccessMergeToast(planned.addedEntries, planned.updatedEntries));
        return {
          ok: true,
          added: planned.addedEntries,
          updated: planned.updatedEntries,
          skipped: planned.skippedEntries,
          addedTotp: planned.addedTotp + planned.updatedTotp,
        };
      } else {
        const restoredCustomCategories = sanitizeCustomCategories(preview.payload.customCategories);
        const nextPayload: VaultPayload = {
          ...vault,
          notes: preview.payload.notes,
          totpAccounts: preview.payload.totpAccounts,
        };
        if (restoredCustomCategories.length > 0) {
          nextPayload.customCategories = restoredCustomCategories;
        } else {
          delete nextPayload.customCategories;
        }
        const saved = await persistVaultPayload(nextPayload);
        if (!saved.ok) {
          return {
            ok: false,
            added: 0,
            updated: 0,
            skipped: 0,
            addedTotp: 0,
            error: saved.error || t.restoreFailedError,
          };
        }
        // Intervening full overwrite invalidates any earlier bulk undo journal
        setBulkUndoModalOpen(false);
        setBulkUndoRecord(null);
        showToast(t.restoreSuccessOverwriteToast(preview.payload.notes.length));
        return {
          ok: true,
          added: preview.payload.notes.length,
          updated: 0,
          skipped: 0,
          addedTotp: preview.payload.totpAccounts.length,
        };
      }
    },
    [vault, persistVaultPayload, showToast, t]
  );

  // CRUD for structured encrypted entries
  const handleSaveEntry = useCallback(
    async (draft: EntryDraft) => {
      if (!vault) return;
      if (!hasMeaningfulEntryContent(draft)) return;
      if (!draft.id && !validateEntryInput(draft).valid) return;
      const now = Date.now();
      const cleanedTags = normalizeTags(draft.tags);
      const activeCustomIds = new Set((vault.customCategories ?? []).map((c) => c.id));
      const candidateCustomId = sanitizeCustomCategoryId(draft.customCategoryId);
      const cleanedCustomCategoryId =
        candidateCustomId && activeCustomIds.has(candidateCustomId)
          ? candidateCustomId
          : undefined;

      let nextEntries: VaultEntry[];
      if (draft.id) {
        nextEntries = vault.notes.map((n) => {
          if (n.id !== draft.id) return n;
          const nextPasswordUpdatedAt = resolvePasswordUpdatedAtOnSave(
            n,
            draft.categoryId,
            draft.fields,
            now
          );
          const updated: VaultEntry = {
            ...n,
            categoryId: draft.categoryId,
            title: draft.title,
            content: draft.content,
            isFavorite: draft.isFavorite,
            fields: draft.fields,
            updatedAt: now,
            revision: (n.revision ?? 1) + 1,
          };
          if (nextPasswordUpdatedAt !== undefined) {
            updated.passwordUpdatedAt = nextPasswordUpdatedAt;
          } else {
            delete updated.passwordUpdatedAt;
          }
          if (cleanedCustomCategoryId) {
            updated.customCategoryId = cleanedCustomCategoryId;
          } else {
            delete updated.customCategoryId;
          }
          if (cleanedTags.length > 0) {
            updated.tags = cleanedTags;
          } else {
            delete updated.tags;
          }
          return updated;
        });
      } else {
        const nextPasswordUpdatedAt = resolvePasswordUpdatedAtOnSave(
          null,
          draft.categoryId,
          draft.fields,
          now
        );
        const created: VaultEntry = {
          id: crypto.randomUUID(),
          categoryId: draft.categoryId,
          title: draft.title,
          content: draft.content,
          createdAt: now,
          updatedAt: now,
          ...(nextPasswordUpdatedAt !== undefined
            ? { passwordUpdatedAt: nextPasswordUpdatedAt }
            : {}),
          isFavorite: draft.isFavorite,
          revision: 1,
          fields: draft.fields,
          ...(cleanedCustomCategoryId ? { customCategoryId: cleanedCustomCategoryId } : {}),
          ...(cleanedTags.length > 0 ? { tags: cleanedTags } : {}),
        };
        nextEntries = [created, ...vault.notes];
      }

      const saved = await persistVaultPayload({
        ...vault,
        notes: nextEntries,
      });
      if (!saved.ok) {
        throw new Error(saved.error);
      }
    },
    [vault, persistVaultPayload]
  );

  // CRUD for custom categories (optional Schema v5 field, validated local icon/color)
  const handleSaveCustomCategory = useCallback(
    async (draft: CustomCategoryDraft) => {
      if (!vault) return;
      const now = Date.now();
      const cleanedName = sanitizeCustomCategoryName(draft.name);
      if (!cleanedName) return;
      const cleanedDesc = sanitizeCustomCategoryDescription(draft.description);
      const cleanedIcon = sanitizeCustomCategoryIconId(draft.iconId);
      const cleanedColor = sanitizeCustomCategoryColorId(draft.colorId);
      const existingList = sanitizeCustomCategories(vault.customCategories);

      let nextList: CustomCategory[];
      const isEdit = Boolean(draft.id && existingList.some((c) => c.id === draft.id));
      if (isEdit) {
        nextList = existingList.map((c) =>
          c.id === draft.id
            ? {
                ...c,
                name: cleanedName,
                ...(cleanedDesc ? { description: cleanedDesc } : { description: undefined }),
                iconId: cleanedIcon,
                colorId: cleanedColor,
                updatedAt: now,
                revision: (c.revision ?? 1) + 1,
              }
            : c
        );
      } else {
        const created: CustomCategory = {
          id: createCustomCategoryId(),
          name: cleanedName,
          ...(cleanedDesc ? { description: cleanedDesc } : {}),
          iconId: cleanedIcon,
          colorId: cleanedColor,
          createdAt: now,
          updatedAt: now,
          revision: 1,
        };
        nextList = [...existingList, created];
      }

      const sanitizedNext = sanitizeCustomCategories(nextList);
      const nextPayload: VaultPayload = {
        ...vault,
        customCategories: sanitizedNext,
      };
      const saved = await persistVaultPayload(nextPayload);
      if (!saved.ok) {
        throw new Error(saved.error);
      }
      showToast(isEdit ? t.customCategoryUpdatedToast : t.customCategoryCreatedToast);
    },
    [
      vault,
      persistVaultPayload,
      showToast,
      t.customCategoryCreatedToast,
      t.customCategoryUpdatedToast,
    ]
  );

  const handleDeleteCustomCategory = useCallback(
    async (id: string) => {
      if (!vault) return;
      const now = Date.now();
      const existingList = sanitizeCustomCategories(vault.customCategories);
      const nextList = existingList.filter((c) => c.id !== id);
      const nextNotes = vault.notes.map((n) => {
        if (n.customCategoryId !== id) return n;
        const nextEntry: VaultEntry = {
          ...n,
          updatedAt: now,
          revision: (n.revision ?? 1) + 1,
        };
        delete nextEntry.customCategoryId;
        return nextEntry;
      });
      const nextPayload: VaultPayload = {
        ...vault,
        notes: nextNotes,
      };
      if (nextList.length > 0) {
        nextPayload.customCategories = nextList;
      } else {
        delete nextPayload.customCategories;
      }
      const saved = await persistVaultPayload(nextPayload);
      if (!saved.ok) {
        throw new Error(saved.error);
      }
      if (selectedCategory === id) {
        setSelectedCategory('all');
      }
      showToast(t.customCategoryDeletedToast);
    },
    [vault, persistVaultPayload, selectedCategory, showToast, t.customCategoryDeletedToast]
  );

  const handleToggleFavorite = useCallback(
    async (entry: VaultEntry) => {
      if (!vault) return;
      const now = Date.now();
      const nextEntries = vault.notes.map((n) =>
        n.id === entry.id
          ? {
              ...n,
              isFavorite: !n.isFavorite,
              updatedAt: now,
              revision: (n.revision ?? 1) + 1,
            }
          : n
      );
      await persistVaultPayload({
        ...vault,
        notes: nextEntries,
      });
    },
    [vault, persistVaultPayload]
  );

  const handleDeleteEntry = useCallback(
    async (id: string) => {
      if (!vault) return;
      const nextPayload = moveEntryToTrash(vault, id);
      const saved = await persistVaultPayload(nextPayload);
      if (!saved.ok) {
        throw new Error(saved.error);
      }
      showToast(t.trashMovedToast);
    },
    [vault, persistVaultPayload, showToast, t.trashMovedToast]
  );

  const handleDuplicateEntry = useCallback(
    async (entry: VaultEntry) => {
      if (!vault) return;
      const now = Date.now();
      const dupDraft = buildDuplicatedEntryDraft(
        entry,
        t.entryDuplicateSuffix,
        t.untitledNote
      );
      const duplicated: VaultEntry = {
        id: crypto.randomUUID(),
        categoryId: dupDraft.categoryId,
        title: dupDraft.title,
        content: dupDraft.content,
        createdAt: now,
        updatedAt: now,
        ...(dupDraft.passwordUpdatedAt !== undefined
          ? { passwordUpdatedAt: dupDraft.passwordUpdatedAt }
          : {}),
        isFavorite: false,
        revision: 1,
        fields: dupDraft.fields,
        ...(dupDraft.customCategoryId ? { customCategoryId: dupDraft.customCategoryId } : {}),
        ...(dupDraft.tags && dupDraft.tags.length > 0 ? { tags: dupDraft.tags } : {}),
      };
      const saved = await persistVaultPayload({
        ...vault,
        notes: [duplicated, ...vault.notes],
      });
      if (!saved.ok) {
        throw new Error(saved.error);
      }
      setDraftCategory(duplicated.categoryId);
      setDraftCustomCategoryId(duplicated.customCategoryId ?? null);
      setEditingEntry(duplicated);
      showToast(t.entryDuplicatedToast);
    },
    [
      vault,
      persistVaultPayload,
      showToast,
      t.entryDuplicateSuffix,
      t.untitledNote,
      t.entryDuplicatedToast,
    ]
  );

  // Step 4: TOTP Authenticator CRUD & Copy
  const handleCopyTotpCode = useCallback(
    async (code: string) => {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(code);
        } else {
          const textarea = document.createElement('textarea');
          textarea.value = code;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
        }
        scheduleClipboardClear(code);
        showToast(
          clipboardClearSeconds > 0
            ? `${t.totpCopiedToast} (${clipboardClearSeconds}s)`
            : t.totpCopiedToast
        );
      } catch {
        showToast(t.copyFailedToast, 'error');
      }
    },
    [clipboardClearSeconds, scheduleClipboardClear, showToast, t.totpCopiedToast, t.copyFailedToast]
  );

  const handleSaveTotp = useCallback(
    async (draft: TotpDraft) => {
      if (!vault) return;
      const now = Date.now();
      const cleanedLinkedEntryId = draft.linkedEntryId?.trim() || undefined;
      const cleanedTags = normalizeTags(draft.tags);
      let nextAccounts: TotpAccount[];
      if (draft.id) {
        nextAccounts = vault.totpAccounts.map((acc) => {
          if (acc.id !== draft.id) return acc;
          const updated: TotpAccount = {
            ...acc,
            issuer: draft.issuer,
            accountLabel: draft.accountLabel,
            secretBase32: draft.secretBase32,
            algorithm: draft.algorithm,
            digits: draft.digits,
            period: draft.period,
            linkedEntryId: cleanedLinkedEntryId,
            updatedAt: now,
            revision: (acc.revision ?? 1) + 1,
          };
          if (cleanedTags.length > 0) {
            updated.tags = cleanedTags;
          } else {
            delete updated.tags;
          }
          return updated;
        });
      } else {
        const created: TotpAccount = {
          id: crypto.randomUUID(),
          issuer: draft.issuer,
          accountLabel: draft.accountLabel,
          secretBase32: draft.secretBase32,
          algorithm: draft.algorithm,
          digits: draft.digits,
          period: draft.period,
          ...(cleanedLinkedEntryId ? { linkedEntryId: cleanedLinkedEntryId } : {}),
          ...(cleanedTags.length > 0 ? { tags: cleanedTags } : {}),
          createdAt: now,
          updatedAt: now,
          revision: 1,
        };
        nextAccounts = [created, ...vault.totpAccounts];
      }
      const saved = await persistVaultPayload({
        ...vault,
        totpAccounts: nextAccounts,
      });
      if (!saved.ok) {
        throw new Error(saved.error);
      }
    },
    [vault, persistVaultPayload]
  );

  const handleLinkTotpToEntry = useCallback(
    async (totpId: string, entryId: string | undefined) => {
      if (!vault) return;
      const now = Date.now();
      const cleanedEntryId = entryId?.trim() || undefined;
      const nextAccounts = vault.totpAccounts.map((acc) =>
        acc.id === totpId
          ? {
              ...acc,
              linkedEntryId: cleanedEntryId,
              updatedAt: now,
              revision: (acc.revision ?? 1) + 1,
            }
          : acc
      );
      const saved = await persistVaultPayload({
        ...vault,
        totpAccounts: nextAccounts,
      });
      if (!saved.ok) {
        throw new Error(saved.error);
      }
      showToast(cleanedEntryId ? t.totpLinkedToast : t.totpUnlinkedToast);
    },
    [vault, persistVaultPayload, showToast, t.totpLinkedToast, t.totpUnlinkedToast]
  );

  const handleDeleteTotp = useCallback(
    async (id: string) => {
      if (!vault) return;
      const nextPayload = moveTotpToTrash(vault, id);
      const saved = await persistVaultPayload(nextPayload);
      if (!saved.ok) {
        throw new Error(saved.error);
      }
      showToast(t.trashMovedToast);
    },
    [vault, persistVaultPayload, showToast, t.trashMovedToast]
  );

  // Step 5: Trash Restore, Permanent Delete & Empty Trash
  const handleRestoreTrashItem = useCallback(
    async (trashId: string) => {
      if (!vault) return;
      const { nextPayload, restoredType } = restoreTrashItem(vault, trashId);
      if (!restoredType) return;
      const saved = await persistVaultPayload(nextPayload);
      if (saved.ok) {
        showToast(t.trashRestoredToast);
      }
    },
    [vault, persistVaultPayload, showToast, t.trashRestoredToast]
  );

  const handlePermanentDeleteTrashItem = useCallback(
    async (trashId: string) => {
      if (!vault) return;
      const nextPayload = permanentlyDeleteTrashItem(vault, trashId);
      const saved = await persistVaultPayload(nextPayload);
      if (saved.ok) {
        showToast(t.trashPermanentDeletedToast);
      }
    },
    [vault, persistVaultPayload, showToast, t.trashPermanentDeletedToast]
  );

  const handleEmptyTrash = useCallback(async () => {
    if (!vault) return;
    const nextPayload = emptyTrash(vault);
    const saved = await persistVaultPayload(nextPayload);
    if (saved.ok) {
      showToast(t.trashEmptiedToast);
    }
  }, [vault, persistVaultPayload, showToast, t.trashEmptiedToast]);

  // Step 5 / Batch 8 / Item 6: Client-Side CSV Import Commit (single atomic encrypted save + undo capture)
  const handleImportCsvEntries = useCallback(
    async (
      entries: VaultEntry[]
    ): Promise<{ ok: boolean; added: number; error?: string }> => {
      if (!vault || entries.length === 0) {
        return { ok: false, added: 0, error: t.csvImportFailedError };
      }
      const nextPayload: VaultPayload = {
        ...vault,
        notes: [...entries, ...vault.notes],
      };
      const undoSnapshot = captureBulkUndoRecord('csv_import', vault, nextPayload);
      const saved = await persistVaultPayload(nextPayload);
      if (!saved.ok) {
        return { ok: false, added: 0, error: saved.error || t.csvImportFailedError };
      }
      setBulkUndoModalOpen(false);
      setBulkUndoRecord(undoSnapshot);
      setBulkUndoClockNow(Date.now());
      showToast(t.csvImportedToast(entries.length));
      return { ok: true, added: entries.length };
    },
    [vault, persistVaultPayload, showToast, t]
  );

  // AI Import Commit (available in both Offline and Google modes; saves atomically into the
  // active mode's isolated encrypted AES-256-GCM vault via persistVaultPayload + bulk undo)
  const handleImportAiEntries = useCallback(
    async (
      entries: VaultEntry[]
    ): Promise<{ ok: boolean; added: number; error?: string }> => {
      if (!authVisibility.showAiImport || !vault || entries.length === 0) {
        return { ok: false, added: 0, error: t.aiImportFailedError };
      }
      const nextPayload: VaultPayload = {
        ...vault,
        notes: [...entries, ...vault.notes],
      };
      const undoSnapshot = captureBulkUndoRecord('ai_import', vault, nextPayload);
      const saved = await persistVaultPayload(nextPayload);
      if (!saved.ok) {
        return { ok: false, added: 0, error: saved.error || t.aiImportFailedError };
      }
      setBulkUndoModalOpen(false);
      setBulkUndoRecord(undoSnapshot);
      setBulkUndoClockNow(Date.now());
      showToast(t.aiImportImportedToast(entries.length));
      return { ok: true, added: entries.length };
    },
    [authVisibility.showAiImport, vault, persistVaultPayload, showToast, t]
  );

  // Load non-secret per-user Cloud Sync preferences whenever Google UID changes
  useEffect(() => {
    if (cloudSyncDebounceTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(cloudSyncDebounceTimerRef.current);
      cloudSyncDebounceTimerRef.current = null;
    }
    cloudSyncSessionRef.current = null;
    setCloudSyncSessionUnlocked(false);
    setCloudSyncRemoteExists(null);
    setCloudSyncError(null);
    setCloudSyncNotice(null);
    setCloudSyncConflict(null);
    if (authMode === 'google' && googleSession?.uid) {
      setCloudSyncPrefs(loadCloudSyncLocalPrefs(googleSession.uid));
    } else {
      setCloudSyncPrefs(DEFAULT_CLOUD_SYNC_LOCAL_PREFS);
    }
  }, [authMode, googleSession?.uid]);

  const updateCloudSyncPrefsForActiveUser = useCallback(
    (updater: (prev: CloudSyncLocalPrefs) => CloudSyncLocalPrefs) => {
      setCloudSyncPrefs((prev) => {
        const next = updater(prev);
        if (googleSession?.uid) {
          saveCloudSyncLocalPrefs(googleSession.uid, next);
        }
        return next;
      });
    },
    [googleSession?.uid]
  );

  const runCloudSyncPush = useCallback(
    async (
      targetVault: VaultPayload,
      opts?: { manual?: boolean }
    ): Promise<void> => {
      if (authMode !== 'google' || !googleSession?.uid) return;
      const session = cloudSyncSessionRef.current;
      if (!cloudSyncPrefs.enabled || !session) return;

      if (!isOnline) {
        updateCloudSyncPrefsForActiveUser((prev) => ({ ...prev, pendingOfflineSync: true }));
        if (opts?.manual) setCloudSyncError('offline');
        return;
      }

      const now = Date.now();
      if (opts?.manual) {
        if (now - cloudSyncLastManualSyncAtRef.current < CLOUD_SYNC_MANUAL_THROTTLE_MS) {
          setCloudSyncError('throttled');
          return;
        }
        cloudSyncLastManualSyncAtRef.current = now;
      } else if (now - cloudSyncLastAutoWriteAtRef.current < CLOUD_SYNC_MIN_AUTO_WRITE_INTERVAL_MS) {
        return;
      }

      const expectedRevision = cloudSyncPrefs.lastSyncedRevision;
      if (expectedRevision === null) {
        setCloudSyncError('remote_not_found');
        return;
      }

      setCloudSyncBusy(true);
      setCloudSyncError(null);
      try {
        const res = await syncLocalVaultToCloud({
          uid: googleSession.uid,
          vault: targetVault,
          session,
          expectedRevision,
          lastSyncedHash: cloudSyncPrefs.lastSyncedHash,
          store: cloudSyncStoreRef.current,
        });

        if (!res.ok) {
          if (res.code === 'revision_conflict') {
            setCloudSyncConflict(res.conflict);
            setCloudSyncError('revision_conflict');
            return;
          }
          if (res.code === 'offline') {
            updateCloudSyncPrefsForActiveUser((prev) => ({ ...prev, pendingOfflineSync: true }));
          }
          setCloudSyncError(res.code);
          return;
        }

        if (!res.skippedNoOp) {
          cloudSyncLastAutoWriteAtRef.current = Date.now();
        }
        setCloudSyncConflict(null);
        updateCloudSyncPrefsForActiveUser((prev) => ({
          ...prev,
          enabled: true,
          lastSyncedRevision: res.revision,
          lastSyncedAt: Date.now(),
          lastSyncedHash: res.contentHash,
          lastPayloadBytes: res.payloadSizeBytes,
          pendingOfflineSync: false,
        }));
        if (opts?.manual) {
          setCloudSyncNotice(
            language === 'bn'
              ? res.skippedNoOp
                ? 'ক্লাউড কপি ইতিমধ্যেই আপ-টু-ডেট আছে।'
                : `এনক্রিপ্টেড ক্লাউড কপি আপডেট হয়েছে (Rev ${res.revision})।`
              : res.skippedNoOp
                ? 'Cloud copy is already up to date (no extra write used).'
                : `Encrypted cloud copy synced (Rev ${res.revision}).`
          );
        }
      } finally {
        setCloudSyncBusy(false);
      }
    },
    [
      authMode,
      googleSession?.uid,
      cloudSyncPrefs.enabled,
      cloudSyncPrefs.lastSyncedRevision,
      cloudSyncPrefs.lastSyncedHash,
      isOnline,
      updateCloudSyncPrefsForActiveUser,
      language,
    ]
  );

  const scheduleCloudSyncAfterLocalSaveRef = useRef<(nextVault: VaultPayload) => void>(() => {});

  useEffect(() => {
    scheduleCloudSyncAfterLocalSaveRef.current = (nextVault: VaultPayload) => {
      if (authMode !== 'google' || !googleSession?.uid || !cloudSyncPrefs.enabled) return;
      if (!isOnline) {
        updateCloudSyncPrefsForActiveUser((prev) => ({ ...prev, pendingOfflineSync: true }));
        return;
      }
      if (!cloudSyncSessionRef.current) {
        updateCloudSyncPrefsForActiveUser((prev) => ({ ...prev, pendingOfflineSync: true }));
        return;
      }
      if (typeof window === 'undefined') return;
      if (cloudSyncDebounceTimerRef.current !== null) {
        window.clearTimeout(cloudSyncDebounceTimerRef.current);
      }
      cloudSyncDebounceTimerRef.current = window.setTimeout(() => {
        cloudSyncDebounceTimerRef.current = null;
        void runCloudSyncPush(nextVault, { manual: false });
      }, CLOUD_SYNC_DEBOUNCE_MS);
    };
  }, [
    authMode,
    googleSession?.uid,
    cloudSyncPrefs.enabled,
    isOnline,
    updateCloudSyncPrefsForActiveUser,
    runCloudSyncPush,
  ]);

  // Retry once automatically when returning online with a queued offline edit and unlocked session
  useEffect(() => {
    if (
      isOnline &&
      authMode === 'google' &&
      googleSession?.uid &&
      cloudSyncPrefs.enabled &&
      cloudSyncPrefs.pendingOfflineSync &&
      cloudSyncSessionUnlocked &&
      vault
    ) {
      void runCloudSyncPush(vault, { manual: false });
    }
  }, [
    isOnline,
    authMode,
    googleSession?.uid,
    cloudSyncPrefs.enabled,
    cloudSyncPrefs.pendingOfflineSync,
    cloudSyncSessionUnlocked,
    vault,
    runCloudSyncPush,
  ]);

  const handleCloudSyncCheckRemote = useCallback(async () => {
    if (authMode !== 'google' || !googleSession?.uid) {
      setCloudSyncError('not_signed_in');
      return;
    }
    setCloudSyncBusy(true);
    setCloudSyncError(null);
    setCloudSyncNotice(null);
    try {
      const read = await cloudSyncStoreRef.current.getEnvelope(googleSession.uid);
      if (!read.ok) {
        setCloudSyncError(read.code);
        return;
      }
      setCloudSyncRemoteExists(read.exists);
    } finally {
      setCloudSyncBusy(false);
    }
  }, [authMode, googleSession?.uid]);

  const handleCloudSyncSetup = useCallback(
    async (params: {
      syncPassphrase: string;
      recoveryKey: string;
    }): Promise<{ ok: boolean; code?: CloudSyncErrorCode }> => {
      if (authMode !== 'google' || !googleSession?.uid || !vault) {
        setCloudSyncError('not_signed_in');
        return { ok: false, code: 'not_signed_in' };
      }
      setCloudSyncBusy(true);
      setCloudSyncError(null);
      setCloudSyncNotice(null);
      try {
        const res = await setupInitialCloudSync({
          uid: googleSession.uid,
          vault,
          syncPassphrase: params.syncPassphrase,
          recoveryKey: params.recoveryKey,
          store: cloudSyncStoreRef.current,
        });
        if (!res.ok) {
          if (res.code === 'remote_already_exists') {
            setCloudSyncRemoteExists(true);
          }
          setCloudSyncError(res.code);
          return { ok: false, code: res.code };
        }
        cloudSyncSessionRef.current = res.session;
        setCloudSyncSessionUnlocked(true);
        setCloudSyncRemoteExists(true);
        setCloudSyncConflict(null);
        cloudSyncLastAutoWriteAtRef.current = Date.now();
        updateCloudSyncPrefsForActiveUser(() => ({
          enabled: true,
          lastSyncedRevision: res.envelope.revision,
          lastSyncedAt: Date.now(),
          lastSyncedHash: res.contentHash,
          lastPayloadBytes: res.envelope.payloadSizeBytes,
          pendingOfflineSync: false,
        }));
        setCloudSyncNotice(
          language === 'bn'
            ? 'এনক্রিপ্টেড ক্লাউড সিঙ্ক চালু হয়েছে এবং প্রথম এনক্রিপ্টেড ব্লব সংরক্ষিত হয়েছে।'
            : 'Encrypted Cloud Sync is now enabled and your initial encrypted blob has been uploaded.'
        );
        return { ok: true };
      } finally {
        setCloudSyncBusy(false);
      }
    },
    [authMode, googleSession?.uid, vault, updateCloudSyncPrefsForActiveUser, language]
  );

  const handleCloudSyncUnlockOrRestore = useCallback(
    async (params: {
      secret: string;
      method: CloudSyncUnlockMethod;
    }): Promise<{ ok: boolean; code?: CloudSyncErrorCode }> => {
      if (authMode !== 'google' || !googleSession?.uid || !vault || !metadata) {
        setCloudSyncError('not_signed_in');
        return { ok: false, code: 'not_signed_in' };
      }
      setCloudSyncBusy(true);
      setCloudSyncError(null);
      setCloudSyncNotice(null);
      try {
        const res = await unlockAndInspectCloudSync({
          uid: googleSession.uid,
          localVault: vault,
          secret: params.secret,
          method: params.method,
          store: cloudSyncStoreRef.current,
        });
        if (!res.ok) {
          if (res.code === 'remote_not_found') {
            setCloudSyncRemoteExists(false);
          }
          setCloudSyncError(res.code);
          return { ok: false, code: res.code };
        }
        cloudSyncSessionRef.current = res.session;
        setCloudSyncSessionUnlocked(true);
        setCloudSyncRemoteExists(true);

        if (res.status === 'conflict' && res.conflict) {
          setCloudSyncConflict(res.conflict);
          updateCloudSyncPrefsForActiveUser((prev) => ({
            ...prev,
            enabled: true,
            lastSyncedRevision: res.remoteEnvelope.revision,
            lastPayloadBytes: res.remoteEnvelope.payloadSizeBytes,
          }));
          return { ok: true };
        }

        if (res.status === 'restored_remote') {
          const { updatedAt } = await saveEncryptedGoogleVault(
            googleSession.uid,
            res.remoteVault,
            metadata.createdAt
          );
          setMetadata({ ...metadata, updatedAt });
          setVault(res.remoteVault);
        }

        setCloudSyncConflict(null);
        updateCloudSyncPrefsForActiveUser(() => ({
          enabled: true,
          lastSyncedRevision: res.remoteEnvelope.revision,
          lastSyncedAt: Date.now(),
          lastSyncedHash: res.contentHash,
          lastPayloadBytes: res.remoteEnvelope.payloadSizeBytes,
          pendingOfflineSync: false,
        }));
        setCloudSyncNotice(
          res.status === 'restored_remote'
            ? language === 'bn'
              ? 'ক্লাউড থেকে আপনার এনক্রিপ্টেড ভল্ট সফলভাবে পুনরুদ্ধার হয়েছে।'
              : 'Your encrypted vault was restored from your Google cloud copy.'
            : language === 'bn'
              ? 'এই সেশনের জন্য ক্লাউড সিঙ্ক আনলক হয়েছে।'
              : 'Cloud Sync unlocked for this session.'
        );
        return { ok: true };
      } finally {
        setCloudSyncBusy(false);
      }
    },
    [authMode, googleSession?.uid, vault, metadata, updateCloudSyncPrefsForActiveUser, language]
  );

  const handleCloudSyncResolveConflict = useCallback(
    async (strategy: CloudSyncConflictStrategy) => {
      if (
        authMode !== 'google' ||
        !googleSession?.uid ||
        !metadata ||
        !cloudSyncConflict ||
        !cloudSyncSessionRef.current
      ) {
        return;
      }
      setCloudSyncBusy(true);
      setCloudSyncError(null);
      setCloudSyncNotice(null);
      try {
        const res = await resolveCloudSyncConflict({
          uid: googleSession.uid,
          conflict: cloudSyncConflict,
          strategy,
          session: cloudSyncSessionRef.current,
          store: cloudSyncStoreRef.current,
        });
        if (!res.ok) {
          if (res.code === 'revision_conflict') {
            setCloudSyncConflict(res.conflict);
          }
          setCloudSyncError(res.code);
          return;
        }
        const { updatedAt } = await saveEncryptedGoogleVault(
          googleSession.uid,
          res.resolvedVault,
          metadata.createdAt
        );
        setMetadata({ ...metadata, updatedAt });
        setVault(res.resolvedVault);
        setCloudSyncConflict(null);
        cloudSyncLastAutoWriteAtRef.current = Date.now();
        updateCloudSyncPrefsForActiveUser(() => ({
          enabled: true,
          lastSyncedRevision: res.revision,
          lastSyncedAt: Date.now(),
          lastSyncedHash: res.contentHash,
          lastPayloadBytes: res.payloadSizeBytes,
          pendingOfflineSync: false,
        }));
        setCloudSyncNotice(
          language === 'bn'
            ? `সিঙ্ক সংঘাত সমাধান হয়েছে (Rev ${res.revision})।`
            : `Sync conflict resolved safely (Rev ${res.revision}).`
        );
      } finally {
        setCloudSyncBusy(false);
      }
    },
    [
      authMode,
      googleSession?.uid,
      metadata,
      cloudSyncConflict,
      updateCloudSyncPrefsForActiveUser,
      language,
    ]
  );

  const handleCloudSyncDisable = useCallback(() => {
    if (cloudSyncDebounceTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(cloudSyncDebounceTimerRef.current);
      cloudSyncDebounceTimerRef.current = null;
    }
    cloudSyncSessionRef.current = null;
    setCloudSyncSessionUnlocked(false);
    setCloudSyncConflict(null);
    setCloudSyncError(null);
    updateCloudSyncPrefsForActiveUser((prev) => ({
      ...prev,
      enabled: false,
      pendingOfflineSync: false,
    }));
    setCloudSyncNotice(
      language === 'bn'
        ? 'ক্লাউড সিঙ্ক বন্ধ করা হয়েছে। আপনার লোকাল ভল্ট এবং ক্লাউড কপি অক্ষত আছে।'
        : 'Cloud Sync turned OFF. Your local vault and existing cloud copy were not deleted.'
    );
  }, [updateCloudSyncPrefsForActiveUser, language]);

  const handleCloudSyncLockSession = useCallback(() => {
    if (cloudSyncDebounceTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(cloudSyncDebounceTimerRef.current);
      cloudSyncDebounceTimerRef.current = null;
    }
    cloudSyncSessionRef.current = null;
    setCloudSyncSessionUnlocked(false);
    setCloudSyncNotice(
      language === 'bn'
        ? 'এই সেশনের ক্লাউড সিঙ্ক কী লক করা হয়েছে।'
        : 'Cloud Sync key locked for this session.'
    );
  }, [language]);

  const handleCloudSyncChangePassphrase = useCallback(
    async (params: {
      currentSecret: string;
      currentMethod: CloudSyncUnlockMethod;
      newPassphrase: string;
    }): Promise<{ ok: boolean; code?: CloudSyncErrorCode }> => {
      if (authMode !== 'google' || !googleSession?.uid) {
        return { ok: false, code: 'not_signed_in' };
      }
      setCloudSyncBusy(true);
      setCloudSyncError(null);
      setCloudSyncNotice(null);
      try {
        const res = await changeCloudSyncPassphraseRemote({
          uid: googleSession.uid,
          currentSecret: params.currentSecret,
          currentMethod: params.currentMethod,
          newPassphrase: params.newPassphrase,
          store: cloudSyncStoreRef.current,
        });
        if (!res.ok) {
          setCloudSyncError(res.code);
          return { ok: false, code: res.code };
        }
        cloudSyncSessionRef.current = res.session;
        setCloudSyncSessionUnlocked(true);
        updateCloudSyncPrefsForActiveUser((prev) => ({
          ...prev,
          lastSyncedRevision: res.envelope.revision,
          lastSyncedAt: Date.now(),
        }));
        setCloudSyncNotice(
          language === 'bn'
            ? 'সিঙ্ক পাসফ্রেজ আপডেট হয়েছে (ভল্ট পুনরায় এনক্রিপ্ট না করেই রি-র‍্যাপ সম্পন্ন)।'
            : 'Sync Passphrase updated via key re-wrap.'
        );
        return { ok: true };
      } finally {
        setCloudSyncBusy(false);
      }
    },
    [authMode, googleSession?.uid, updateCloudSyncPrefsForActiveUser, language]
  );

  const handleCloudSyncRotateRecoveryKey = useCallback(
    async (params: {
      currentSecret: string;
      currentMethod: CloudSyncUnlockMethod;
      newRecoveryKey: string;
    }): Promise<{ ok: boolean; code?: CloudSyncErrorCode }> => {
      if (authMode !== 'google' || !googleSession?.uid) {
        return { ok: false, code: 'not_signed_in' };
      }
      setCloudSyncBusy(true);
      setCloudSyncError(null);
      setCloudSyncNotice(null);
      try {
        const res = await rotateCloudSyncRecoveryKeyRemote({
          uid: googleSession.uid,
          currentSecret: params.currentSecret,
          currentMethod: params.currentMethod,
          newRecoveryKey: params.newRecoveryKey,
          store: cloudSyncStoreRef.current,
        });
        if (!res.ok) {
          setCloudSyncError(res.code);
          return { ok: false, code: res.code };
        }
        cloudSyncSessionRef.current = res.session;
        setCloudSyncSessionUnlocked(true);
        updateCloudSyncPrefsForActiveUser((prev) => ({
          ...prev,
          lastSyncedRevision: res.envelope.revision,
          lastSyncedAt: Date.now(),
        }));
        setCloudSyncNotice(
          language === 'bn'
            ? 'নতুন ২৪-অক্ষরের রিকভারি কী সংরক্ষিত হয়েছে এবং আগের কী অকার্যকর হয়েছে।'
            : '24-character Recovery Key rotated; the previous key is now invalidated.'
        );
        return { ok: true };
      } finally {
        setCloudSyncBusy(false);
      }
    },
    [authMode, googleSession?.uid, updateCloudSyncPrefsForActiveUser, language]
  );

  const handleCloudSyncDeleteCopy = useCallback(async (): Promise<{
    ok: boolean;
    code?: CloudSyncErrorCode;
  }> => {
    if (authMode !== 'google' || !googleSession?.uid) {
      return { ok: false, code: 'not_signed_in' };
    }
    setCloudSyncBusy(true);
    setCloudSyncError(null);
    setCloudSyncNotice(null);
    try {
      const res = await cloudSyncStoreRef.current.deleteEnvelope(googleSession.uid);
      if (!res.ok) {
        setCloudSyncError(res.code);
        return { ok: false, code: res.code };
      }
      if (cloudSyncDebounceTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(cloudSyncDebounceTimerRef.current);
        cloudSyncDebounceTimerRef.current = null;
      }
      cloudSyncSessionRef.current = null;
      setCloudSyncSessionUnlocked(false);
      setCloudSyncRemoteExists(false);
      setCloudSyncConflict(null);
      updateCloudSyncPrefsForActiveUser(() => ({ ...DEFAULT_CLOUD_SYNC_LOCAL_PREFS }));
      setCloudSyncNotice(
        language === 'bn'
          ? 'Firestore থেকে এনক্রিপ্টেড ক্লাউড কপি মুছে ফেলা হয়েছে। আপনার লোকাল ভল্ট অক্ষত আছে।'
          : 'Encrypted cloud copy deleted from Firestore. Your local vault remains intact.'
      );
      return { ok: true };
    } finally {
      setCloudSyncBusy(false);
    }
  }, [authMode, googleSession?.uid, updateCloudSyncPrefsForActiveUser, language]);

  const settingsCloudSyncController: SettingsCloudSyncController = useMemo(
    () => ({
      prefs: cloudSyncPrefs,
      isSessionUnlocked: cloudSyncSessionUnlocked,
      remoteExists: cloudSyncRemoteExists,
      busy: cloudSyncBusy,
      errorCode: cloudSyncError,
      statusNotice: cloudSyncNotice,
      conflictState: cloudSyncConflict,
      onCheckRemote: handleCloudSyncCheckRemote,
      onSetupSync: handleCloudSyncSetup,
      onUnlockOrRestore: handleCloudSyncUnlockOrRestore,
      onSyncNow: async () => {
        if (vault) await runCloudSyncPush(vault, { manual: true });
      },
      onDisableSync: handleCloudSyncDisable,
      onLockSession: handleCloudSyncLockSession,
      onResolveConflict: handleCloudSyncResolveConflict,
      onChangePassphrase: handleCloudSyncChangePassphrase,
      onRotateRecoveryKey: handleCloudSyncRotateRecoveryKey,
      onDeleteCloudCopy: handleCloudSyncDeleteCopy,
      onClearFeedback: () => {
        setCloudSyncError(null);
        setCloudSyncNotice(null);
      },
    }),
    [
      cloudSyncPrefs,
      cloudSyncSessionUnlocked,
      cloudSyncRemoteExists,
      cloudSyncBusy,
      cloudSyncError,
      cloudSyncNotice,
      cloudSyncConflict,
      handleCloudSyncCheckRemote,
      handleCloudSyncSetup,
      handleCloudSyncUnlockOrRestore,
      vault,
      runCloudSyncPush,
      handleCloudSyncDisable,
      handleCloudSyncLockSession,
      handleCloudSyncResolveConflict,
      handleCloudSyncChangePassphrase,
      handleCloudSyncRotateRecoveryKey,
      handleCloudSyncDeleteCopy,
    ]
  );

  // Strict Offline-vs-Google isolation: signing out / switching back signs out Firebase Auth,
  // clears only in-memory Google session state (including Cloud Sync DEK), and reloads existing
  // local offline metadata without ever modifying, merging, or deleting the offline vault.
  const handleSignOutGoogleToOffline = useCallback(async () => {
    if (cloudSyncDebounceTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(cloudSyncDebounceTimerRef.current);
      cloudSyncDebounceTimerRef.current = null;
    }
    cloudSyncSessionRef.current = null;
    setCloudSyncSessionUnlocked(false);
    setCloudSyncRemoteExists(null);
    setCloudSyncConflict(null);
    setCloudSyncError(null);
    setCloudSyncNotice(null);
    try {
      await signOutGoogleAccount();
    } catch {
      // Proceed cleanly to local offline mode even if network sign-out fails
    }
    activeGoogleUidRef.current = null;
    setGoogleBusy(false);
    setGoogleSession(null);
    setGoogleError(null);
    setAuthMode('offline');
    setVault(null);
    setActiveSection('notes');
    setSettingsCategory(null);
    setSettingsHasPendingAnchor(false);
    try {
      const [meta, enc] = await Promise.all([getVaultMetadata(), getEncryptedVault()]);
      if (meta && enc) {
        setMetadata(meta);
        setLanguage(meta.preferences.language);
        setScreen('locked');
      } else {
        setMetadata(null);
        setScreen('setup');
      }
    } catch {
      setScreen('setup');
    }
    showToast(t.googleSignOutToast);
  }, [showToast, t.googleSignOutToast]);

  // Item 6: Atomic bounded undo for most recent CSV import or backup merge
  const handleConfirmBulkUndo = useCallback(
    async (allowOverwriteLaterEdits: boolean): Promise<{ ok: boolean; error?: string }> => {
      if (!vault || !bulkUndoRecord) {
        setBulkUndoModalOpen(false);
        return { ok: false, error: t.bulkUndoExpiredNotice };
      }
      if (undoInFlightRef.current) {
        return { ok: false, error: t.bulkUndoFailedError };
      }
      undoInFlightRef.current = true;
      try {
        const result = applyBulkUndo(bulkUndoRecord, vault, {
          now: Date.now(),
          allowOverwriteLaterEdits,
          consumedUndoIds: consumedUndoIdsRef.current,
        });

        if (!result.ok) {
          if (
            result.reason === 'expired' ||
            result.reason === 'already_consumed' ||
            result.reason === 'wrong_vault'
          ) {
            setBulkUndoRecord(null);
            setBulkUndoModalOpen(false);
            showToast(t.bulkUndoExpiredNotice, 'warning');
            return { ok: false, error: t.bulkUndoExpiredNotice };
          }
          return { ok: false, error: t.bulkUndoLaterEditsTitle };
        }

        const saved = await persistVaultPayload(result.nextPayload);
        if (!saved.ok) {
          return { ok: false, error: saved.error || t.bulkUndoFailedError };
        }

        consumedUndoIdsRef.current.add(bulkUndoRecord.id);
        setBulkUndoRecord(null);
        setBulkUndoModalOpen(false);

        const affectedEntryIdSet = new Set(result.affectedEntryIds);
        const affectedTotpIdSet = new Set(result.affectedTotpIds);
        const affectedCatIdSet = new Set(result.affectedCustomCategoryIds);
        if (editingEntry && affectedEntryIdSet.has(editingEntry.id)) {
          setEditingEntry(undefined);
        }
        if (editingTotp && affectedTotpIdSet.has(editingTotp.id)) {
          setEditingTotp(undefined);
        }
        if (editingCustomCategory && affectedCatIdSet.has(editingCustomCategory.id)) {
          setEditingCustomCategory(undefined);
        }
        if (
          affectedCatIdSet.has(selectedCategory) &&
          !(result.nextPayload.customCategories ?? []).some((c) => c.id === selectedCategory)
        ) {
          setSelectedCategory('all');
        }

        const totalRemoved =
          result.applied.entriesRemoved +
          result.applied.totpRemoved +
          result.applied.customCategoriesRemoved;
        const totalRestored =
          result.applied.entriesRestored +
          result.applied.totpRestored +
          result.applied.customCategoriesRestored;
        showToast(t.bulkUndoSuccessToast(totalRemoved, totalRestored));
        return { ok: true };
      } finally {
        undoInFlightRef.current = false;
      }
    },
    [
      vault,
      bulkUndoRecord,
      persistVaultPayload,
      editingEntry,
      editingTotp,
      editingCustomCategory,
      selectedCategory,
      showToast,
      t,
    ]
  );

  // Step 5: Verified Local Change Master Password (re-encrypts vault & preserves Recovery Key)
  const handleChangeMasterPassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!vault || !metadata) {
        lockVaultNow('manual');
        return { ok: false, error: t.settingsChangePasswordWrongCurrent };
      }

      const encRecord = await getEncryptedVault();
      if (!encRecord) {
        return { ok: false, error: t.settingsChangePasswordWrongCurrent };
      }

      // 1. Verify current Master Password against persisted vault/envelope
      let unwrappedDekBytes: Uint8Array | null = null;
      try {
        const candidateOldKek = await deriveVaultKey(currentPassword, metadata.kdf);
        if (metadata.masterEnvelope) {
          unwrappedDekBytes = await unwrapRawKeyBytes(
            candidateOldKek,
            metadata.masterEnvelope.ivBase64,
            metadata.masterEnvelope.wrappedKeyBase64
          );
        } else {
          await decryptVaultPayload(
            candidateOldKek,
            encRecord.ivBase64,
            encRecord.ciphertextBase64
          );
        }
      } catch {
        if (unwrappedDekBytes) unwrappedDekBytes.fill(0);
        return { ok: false, error: t.settingsChangePasswordWrongCurrent };
      }

      const now = Date.now();
      const freshMasterKdf = createDefaultKdfParams();
      const newMasterKek = await deriveVaultKey(newPassword, freshMasterKdf);

      const stampedPayload: VaultPayload = {
        ...vault,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        updatedAt: now,
      };

      try {
        let nextDataKey: CryptoKey;
        let nextMasterEnvelope: WrappedKeyEnvelope | null = null;

        if (unwrappedDekBytes && (metadata.recoveryEnvelope || metadata.biometricEnvelope)) {
          // Re-wrap the existing Vault DEK under the new Master KEK so Recovery Key & Biometric PRF remain intact
          const wrapped = await wrapRawKeyBytes(newMasterKek, unwrappedDekBytes);
          nextMasterEnvelope = {
            ivBase64: wrapped.ivBase64,
            wrappedKeyBase64: wrapped.wrappedKeyBase64,
            createdAt: now,
          };
          nextDataKey = await importNonExtractableAesKey(unwrappedDekBytes);
        } else {
          nextDataKey = newMasterKek;
        }

        const reEncrypted = await encryptVaultPayload(nextDataKey, stampedPayload);

        // 2. Verify round-trip decryption with new Master KEK BEFORE committing to IndexedDB
        let verifyKey = newMasterKek;
        if (nextMasterEnvelope) {
          const verifyDekBytes = await unwrapRawKeyBytes(
            newMasterKek,
            nextMasterEnvelope.ivBase64,
            nextMasterEnvelope.wrappedKeyBase64
          );
          try {
            verifyKey = await importNonExtractableAesKey(verifyDekBytes);
          } finally {
            verifyDekBytes.fill(0);
          }
        }
        const verifiedPayload = (await decryptVaultPayload(
          verifyKey,
          reEncrypted.ivBase64,
          reEncrypted.ciphertextBase64
        )) as { vaultId?: string };

        if (verifiedPayload.vaultId !== stampedPayload.vaultId) {
          throw new Error('Verification mismatch');
        }

        const updatedMeta: VaultMetadata = {
          ...metadata,
          schemaVersion: CURRENT_SCHEMA_VERSION,
          kdf: freshMasterKdf,
          masterEnvelope: nextMasterEnvelope,
          updatedAt: now,
        };

        if (staleTabWarning === 'updated') {
          return { ok: false, error: t.multiTabConflictBody };
        }

        const savedUpdatedAt = await saveEncryptedVault(
          {
            id: 'primary',
            schemaVersion: CURRENT_SCHEMA_VERSION,
            ivBase64: reEncrypted.ivBase64,
            ciphertextBase64: reEncrypted.ciphertextBase64,
            updatedAt: now,
          },
          updatedMeta,
          { expectedVaultUpdatedAt: lastKnownVaultUpdatedAtRef.current ?? undefined }
        );

        lastKnownVaultUpdatedAtRef.current = savedUpdatedAt;
        broadcastTabMessage({
          type: 'vault_updated',
          tabId: tabIdRef.current,
          vaultUpdatedAt: savedUpdatedAt,
        });
        setStorageErrorNotice(null);

        dataKeyRef.current = nextDataKey;
        masterKekRef.current = newMasterKek;
        if (updatedMeta.biometric?.enabled && !updatedMeta.biometric.prfEnabled) {
          sessionBioKeyRef.current = nextDataKey;
          setSessionBioArmed(true);
        } else {
          sessionBioKeyRef.current = null;
          setSessionBioArmed(false);
        }
        setMetadata(updatedMeta);
        setVault(stampedPayload);
        showToast(t.settingsChangePasswordSuccess);
        return { ok: true };
      } catch (err) {
        if (
          isStorageQuotaError(err) ||
          (err instanceof VaultStorageError && err.code === 'stale_vault')
        ) {
          return { ok: false, error: handleStorageWriteError(err) };
        }
        return { ok: false, error: t.settingsChangePasswordWrongCurrent };
      } finally {
        if (unwrappedDekBytes) unwrappedDekBytes.fill(0);
      }
    },
    [
      vault,
      metadata,
      staleTabWarning,
      lockVaultNow,
      showToast,
      t,
      broadcastTabMessage,
      handleStorageWriteError,
    ]
  );

  // Step 4: Local Wi-Fi / Hotspot Sync & Conflict Resolution
  const handleUpdateDeviceName = useCallback(
    async (name: string) => {
      if (!vault) return;
      const trimmed = name.trim();
      if (!trimmed || trimmed === vault.deviceName) return;
      const saved = await persistVaultPayload({
        ...vault,
        deviceName: trimmed.slice(0, 64),
      });
      if (saved.ok) {
        showToast(t.syncDeviceNameSavedToast);
      }
    },
    [vault, persistVaultPayload, showToast, t.syncDeviceNameSavedToast]
  );

  const handleApplyIncomingSync = useCallback(
    async (incoming: VaultPayload, peerDeviceName: string, transport: SyncTransportMode) => {
      if (!vault) return;
      const result = reconcileSyncPayloads(vault, incoming, peerDeviceName, transport);
      const saved = await persistVaultPayload(result.nextPayload);
      if (!saved.ok) return;
      // Intervening local sync merge invalidates any earlier bulk import/merge undo journal
      setBulkUndoModalOpen(false);
      setBulkUndoRecord(null);
      if (result.newConflicts.length > 0) {
        showToast(t.syncConflictDetectedToast(result.newConflicts.length), 'warning');
      } else {
        showToast(
          t.syncCompletedToast(
            result.historyRecord.addedEntries,
            result.historyRecord.updatedEntries,
            result.historyRecord.mergedTotp
          )
        );
      }
    },
    [vault, persistVaultPayload, showToast, t]
  );

  const handleRecordCancelledSync = useCallback(
    async (peerDeviceName: string, transport: SyncTransportMode) => {
      if (!vault) return;
      const record: SyncHistoryRecord = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        peerDeviceName: peerDeviceName || 'Local Peer',
        transport,
        status: 'cancelled',
        addedEntries: 0,
        updatedEntries: 0,
        mergedTotp: 0,
        conflictCount: 0,
      };
      await persistVaultPayload({
        ...vault,
        syncHistory: [record, ...vault.syncHistory].slice(0, 40),
      });
    },
    [vault, persistVaultPayload]
  );

  const handleResolveConflict = useCallback(
    async (conflictId: string, choice: ConflictResolutionChoice) => {
      if (!vault) return;
      const nextPayload = applyConflictResolution(vault, conflictId, choice, t.syncCopySuffix);
      const saved = await persistVaultPayload(nextPayload);
      if (saved.ok) {
        showToast(t.syncConflictResolvedToast);
      }
    },
    [vault, persistVaultPayload, showToast, t.syncCopySuffix, t.syncConflictResolvedToast]
  );

  const handleUpdatePreferences = useCallback(
    async (patch: Partial<VaultPreferences>) => {
      if (!metadata) return;
      const nextPrefs: VaultPreferences = {
        ...metadata.preferences,
        ...patch,
      };
      const nextMeta: VaultMetadata = {
        ...metadata,
        updatedAt: Date.now(),
        preferences: nextPrefs,
      };
      try {
        if (authMode !== 'google') {
          await saveVaultMetadata(nextMeta);
        }
        setMetadata(nextMeta);
        if (patch.language) {
          setLanguage(patch.language);
        }
        if (patch.vaultCardDensity) {
          saveLocalCardDensityPreference(patch.vaultCardDensity);
        }
      } catch (err) {
        handleStorageWriteError(err);
      }
    },
    [authMode, metadata, handleStorageWriteError]
  );

  const cardDensity: VaultCardDensity = metadata?.preferences.vaultCardDensity
    ? sanitizeVaultCardDensity(metadata.preferences.vaultCardDensity)
    : loadLocalCardDensityPreference();

  const handleChangeCardDensity = useCallback(
    async (density: VaultCardDensity) => {
      const clean = saveLocalCardDensityPreference(density);
      await handleUpdatePreferences({ vaultCardDensity: clean });
    },
    [handleUpdatePreferences]
  );

  const handleResetVault = useCallback(async () => {
    await wipeLocalVault();
    broadcastTabMessage({ type: 'vault_wiped', tabId: tabIdRef.current });
    lastKnownVaultUpdatedAtRef.current = null;
    setStaleTabWarning(null);
    setStorageErrorNotice(null);
    setBulkUndoRecord(null);
    setBulkUndoModalOpen(false);
    consumedUndoIdsRef.current.clear();
    undoInFlightRef.current = false;
    dataKeyRef.current = null;
    masterKekRef.current = null;
    sessionBioKeyRef.current = null;
    setSessionBioArmed(false);
    setVault(null);
    setMetadata(null);
    setEditingEntry(undefined);
    setEditingTotp(undefined);
    setEditingCustomCategory(undefined);
    setEntryModalInitialMode('view');
    setEntryModalOpenGenerator(false);
    setTotpLinkPreset(null);
    setDraftCategory(null);
    setDraftCustomCategoryId(null);
    setOnboardingForcedOpen(false);
    setPersistFeedback(null);
    setSelectedCategory('all');
    setActiveSection('notes');
    setLockReason(null);
    setScreen('setup');
  }, [broadcastTabMessage]);

  // Refresh local browser storage health & WebAuthn biometric capability while unlocked
  useEffect(() => {
    if (screen !== 'unlocked') return;
    let active = true;
    void getStorageHealth().then((info) => {
      if (active) setStorageHealth(info);
    });
    void checkBiometricSupport().then((support) => {
      if (active) setBiometricSupported(support.available);
    });
    return () => {
      active = false;
    };
  }, [screen, vault?.updatedAt]);

  const handleRequestPersistentStorage = useCallback(async () => {
    if (requestingPersist) return;
    setRequestingPersist(true);
    try {
      const status = await requestPersistentStorage();
      setPersistFeedback(status);
      const refreshed = await getStorageHealth();
      setStorageHealth(refreshed);
      if (status === 'granted') {
        showToast(t.storagePersistGrantedNotice);
      } else if (status === 'denied') {
        showToast(t.storagePersistDeniedNotice, 'warning');
      } else {
        showToast(t.storagePersistUnsupportedNotice, 'warning');
      }
    } finally {
      setRequestingPersist(false);
    }
  }, [
    requestingPersist,
    showToast,
    t.storagePersistDeniedNotice,
    t.storagePersistGrantedNotice,
    t.storagePersistUnsupportedNotice,
  ]);

  // In-memory password health check (active entries only; trash excluded), pending sync conflicts & 30-day backup reminder
  const healthSummary = useMemo(
    () => analyzeVaultPasswordHealth(vault?.notes ?? [], vault?.totpAccounts ?? []),
    [vault?.notes, vault?.totpAccounts]
  );

  const pendingConflictsCount = useMemo(
    () => (vault?.conflicts ?? []).filter((c) => c.status === 'pending').length,
    [vault?.conflicts]
  );

  // F-10(b): Count both entries and TOTP accounts so TOTP-only vaults receive backup reminders
  const reminderState = useMemo(() => {
    if (!metadata || !vault) {
      return { shouldRemind: false, reason: 'ok' as const, daysSinceBackup: null };
    }
    return evaluateBackupReminder(metadata, vault.notes.length + vault.totpAccounts.length);
  }, [metadata, vault]);

  const securityChecklist = useMemo(() => {
    if (!metadata || !vault) return null;
    return deriveSecurityChecklist({
      metadata,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      healthSummary,
      storagePersisted: storageHealth?.persisted ?? null,
      canRequestPersist: storageHealth?.canRequestPersist ?? false,
      biometricSupported,
      authMode,
    });
  }, [metadata, vault, healthSummary, storageHealth, biometricSupported, authMode]);

  const showOnboardingInSettings = useMemo(() => {
    if (!metadata || !vault) return false;
    if (onboardingForcedOpen) return true;
    return shouldShowFirstRunOnboarding(metadata, vault.notes.length, vault.totpAccounts.length);
  }, [metadata, vault, onboardingForcedOpen]);

  const showHomeSecurityReminder = useMemo(() => {
    if (!metadata || !securityChecklist) return false;
    return shouldShowHomeSecurityReminder(metadata, securityChecklist, {
      dismissedInSession: homeSecurityReminderDismissed,
      localDismissedAt: homeSecurityReminderLocalDismissedAt,
    });
  }, [
    metadata,
    securityChecklist,
    homeSecurityReminderDismissed,
    homeSecurityReminderLocalDismissedAt,
  ]);

  const openNewEntry = useCallback((category?: VaultCategoryId, customCatId?: string) => {
    if (customCatId) {
      setDraftCategory('note');
      setDraftCustomCategoryId(customCatId);
    } else {
      setDraftCategory(category ?? null);
      setDraftCustomCategoryId(null);
    }
    setEntryModalInitialMode('edit');
    setEntryModalOpenGenerator(false);
    setEditingEntry(null);
  }, []);

  const openExistingEntry = useCallback(
    (entry: VaultEntry, mode: 'view' | 'edit' = 'view', openGenerator = false) => {
      setDraftCategory(entry.categoryId);
      setDraftCustomCategoryId(entry.customCategoryId ?? null);
      setEntryModalInitialMode(mode);
      setEntryModalOpenGenerator(openGenerator);
      setEditingEntry(entry);
    },
    []
  );

  const openAddTotpForEntry = useCallback((entry: VaultEntry) => {
    const suggestedIssuer =
      entry.fields.platform ||
      entry.fields.provider ||
      entry.fields.bankName ||
      entry.title.trim();
    const suggestedLabel =
      entry.fields.username ||
      entry.fields.email ||
      entry.fields.registrationContact ||
      '';
    setTotpLinkPreset({
      linkedEntryId: entry.id,
      issuer: suggestedIssuer || undefined,
      accountLabel: suggestedLabel || undefined,
    });
    setEditingTotp(null);
  }, []);

  const scrollToElementAfterNav = useCallback((elementId: string) => {
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    });
  }, []);

  const handleCompleteOnboarding = useCallback(async () => {
    setOnboardingForcedOpen(false);
    await handleUpdatePreferences({
      onboardingCompletedAt: Date.now(),
      onboardingDismissedAt: null,
    });
  }, [handleUpdatePreferences]);

  const handleDismissOnboarding = useCallback(async () => {
    setOnboardingForcedOpen(false);
    if (metadata?.preferences.onboardingCompletedAt) {
      return;
    }
    await handleUpdatePreferences({
      onboardingDismissedAt: Date.now(),
    });
  }, [handleUpdatePreferences, metadata?.preferences.onboardingCompletedAt]);

  const handleDismissHomeSecurityReminder = useCallback(async () => {
    const now = Date.now();
    setHomeSecurityReminderDismissed(true);
    setHomeSecurityReminderLocalDismissedAt(now);
    setHomeSecurityReminderDismissedAt(now);
    await handleUpdatePreferences({
      checklistDismissedAt: now,
    });
    showToast(t.checklistSnoozedToast);
  }, [handleUpdatePreferences, showToast, t.checklistSnoozedToast]);

  const openSettingsView = useCallback(
    (category: SettingsCategoryId | null = null, anchorId?: string) => {
      const guardedCategory = canAccessSettingsCategoryInAuthMode(category, authMode)
        ? category
        : null;
      setSettingsHasPendingAnchor(Boolean(anchorId && guardedCategory !== null));
      setSettingsCategory(guardedCategory);
      setActiveSection('settings');
      if (anchorId && guardedCategory !== null) {
        scrollToElementAfterNav(anchorId);
        if (typeof window !== 'undefined') {
          window.setTimeout(() => {
            setSettingsHasPendingAnchor(false);
          }, 260);
        }
      }
    },
    [authMode, scrollToElementAfterNav]
  );

  const handleOpenSecurityCenter = useCallback(() => {
    openSettingsView('security', 'settings-security-center');
  }, [openSettingsView]);

  const handleOpenOnboardingGuide = useCallback(() => {
    setOnboardingForcedOpen(true);
    openSettingsView('security', 'settings-security-center');
  }, [openSettingsView]);

  const handleChecklistAction = useCallback(
    (action: SecurityChecklistActionId) => {
      if (!isChecklistActionAllowedInAuthMode(action, authMode)) {
        return;
      }
      switch (action) {
        case 'open-backup-recovery':
          setSettingsCategory(null);
          setActiveSection('backup');
          scrollToElementAfterNav('recovery-key-heading');
          return;
        case 'open-backup-export':
          setSettingsCategory(null);
          setActiveSection('backup');
          scrollToElementAfterNav('backup-export-section');
          return;
        case 'request-persistent-storage':
          if (storageHealth?.canRequestPersist && storageHealth.persisted !== true) {
            void handleRequestPersistentStorage();
          } else {
            openSettingsView('vault-data', 'settings-storage-health');
          }
          return;
        case 'open-settings-biometric':
          openSettingsView('security', 'settings-biometric');
          return;
        case 'open-settings-autolock':
          openSettingsView('security', 'settings-autolock');
          return;
        case 'open-settings-lockonhide':
          // Link to existing setting and record review timestamp without changing lockOnHide default
          void handleUpdatePreferences({ lockOnHideReviewedAt: Date.now() });
          openSettingsView('security', 'settings-lock-on-hide');
          return;
        case 'open-password-health':
          setSettingsCategory(null);
          setActiveSection('categories');
          scrollToElementAfterNav('password-health-heading');
          return;
        case 'create-entry':
          openNewEntry();
          return;
        case 'open-totp':
          setSettingsCategory(null);
          setActiveSection('totp');
          return;
      }
    },
    [
      authMode,
      handleRequestPersistentStorage,
      handleUpdatePreferences,
      openNewEntry,
      openSettingsView,
      scrollToElementAfterNav,
      storageHealth,
    ]
  );

  const introOverlayElement =
    introStage !== 'done' ? (
      <OpeningIntro
        key="msi-opening-intro"
        appName={t.appName}
        skipAriaLabel={t.introSkipAriaLabel}
        onStart={handleIntroStart}
        onRevealStart={handleIntroRevealStart}
        onComplete={handleIntroComplete}
        onSkip={handleIntroSkip}
        onCleanup={handleIntroCleanup}
      />
    ) : null;

  if (screen === 'loading' || screen === 'setup' || screen === 'locked' || !vault || !metadata) {
    const introActive = introStage !== 'done';
    let entrySurface: React.ReactNode;

    if (introStage === 'playing') {
      // During the opaque opening animation, never mount or expose Master Password fields or vault UI.
      entrySurface = <div className="min-h-dvh w-full max-w-full overflow-hidden bg-[#000000]" />;
    } else if (screen === 'loading') {
      entrySurface = (
        <div className="liquid-canvas flex min-h-dvh w-full max-w-full items-center justify-center overflow-x-clip text-slate-600 dark:text-slate-300">
          <div className="msi-card flex items-center gap-3 rounded-2xl px-6 py-4">
            <BrandMark className="h-8 w-8" />
            <span className="text-base font-semibold text-slate-900 dark:text-slate-50">
              {t.appName}
            </span>
          </div>
        </div>
      );
    } else if (screen === 'setup') {
      entrySurface = (
        <div
          ref={entryContainerRef}
          aria-hidden={introActive || undefined}
          className={introActive ? 'pointer-events-none select-none' : undefined}
        >
          <SetupScreen
            t={t}
            language={language}
            theme={theme}
            onToggleTheme={toggleTheme}
            onToggleLanguage={handleToggleLanguage}
            onSelectLanguage={handleSelectLanguage}
            onCreateVault={handleCreateVault}
            cryptoSupported={cryptoSupported}
            introEntering={entryCardRise}
            onContinueWithGoogle={handleContinueWithGoogle}
            googleAuthStatus={googleAuthStatus}
            googleBusy={googleBusy}
            googleError={googleError}
            onClearGoogleError={() => setGoogleError(null)}
          />
        </div>
      );
    } else {
      const bioConfigured = Boolean(metadata?.biometric?.enabled);
      const bioCanUnlockNow =
        bioConfigured &&
        (metadata?.biometric?.prfEnabled
          ? Boolean(metadata?.biometricEnvelope)
          : sessionBioArmed);

      entrySurface = (
        <div
          ref={entryContainerRef}
          aria-hidden={introActive || undefined}
          className={introActive ? 'pointer-events-none select-none' : undefined}
        >
          <LockScreen
            t={t}
            language={language}
            theme={theme}
            onToggleTheme={toggleTheme}
            onToggleLanguage={handleToggleLanguage}
            onSelectLanguage={handleSelectLanguage}
            onUnlock={handleUnlock}
            onBiometricUnlock={handleBiometricUnlock}
            biometricAvailable={bioCanUnlockNow}
            biometricConfigured={bioConfigured}
            onRecoverWithKey={handleRecoverWithKey}
            recoveryKeyConfigured={Boolean(metadata?.recoveryKeyConfigured)}
            failedAttempts={metadata?.failedAttempts ?? 0}
            lockedUntil={metadata?.lockedUntil ?? null}
            lockReason={lockReason}
            introEntering={entryCardRise}
            suppressAutoFocus={introActive}
            onContinueWithGoogle={handleContinueWithGoogle}
            googleAuthStatus={googleAuthStatus}
            googleBusy={googleBusy}
            googleError={googleError}
            onClearGoogleError={() => setGoogleError(null)}
          />
        </div>
      );
    }

    return (
      <>
        {entrySurface}
        {introOverlayElement}
      </>
    );
  }

  const allDesktopNavItems: {
    id: NavSection;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'notes', label: t.navNotes, icon: FileText },
    { id: 'categories', label: t.navCategories, icon: FolderKanban },
    { id: 'totp', label: t.navTotp, icon: ShieldCheck },
    { id: 'backup', label: t.navBackup, icon: HardDriveDownload },
    { id: 'sync', label: t.navSync, icon: RefreshCw },
    { id: 'trash', label: t.navTrash, icon: Trash2 },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  // Google mode completely hides Backup (Export/Import/Recovery) and Sync (Sharing) nav items
  const desktopNavItems = allDesktopNavItems.filter((item) =>
    canAccessNavSectionInAuthMode(item.id, authMode)
  );

  // Spacious primary tabs on mobile bottom bar; Trash & Settings stay 1-tap in top bar
  const mobileNavItems = desktopNavItems.filter(
    (item) => item.id !== 'settings' && item.id !== 'trash'
  );

  const handleNavClick = (id: NavSection) => {
    if (!canAccessNavSectionInAuthMode(id, authMode)) {
      return;
    }
    setSettingsCategory(null);
    setSettingsHasPendingAnchor(false);
    setActiveSection(id);
  };

  const effectiveSection: NavSection = canAccessNavSectionInAuthMode(activeSection, authMode)
    ? activeSection
    : 'notes';

  return (
    <div className="liquid-canvas min-h-dvh w-full max-w-full overflow-x-clip text-slate-900 dark:text-slate-100 flex flex-col">
      <a href="#main-content" className="skip-link">
        {t.skipToMainContent}
      </a>
      {/* Sticky Compact Top Header (Logo + MSI LOCK on left; compact Language globe, Settings, Lock Now / Sign Out on right) */}
      <AppHeader
        t={t}
        language={language}
        onSelectLanguage={(nextLang) => void handleSelectLanguage(nextLang)}
        theme={theme}
        onToggleTheme={toggleTheme}
        isSettingsActive={effectiveSection === 'settings'}
        onNavigateHome={() => handleNavClick('notes')}
        onOpenSettings={() => openSettingsView(null)}
        onLockNow={() => lockVaultNow('manual')}
        authMode={authMode}
        googleProfile={googleSession}
        onSignOutGoogle={() => void handleSignOutGoogleToOffline()}
        onSwitchToOffline={() => void handleSignOutGoogleToOffline()}
      />

      {/* Main Responsive Shell: Desktop Frosted Side Rail + Workspace */}
      <div className="flex flex-1 min-w-0 max-w-full">
        {/* Desktop Side Rail */}
        <aside
          aria-label={t.navPrimaryAria}
          className="glass-bar hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-slate-200/70 dark:lg:border-white/10 lg:px-4 lg:py-6"
        >
          <nav className="space-y-1">
            {desktopNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeSection;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-sm dark:bg-teal-500/20 dark:text-teal-200 dark:ring-1 dark:ring-teal-400/35'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive
                          ? 'text-teal-400 dark:text-teal-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'categories' && healthSummary.issuesCount > 0 ? (
                    <span
                      className={`font-mono text-[13px] lg:text-[11px] font-semibold tabular-nums ${
                        isActive ? 'text-amber-300' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {formatNumberForLanguage(healthSummary.issuesCount, language)}
                    </span>
                  ) : item.id === 'backup' && reminderState.shouldRemind ? (
                    <span
                      className={`text-[13px] lg:text-[11px] font-semibold ${
                        isActive ? 'text-amber-300' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      !
                    </span>
                  ) : item.id === 'sync' && pendingConflictsCount > 0 ? (
                    <span
                      className={`font-mono text-[13px] lg:text-[11px] font-semibold tabular-nums ${
                        isActive ? 'text-amber-300' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {formatNumberForLanguage(pendingConflictsCount, language)}
                    </span>
                  ) : item.id === 'trash' && vault.trash.length > 0 ? (
                    <span
                      className={`font-mono text-[13px] lg:text-[11px] font-semibold tabular-nums ${
                        isActive
                          ? 'text-slate-300 dark:text-teal-200'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {formatNumberForLanguage(vault.trash.length, language)}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="space-y-4 border-t border-slate-200/70 dark:border-white/10 pt-5">
            <PWAInstallButton t={t} />
            <div className="space-y-1 text-[13px] sm:text-xs font-medium text-slate-700 dark:text-slate-300 font-mono tabular-nums">
              <p
                data-vault-mode-label="true"
                className="font-sans font-semibold text-teal-900 dark:text-teal-300"
              >
                {authMode === 'google' ? t.googleLocalLabel : t.offlineLocalLabel}
              </p>
              <p>Schema v{metadata.schemaVersion} · AES-256-GCM</p>
            </div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-w-0 max-w-full overflow-x-clip px-3 pt-2.5 pb-24 sm:px-6 sm:pt-5 lg:px-10 lg:py-8 focus:outline-none"
        >
          <div className="mx-auto w-full max-w-6xl min-w-0">
            <p
              data-vault-mode-label="true"
              className="mb-2 text-[13px] font-semibold text-teal-900 dark:text-teal-300 md:hidden"
            >
              {authMode === 'google' ? t.googleLocalLabel : t.offlineLocalLabel}
            </p>

            {/* F-10(c): Multi-tab Stale Vault Protection Banner */}
            {staleTabWarning === 'updated' && (
              <div
                role="alert"
                className="mb-4 flex flex-col gap-3 rounded-2xl border border-amber-300/80 dark:border-amber-400/35 bg-amber-50/95 dark:bg-amber-500/15 p-3.5 sm:p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-[15px] sm:text-sm font-bold text-amber-950 dark:text-amber-100">
                      {t.multiTabConflictTitle}
                    </p>
                    <p className="text-[14px] sm:text-xs leading-relaxed text-amber-900 dark:text-amber-200/90">
                      {t.multiTabConflictBody}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLockAndReloadLatest()}
                  className="inline-flex min-h-[46px] sm:min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-700 dark:bg-amber-500 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 transition-colors hover:bg-amber-800 dark:hover:bg-amber-400 whitespace-nowrap"
                >
                  <RefreshCw className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.multiTabReloadCta}</span>
                </button>
              </div>
            )}

            {/* F-10(d): Storage Quota / Save Failure Guidance Banner */}
            {storageErrorNotice && (
              <div
                role="alert"
                className="mb-4 flex flex-col gap-3 rounded-2xl border border-red-300/80 dark:border-red-400/35 bg-red-50/95 dark:bg-red-500/15 p-3.5 sm:p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 shrink-0 text-red-700 dark:text-red-300"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    {storageErrorNotice.kind === 'quota' && (
                      <p className="text-[15px] sm:text-sm font-bold text-red-950 dark:text-red-100">
                        {t.storageQuotaExceededTitle}
                      </p>
                    )}
                    <p className="text-[14px] sm:text-xs leading-relaxed text-red-900 dark:text-red-200/90">
                      {storageErrorNotice.message}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {storageErrorNotice.kind === 'quota' && authVisibility.showBackupNav && (
                    <button
                      type="button"
                      onClick={() => handleNavClick('backup')}
                      className="inline-flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-red-700 dark:bg-red-500 px-4 sm:px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 transition-colors hover:bg-red-800 dark:hover:bg-red-400 whitespace-nowrap"
                    >
                      <HardDriveDownload className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.storageOpenBackupCta}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setStorageErrorNotice(null)}
                    aria-label={t.close}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-red-700 dark:text-red-300 hover:bg-red-500/10"
                  >
                    <X className="h-4.5 w-4.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* Item 6: Bounded Memory-Only Bulk Import / Backup Merge Undo Banner */}
            {bulkUndoRecord && (() => {
              const inspection = inspectBulkUndo(bulkUndoRecord, vault, bulkUndoClockNow);
              if (inspection.status === 'expired' || inspection.status === 'wrong_vault') {
                return null;
              }
              return (
                <BulkUndoBanner
                  t={t}
                  record={bulkUndoRecord}
                  remainingMs={inspection.remainingMs}
                  onRequestUndo={() => {
                    setBulkUndoClockNow(Date.now());
                    setBulkUndoModalOpen(true);
                  }}
                  onDismiss={() => {
                    setBulkUndoModalOpen(false);
                    setBulkUndoRecord(null);
                  }}
                />
              );
            })()}

            {effectiveSection === 'notes' ? (
              <NotesWorkspace
                t={t}
                language={language}
                metadata={metadata}
                entries={vault.notes}
                totpAccounts={vault.totpAccounts}
                customCategories={vault.customCategories ?? []}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                activeFilter={workspaceFilter}
                onSelectFilter={setWorkspaceFilter}
                selectedTag={selectedTag}
                onSelectTag={setSelectedTag}
                healthSummary={healthSummary}
                reminderState={reminderState}
                showSecurityReminder={showHomeSecurityReminder}
                onOpenSecurityCenter={handleOpenSecurityCenter}
                onDismissSecurityReminder={handleDismissHomeSecurityReminder}
                onGoToBackup={() => handleNavClick('backup')}
                onSnoozeReminder={handleSnoozeReminder}
                onCreateEntry={openNewEntry}
                onOpenEntry={(entry) => {
                  openExistingEntry(entry, 'view', false);
                }}
                onToggleFavorite={handleToggleFavorite}
                onCopy={handleCopy}
                onCopyTotpCode={handleCopyTotpCode}
                cardDensity={cardDensity}
                onChangeCardDensity={handleChangeCardDensity}
                authMode={authMode}
              />
            ) : effectiveSection === 'categories' ? (
              <CategoriesView
                t={t}
                language={language}
                entries={vault.notes}
                customCategories={vault.customCategories ?? []}
                healthSummary={healthSummary}
                onBrowseCategory={(cid) => {
                  setSelectedCategory(cid);
                  setWorkspaceFilter('all');
                  setSelectedTag(null);
                  setActiveSection('notes');
                }}
                onCreateInCategory={(cid) => {
                  openNewEntry(cid);
                }}
                onBrowseCustomCategory={(customCatId) => {
                  setSelectedCategory(customCatId);
                  setWorkspaceFilter('all');
                  setSelectedTag(null);
                  setActiveSection('notes');
                }}
                onCreateInCustomCategory={(customCatId) => {
                  openNewEntry('note', customCatId);
                }}
                onOpenNewCustomCategory={() => {
                  setEditingCustomCategory(null);
                }}
                onEditCustomCategory={(cat) => {
                  setEditingCustomCategory(cat);
                }}
                onOpenEntry={(entry, mode = 'view') => {
                  openExistingEntry(entry, mode, false);
                }}
                onFixEntryPassword={(entry) => {
                  openExistingEntry(entry, 'edit', true);
                }}
                onAddTotpForEntry={openAddTotpForEntry}
                onReviewHealthIssues={() => {
                  setSelectedCategory('all');
                  setWorkspaceFilter('health');
                  setSelectedTag(null);
                  setActiveSection('notes');
                }}
              />
            ) : effectiveSection === 'totp' ? (
              <TotpView
                t={t}
                language={language}
                accounts={vault.totpAccounts}
                entries={vault.notes}
                trashedEntries={vault.trash}
                onCopyCode={handleCopyTotpCode}
                onAddAccount={() => {
                  setTotpLinkPreset(null);
                  setEditingTotp(null);
                }}
                onEditAccount={(account) => {
                  setTotpLinkPreset(null);
                  setEditingTotp(account);
                }}
                onOpenLinkedEntry={(entry) => {
                  openExistingEntry(entry, 'view', false);
                }}
              />
            ) : effectiveSection === 'backup' && authVisibility.showBackupNav ? (
              <BackupRecoveryView
                t={t}
                language={language}
                metadata={metadata}
                vault={vault}
                reminderState={reminderState}
                onCopy={handleCopy}
                onActivateRecoveryKey={handleActivateRecoveryKey}
                onTestRecoveryKey={handleTestRecoveryKey}
                onRecordBackupExport={handleRecordBackupExport}
                onSnoozeReminder={handleSnoozeReminder}
                onApplyRestore={handleApplyRestore}
                onImportCsvEntries={handleImportCsvEntries}
                customCategories={vault.customCategories ?? []}
                authMode={authMode}
              />
            ) : effectiveSection === 'sync' && authVisibility.showSyncNav ? (
              <LocalSyncView
                t={t}
                language={language}
                vault={vault}
                onCopy={handleCopy}
                onNotify={showToast}
                onUpdateDeviceName={handleUpdateDeviceName}
                onApplyIncomingSync={handleApplyIncomingSync}
                onRecordCancelledSync={handleRecordCancelledSync}
                onResolveConflict={handleResolveConflict}
                authMode={authMode}
              />
            ) : effectiveSection === 'trash' ? (
              <TrashView
                t={t}
                language={language}
                items={vault.trash}
                onRestore={handleRestoreTrashItem}
                onPermanentDelete={handlePermanentDeleteTrashItem}
                onEmptyTrash={handleEmptyTrash}
                onBackToSettings={() => openSettingsView('vault-data', 'settings-trash')}
              />
            ) : effectiveSection === 'settings' && securityChecklist ? (
              <SettingsView
                t={t}
                language={language}
                theme={theme}
                onSetTheme={setTheme}
                openingSoundEnabled={openingSoundEnabled}
                onSetOpeningSoundEnabled={handleSetOpeningSoundEnabled}
                metadata={metadata}
                vault={vault}
                healthSummary={healthSummary}
                securityChecklist={securityChecklist}
                storageHealthOverride={storageHealth}
                requestingPersistOverride={requestingPersist}
                persistFeedbackOverride={persistFeedback}
                onRequestPersistentStorage={handleRequestPersistentStorage}
                onChecklistAction={handleChecklistAction}
                onOpenOnboarding={handleOpenOnboardingGuide}
                showOnboarding={showOnboardingInSettings}
                onCompleteOnboarding={handleCompleteOnboarding}
                onDismissOnboarding={handleDismissOnboarding}
                onGoToStorageHealth={() =>
                  openSettingsView('vault-data', 'settings-storage-health')
                }
                isOnline={isOnline}
                onUpdatePreferences={handleUpdatePreferences}
                onEnableBiometric={handleEnableBiometric}
                onDisableBiometric={handleDisableBiometric}
                onChangeMasterPassword={handleChangeMasterPassword}
                onReviewHealthIssues={() => {
                  setSettingsCategory(null);
                  setActiveSection('categories');
                  scrollToElementAfterNav('password-health-heading');
                }}
                onOpenTrash={() => setActiveSection('trash')}
                onOpenBackup={() => handleNavClick('backup')}
                onOpenSync={() => handleNavClick('sync')}
                onImportAiEntries={handleImportAiEntries}
                onResetVault={handleResetVault}
                activeCategory={settingsCategory}
                onSelectCategory={(next) => {
                  if (!canAccessSettingsCategoryInAuthMode(next, authMode)) {
                    return;
                  }
                  setSettingsHasPendingAnchor(false);
                  setSettingsCategory(next);
                }}
                hasPendingAnchorScroll={settingsHasPendingAnchor}
                suspendEscape={
                  editingEntry !== undefined ||
                  editingTotp !== undefined ||
                  editingCustomCategory !== undefined ||
                  bulkUndoModalOpen
                }
                authMode={authMode}
                googleProfile={googleSession}
                onSignOutGoogle={() => void handleSignOutGoogleToOffline()}
                onSwitchToOffline={() => void handleSignOutGoogleToOffline()}
                cloudSync={settingsCloudSyncController}
              />
            ) : null}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Frosted Navigation Bar with iPhone Safe-Area Support */}
      <nav
        aria-label={t.navMobileAria}
        data-mobile-bottom-nav="true"
        className="glass-bar safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/75 dark:border-white/10 lg:hidden"
      >
        <div
          className={`grid min-h-[70px] items-center py-1 ${
            mobileNavItems.length === 3 ? 'grid-cols-3' : 'grid-cols-5'
          }`}
        >
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const highlighted = item.id === effectiveSection;
            const showAlertBadge =
              (item.id === 'sync' && pendingConflictsCount > 0) ||
              (item.id === 'backup' && reminderState.shouldRemind);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={highlighted ? 'page' : undefined}
                className={`relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-0.5 transition-colors ${
                  highlighted
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <span
                  className={`relative flex h-8 w-12 items-center justify-center rounded-2xl transition-colors ${
                    highlighted ? 'bg-teal-600/12 dark:bg-teal-400/16' : ''
                  }`}
                >
                  <Icon
                    className={`h-[22px] w-[22px] shrink-0 ${highlighted ? 'stroke-[2.25]' : 'stroke-[1.85]'}`}
                    aria-hidden="true"
                  />
                  {showAlertBadge && (
                    <span
                      data-decorative="true"
                      className="absolute right-0.5 -top-0.5 rounded-full bg-amber-600 px-1 font-mono text-[10px] font-bold leading-tight text-white tabular-nums"
                    >
                      {item.id === 'sync' ? pendingConflictsCount : '!'}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate px-0.5 py-0.5 text-[12.5px] font-semibold leading-[1.3]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Brief Feedback Toast */}
      {toastState && <ToastBanner message={toastState.message} tone={toastState.tone} />}

      {/* Non-intrusive Offline Banner when device network is off */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] left-3 z-40 flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900/94 dark:bg-slate-800/95 px-3.5 py-2.5 sm:py-2 text-[14px] sm:text-xs font-medium text-white shadow-xl backdrop-blur-xl lg:bottom-5 lg:left-4"
        >
          <WifiOff className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-teal-400 shrink-0" aria-hidden="true" />
          <span>{t.offlineToast}</span>
        </div>
      )}

      {/* Structured Entry View / Create / Edit Modal */}
      {editingEntry !== undefined && (() => {
        const resolvedEditingEntry =
          editingEntry === null
            ? null
            : vault.notes.find((n) => n.id === editingEntry.id) ?? editingEntry;
        const vaultTagSuggestions = collectAllVaultTags(vault.notes, vault.totpAccounts);
        return (
          <EntryModal
            t={t}
            language={language}
            entry={resolvedEditingEntry}
            defaultCategory={draftCategory}
            defaultCustomCategoryId={draftCustomCategoryId}
            customCategories={vault.customCategories ?? []}
            allEntries={vault.notes}
            totpAccounts={vault.totpAccounts}
            existingTags={vaultTagSuggestions}
            entryHealth={
              resolvedEditingEntry ? healthSummary.byEntryId[resolvedEditingEntry.id] : undefined
            }
            initialMode={entryModalInitialMode}
            initialOpenGenerator={entryModalOpenGenerator}
            suspendEscape={
              editingTotp !== undefined ||
              editingCustomCategory !== undefined ||
              bulkUndoModalOpen
            }
            onCopy={handleCopy}
            onCopyTotpCode={handleCopyTotpCode}
            onLinkTotpToEntry={handleLinkTotpToEntry}
            onAddTotpForEntry={openAddTotpForEntry}
            onManageTotp={(acc) => setEditingTotp(acc)}
            onDuplicate={handleDuplicateEntry}
            onFilterByTag={(tag) => {
              setSelectedTag(tag);
              setActiveSection('notes');
              setEditingEntry(undefined);
              setEntryModalInitialMode('view');
              setEntryModalOpenGenerator(false);
            }}
            onClose={() => {
              setEditingEntry(undefined);
              setEntryModalInitialMode('view');
              setEntryModalOpenGenerator(false);
              setDraftCustomCategoryId(null);
            }}
            onSave={handleSaveEntry}
            onDelete={handleDeleteEntry}
          />
        );
      })()}

      {/* Custom Category Create / Edit Modal */}
      {editingCustomCategory !== undefined && (
        <CustomCategoryModal
          t={t}
          category={editingCustomCategory}
          existingCategories={vault.customCategories ?? []}
          affectedEntriesCount={
            editingCustomCategory
              ? vault.notes.filter((n) => n.customCategoryId === editingCustomCategory.id).length
              : 0
          }
          onClose={() => setEditingCustomCategory(undefined)}
          onSave={handleSaveCustomCategory}
          onDelete={handleDeleteCustomCategory}
        />
      )}

      {/* In-App TOTP Authenticator Add / Edit Modal */}
      {editingTotp !== undefined && (
        <TotpModal
          t={t}
          account={editingTotp}
          existingAccounts={vault.totpAccounts}
          entries={vault.notes}
          trashedEntries={vault.trash}
          existingTags={collectAllVaultTags(vault.notes, vault.totpAccounts)}
          initialLinkedEntryId={editingTotp === null ? totpLinkPreset?.linkedEntryId : undefined}
          initialIssuer={editingTotp === null ? totpLinkPreset?.issuer : undefined}
          initialAccountLabel={editingTotp === null ? totpLinkPreset?.accountLabel : undefined}
          onClose={() => {
            setEditingTotp(undefined);
            setTotpLinkPreset(null);
          }}
          onSave={handleSaveTotp}
          onDelete={handleDeleteTotp}
        />
      )}

      {/* Bounded Bulk Import / Backup Merge Undo Confirmation Modal */}
      {bulkUndoModalOpen && bulkUndoRecord && (
        <BulkUndoModal
          t={t}
          record={bulkUndoRecord}
          inspection={inspectBulkUndo(bulkUndoRecord, vault, bulkUndoClockNow)}
          onCancel={() => setBulkUndoModalOpen(false)}
          onConfirmUndo={handleConfirmBulkUndo}
        />
      )}
    </div>
  );
}
