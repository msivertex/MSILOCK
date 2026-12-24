export const CURRENT_SCHEMA_VERSION = 5;

export type AppLanguage = 'en' | 'bn';

export type VaultCategoryId = 'social' | 'email' | 'bank' | 'diary' | 'code' | 'note';

export type CustomCategoryIconId =
  | 'folder'
  | 'briefcase'
  | 'home'
  | 'wallet'
  | 'key'
  | 'shield'
  | 'globe'
  | 'heart'
  | 'graduation-cap'
  | 'plane'
  | 'shopping-bag'
  | 'wrench'
  | 'music'
  | 'gamepad'
  | 'bookmark'
  | 'sparkles';

export type CustomCategoryColorId =
  | 'teal'
  | 'indigo'
  | 'rose'
  | 'emerald'
  | 'amber'
  | 'sky'
  | 'violet'
  | 'slate';

/**
 * User-defined custom category stored encrypted inside VaultPayload (Schema v5 backward-compatible).
 * Only allowlisted iconId and colorId values are accepted; unknown values fall back to safe defaults.
 */
export interface CustomCategory {
  id: string;
  name: string;
  description?: string;
  iconId: CustomCategoryIconId;
  colorId: CustomCategoryColorId;
  createdAt: number;
  updatedAt: number;
  revision: number;
}

export type VaultCardDensity = 'comfortable' | 'compact';

export interface VaultPreferences {
  autoLockMinutes: number; // default 5 (0 = never)
  lockOnHide: boolean;
  language: AppLanguage;
  clipboardClearSeconds: number; // default 30 (0 = off)
  // Optional non-secret UX preferences & timestamps (Schema v5 backward-compatible; never contains secrets)
  vaultCardDensity?: VaultCardDensity;
  onboardingCompletedAt?: number | null;
  onboardingDismissedAt?: number | null;
  checklistDismissedAt?: number | null;
  lockOnHideReviewedAt?: number | null;
}

export interface BiometricConfig {
  enabled: boolean;
  credentialIdBase64: string;
  prfSaltBase64: string;
  prfEnabled: boolean;
  registeredAt: number;
}

export interface KdfParams {
  algorithm: 'PBKDF2';
  hash: 'SHA-256';
  iterations: number;
  saltBase64: string;
}

export interface CipherParams {
  algorithm: 'AES-GCM';
  keyLength: 256;
  ivBytes: 12;
}

/**
 * AES-256-GCM wrapped 256-bit Data Encryption Key envelope.
 * Allows unlocking/re-encrypting the vault via Master Password, 24-char Recovery Key,
 * or WebAuthn PRF biometric key without ever storing plaintext secrets or raw keys in persistent storage.
 */
export interface WrappedKeyEnvelope {
  ivBase64: string;
  wrappedKeyBase64: string;
  kdf?: KdfParams;
  createdAt: number;
}

/**
 * Non-secret metadata stored in IndexedDB.
 * Never contains Master Password, Recovery Key, TOTP secrets, or raw derived keys.
 */
export interface VaultMetadata {
  id: 'meta';
  schemaVersion: number;
  kdf: KdfParams;
  cipher: CipherParams;
  createdAt: number;
  updatedAt: number;
  lastUnlockedAt: number | null;
  failedAttempts: number;
  lockedUntil: number | null;
  preferences: VaultPreferences;

  // Step 3: Non-secret recovery & backup metadata
  recoveryKeyConfigured: boolean;
  recoveryKeyVerifiedAt: number | null;
  lastBackupAt: number | null;
  backupReminderDismissedAt: number | null;
  masterEnvelope: WrappedKeyEnvelope | null;
  recoveryEnvelope: WrappedKeyEnvelope | null;

  // Optional local WebAuthn biometric lock metadata (non-secret)
  biometric?: BiometricConfig | null;
  biometricEnvelope?: WrappedKeyEnvelope | null;
}

/**
 * Ciphertext record stored in IndexedDB.
 * Every save writes a fresh random 12-byte IV.
 */
export interface EncryptedVaultRecord {
  id: 'primary';
  schemaVersion: number;
  ivBase64: string;
  ciphertextBase64: string;
  updatedAt: number;
}

/**
 * Structured category-specific fields stored encrypted inside the vault payload.
 */
export interface VaultEntryFields {
  // Social Media / Email
  platform?: string;
  registrationContact?: string;
  username?: string;
  email?: string;
  password?: string;
  website?: string;
  provider?: string;
  recoveryInfo?: string;
  phoneNumber?: string;

  // Bank
  bankName?: string;
  accountHolder?: string;
  accountNumber?: string;
  cardNumber?: string;
  routingNumber?: string;
  routingOrBranch?: string;
  iban?: string;
  swiftBic?: string;
  pinOrPassword?: string;

