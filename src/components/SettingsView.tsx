import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Building2,
  Check,
  ChevronRight,
  Cloud,
  Database,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Fingerprint,
  Globe,
  HardDrive,
  HardDriveDownload,
  HelpCircle,
  History,
  Image as ImageIcon,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Moon,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  APP_INFO_TABS,
  SUPPORT_EMAIL,
  formatShortVersion,
  getAppInfoContent,
  type AppInfoTabId,
} from '../data/appInfo';
import {
  getOpeningSoundEnabled,
  setOpeningSoundEnabled as persistOpeningSoundEnabled,
} from '../audio/openingSound';
import type { AppTheme } from '../hooks/useTheme';
import {
  formatNumberForLanguage,
  formatTimestamp,
  toBanglaDigits,
  type Translations,
} from '../i18n/translations';
import {
  canAccessSettingsCategoryInAuthMode,
  getAuthFeatureVisibility,
  isChecklistItemVisibleInAuthMode,
  type AuthMode,
  type GoogleSessionProfile,
} from '../security/authMode';
import { checkBiometricSupport } from '../security/biometrics';
import { evaluatePasswordStrength } from '../security/crypto';
import type { VaultPasswordHealthSummary } from '../security/passwordTools';
import {
  formatRelativeBackupAge,
  shouldShowFirstRunOnboarding,
  type SecurityChecklistActionId,
  type SecurityChecklistSummary,
} from '../security/securityChecklist';
import {
  getStorageHealth,
  requestPersistentStorage,
  type StorageHealthInfo,
  type StoragePersistStatus,
} from '../storage/vaultDb';
import type {
  AppLanguage,
  VaultEntry,
  VaultMetadata,
  VaultPayload,
  VaultPreferences,
} from '../types/vault';
import type { RoadmapPreviewTabId } from '../data/roadmapPreviews';
import type { CloudSyncUnlockMethod } from '../security/cloudSyncCrypto';
import {
  DEFAULT_CLOUD_SYNC_LOCAL_PREFS,
  type CloudSyncConflictState,
  type CloudSyncConflictStrategy,
  type CloudSyncErrorCode,
  type CloudSyncLocalPrefs,
} from '../security/cloudSyncService';
import { AiImportPanel } from './AiImportPanel';
import { AppInfoModal } from './AppInfoModal';
import { BrandMark } from './BrandMark';
import { CloudSyncPanel } from './CloudSyncPanel';
import { FirstRunOnboardingCard } from './FirstRunOnboardingCard';
import { PWAInstallButton } from './PWAInstallButton';
import { RoadmapPreviewModal } from './RoadmapPreviewModal';
import { SecurityChecklistCard } from './SecurityChecklistCard';

export type SettingsCategoryId =
  | 'security'
  | 'appearance'
  | 'vault-data'
  | 'backup-sync'
  | 'ai-import'
  | 'support-about';

export const SETTINGS_CATEGORY_IDS: readonly SettingsCategoryId[] = [
  'security',
  'appearance',
  'vault-data',
  'ai-import',
  'backup-sync',
  'support-about',
] as const;

interface SettingsViewProps {
  t: Translations;
  language: AppLanguage;
  theme: AppTheme;
  onSetTheme: (theme: AppTheme) => void;
  openingSoundEnabled?: boolean;
  onSetOpeningSoundEnabled?: (enabled: boolean) => void;
  metadata: VaultMetadata;
  vault: VaultPayload;
  healthSummary: VaultPasswordHealthSummary;
  securityChecklist: SecurityChecklistSummary;
  storageHealthOverride?: StorageHealthInfo | null;
  requestingPersistOverride?: boolean;
  persistFeedbackOverride?: StoragePersistStatus | null;
  onRequestPersistentStorage?: () => Promise<void>;
  onChecklistAction: (action: SecurityChecklistActionId) => void;
  onOpenOnboarding: () => void;
  showOnboarding?: boolean;
  onCompleteOnboarding?: () => Promise<void> | void;
  onDismissOnboarding?: () => Promise<void> | void;
  onGoToStorageHealth?: () => void;
  isOnline: boolean;
  onUpdatePreferences: (patch: Partial<VaultPreferences>) => Promise<void>;
  onEnableBiometric: () => Promise<{ ok: boolean; error?: string }>;
  onDisableBiometric: () => Promise<void>;
  onChangeMasterPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onReviewHealthIssues: () => void;
  onOpenTrash: () => void;
  onOpenBackup: () => void;
  onOpenSync?: () => void;
  onImportAiEntries?: (
    entries: VaultEntry[]
  ) => Promise<{ ok: boolean; added: number; error?: string }>;
  onResetVault: () => Promise<void>;
  activeCategory?: SettingsCategoryId | null;
  initialCategory?: SettingsCategoryId | null;
  onSelectCategory?: (category: SettingsCategoryId | null) => void;
  suspendEscape?: boolean;
  hasPendingAnchorScroll?: boolean;
  authMode?: AuthMode;
  googleProfile?: GoogleSessionProfile | null;
  onSignOutGoogle?: () => void;
  onSwitchToOffline?: () => void;
  cloudSync?: SettingsCloudSyncController;
}

export interface SettingsCloudSyncController {
  prefs: CloudSyncLocalPrefs;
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
}

const PRESET_AUTO_LOCK_VALUES = [1, 5, 15, 30, 0] as const;
const CLIPBOARD_CLEAR_VALUES = [15, 30, 60, 0] as const;

