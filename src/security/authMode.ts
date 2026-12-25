import type {
  AppLanguage,
  NavSection,
  VaultMetadata,
  VaultPayload,
} from '../types/vault';
import { CURRENT_SCHEMA_VERSION } from '../types/vault';
import { isFirebaseConfigured } from '../firebase';
import type {
  SecurityChecklistActionId,
  SecurityChecklistItemId,
} from './securityChecklist';

export type AuthMode = 'offline' | 'google';

export interface GoogleAuthStatus {
  available: boolean;
  provider: 'none' | 'firebase' | 'oauth';
  reasonCode: 'ready' | 'preview_not_configured';
}

export interface GoogleSessionProfile {
  uid: string;
  displayName: string;
  email: string | null;
  photoURL?: string | null;
  provider: 'google';
  signedInAt: number;
}

export interface AuthFeatureVisibility {
  mode: AuthMode;
  showExport: boolean;
  showImport: boolean;
  showAiImport: boolean;
  showSharing: boolean;
  showMasterPassword: boolean;
  showRecovery: boolean;
  showBackupNav: boolean;
  showSyncNav: boolean;
  showBackupSyncSettings: boolean;
  showCloudSync: boolean;
  showBackupReminderBanner: boolean;
  showResetLocalVault: boolean;
  showGoogleAccountControls: boolean;
}

/**
 * Checks whether Firebase Authentication (Google provider) is configured
 * via the attached firebase-applet-config.json or Vite env vars.
 */
export function getGoogleAuthStatus(): GoogleAuthStatus {
  if (isFirebaseConfigured()) {
    return {
      available: true,
      provider: 'firebase',
      reasonCode: 'ready',
    };
  }

  const env =
    typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string | undefined> }).env
      ? (import.meta as { env?: Record<string, string | undefined> }).env ?? {}
      : {};

  const firebaseKey = (env.VITE_FIREBASE_API_KEY ?? '').trim();
  const firebaseAuthDomain = (env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim();
  if (
    firebaseKey.length > 0 &&
    firebaseAuthDomain.length > 0 &&
    !firebaseKey.startsWith('MY_')
  ) {
    return {
      available: true,
      provider: 'firebase',
      reasonCode: 'ready',
    };
  }

  const googleClientId = (env.VITE_GOOGLE_OAUTH_CLIENT_ID ?? '').trim();
  if (googleClientId.length > 0 && !googleClientId.startsWith('MY_')) {
    return {
      available: true,
      provider: 'oauth',
      reasonCode: 'ready',
    };
  }

  return {
    available: false,
    provider: 'none',
    reasonCode: 'preview_not_configured',
  };
}

/**
 * Single source of truth for Google-mode vs Offline-mode feature visibility.
 *
 * When `mode === 'google'`, local Export / Encrypted Backup, CSV Import, Backup Restore,
 * Local Device Sync, Master Password, and Offline Recovery Key remain completely hidden.
 * Optional zero-knowledge Google Encrypted Cloud Sync (`showCloudSync`) is available
 * strictly in Google mode (opt-in, OFF by default) under Settings -> Backup & Sync.
 * Offline mode stays strictly local-only (`showCloudSync: false`).
 */
export function getAuthFeatureVisibility(mode: AuthMode): AuthFeatureVisibility {
  if (mode === 'google') {
    return {
      mode: 'google',
      showExport: false,
      showImport: false,
      showAiImport: true,
      showSharing: false,
      showMasterPassword: false,
      showRecovery: false,
      showBackupNav: false,
      showSyncNav: false,
      showBackupSyncSettings: true,
      showCloudSync: true,
      showBackupReminderBanner: false,
      showResetLocalVault: false,
      showGoogleAccountControls: true,
    };
  }

  return {
    mode: 'offline',
    showExport: true,
    showImport: true,
    showAiImport: true,
    showSharing: true,
    showMasterPassword: true,
    showRecovery: true,
    showBackupNav: true,
    showSyncNav: true,
    showBackupSyncSettings: true,
    showCloudSync: false,
    showBackupReminderBanner: true,
    showResetLocalVault: true,
    showGoogleAccountControls: false,
  };
}