  // Diary
  entryDate?: string;
  mood?: string;

  // Code
  codeLanguage?: string;
  secretValue?: string;
}

/**
 * Encrypted vault entry (Schema v2–v4, backward-compatible with Step 1 notes).
 */
export interface VaultNote {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  /** Optional timestamp (ms) of the last known password/PIN/secret change (Schema v5 backward-compatible). */
  passwordUpdatedAt?: number;
  isFavorite: boolean;
  categoryId: VaultCategoryId;
  customCategoryId?: string; // Optional reference to a CustomCategory (Schema v5 backward-compatible)
  revision: number;
  fields: VaultEntryFields;
  tags?: string[]; // Optional normalized lowercase tags (Schema v5 backward-compatible)
}

export type VaultEntry = VaultNote;

/**
 * Step 4: In-App TOTP 2FA Account — stored strictly encrypted inside VaultPayload.
 */
export type TotpAlgorithm = 'SHA-1' | 'SHA-256';

export interface TotpAccount {
  id: string;
  issuer: string;
  accountLabel: string;
  secretBase32: string; // Stored strictly inside AES-256-GCM encrypted payload
  algorithm: TotpAlgorithm;
  digits: 6 | 8;
  period: number; // typically 30 seconds
  linkedEntryId?: string; // Optional link to a login VaultEntry (Schema v5 backward-compatible)
  tags?: string[]; // Optional normalized lowercase tags (Schema v5 backward-compatible)
  createdAt: number;
  updatedAt: number;
  revision: number;
}

/**
 * Step 4: Local Wi-Fi / Hotspot Sync History & Conflict Log (stored encrypted inside VaultPayload).
 */
export type SyncTransportMode = 'lan-webrtc' | 'local-package';
export type SyncAttemptStatus = 'success' | 'conflict' | 'cancelled';
export type ConflictResolutionChoice = 'keepLocal' | 'acceptIncoming' | 'keepBoth';

export interface SyncHistoryRecord {
  id: string;
  timestamp: number;
  peerDeviceName: string;
  transport: SyncTransportMode;
  status: SyncAttemptStatus;
  addedEntries: number;
  updatedEntries: number;
  mergedTotp: number;
  conflictCount: number;
  note?: string;
}

export interface SyncConflictItem {
  id: string;
  itemType: 'entry' | 'totp';
  itemId: string;
  title: string;
  peerDeviceName: string;
  detectedAt: number;
  status: 'pending' | 'resolved';
  resolution?: ConflictResolutionChoice;
  resolvedAt?: number;
  localEntry?: VaultEntry;
  incomingEntry?: VaultEntry;
  localTotp?: TotpAccount;
  incomingTotp?: TotpAccount;
}

/**
 * Step 5: 30-Day Trash Retention item (stored encrypted inside VaultPayload).
 */
export interface TrashItem {
  id: string;
  itemType: 'entry' | 'totp';
  deletedAt: number;
  entry?: VaultEntry;
  totp?: TotpAccount;
}

/**
 * Plaintext vault payload — exists ONLY in memory while unlocked.
 */
export interface VaultPayload {
  schemaVersion: number;
  vaultId: string;
  createdAt: number;
  updatedAt: number;
  notes: VaultEntry[];

  // Step 4 encrypted fields
  deviceName: string;
  totpAccounts: TotpAccount[];
  syncHistory: SyncHistoryRecord[];
  conflicts: SyncConflictItem[];

  // Step 5 encrypted 30-day Trash retention
  trash: TrashItem[];

  // Optional user-defined custom categories with curated icons & colors (Schema v5 backward-compatible)
  customCategories?: CustomCategory[];
}

export interface SelfkeepBackupFile {
  format: 'selfkeep-encrypted-backup';
  appName: 'Selfkeep';
  schemaVersion: number;
  exportedAt: number;
  kdf: KdfParams;
  cipher: CipherParams;
  ivBase64: string;
  ciphertextBase64: string;
}

export interface SelfkeepSyncEnvelope {
  format: 'selfkeep-local-sync';
  appName: 'Selfkeep';
  schemaVersion: number;
  createdAt: number;
  senderDeviceName: string;
  kdf: KdfParams;
  cipher: CipherParams;
  ivBase64: string;
  ciphertextBase64: string;
}

export type NoteSortOption = 'updatedDesc' | 'updatedAsc' | 'titleAsc' | 'createdDesc';
export type NoteFilterOption = 'all' | 'favorites' | 'health';

export type NavSection = 'notes' | 'categories' | 'totp' | 'backup' | 'sync' | 'trash' | 'settings';