function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  t,
  language,
  theme,
  onSetTheme,
  openingSoundEnabled,
  onSetOpeningSoundEnabled,
  metadata,
  vault,
  healthSummary,
  securityChecklist,
  storageHealthOverride,
  requestingPersistOverride,
  persistFeedbackOverride,
  onRequestPersistentStorage,
  onChecklistAction,
  onOpenOnboarding,
  showOnboarding,
  onCompleteOnboarding,
  onDismissOnboarding,
  onGoToStorageHealth,
  isOnline,
  onUpdatePreferences,
  onEnableBiometric,
  onDisableBiometric,
  onChangeMasterPassword,
  onReviewHealthIssues,
  onOpenTrash,
  onOpenBackup,
  onOpenSync,
  onImportAiEntries,
  onResetVault,
  activeCategory,
  initialCategory = null,
  onSelectCategory,
  suspendEscape = false,
  hasPendingAnchorScroll = false,
  authMode = 'offline',
  googleProfile = null,
  onSignOutGoogle,
  onSwitchToOffline,
  cloudSync,
}) => {
  const { preferences } = metadata;
  const authVisibility = getAuthFeatureVisibility(authMode);

  // Master-detail category state (controlled when App supplies activeCategory, uncontrolled otherwise)
  const [internalCategory, setInternalCategory] = useState<SettingsCategoryId | null>(
    initialCategory
  );
  const rawCurrentCategory = activeCategory !== undefined ? activeCategory : internalCategory;
  const currentCategory = canAccessSettingsCategoryInAuthMode(rawCurrentCategory, authMode)
    ? rawCurrentCategory
    : null;

  const listScrollYRef = useRef<number>(0);
  const prevCategoryRef = useRef<SettingsCategoryId | null>(currentCategory);
  const cardButtonRefs = useRef<Partial<Record<SettingsCategoryId, HTMLButtonElement | null>>>({});
  const detailHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const selectCategory = useCallback(
    (next: SettingsCategoryId | null) => {
      if (next !== null && currentCategory === null && typeof window !== 'undefined') {
        listScrollYRef.current = window.scrollY;
      }
      if (onSelectCategory) {
        onSelectCategory(next);
      } else {
        setInternalCategory(next);
      }
    },
    [currentCategory, onSelectCategory]
  );

  // Offline legal, support, security & changelog modal
  const [infoModalTab, setInfoModalTab] = useState<AppInfoTabId | null>(null);
  const [roadmapModalTab, setRoadmapModalTab] = useState<RoadmapPreviewTabId | null>(null);
  const appInfoBundle = getAppInfoContent(language);

  // Focus and scroll management across Settings list <-> detail transitions
  useEffect(() => {
    const prev = prevCategoryRef.current;
    prevCategoryRef.current = currentCategory;

    if (prev === currentCategory || typeof window === 'undefined') {
      return;
    }

    let rafId = 0;

    if (currentCategory !== null) {
      if (!hasPendingAnchorScroll) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      rafId = window.requestAnimationFrame(() => {
        detailHeadingRef.current?.focus({ preventScroll: hasPendingAnchorScroll });
      });
    } else if (prev !== null) {
      const targetScrollY = listScrollYRef.current;
      rafId = window.requestAnimationFrame(() => {
        window.scrollTo({ top: targetScrollY, behavior: 'auto' });
        cardButtonRefs.current[prev]?.focus({ preventScroll: true });
      });
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [currentCategory, hasPendingAnchorScroll]);

  // Escape returns to Settings category list ONLY when no modal is open
  useEffect(() => {
    if (currentCategory === null || infoModalTab !== null || suspendEscape || roadmapModalTab !== null) {
      return;
    }
    if (typeof window === 'undefined') {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) {
        return;
      }
      event.preventDefault();
      selectCategory(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentCategory, infoModalTab, roadmapModalTab, suspendEscape, selectCategory]);

  const isPresetAutoLock = (PRESET_AUTO_LOCK_VALUES as readonly number[]).includes(
    preferences.autoLockMinutes
  );
  const [customMode, setCustomMode] = useState(!isPresetAutoLock);
  const [customMinutesInput, setCustomMinutesInput] = useState(
    !isPresetAutoLock ? String(preferences.autoLockMinutes) : '10'
  );
  const [customError, setCustomError] = useState<string | null>(null);
  const [localOpeningSoundEnabled, setLocalOpeningSoundEnabled] = useState<boolean>(() =>
    getOpeningSoundEnabled()
  );
  const [localQuickStartOpen, setLocalQuickStartOpen] = useState<boolean | null>(null);

  const effectiveOpeningSoundEnabled =
    typeof openingSoundEnabled === 'boolean' ? openingSoundEnabled : localOpeningSoundEnabled;

  const isQuickStartOpen =
    typeof showOnboarding === 'boolean'
      ? showOnboarding
      : localQuickStartOpen !== null
        ? localQuickStartOpen
        : shouldShowFirstRunOnboarding(metadata, vault.notes.length, vault.totpAccounts.length);

  const quickStartStatusText =
    typeof metadata.preferences.onboardingCompletedAt === 'number' &&
    metadata.preferences.onboardingCompletedAt > 0
      ? t.securityCenterQuickStartDone
      : typeof metadata.preferences.onboardingDismissedAt === 'number' &&
          metadata.preferences.onboardingDismissedAt > 0
        ? t.securityCenterQuickStartSkipped
        : null;

  const handleToggleQuickStart = () => {
    if (isQuickStartOpen) {
      if (onDismissOnboarding) {
        void onDismissOnboarding();
      } else {
        setLocalQuickStartOpen(false);
      }
    } else {
      setLocalQuickStartOpen(true);
      onOpenOnboarding();
    }
  };

  const handleCompleteQuickStart = () => {
    setLocalQuickStartOpen(false);
    if (onCompleteOnboarding) {
      void onCompleteOnboarding();
    } else {
      void onUpdatePreferences({
        onboardingCompletedAt: Date.now(),
        onboardingDismissedAt: null,
      });
    }
  };

  const handleDismissQuickStart = () => {
    setLocalQuickStartOpen(false);
    if (onDismissOnboarding) {
      void onDismissOnboarding();
    } else {
      void onUpdatePreferences({
        onboardingDismissedAt: Date.now(),
      });
    }
  };

  const handleScrollToStorageHealth = () => {
    if (onGoToStorageHealth) {
      onGoToStorageHealth();
      return;
    }
    selectCategory('vault-data');
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      window.setTimeout(() => {
        document
          .getElementById('settings-storage-health')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const handleToggleOpeningSound = () => {
    const next = !effectiveOpeningSoundEnabled;
    if (onSetOpeningSoundEnabled) {
      onSetOpeningSoundEnabled(next);
    } else {
      persistOpeningSoundEnabled(next);
      setLocalOpeningSoundEnabled(next);
    }
  };

  // Biometric WebAuthn capability & status
  const [biometricSupported, setBiometricSupported] = useState<boolean>(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricError, setBiometricError] = useState<string | null>(null);

  // Change Master Password flow
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [changePasswordError, setChangePasswordError] = useState<string | null>(null);
  const [changePasswordSuccess, setChangePasswordSuccess] = useState(false);

  // Local fallback storage health (when not lifted from App)
  const [localStorageHealth, setLocalStorageHealth] = useState<StorageHealthInfo | null>(null);
  const [localRequestingPersist, setLocalRequestingPersist] = useState(false);
  const [localPersistFeedback, setLocalPersistFeedback] = useState<StoragePersistStatus | null>(
    null
  );

  const storageHealth =
    storageHealthOverride !== undefined ? storageHealthOverride : localStorageHealth;
  const requestingPersist =
    requestingPersistOverride !== undefined ? requestingPersistOverride : localRequestingPersist;
  const persistFeedback =
    persistFeedbackOverride !== undefined ? persistFeedbackOverride : localPersistFeedback;

  // Reset vault confirmation
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetConfirmInput, setResetConfirmInput] = useState('');
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    let active = true;
    if (storageHealthOverride === undefined) {
      getStorageHealth().then((info) => {
        if (active) setLocalStorageHealth(info);
      });
    }
    checkBiometricSupport().then((support) => {
      if (active) setBiometricSupported(support.available);
    });
    return () => {
      active = false;
    };
  }, [vault.updatedAt, storageHealthOverride]);

  const handleRequestPersistentStorage = async () => {
    if (onRequestPersistentStorage) {
      await onRequestPersistentStorage();
      return;
    }
    if (localRequestingPersist) return;
    setLocalRequestingPersist(true);
    try {
      const status = await requestPersistentStorage();
      setLocalPersistFeedback(status);
      const refreshed = await getStorageHealth();
      setLocalStorageHealth(refreshed);
    } finally {
      setLocalRequestingPersist(false);
    }
  };

  const handleToggleBiometric = async () => {
    if (biometricBusy) return;
    setBiometricError(null);
    setBiometricBusy(true);
    try {
      if (metadata.biometric?.enabled) {
        await onDisableBiometric();
      } else {
        const res = await onEnableBiometric();
        if (!res.ok && res.error) {
          setBiometricError(res.error);
        }
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const setLanguage = (lang: AppLanguage) => {
    if (lang !== preferences.language) {
      void onUpdatePreferences({ language: lang });
    }
  };

  const handleSelectAutoLock = (value: string) => {
    setCustomError(null);
    if (value === 'custom') {
      setCustomMode(true);
      return;
    }
    setCustomMode(false);
    void onUpdatePreferences({ autoLockMinutes: Number(value) });
  };

  const handleSaveCustomMinutes = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(customMinutesInput.trim(), 10);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 240) {
      setCustomError(t.settingsCustomAutoLockError);
      return;
    }
    setCustomError(null);
    await onUpdatePreferences({ autoLockMinutes: parsed });
  };

  const newStrength = evaluatePasswordStrength(newPassword);
  const strengthBarColors: Record<number, string> = {
    0: 'bg-slate-200 dark:bg-slate-700',
    1: 'bg-red-500',
    2: 'bg-amber-500',
    3: 'bg-teal-500',
    4: 'bg-emerald-500',
  };

  const handleSubmitChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePasswordError(null);
    setChangePasswordSuccess(false);

    if (!currentPassword) {
      setChangePasswordError(t.settingsCurrentPasswordRequired);
      return;
    }
    if (newPassword.length < 8) {
      setChangePasswordError(t.errorPasswordTooShort);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setChangePasswordError(t.errorPasswordMismatch);
      return;
    }

    setChangingPassword(true);
    try {
      const res = await onChangeMasterPassword(currentPassword, newPassword);
      if (!res.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
        setShowPasswords(false);
        setChangePasswordError(res.error ?? t.settingsChangePasswordWrongCurrent);
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setShowPasswords(false);
      setChangePasswordSuccess(true);
      setShowChangePassword(false);
    } finally {
      setChangingPassword(false);
    }
  };

  const normalizedResetInput = resetConfirmInput.trim();
  const isResetConfirmed =
    normalizedResetInput.toUpperCase() === 'RESET' || normalizedResetInput === 'রিসেট';

  const handleReset = async () => {
    if (!isResetConfirmed || resetting) return;
    setResetting(true);
    try {
      await onResetVault();
    } finally {
      setResetting(false);
    }
  };

  const persistenceLabel =
    storageHealth?.persisted === true
      ? t.storagePersistedYes
      : storageHealth?.persisted === false
        ? t.storagePersistedNo
        : t.storagePersistedUnknown;

  const isStandalonePwa =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true);

  const backupStatus = securityChecklist.backupStatus;
  const relativeBackupAge = formatRelativeBackupAge(backupStatus, t);
  const formattedLastBackup = backupStatus.lastBackupAt
    ? formatTimestamp(backupStatus.lastBackupAt, language)
    : null;

  const pendingSyncConflicts = vault.conflicts.filter((c) => c.status === 'pending').length;

  // Compact localized non-secret current-status summaries for each category card
  const autoLockShortLabel = isPresetAutoLock
    ? t.autoLockOptions[preferences.autoLockMinutes as keyof typeof t.autoLockOptions]
    : language === 'bn'
      ? `${toBanglaDigits(preferences.autoLockMinutes)} মিনিট`
      : `${preferences.autoLockMinutes} min`;

  const appearanceStatusSummary = `${
    preferences.language === 'bn' ? 'বাংলা' : 'English'
  } · ${theme === 'dark' ? t.themeDark : t.themeLight} · ${
    effectiveOpeningSoundEnabled ? t.settingsSoundOnShort : t.settingsSoundOffShort
  }`;

  const vaultDataStatusSummary = t.settingsVaultDataSummary(
    vault.notes.length,
    vault.trash.length
  );

  const backupTagShort =
    backupStatus.status === 'fresh'
      ? t.lastBackupFreshTag
      : backupStatus.status === 'overdue'
        ? t.lastBackupOverdueTag
        : t.lastBackupNeverShort;

  const backupSyncSecondary =
    pendingSyncConflicts > 0
      ? t.settingsSyncConflictsShort(pendingSyncConflicts)
      : metadata.recoveryKeyConfigured
        ? t.settingsRecoveryConfiguredShort
        : t.settingsRecoveryNotSetShort;

  const backupSyncStatusSummary = `${backupTagShort} · ${backupSyncSecondary}`;

  const supportAboutStatusSummary = `${formatShortVersion(language)} · Schema v${
    metadata.schemaVersion
  }${!isOnline ? ` · ${t.offlineShort}` : ''}`;

  const isGoogleMode = authMode === 'google';
  const visibleChecklistCore = securityChecklist.items.filter(
    (item) => !item.optional && isChecklistItemVisibleInAuthMode(item.id, authMode)
  );
  const visibleCompletedCoreCount = visibleChecklistCore.filter((item) => item.done).length;
  const visibleTotalCoreCount = visibleChecklistCore.length;

  const effectiveSecurityStatusSummary = isGoogleMode
    ? visibleTotalCoreCount > 0
      ? `${t.settingsChecklistProgressShort(
          visibleCompletedCoreCount,
          visibleTotalCoreCount
        )} · ${
          healthSummary.totalFindingsCount > 0
            ? t.settingsSecurityIssuesShort(healthSummary.totalFindingsCount)
            : t.googleDeviceLocalBadge
        }`
      : healthSummary.totalFindingsCount > 0
        ? t.settingsSecurityIssuesShort(healthSummary.totalFindingsCount)
        : t.googleDeviceLocalBadge
    : `${t.settingsChecklistProgressShort(
        visibleCompletedCoreCount,
        visibleTotalCoreCount
      )} · ${
        healthSummary.totalFindingsCount > 0
          ? t.settingsSecurityIssuesShort(healthSummary.totalFindingsCount)
          : autoLockShortLabel
      }`;

  const allCategories: {
    id: SettingsCategoryId;
    title: string;
    description: string;
    summary: string;
    summaryTone?: 'default' | 'warning' | 'danger';
    icon: React.FC<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
    featured?: boolean;
  }[] = [
    {
      id: 'security',
      title: t.settingsCatSecurityTitle,
      description: isGoogleMode ? t.settingsCatSecurityDescGoogle : t.settingsCatSecurityDesc,
      summary: effectiveSecurityStatusSummary,
      summaryTone: healthSummary.totalFindingsCount > 0 ? 'warning' : 'default',
      icon: ShieldCheck,
      featured: true,
    },
    {
      id: 'appearance',
      title: t.settingsCatAppearanceTitle,
      description: t.settingsCatAppearanceDesc,
      summary: appearanceStatusSummary,
      icon: SlidersHorizontal,
    },
    {
      id: 'vault-data',
      title: t.settingsCatVaultDataTitle,
      description: t.settingsCatVaultDataDesc,
      summary: vaultDataStatusSummary,
      icon: Database,
    },
    {
      id: 'ai-import',
      title: t.settingsCatAiImportTitle,
      description: t.settingsCatAiImportDesc,
      summary: t.settingsCatAiImportSummary,
      icon: FileUp,
    },
    {
      id: 'backup-sync',
      title: isGoogleMode ? t.settingsCatCloudSyncTitle : t.settingsCatBackupSyncTitle,
      description: isGoogleMode ? t.settingsCatCloudSyncDesc : t.settingsCatBackupSyncDesc,
      summary: isGoogleMode
        ? cloudSync?.conflictState
          ? t.settingsCloudSyncConflictShort
          : cloudSync?.prefs.enabled
            ? cloudSync.isSessionUnlocked
              ? t.settingsCloudSyncOnShort
              : t.settingsCloudSyncLockedShort
            : t.settingsCloudSyncOffShort
        : backupSyncStatusSummary,
      summaryTone: isGoogleMode
        ? cloudSync?.conflictState
          ? 'warning'
          : 'default'
        : backupStatus.status === 'overdue' || pendingSyncConflicts > 0
          ? 'danger'
          : backupStatus.status === 'never'
            ? 'warning'
            : 'default',
      icon: isGoogleMode ? Cloud : HardDriveDownload,
    },
    {
      id: 'support-about',
      title: t.settingsCatSupportAboutTitle,
      description: t.settingsCatSupportAboutDesc,
      summary: supportAboutStatusSummary,
      icon: Info,
    },
  ];

  const categories = allCategories.filter((cat) =>
    canAccessSettingsCategoryInAuthMode(cat.id, authMode)
  );

  const activeCategoryMeta = currentCategory
    ? categories.find((cat) => cat.id === currentCategory) ?? null
    : null;

  return (
    <div className="w-full max-w-full min-w-0 space-y-4 sm:space-y-5">
      {currentCategory === null ? (
        <>
          {/* Settings Main Page Header */}
          <div className="min-w-0">
            <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight leading-tight text-slate-900 dark:text-slate-50">
              {t.settingsTitle}
            </h1>
            <p className="mt-0.5 text-[14.5px] sm:text-sm text-slate-600 dark:text-slate-400">
              {t.settingsSubtitle}
            </p>
          </div>

          {/* Clean Category-Card Grid (1-column on mobile; featured + 2x2 balanced grid on md+) */}
          <ul
            role="list"
            aria-label={t.settingsCategoriesListAria}
            data-settings-category-list="true"
            className="grid grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2"
          >
            {categories.map((cat) => {
              const Icon = cat.icon;
              const summaryColorClass =
                cat.summaryTone === 'danger'
                  ? 'text-red-700 dark:text-red-400'
                  : cat.summaryTone === 'warning'
                    ? 'text-amber-800 dark:text-amber-300'
                    : 'text-teal-800 dark:text-teal-300';

              return (
                <li
                  key={cat.id}
                  className={cat.featured ? 'md:col-span-2' : undefined}
                >
                  <button
                    ref={(node) => {
                      cardButtonRefs.current[cat.id] = node;
                    }}
                    type="button"
                    data-settings-category-card={cat.id}
                    aria-label={t.settingsCategoryOpenAria(cat.title, cat.summary)}
                    onClick={() => selectCategory(cat.id)}
                    className="group msi-card flex min-h-[82px] sm:min-h-[86px] w-full items-center gap-3.5 sm:gap-4 rounded-2xl p-4 sm:p-4.5 text-left active:scale-[0.995] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                  >
                    <span
                      aria-hidden="true"
                      className="msi-icon-tile h-11 w-11 sm:h-11 sm:w-11 bg-teal-500/12 dark:bg-teal-400/14 text-teal-700 dark:text-teal-300 transition-colors group-hover:bg-teal-500/18 dark:group-hover:bg-teal-400/20"
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <span className="block text-[16px] sm:text-[15.5px] font-semibold leading-snug text-slate-900 dark:text-slate-50">
                        {cat.title}
                      </span>
                      <span className="block text-[13.5px] sm:text-xs font-medium leading-snug text-slate-600 dark:text-slate-400">
                        {cat.description}
                      </span>
                      <span
                        className={`block pt-0.5 text-[13.5px] sm:text-xs font-semibold tabular-nums leading-snug ${summaryColorClass}`}
                      >
                        {cat.summary}
                      </span>
                    </div>

                    <ChevronRight
                      className="h-4.5 w-4.5 shrink-0 text-slate-400 dark:text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-300"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        /* Category Detail View */
        <div
          data-settings-detail-category={currentCategory}
          className="w-full max-w-full min-w-0 space-y-4 sm:space-y-5"
        >
          {/* Top Back-to-Settings Bar & Category Heading */}
          <div className="space-y-3">
            <button
              type="button"
              data-settings-back="true"
              onClick={() => selectCategory(null)}
              className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/90 dark:bg-slate-900/70 px-3.5 py-2 text-[14.5px] sm:text-sm font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.settingsBackToList}</span>
            </button>

            {activeCategoryMeta && (
              <div className="flex items-start gap-3 min-w-0">
                <span
                  aria-hidden="true"
                  className="msi-icon-tile mt-0.5 h-10 w-10 bg-teal-500/12 dark:bg-teal-400/14 text-teal-700 dark:text-teal-300"
                >
                  <activeCategoryMeta.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h1
                    ref={detailHeadingRef}
                    tabIndex={-1}
                    className="text-[24px] sm:text-[26px] font-bold tracking-tight leading-tight text-slate-900 dark:text-slate-50 focus:outline-none"
                  >
                    {activeCategoryMeta.title}
                  </h1>
                  <p className="mt-0.5 text-[14.5px] sm:text-sm text-slate-600 dark:text-slate-400">
                    {activeCategoryMeta.description}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* CATEGORY 1: SECURITY CENTER */}
          {currentCategory === 'security' && (
            <div className="space-y-4 sm:space-y-5">
              {/* Security Center: Quick Start Guide + Security Checklist */}
              <section
                id="settings-security-center"
                aria-labelledby="settings-security-center-heading"
                className="scroll-mt-6 space-y-3 sm:space-y-4"
              >
                <div className="msi-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <ShieldCheck
                        className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300"
                        aria-hidden="true"
                      />
                      <h2
                        id="settings-security-center-heading"
                        className="text-[17px] sm:text-base font-bold text-slate-900 dark:text-slate-50"
                      >
                        {t.securityCenterTitle}
                      </h2>
                      <span className="font-mono text-[13.5px] sm:text-xs font-semibold text-teal-700 dark:text-teal-300 tabular-nums">
                        {t.checklistProgressLabel(
                          visibleCompletedCoreCount,
                          visibleTotalCoreCount
                        )}
                      </span>
                      {quickStartStatusText && (
                        <span className="text-[13.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300">
                          · {t.securityCenterQuickStartTitle}: {quickStartStatusText}
                        </span>
                      )}
                    </div>
                    <p className="text-[14px] sm:text-xs font-medium leading-relaxed text-slate-700 dark:text-slate-300">
                      {t.securityCenterSubtitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-expanded={isQuickStartOpen}
                    onClick={handleToggleQuickStart}
                    className="inline-flex min-h-[48px] sm:min-h-[44px] max-w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-3.5 py-2 text-center text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
                  >
                    <BookOpen className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {isQuickStartOpen
                        ? t.securityCenterHideQuickStartCta
                        : t.onboardingResumeCta}
                    </span>
                  </button>
                </div>

                {isQuickStartOpen && (
                  <FirstRunOnboardingCard
                    t={t}
                    authMode={authMode}
                    onComplete={handleCompleteQuickStart}
                    onDismiss={handleDismissQuickStart}
                    onGoToBackup={onOpenBackup}
                    onGoToStorageHealth={handleScrollToStorageHealth}
                  />
                )}

                <SecurityChecklistCard
                  variant="settings"
                  authMode={authMode}
                  t={t}
                  language={language}
                  metadata={metadata}
                  checklist={securityChecklist}
                  requestingPersist={requestingPersist}
                  onAction={onChecklistAction}
                />
              </section>

              {/* Password Strength & Health Summary */}
              <section
                data-settings-health-summary="true"
                className="msi-card p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[16.5px] sm:text-base font-bold text-slate-900 dark:text-slate-100">
                          {t.healthTitle}
                        </h2>
                        {healthSummary.score !== null && (
                          <span
                            data-status-pill="true"
                            className="rounded-lg bg-teal-500/12 px-2 py-0.5 font-mono text-[13px] sm:text-[11px] font-semibold text-teal-800 dark:bg-teal-400/15 dark:text-teal-200 tabular-nums"
                          >
                            {healthSummary.score} {t.healthScoreOutOf} ·{' '}
                            {t.healthScoreGrades[healthSummary.grade]}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[13.5px] sm:text-xs font-medium text-slate-600 dark:text-slate-400">
                        {t.healthSubtitle}
                      </p>
                    </div>
                  </div>
                  {(healthSummary.totalFindingsCount > 0 ||
                    healthSummary.totalWithPasswords > 0) && (
                    <button
                      type="button"
                      onClick={onReviewHealthIssues}
                      className={`min-h-[48px] sm:min-h-[44px] rounded-xl border px-3.5 py-2 text-[14px] sm:text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                        healthSummary.totalFindingsCount > 0
                          ? 'border-amber-300/70 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/25'
                          : 'border-slate-200/80 dark:border-white/12 bg-white dark:bg-slate-800/85 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {healthSummary.totalFindingsCount > 0
                        ? `${t.healthReviewIssues} (${formatNumberForLanguage(healthSummary.totalFindingsCount, language)})`
                        : t.healthTitle}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3">
                    <p className="text-[13px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {t.healthProtectedLabel}
                    </p>
                    <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                      {formatNumberForLanguage(healthSummary.totalWithPasswords, language)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3">
                    <p className="text-[13px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {t.healthStrongLabel}
                    </p>
                    <p className="mt-1 font-mono text-lg font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                      {formatNumberForLanguage(healthSummary.strongCount, language)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3">
                    <p className="text-[13px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {t.healthWeakLabel}
                    </p>
                    <p
                      className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                        healthSummary.weakCount > 0
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-slate-900 dark:text-slate-50'
                      }`}
                    >
                      {formatNumberForLanguage(healthSummary.weakCount, language)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3">
                    <p className="text-[13px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {t.healthReusedLabel}
                    </p>
                    <p
                      className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                        healthSummary.reusedCount > 0
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-slate-900 dark:text-slate-50'
                      }`}
                    >
                      {formatNumberForLanguage(healthSummary.reusedCount, language)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3">
                    <p className="text-[13px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {t.healthOldLabel}
                    </p>
                    <p
                      className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                        healthSummary.oldCount > 0
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-slate-900 dark:text-slate-50'
                      }`}
                    >
                      {formatNumberForLanguage(healthSummary.oldCount, language)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3">
                    <p className="text-[13px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {t.healthMissing2faLabel}
                    </p>
                    <p
                      className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                        healthSummary.missing2faCount > 0
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-slate-900 dark:text-slate-50'
                      }`}
                    >
                      {formatNumberForLanguage(healthSummary.missing2faCount, language)}
                    </p>
                  </div>
                </div>
              </section>

              {/* Access, Auto-Lock, Biometrics, Cooldown & Master Password */}
              <section
                data-settings-security-prefs="true"
                className="msi-card p-4 sm:p-5 space-y-4 sm:space-y-5"
              >
                <div className="flex items-center gap-3">
                  <span className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                    <Lock className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="text-[17px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
                    {t.settingsSectionSecurity}
                  </h2>
                </div>

                {/* Inactivity Auto-Lock (Offline mode only; hidden in Google mode) */}
                {authVisibility.showMasterPassword && (
                <div id="settings-autolock" className="space-y-2.5 sm:space-y-3 scroll-mt-6">
                  <div className="flex flex-col gap-2.5 sm:gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <label
                        htmlFor="settings-auto-lock"
                        className="block text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100"
                      >
                        {t.settingsAutoLockLabel}
                      </label>
                      <p className="mt-0.5 text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {t.settingsAutoLockHint}
                      </p>
                    </div>
                    <select
                      id="settings-auto-lock"
                      value={customMode ? 'custom' : String(preferences.autoLockMinutes)}
                      onChange={(e) => handleSelectAutoLock(e.target.value)}
                      className="min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-900/90 px-3.5 py-2 text-base sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    >
                      {PRESET_AUTO_LOCK_VALUES.map((mins) => (
                        <option key={mins} value={String(mins)}>
                          {t.autoLockOptions[mins]}
                        </option>
                      ))}
                      <option value="custom">
                        {!isPresetAutoLock
                          ? `${t.settingsCustomAutoLockOption} (${preferences.autoLockMinutes}m)`
                          : t.settingsCustomAutoLockOption}
                      </option>
                    </select>
                  </div>

                  {customMode && (
                    <form
                      onSubmit={handleSaveCustomMinutes}
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03] p-3.5"
                    >
                      <label
                        htmlFor="custom-autolock-input"
                        className="text-[14px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {t.settingsCustomAutoLockLabel}
                      </label>
                      <input
                        id="custom-autolock-input"
                        type="number"
                        autoComplete="off"
                        min={1}
                        max={240}
                        value={customMinutesInput}
                        onChange={(e) => {
                          setCustomMinutesInput(e.target.value);
                          if (customError) setCustomError(null);
                        }}
                        aria-invalid={Boolean(customError)}
                        aria-describedby={
                          customError ? 'settings-custom-autolock-error' : undefined
                        }
                        className="min-h-[48px] sm:min-h-[44px] w-24 rounded-xl border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-950/60 px-3 py-2 font-mono text-base sm:text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                      />
                      <button
                        type="submit"
                        className="min-h-[48px] sm:min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2 text-[14px] sm:text-xs font-semibold text-white dark:text-slate-950 shadow-xs transition-colors whitespace-nowrap"
                      >
                        {t.save}
                      </button>
                      {customError && (
                        <p
                          id="settings-custom-autolock-error"
                          role="alert"
                          className="w-full text-[13.5px] sm:text-xs font-medium text-red-700 dark:text-red-400"
                        >
                          {customError}
                        </p>
                      )}
                    </form>
                  )}
                </div>
                )}

                {/* Lock on background / visibilitychange (Offline mode only; hidden in Google mode) */}
                {authVisibility.showMasterPassword && (
                <div
                  id="settings-lock-on-hide"
                  className="flex items-center justify-between gap-3.5 sm:gap-4 scroll-mt-6 border-t border-slate-200/75 dark:border-white/10 pt-4"
                >
                  <label
                    htmlFor="switch-lock-on-hide"
                    className="min-w-0 flex-1 cursor-pointer select-none py-0.5"
                  >
                    <span className="block text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {t.settingsLockOnHideLabel}
                    </span>
                    <span className="mt-0.5 block text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {t.settingsLockOnHideHint}
                    </span>
                  </label>
                  <button
                    id="switch-lock-on-hide"
                    type="button"
                    role="switch"
                    data-mobile-switch="true"
                    aria-label={t.settingsLockOnHideLabel}
                    aria-checked={preferences.lockOnHide}
                    onClick={() =>
                      void onUpdatePreferences({
                        lockOnHide: !preferences.lockOnHide,
                        lockOnHideReviewedAt: Date.now(),
                      })
                    }
                    className="inline-flex min-h-[48px] min-w-[60px] sm:min-h-[44px] sm:min-w-[52px] shrink-0 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                  >
                    <span
                      aria-hidden="true"
                      className={`relative inline-flex h-[32px] w-[56px] sm:h-7 sm:w-12 items-center rounded-full transition-colors ${
                        preferences.lockOnHide
                          ? 'bg-teal-600 dark:bg-teal-500 ring-1 ring-teal-700/25 dark:ring-teal-300/30'
                          : 'bg-slate-300 dark:bg-slate-700 ring-1 ring-slate-400/60 dark:ring-white/20'
                      }`}
                    >
                      <span
                        className={`inline-block h-[24px] w-[24px] sm:h-5 sm:w-5 rounded-full bg-white shadow-sm transition-transform ${
                          preferences.lockOnHide
                            ? 'translate-x-[28px] sm:translate-x-6'
                            : 'translate-x-1'
                        }`}
                      />
                    </span>
                  </button>
                </div>
                )}

                {/* Auto-Clear Clipboard Timer */}
                <div
                  className={`flex flex-col gap-2.5 sm:gap-3 sm:flex-row sm:items-center sm:justify-between ${
                    authVisibility.showMasterPassword
                      ? 'border-t border-slate-200/75 dark:border-white/10 pt-4'
                      : ''
                  }`}
                >
                  <div className="min-w-0">
                    <label
                      htmlFor="settings-clipboard-clear"
                      className="block text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100"
                    >
                      {t.settingsClipboardLabel}
                    </label>
                    <p className="mt-0.5 text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {t.settingsClipboardHint}
                    </p>
                  </div>
                  <select
                    id="settings-clipboard-clear"
                    value={String(preferences.clipboardClearSeconds ?? 30)}
                    onChange={(e) =>
                      void onUpdatePreferences({ clipboardClearSeconds: Number(e.target.value) })
                    }
                    className="min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-900/90 px-3.5 py-2 text-base sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  >
                    {CLIPBOARD_CLEAR_VALUES.map((secs) => (
                      <option key={secs} value={String(secs)}>
                        {t.clipboardClearOptions[secs]}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Biometric Lock (WebAuthn / Passkey — Offline Master Password mode only) */}
                {authVisibility.showMasterPassword && (
                <div
                  id="settings-biometric"
                  className="space-y-2.5 sm:space-y-3 border-t border-slate-200/75 dark:border-white/10 pt-4 scroll-mt-6"
                >
                  <div className="flex flex-col gap-2.5 sm:gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {t.settingsBiometricTitle}
                        </p>
                        {metadata.biometric?.enabled && (
                          <span
                            data-status-pill="true"
                            className="rounded-lg bg-teal-500/12 px-2 py-0.5 text-[13px] sm:text-[11px] font-semibold text-teal-800 dark:bg-teal-400/15 dark:text-teal-200"
                          >
                            {t.settingsBiometricEnabledBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {t.settingsBiometricSubtitle}
                      </p>
                    </div>

                    {biometricSupported || metadata.biometric?.enabled ? (
                      <button
                        type="button"
                        disabled={biometricBusy}
                        onClick={() => void handleToggleBiometric()}
                        className={`inline-flex min-h-[48px] sm:min-h-[44px] max-w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-center text-[14px] sm:text-xs font-semibold transition-colors shrink-0 disabled:opacity-50 ${
                          metadata.biometric?.enabled
                            ? 'border border-slate-200/80 dark:border-white/12 bg-white dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                            : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 shadow-xs'
                        }`}
                      >
                        <Fingerprint className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {metadata.biometric?.enabled
                            ? t.settingsBiometricDisableCta
                            : t.settingsBiometricEnableCta}
                        </span>
                      </button>
                    ) : null}
                  </div>

                  {metadata.biometric?.enabled && (
                    <p className="text-[13.5px] sm:text-xs leading-relaxed text-teal-800 dark:text-teal-300">
                      {metadata.biometric.prfEnabled && metadata.biometricEnvelope
                        ? t.settingsBiometricPrfHint
                        : t.settingsBiometricSessionHint}
                    </p>
                  )}

                  {!biometricSupported && !metadata.biometric?.enabled && (
                    <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {t.settingsBiometricUnavailable}
                    </p>
                  )}

                  {biometricError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3 text-[13.5px] sm:text-xs font-medium text-red-800 dark:text-red-200"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                        aria-hidden="true"
                      />
                      <span>{biometricError}</span>
                    </div>
                  )}
                </div>
                )}

                {/* Progressive Failed-Unlock Cooldown Status (Offline Master Password mode only) */}
                {authVisibility.showMasterPassword && (
                <div className="border-t border-slate-200/75 dark:border-white/10 pt-4">
                  <div className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03] p-3.5 sm:p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[14.5px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {t.settingsCooldownTitle}
                      </p>
                      <span
                        data-status-pill="true"
                        className="rounded-lg bg-teal-500/12 px-2 py-0.5 font-mono text-[13px] sm:text-[11px] font-semibold text-teal-800 dark:bg-teal-400/15 dark:text-teal-200 tabular-nums"
                      >
                        {t.settingsCooldownActiveBadge}
                      </span>
                    </div>
                    <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {t.settingsCooldownDesc}
                    </p>
                    <p className="font-mono text-[13px] sm:text-[11px] font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                      {t.settingsCooldownStatus(metadata.failedAttempts)}
                    </p>
                  </div>
                </div>
                )}

                {/* Change Master Password (Offline mode only; completely hidden in Google mode) */}
                {authVisibility.showMasterPassword && (
                <div className="space-y-3 sm:space-y-4 border-t border-slate-200/75 dark:border-white/10 pt-4">
                  <div className="flex flex-col gap-2.5 sm:gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.settingsChangePasswordTitle}
                      </p>
                      <p className="mt-0.5 text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {t.settingsChangePasswordSubtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowChangePassword((prev) => !prev);
                        setChangePasswordError(null);
                        setChangePasswordSuccess(false);
                      }}
                      className="inline-flex min-h-[48px] sm:min-h-[44px] max-w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white dark:bg-slate-800/80 px-4 py-2 text-center text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                    >
                      <KeyRound
                        className="h-4 w-4 text-teal-700 dark:text-teal-300 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{showChangePassword ? t.cancel : t.settingsChangePasswordCta}</span>
                    </button>
                  </div>

                  {changePasswordSuccess && !showChangePassword && (
                    <div className="flex items-center gap-2 rounded-xl border border-teal-300/70 dark:border-teal-400/30 bg-teal-50/90 dark:bg-teal-500/15 px-3.5 py-2.5 text-[14px] sm:text-xs font-semibold text-teal-900 dark:text-teal-200">
                      <Check
                        className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300"
                        aria-hidden="true"
                      />
                      <span>{t.settingsChangePasswordSuccess}</span>
                    </div>
                  )}

                  {showChangePassword && (
                    <form
                      onSubmit={handleSubmitChangePassword}
                      className="rounded-xl border border-slate-200/75 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03] p-3.5 sm:p-4 space-y-3.5 sm:space-y-4"
                    >
                      <div className="space-y-1.5">
                        <label
                          htmlFor="change-current-password"
                          className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                        >
                          {t.settingsCurrentPasswordLabel}
                        </label>
                        <div className="relative">
                          <input
                            id="change-current-password"
                            type={showPasswords ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={currentPassword}
                            onChange={(e) => {
                              setCurrentPassword(e.target.value);
                              if (changePasswordError) setChangePasswordError(null);
                            }}
                            disabled={changingPassword}
                            aria-invalid={Boolean(changePasswordError)}
                            aria-describedby={
                              changePasswordError ? 'settings-change-password-error' : undefined
                            }
                            className="min-h-[48px] sm:min-h-[44px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-950/60 pl-3.5 pr-12 py-2.5 sm:py-2 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPasswords((p) => !p)}
                            aria-label={showPasswords ? t.hidePassword : t.showPassword}
                            className="absolute inset-y-0 right-0 flex min-w-[48px] sm:min-w-[44px] items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                          >
                            {showPasswords ? (
                              <EyeOff className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="change-new-password"
                            className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                          >
                            {t.newMasterPasswordLabel}
                          </label>
                          <input
                            id="change-new-password"
                            type={showPasswords ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={(e) => {
                              setNewPassword(e.target.value);
                              if (changePasswordError) setChangePasswordError(null);
                            }}
                            disabled={changingPassword}
                            aria-invalid={Boolean(changePasswordError)}
                            aria-describedby={
                              changePasswordError ? 'settings-change-password-error' : undefined
                            }
                            className="min-h-[48px] sm:min-h-[44px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-950/60 px-3.5 py-2.5 sm:py-2 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                          />
                          <div className="pt-1 space-y-1">
                            <div className="flex items-center justify-between text-[13px] sm:text-[11px]">
                              <span className="text-slate-500 dark:text-slate-400">
                                {t.strengthLabel}
                              </span>
                              <span className="font-semibold text-slate-700 dark:text-slate-200">
                                {t.strengthLevels[newStrength.level]}
                              </span>
                            </div>
                            <div className="grid grid-cols-4 gap-1">
                              {[1, 2, 3, 4].map((seg) => (
                                <span
                                  key={seg}
                                  className={`h-1.5 rounded-full ${
                                    newStrength.score >= seg
                                      ? strengthBarColors[newStrength.score]
                                      : 'bg-slate-200 dark:bg-slate-700'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="change-confirm-password"
                            className="block text-[14.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
                          >
                            {t.confirmNewMasterPasswordLabel}
                          </label>
                          <input
                            id="change-confirm-password"
                            type={showPasswords ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={confirmNewPassword}
                            onChange={(e) => {
                              setConfirmNewPassword(e.target.value);
                              if (changePasswordError) setChangePasswordError(null);
                            }}
                            disabled={changingPassword}
                            aria-invalid={Boolean(changePasswordError)}
                            aria-describedby={
                              changePasswordError ? 'settings-change-password-error' : undefined
                            }
                            className="min-h-[48px] sm:min-h-[44px] w-full rounded-xl border border-slate-300/80 dark:border-white/15 bg-white dark:bg-slate-950/60 px-3.5 py-2.5 sm:py-2 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                          />
                        </div>
                      </div>

                      {metadata.recoveryKeyConfigured && (
                        <p className="text-[13.5px] sm:text-xs leading-relaxed text-teal-800 dark:text-teal-300">
                          {t.settingsRecoveryPreservedNote}
                        </p>
                      )}

                      {changePasswordError && (
                        <div
                          id="settings-change-password-error"
                          role="alert"
                          className="flex items-start gap-2 rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3 text-[14px] sm:text-xs font-medium leading-relaxed text-red-800 dark:text-red-200"
                        >
                          <AlertCircle
                            className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                            aria-hidden="true"
                          />
                          <span>{changePasswordError}</span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          disabled={changingPassword}
                          className="inline-flex min-h-[48px] sm:min-h-[44px] max-w-full items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-5 py-2.5 sm:py-2 text-center text-[14.5px] sm:text-xs font-semibold text-white dark:text-slate-950 shadow-xs transition-colors disabled:opacity-50"
                        >
                          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            {changingPassword
                              ? t.settingsChangingPasswordCta
                              : t.settingsChangePasswordSubmit}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
                )}
              </section>

              {/* Encrypted Cloud Sync Quick Entry (Opens Backup & Sync / Cloud Sync detail) */}
              <section className="msi-list-group overflow-hidden">
                <button
                  type="button"
                  data-settings-cloud-sync-entry="true"
                  onClick={() => selectCategory('backup-sync')}
                  className="flex min-h-[58px] sm:min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/90 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="msi-icon-tile h-9 w-9 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                      <Cloud className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.settingsSecurityCloudSyncEntryTitle}
                      </p>
                      <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                        {isGoogleMode
                          ? t.settingsSecurityCloudSyncEntryDescGoogle
                          : t.settingsSecurityCloudSyncEntryDescOffline}
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4.5 w-4.5 shrink-0 text-slate-400 dark:text-slate-400"
                    aria-hidden="true"
                  />
                </button>
              </section>

              {/* Roadmap & Security Previews Hub (Preview-Only · Visible in both Offline & Google modes) */}
              <section
                aria-labelledby="settings-roadmap-hub-heading"
                data-settings-roadmap-hub="true"
                className="space-y-2"
              >
                <div className="px-1 space-y-0.5">
                  <h2 id="settings-roadmap-hub-heading" className="msi-section-title">
                    {t.settingsRoadmapHubTitle}
                  </h2>
                  <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {t.settingsRoadmapHubSubtitle}
                  </p>
                </div>

                <div className="msi-list-group overflow-hidden">
                  <button
                    type="button"
                    data-roadmap-row="cloud-sync"
                    onClick={() => setRoadmapModalTab('cloud-sync')}
                    className="flex min-h-[58px] sm:min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/90 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="msi-icon-tile h-9 w-9 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                        <Cloud className="h-4.5 w-4.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[15px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {t.settingsRoadmapCloudSyncTitle}
                        </p>
                        <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                          {t.settingsRoadmapCloudSyncSub}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className="h-4.5 w-4.5 shrink-0 text-slate-400 dark:text-slate-400"
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    data-roadmap-row="photo-key"
                    onClick={() => setRoadmapModalTab('photo-key')}
                    className="flex min-h-[58px] sm:min-h-[54px] w-full items-center justify-between gap-3 border-t border-slate-200/75 dark:border-white/10 px-4 py-3 text-left transition-colors hover:bg-slate-50/90 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="msi-icon-tile h-9 w-9 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                        <ImageIcon className="h-4.5 w-4.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[15px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {t.settingsRoadmapPhotoKeyTitle}
                        </p>
                        <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                          {t.settingsRoadmapPhotoKeySub}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className="h-4.5 w-4.5 shrink-0 text-slate-400 dark:text-slate-400"
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    data-roadmap-row="autofill"
                    onClick={() => setRoadmapModalTab('autofill')}
                    className="flex min-h-[58px] sm:min-h-[54px] w-full items-center justify-between gap-3 border-t border-slate-200/75 dark:border-white/10 px-4 py-3 text-left transition-colors hover:bg-slate-50/90 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="msi-icon-tile h-9 w-9 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                        <KeyRound className="h-4.5 w-4.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[15px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {t.settingsRoadmapAutofillTitle}
                        </p>
                        <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                          {t.settingsRoadmapAutofillSub}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className="h-4.5 w-4.5 shrink-0 text-slate-400 dark:text-slate-400"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* CATEGORY 2: APPEARANCE & LANGUAGE */}
          {currentCategory === 'appearance' && (
            <section className="msi-card rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-6">
              {/* Appearance Theme (Light Glass / Dark Glass) */}
              <div className="flex flex-col gap-2.5 sm:gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t.themeLabel}
                  </p>
                  <p className="mt-0.5 text-[13.5px] sm:text-xs text-slate-700 dark:text-slate-300">
                    {t.themeHint}
                  </p>
                </div>
                <div className="glass-inset inline-flex rounded-xl p-1 shrink-0">
                  <button
                    type="button"
                    aria-pressed={theme === 'light'}
                    onClick={() => onSetTheme('light')}
                    className={`inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[14.5px] sm:text-sm font-semibold transition-all whitespace-nowrap ${
                      theme === 'light'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <Sun className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
                    <span>{t.themeLight}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={theme === 'dark'}
                    onClick={() => onSetTheme('dark')}
                    className={`inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[14.5px] sm:text-sm font-semibold transition-all whitespace-nowrap ${
                      theme === 'dark'
                        ? 'bg-slate-800 text-teal-200 shadow-xs ring-1 ring-white/10'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <Moon className="h-4 w-4 text-teal-400 shrink-0" aria-hidden="true" />
                    <span>{t.themeDark}</span>
                  </button>
                </div>
              </div>

              <hr className="border-slate-200/70 dark:border-white/10" />

              {/* Language */}
              <div className="flex flex-col gap-2.5 sm:gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t.settingsLanguageLabel}
                  </p>
                  <p className="mt-0.5 text-[13.5px] sm:text-xs text-slate-700 dark:text-slate-300">
                    {t.settingsLanguageHint}
                  </p>
                </div>
                <div className="glass-inset inline-flex rounded-xl p-1 shrink-0">
                  <button
                    type="button"
                    aria-pressed={preferences.language === 'en'}
                    onClick={() => setLanguage('en')}
                    className={`min-h-[48px] sm:min-h-[44px] rounded-lg px-4 py-1.5 text-[15px] sm:text-sm font-semibold transition-all whitespace-nowrap ${
                      preferences.language === 'en'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    aria-pressed={preferences.language === 'bn'}
                    onClick={() => setLanguage('bn')}
                    className={`min-h-[48px] sm:min-h-[44px] rounded-lg px-4 py-1.5 text-[15px] sm:text-sm font-semibold transition-all whitespace-nowrap ${
                      preferences.language === 'bn'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    বাংলা
                  </button>
                </div>
              </div>

              <hr className="border-slate-200/70 dark:border-white/10" />

              {/* Opening Sound (local launch synthesis, default ON) */}
              <div
                id="settings-opening-sound"
                className="flex items-center justify-between gap-3.5 sm:gap-4 scroll-mt-6"
              >
                <label
                  htmlFor="switch-opening-sound"
                  className="min-w-0 flex-1 cursor-pointer select-none py-0.5"
                >
                  <span className="block text-[15.5px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t.settingsOpeningSoundLabel}
                  </span>
                  <span className="mt-0.5 block text-[13.5px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {t.settingsOpeningSoundHint}
                  </span>
                </label>
                <button
                  id="switch-opening-sound"
                  type="button"
                  role="switch"
                  data-mobile-switch="true"
                  aria-label={t.settingsOpeningSoundLabel}
                  aria-checked={effectiveOpeningSoundEnabled}
                  onClick={handleToggleOpeningSound}
                  className="inline-flex min-h-[48px] min-w-[60px] sm:min-h-[44px] sm:min-w-[52px] shrink-0 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                >
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-[32px] w-[56px] sm:h-7 sm:w-12 items-center rounded-full transition-colors ${
                      effectiveOpeningSoundEnabled
                        ? 'bg-teal-600 dark:bg-teal-500 ring-1 ring-teal-700/25 dark:ring-teal-300/30'
                        : 'bg-slate-300 dark:bg-slate-700 ring-1 ring-slate-400/60 dark:ring-white/20'
                    }`}
                  >
                    <span
                      className={`inline-block h-[24px] w-[24px] sm:h-5 sm:w-5 rounded-full bg-white shadow-sm transition-transform ${
                        effectiveOpeningSoundEnabled
                          ? 'translate-x-[28px] sm:translate-x-6'
                          : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </section>
          )}

          {/* CATEGORY 3: VAULT & DATA */}
          {currentCategory === 'vault-data' && (
            <div className="space-y-4 sm:space-y-5">
              {/* Trash, Vault Contents & Local Storage Health */}
              <section className="msi-card rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5">
                <div className="flex items-center gap-2.5">
                  <Database
                    className="h-5 w-5 text-teal-700 dark:text-teal-300 shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="text-[17px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
                    {t.settingsSectionHealthStorage}
                  </h2>
                </div>

                {/* Trash Shortcut */}
                <div
                  id="settings-trash"
                  data-settings-trash="true"
                  className="glass-inset flex items-center justify-between gap-3 rounded-xl p-3.5 sm:p-4 scroll-mt-6"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[15px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                      {t.navTrash}
                    </p>
                    <p className="text-[13.5px] sm:text-xs font-medium leading-snug text-slate-700 dark:text-slate-300">
                      {t.settingsTrashSubtitle}
                    </p>
                    <p className="font-mono text-[13.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                      {t.trashItemsCount(vault.trash.length)} · {t.trashRetentionShort}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenTrash}
                    className="inline-flex min-h-[48px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-3.5 py-2 text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.settingsOpenTrashCta}</span>
                  </button>
                </div>

                {/* Vault Contents + Storage Usage + Persistent Storage */}
                <dl
                  id="settings-storage-health"
                  className="glass-inset divide-y divide-slate-200/70 dark:divide-white/10 rounded-xl px-3.5 sm:px-4 text-[13.5px] sm:text-xs scroll-mt-6"
                >
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.settingsVaultContentsLabel}
                    </dt>
                    <dd className="text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {t.settingsVaultContentsSummary(
                        vault.notes.length,
                        vault.totpAccounts.length,
                        vault.trash.length
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.settingsStorageUsageLabel}
                    </dt>
                    <dd className="text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {storageHealth?.usageBytes !== null &&
                      storageHealth?.usageBytes !== undefined
                        ? `${formatBytes(storageHealth.usageBytes)}${
                            storageHealth.quotaBytes
                              ? ` / ${formatBytes(storageHealth.quotaBytes)}`
                              : ''
                          }`
                        : t.storagePersistedUnknown}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.storagePersistenceLabel}
                    </dt>
                    <dd className="text-right font-medium text-slate-800 dark:text-slate-200">
                      <span
                        className={
                          storageHealth?.persisted === true
                            ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                            : undefined
                        }
                      >
                        {persistenceLabel}
                      </span>
                    </dd>
                  </div>
                  {storageHealth && storageHealth.persisted !== true && (
                    <div className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {storageHealth.canRequestPersist
                          ? persistFeedback === 'denied'
                            ? isGoogleMode
                              ? t.storagePersistDeniedNoticeGoogle
                              : t.storagePersistDeniedNotice
                            : t.storagePersistedNo
                          : isGoogleMode
                            ? t.storagePersistUnsupportedNoticeGoogle
                            : t.storagePersistUnsupportedNotice}
                      </p>
                      {storageHealth.canRequestPersist && (
                        <button
                          type="button"
                          disabled={requestingPersist}
                          onClick={() => void handleRequestPersistentStorage()}
                          className="inline-flex min-h-[48px] sm:min-h-[44px] max-w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-teal-500/35 bg-teal-500/12 px-3.5 py-2 text-center text-[14px] sm:text-xs font-semibold text-teal-800 dark:text-teal-200 transition-colors hover:bg-teal-500/20 disabled:opacity-50"
                        >
                          <ShieldCheck
                            className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {requestingPersist
                              ? t.storageRequestingPersistCta
                              : t.storageRequestPersistCta}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                  {persistFeedback === 'granted' && storageHealth?.persisted === true && (
                    <div className="py-2.5">
                      <p
                        role="status"
                        className="flex items-start gap-1.5 text-[13.5px] sm:text-xs font-medium text-emerald-700 dark:text-emerald-300"
                      >
                        <Check
                          className="mt-0.5 h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{t.storagePersistGrantedNotice}</span>
                      </p>
                    </div>
                  )}
                </dl>

                {/* Browser Storage Caveat & PWA Install */}
                <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-2">
                  <p className="text-[14px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t.storageCaveatTitle}
                  </p>
                  <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {isGoogleMode ? t.storageCaveatBodyGoogle : t.storageCaveatBody}
                  </p>
                  <div className="pt-1">
                    <PWAInstallButton t={t} />
                  </div>
                </div>
              </section>

              {/* Google Session Controls (Google mode only; strictly isolated from Offline vault) */}
              {authVisibility.showGoogleAccountControls && (
                <section
                  data-settings-google-session="true"
                  className="msi-card rounded-2xl p-4 sm:p-6 space-y-3.5"
                >
                  <div className="flex items-start gap-3">
                    {googleProfile?.photoURL ? (
                      <img
                        src={googleProfile.photoURL}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="h-11 w-11 shrink-0 rounded-full border border-slate-200/80 object-cover dark:border-white/15"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300"
                      >
                        <Globe className="h-5 w-5" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[17px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
                          {googleProfile?.displayName || t.googleAccountSectionTitle}
                        </h2>
                        <span
                          data-status-pill="true"
                          className="inline-flex items-center rounded-full border border-teal-500/25 bg-teal-500/10 px-2.5 py-0.5 text-[13px] sm:text-xs font-semibold text-teal-800 dark:border-teal-400/25 dark:bg-teal-400/12 dark:text-teal-200"
                        >
                          {t.googleDeviceLocalBadge}
                        </span>
                      </div>
                      {googleProfile?.email && (
                        <p className="truncate text-[14px] sm:text-xs font-medium text-slate-800 dark:text-slate-200">
                          {googleProfile.email}
                        </p>
                      )}
                      <p className="text-[14px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {t.googleDeviceLocalStorageNote}
                      </p>
                      <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {t.googleAccountIsolationNote}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {onSwitchToOffline && (
                      <button
                        type="button"
                        data-settings-switch-offline="true"
                        onClick={onSwitchToOffline}
                        className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                      >
                        <HardDrive className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t.googleSwitchOfflineCta}</span>
                      </button>
                    )}
                    {onSignOutGoogle && (
                      <button
                        type="button"
                        data-settings-google-signout="true"
                        onClick={onSignOutGoogle}
                        className="inline-flex min-h-[48px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300/80 bg-white/90 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-slate-800 transition-colors hover:bg-white dark:border-white/15 dark:bg-slate-800/85 dark:text-slate-100 dark:hover:bg-slate-800"
                      >
                        <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t.googleSignOutCta}</span>
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* Danger Zone — Reset Local Vault (Offline mode only; hidden in Google mode) */}
              {authVisibility.showResetLocalVault && (
              <section className="msi-card rounded-2xl border-red-300/60 dark:border-red-400/25 p-4 sm:p-6 space-y-3">
                <h2 className="text-[17px] sm:text-base font-bold text-red-700 dark:text-red-400">
                  {t.dangerZoneTitle}
                </h2>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => {
                      setResetConfirmInput('');
                      setConfirmReset(true);
                    }}
                    className="min-h-[48px] sm:min-h-[44px] max-w-full rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 px-4 py-2 text-center text-[15px] sm:text-sm font-semibold text-red-700 dark:text-red-300 transition-colors hover:bg-red-100 dark:hover:bg-red-500/25"
                  >
                    {t.resetVaultButton}
                  </button>
                ) : (
                  <div className="rounded-xl border border-red-300/70 dark:border-red-400/30 bg-red-50/90 dark:bg-red-500/15 p-3.5 sm:p-4 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle
                        className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="space-y-1">
                        <p className="text-[15.5px] sm:text-sm font-semibold text-red-900 dark:text-red-200">
                          {t.resetVaultConfirmTitle}
                        </p>
                        <p className="text-[14px] sm:text-xs leading-relaxed text-red-800 dark:text-red-300">
                          {t.resetVaultConfirmBody}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="reset-vault-confirm-input"
                        className="block text-[14px] sm:text-xs font-semibold text-red-900 dark:text-red-200"
                      >
                        {t.resetVaultTypePrompt}
                      </label>
                      <input
                        id="reset-vault-confirm-input"
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        value={resetConfirmInput}
                        onChange={(e) => setResetConfirmInput(e.target.value)}
                        placeholder={t.resetVaultKeyword}
                        className="min-h-[48px] sm:min-h-[44px] w-full sm:max-w-xs rounded-xl border border-red-300/80 dark:border-red-400/35 bg-white/90 dark:bg-slate-950/70 px-3.5 py-2.5 sm:py-2 font-mono text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:border-red-600 dark:focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setResetConfirmInput('');
                          setConfirmReset(false);
                        }}
                        disabled={resetting}
                        className="min-h-[48px] sm:min-h-[44px] rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 py-2 text-[15px] sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        {t.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={handleReset}
                        disabled={resetting || !isResetConfirmed}
                        className="min-h-[48px] sm:min-h-[44px] rounded-xl bg-red-600 px-4 py-2 text-[15px] sm:text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                      >
                        {t.resetVaultConfirmAction}
                      </button>
                    </div>
                  </div>
                )}
              </section>
              )}
            </div>
          )}

          {/* CATEGORY 4: BACKUP & SYNC (Offline: Local Backup + Local Sync + Local-only Cloud explanation; Google: Opt-in E2EE Cloud Sync only) */}
          {authVisibility.showBackupSyncSettings && currentCategory === 'backup-sync' && (
            <div className="space-y-4 sm:space-y-5">
              {/* Opt-In Encrypted Cloud Sync (Google mode) OR Local-Only Explanation (Offline mode) */}
              <CloudSyncPanel
                authMode={authMode}
                language={language}
                googleProfile={googleProfile}
                isOnline={isOnline}
                syncPrefs={cloudSync?.prefs ?? DEFAULT_CLOUD_SYNC_LOCAL_PREFS}
                isSessionUnlocked={cloudSync?.isSessionUnlocked ?? false}
                remoteExists={cloudSync?.remoteExists ?? null}
                busy={cloudSync?.busy ?? false}
                errorCode={cloudSync?.errorCode ?? null}
                statusNotice={cloudSync?.statusNotice ?? null}
                conflictState={cloudSync?.conflictState ?? null}
                onCheckRemote={cloudSync?.onCheckRemote ?? (async () => {})}
                onSetupSync={cloudSync?.onSetupSync ?? (async () => ({ ok: false, code: 'not_signed_in' }))}
                onUnlockOrRestore={
                  cloudSync?.onUnlockOrRestore ?? (async () => ({ ok: false, code: 'not_signed_in' }))
                }
                onSyncNow={cloudSync?.onSyncNow ?? (async () => {})}
                onDisableSync={cloudSync?.onDisableSync ?? (() => {})}
                onLockSession={cloudSync?.onLockSession ?? (() => {})}
                onResolveConflict={cloudSync?.onResolveConflict ?? (async () => {})}
                onChangePassphrase={
                  cloudSync?.onChangePassphrase ?? (async () => ({ ok: false, code: 'not_signed_in' }))
                }
                onRotateRecoveryKey={
                  cloudSync?.onRotateRecoveryKey ?? (async () => ({ ok: false, code: 'not_signed_in' }))
                }
                onDeleteCloudCopy={
                  cloudSync?.onDeleteCloudCopy ?? (async () => ({ ok: false, code: 'not_signed_in' }))
                }
                onClearFeedback={cloudSync?.onClearFeedback ?? (() => {})}
                onOpenPreviewPlayground={() => setRoadmapModalTab('cloud-sync')}
              />

              {/* Encrypted Backup & Recovery Status Card (Offline mode only) */}
              {authVisibility.showExport && (
              <section
                id="settings-backup-summary"
                className="msi-card rounded-2xl p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300">
                      <HardDriveDownload className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-[17px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
                        {t.settingsBackupCardTitle}
                      </h2>
                      <p className="text-[14px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {t.settingsBackupCardDesc}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenBackup}
                    className="inline-flex min-h-[48px] sm:min-h-[44px] max-w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 px-4 py-2 text-center text-[14.5px] sm:text-xs font-semibold text-white dark:text-slate-950 shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                  >
                    <HardDriveDownload className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.settingsBackupOpenCta}</span>
                  </button>
                </div>

                <dl className="glass-inset divide-y divide-slate-200/70 dark:divide-white/10 rounded-xl px-3.5 sm:px-4 text-[13.5px] sm:text-xs">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.lastBackupLabel}
                    </dt>
                    <dd className="text-right">
                      <span
                        data-status-pill={
                          backupStatus.status === 'fresh'
                            ? 'up-to-date'
                            : backupStatus.status === 'overdue'
                              ? 'overdue'
                              : 'pending'
                        }
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono font-semibold tabular-nums ${
                          backupStatus.status === 'fresh'
                            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300'
                            : backupStatus.status === 'overdue'
                              ? 'border-red-500/25 bg-red-500/10 text-red-800 dark:border-red-400/25 dark:bg-red-400/12 dark:text-red-300'
                              : 'border-amber-500/30 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/14 dark:text-amber-200'
                        }`}
                      >
                        {formattedLastBackup
                          ? `${backupTagShort} · ${t.lastBackupTimestampLine(
                              formattedLastBackup,
                              relativeBackupAge
                            )}`
                          : `${backupTagShort} · ${t.lastBackupNever}`}
                      </span>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.settingsRecoveryKeyStatusLabel}
                    </dt>
                    <dd className="text-right">
                      <span
                        data-status-pill={metadata.recoveryKeyConfigured ? 'up-to-date' : 'pending'}
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold ${
                          metadata.recoveryKeyConfigured
                            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300'
                            : 'border-amber-500/30 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/14 dark:text-amber-200'
                        }`}
                      >
                        {metadata.recoveryKeyConfigured
                          ? t.settingsRecoveryConfiguredShort
                          : t.settingsRecoveryNotSetShort}
                      </span>
                    </dd>
                  </div>
                </dl>
              </section>
              )}

              {/* Local Device Sync Status Card (Offline mode only) */}
              {authVisibility.showSharing && (
              <section
                id="settings-sync-summary"
                className="msi-card rounded-2xl p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="msi-icon-tile h-10 w-10 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300">
                      <RefreshCw className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-[17px] sm:text-base font-bold text-slate-900 dark:text-slate-50">
                        {t.settingsSyncCardTitle}
                      </h2>
                      <p className="text-[14px] sm:text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {t.settingsSyncCardDesc}
                      </p>
                    </div>
                  </div>
                  {onOpenSync && (
                    <button
                      type="button"
                      onClick={onOpenSync}
                      className="inline-flex min-h-[48px] sm:min-h-[44px] max-w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/85 dark:bg-slate-800/85 px-4 py-2 text-center text-[14.5px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                    >
                      <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t.settingsSyncOpenCta}</span>
                    </button>
                  )}
                </div>

                <dl className="glass-inset divide-y divide-slate-200/70 dark:divide-white/10 rounded-xl px-3.5 sm:px-4 text-[13.5px] sm:text-xs">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.settingsSyncDeviceLabel}
                    </dt>
                    <dd className="text-right font-semibold text-slate-900 dark:text-slate-100 break-words">
                      {vault.deviceName}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.navSync}
                    </dt>
                    <dd className="text-right">
                      <span
                        data-status-pill={pendingSyncConflicts > 0 ? 'conflict' : 'up-to-date'}
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold tabular-nums ${
                          pendingSyncConflicts > 0
                            ? 'border-amber-500/30 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/14 dark:text-amber-200'
                            : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300'
                        }`}
                      >
                        {pendingSyncConflicts > 0
                          ? t.settingsSyncConflictsShort(pendingSyncConflicts)
                          : vault.syncHistory.length > 0
                            ? t.settingsSyncHistoryCount(vault.syncHistory.length)
                            : t.settingsSyncReadyShort}
                      </span>
                    </dd>
                  </div>
                </dl>
              </section>
              )}

              {/* Cloud Sync Decision Prep & Encrypted Preview Shortcut (Offline mode) */}
              {!isGoogleMode && (
              <section className="msi-list-group overflow-hidden">
                <button
                  type="button"
                  data-backup-cloud-sync-prep="true"
                  onClick={() => setRoadmapModalTab('cloud-sync')}
                  className="flex min-h-[58px] sm:min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/90 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="msi-icon-tile h-9 w-9 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                      <Cloud className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.settingsRoadmapCloudSyncTitle}
                      </p>
                      <p className="text-[13.5px] sm:text-xs text-slate-600 dark:text-slate-400">
                        {t.settingsRoadmapCloudSyncSub}
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4.5 w-4.5 shrink-0 text-slate-400 dark:text-slate-400"
                    aria-hidden="true"
                  />
                </button>
              </section>
              )}
            </div>
          )}

          {/* CATEGORY 4B: ADD OLD DOCUMENT (Dedicated Settings view in BOTH Google and Offline modes; Backup/Export/CSV/Sync remain hidden in Google mode) */}
          {authVisibility.showAiImport && currentCategory === 'ai-import' && (
            <div className="space-y-4 sm:space-y-5" data-settings-ai-import-view="true">
              <AiImportPanel
                t={t}
                language={language}
                existingEntries={vault.notes}
                customCategories={vault.customCategories ?? []}
                onImportEntries={
                  onImportAiEntries ??
                  (async () => ({ ok: false, added: 0, error: t.aiImportFailedError }))
                }
              />
            </div>
          )}

          {/* CATEGORY 5: SUPPORT & ABOUT */}
          {currentCategory === 'support-about' && (
            <div className="space-y-5 sm:space-y-6" data-settings-support-about="true">
              {/* About MSI LOCK */}
              <section aria-labelledby="settings-about-heading" className="space-y-2.5">
                <div className="flex items-center gap-2 px-1">
                  <Info
                    className="h-4 w-4 text-teal-700 dark:text-teal-300 shrink-0"
                    aria-hidden="true"
                  />
                  <h2 id="settings-about-heading" className="msi-section-title">
                    {t.aboutSectionTitle}
                  </h2>
                </div>

                <div className="msi-card p-4 sm:p-5 space-y-4">
                  {/* App Identity Header */}
                  <div className="flex items-start gap-3.5 sm:gap-4">
                    <BrandMark className="h-14 w-14 sm:h-16 sm:w-16 shrink-0" alt={t.appName} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                          {t.appName}
                        </h3>
                        <span
                          data-status-pill="true"
                          className="rounded-lg bg-teal-500/12 px-2 py-0.5 font-mono text-[13px] sm:text-xs font-semibold text-teal-800 dark:bg-teal-400/15 dark:text-teal-200 tabular-nums"
                        >
                          {t.aboutVersionLabel}
                        </span>
                      </div>
                      <p className="text-[15px] sm:text-sm font-semibold leading-snug text-slate-800 dark:text-slate-100 break-words">
                        {t.aboutTagline}
                      </p>
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px] sm:text-xs font-medium text-teal-800 dark:text-teal-300">
                        <span>{t.offlineLocalLabel}</span>
                        <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">{t.aboutByLine}</span>
                      </p>
                    </div>
                  </div>

                  {/* Meaning of MSI LOCK */}
                  <div className="rounded-xl border border-teal-500/20 dark:border-teal-400/20 bg-teal-50/55 dark:bg-teal-500/8 p-3.5 sm:p-4 space-y-1.5">
                    <h4 className="text-[13.5px] sm:text-xs font-bold uppercase tracking-wide text-teal-900 dark:text-teal-200">
                      {t.aboutNameMeaningTitle}
                    </h4>
                    <p className="text-[14px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      {t.aboutMsiMeaning}
                    </p>
                    <p className="text-[14px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      {t.aboutLockMeaning}
                    </p>
                  </div>

                  <p className="text-[14.5px] sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {t.aboutDescription}
                  </p>

                  {/* Developer & Owner Attribution */}
                  <div className="border-t border-slate-200/75 dark:border-white/10 pt-3.5 space-y-2">
                    <div className="flex items-start gap-2.5 text-[15px] sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                      <Building2
                        className="mt-0.5 h-4 w-4 text-teal-700 dark:text-teal-300 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words">{t.aboutOrganizationLine}</span>
                    </div>
                    <div className="flex items-start gap-2.5 text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200">
                      <UserCheck
                        className="mt-0.5 h-4 w-4 sm:h-3.5 sm:w-3.5 text-teal-700 dark:text-teal-300 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words">{t.aboutDeveloperLine}</span>
                    </div>
                    <p className="pl-6.5 text-[13.5px] sm:text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.aboutProfessionLine}
                    </p>
                    <div className="flex items-center gap-1.5 pl-6.5 text-[13.5px] sm:text-xs font-medium text-slate-700 dark:text-slate-300">
                      <MapPin
                        className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{t.aboutLocationLine}</span>
                    </div>
                    <div className="pt-1.5 pl-6.5">
                      <a
                        href={`mailto:${SUPPORT_EMAIL}`}
                        aria-label={appInfoBundle.supportEmailAriaLabel}
                        className="inline-flex min-h-[48px] sm:min-h-[44px] max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-teal-500/30 bg-teal-50/55 px-3.5 py-2 text-[13.5px] sm:text-xs font-semibold text-teal-900 transition-colors hover:border-teal-600/50 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-teal-400/30 dark:bg-teal-500/10 dark:text-teal-200 dark:hover:bg-teal-500/15"
                      >
                        <Mail
                          className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-300"
                          aria-hidden="true"
                        />
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {appInfoBundle.supportEmailLabel}:
                        </span>
                        <span className="font-mono break-all text-teal-800 dark:text-teal-200 underline decoration-teal-500/50 underline-offset-2">
                          {SUPPORT_EMAIL}
                        </span>
                      </a>
                    </div>
                  </div>

                  {/* Privacy Footer Note */}
                  <p className="border-t border-slate-200/75 dark:border-white/10 pt-3 text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {t.aboutPrivacyFooter}
                  </p>
                </div>
              </section>

              {/* Offline Legal, Security, Support & Changelog Hub — Serial List */}
              <section aria-labelledby="settings-docs-hub-heading" className="space-y-2">
                <div className="px-1 space-y-0.5">
                  <h2 id="settings-docs-hub-heading" className="msi-section-title">
                    {t.aboutDocsHubTitle}
                  </h2>
                  <p className="text-[13.5px] sm:text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {t.aboutDocsHubSubtitle}
                  </p>
                </div>

                <div className="msi-list-group overflow-hidden" data-trust-docs-list="true">
                  {APP_INFO_TABS.map((tabId) => {
                    const TabIcon =
                      tabId === 'privacy'
                        ? Lock
                        : tabId === 'terms'
                          ? FileText
                          : tabId === 'support'
                            ? HelpCircle
                            : tabId === 'security'
                              ? ShieldCheck
                              : History;
                    return (
                      <button
                        key={tabId}
                        type="button"
                        data-trust-doc-row={tabId}
                        onClick={() => setInfoModalTab(tabId)}
                        className="flex min-h-[54px] sm:min-h-[50px] w-full items-center justify-between gap-3 border-t border-slate-200/75 dark:border-white/10 first:border-t-0 px-4 py-3 text-left transition-colors hover:bg-slate-50/90 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="msi-icon-tile h-9 w-9 shrink-0 bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                            <TabIcon className="h-4.5 w-4.5" aria-hidden="true" />
                          </span>
                          <span className="truncate text-[15px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {appInfoBundle.tabs[tabId]}
                          </span>
                        </div>
                        <ChevronRight
                          className="h-4.5 w-4.5 shrink-0 text-slate-400 dark:text-slate-400"
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Schema & Technical App Specs — Serial List */}
              <section aria-labelledby="settings-schema-specs-heading" className="space-y-2">
                <div className="flex items-center gap-2 px-1">
                  <ShieldCheck
                    className="h-4 w-4 text-teal-700 dark:text-teal-300 shrink-0"
                    aria-hidden="true"
                  />
                  <h2 id="settings-schema-specs-heading" className="msi-section-title">
                    {t.settingsSectionSchemaInfo}
                  </h2>
                </div>

                <dl className="msi-list-group divide-y divide-slate-200/75 dark:divide-white/10 px-4 text-[14px] sm:text-xs">
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.appVersionLabel}
                    </dt>
                    <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatShortVersion(language)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.schemaVersionLabel}
                    </dt>
                    <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      Schema v{metadata.schemaVersion}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.encryptionSpecLabel}
                    </dt>
                    <dd className="text-right font-mono font-medium text-slate-900 dark:text-slate-100 break-words">
                      {t.encryptionSpecValue}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.kdfSpecLabel}
                    </dt>
                    <dd className="text-right font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {metadata.kdf.algorithm}-{metadata.kdf.hash} (
                      {metadata.kdf.iterations.toLocaleString(
                        language === 'bn' ? 'bn-BD' : 'en-US'
                      )}
                      )
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="font-medium text-slate-700 dark:text-slate-300">
                      {t.settingsPwaStatusLabel}
                    </dt>
                    <dd>
                      <span
                        data-status-pill="true"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/12 px-2.5 py-1 text-right font-semibold text-teal-900 dark:bg-teal-400/15 dark:text-teal-200"
                      >
                        {isOnline ? (
                          <Wifi className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {isStandalonePwa
                            ? t.settingsPwaInstalledStatus
                            : isOnline
                              ? t.settingsPwaOfflineReadyStatus
                              : t.offlineShort}
                        </span>
                      </span>
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          )}
        </div>
      )}

      <AppInfoModal
        open={infoModalTab !== null}
        initialTab={infoModalTab ?? 'privacy'}
        language={language}
        onClose={() => setInfoModalTab(null)}
      />

      <RoadmapPreviewModal
        open={roadmapModalTab !== null}
        initialTab={roadmapModalTab ?? 'cloud-sync'}
        language={language}
        onClose={() => setRoadmapModalTab(null)}
      />
    </div>
  );
};