export function canAccessNavSectionInAuthMode(
  section: NavSection,
  mode: AuthMode
): boolean {
  const vis = getAuthFeatureVisibility(mode);
  if (section === 'backup') return vis.showBackupNav;
  if (section === 'sync') return vis.showSyncNav;
  return true;
}

export function canAccessSettingsCategoryInAuthMode(
  category: string | null,
  mode: AuthMode
): boolean {
  if (category === null) return true;
  const vis = getAuthFeatureVisibility(mode);
  if (category === 'backup-sync') return vis.showBackupSyncSettings;
  if (category === 'ai-import') return vis.showAiImport;
  return true;
}

export function isChecklistItemVisibleInAuthMode(
  itemId: SecurityChecklistItemId,
  mode: AuthMode
): boolean {
  const vis = getAuthFeatureVisibility(mode);
  if (itemId === 'recoveryKey') return vis.showRecovery;
  if (itemId === 'encryptedBackup') return vis.showExport;
  if (
    itemId === 'biometricUnlock' ||
    itemId === 'autoLock' ||
    itemId === 'lockOnHide'
  ) {
    return vis.showMasterPassword;
  }
  return true;
}

export function isChecklistActionAllowedInAuthMode(
  action: SecurityChecklistActionId,
  mode: AuthMode
): boolean {
  const vis = getAuthFeatureVisibility(mode);
  if (action === 'open-backup-recovery') return vis.showRecovery && vis.showBackupNav;
  if (action === 'open-backup-export') return vis.showExport && vis.showBackupNav;
  if (
    action === 'open-settings-biometric' ||
    action === 'open-settings-autolock' ||
    action === 'open-settings-lockonhide'
  ) {
    return vis.showMasterPassword;
  }
  return true;
}

/**
 * Creates a strictly isolated Google-mode state container backed by the
 * separate device-local encrypted Google vault (never reads from, merges with,
 * overwrites, or exposes the local offline IndexedDB vault).
 */
export function createIsolatedGoogleSessionState(
  language: AppLanguage,
  profile: GoogleSessionProfile,
  now = Date.now(),
  existingPayload?: VaultPayload
): {
  mode: 'google';
  profile: GoogleSessionProfile;
  metadata: VaultMetadata;
  payload: VaultPayload;
} {
  const metadata: VaultMetadata = {
    id: 'meta',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    kdf: {
      algorithm: 'PBKDF2',
      hash: 'SHA-256',
      iterations: 310_000,
      saltBase64: '',
    },
    cipher: {
      algorithm: 'AES-GCM',
      keyLength: 256,
      ivBytes: 12,
    },
    createdAt: existingPayload?.createdAt ?? now,
    updatedAt: existingPayload?.updatedAt ?? now,
    lastUnlockedAt: now,
    failedAttempts: 0,
    lockedUntil: null,
    preferences: {
      autoLockMinutes: 5,
      lockOnHide: false,
      language,
      clipboardClearSeconds: 30,
      vaultCardDensity: 'comfortable',
    },
    recoveryKeyConfigured: false,
    recoveryKeyVerifiedAt: null,
    lastBackupAt: null,
    backupReminderDismissedAt: null,
    masterEnvelope: null,
    recoveryEnvelope: null,
    biometric: null,
    biometricEnvelope: null,
  };

  const payload: VaultPayload = existingPayload ?? {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    vaultId: `google-isolated-${profile.uid}`,
    createdAt: now,
    updatedAt: now,
    notes: [],
    deviceName: profile.displayName || 'Google Session',
    totpAccounts: [],
    syncHistory: [],
    conflicts: [],
    trash: [],
    customCategories: [],
  };

  return {
    mode: 'google',
    profile,
    metadata,
    payload,
  };
}
