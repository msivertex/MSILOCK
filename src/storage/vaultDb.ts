import {
  CURRENT_SCHEMA_VERSION,
  type AppLanguage,
  type EncryptedVaultRecord,
  type VaultMetadata,
  type VaultPreferences,
} from '../types/vault';

const DB_NAME = 'selfkeep_local_vault';
const DB_VERSION = 1;
const STORE_META = 'metadata';
const STORE_VAULT = 'vault';
const META_KEY = 'meta';
const VAULT_KEY = 'primary';

export const DEFAULT_PREFERENCES: VaultPreferences = {
  autoLockMinutes: 5,
  lockOnHide: false,
  language: 'en',
  clipboardClearSeconds: 30,
};

export type VaultStorageErrorCode = 'stale_vault' | 'quota_exceeded' | 'storage_error';

export class VaultStorageError extends Error {
  readonly code: VaultStorageErrorCode;

  constructor(code: VaultStorageErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'VaultStorageError';
    this.code = code;
    if (cause !== undefined) {
      (this as { cause?: unknown }).cause = cause;
    }
  }
}

export function isStorageQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  if (err instanceof VaultStorageError && err.code === 'quota_exceeded') {
    return true;
  }

  const candidate = err as {
    name?: unknown;
    code?: unknown;
    message?: unknown;
    cause?: unknown;
  };
  if (
    candidate.name === 'QuotaExceededError' ||
    candidate.name === 'NS_ERROR_DOM_QUOTA_REACHED'
  ) {
    return true;
  }
  if (candidate.code === 22 || candidate.code === 1014) {
    return true;
  }
  if (
    typeof candidate.message === 'string' &&
    /quota|storage full|disk full|not enough space/i.test(candidate.message)
  ) {
    return true;
  }
  if (candidate.cause && candidate.cause !== err) {
    return isStorageQuotaError(candidate.cause);
  }
  return false;
}

function normalizeStorageError(err: unknown, fallbackMessage: string): Error {
  if (err instanceof VaultStorageError) return err;
  if (isStorageQuotaError(err)) {
    return new VaultStorageError(
      'quota_exceeded',
      'Local browser storage quota exceeded.',
      err
    );
  }
  if (err instanceof Error) return err;
  return new VaultStorageError('storage_error', fallbackMessage, err);
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser context.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_VAULT)) {
        db.createObjectStore(STORE_VAULT, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open local IndexedDB.'));
  });
}

function runTx<T>(
  mode: IDBTransactionMode,
  stores: string[],
  executor: (tx: IDBTransaction) => Promise<T> | IDBRequest<T>
): Promise<T> {
  return openVaultDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(stores, mode);
        let settled = false;
        let txCompleted = false;
        let hasResult = false;
        let resultValue!: T;

        const finish = (fn: () => void) => {
          if (settled) return;
          settled = true;
          db.close();
          fn();
        };

        const maybeResolve = () => {
          if (txCompleted && hasResult) {
            finish(() => resolve(resultValue));
          }
        };

        tx.oncomplete = () => {
          txCompleted = true;
          maybeResolve();
        };
        tx.onabort = () =>
          finish(() => reject(normalizeStorageError(tx.error, 'IndexedDB transaction aborted.')));
        tx.onerror = () =>
          finish(() => reject(normalizeStorageError(tx.error, 'IndexedDB transaction failed.')));

        try {
          const result = executor(tx);
          if (result instanceof IDBRequest) {
            result.onsuccess = () => {
              resultValue = result.result;
              hasResult = true;
              maybeResolve();
            };
            result.onerror = () =>
              finish(() => reject(normalizeStorageError(result.error, 'IndexedDB request failed.')));
          } else {
            result
              .then((val) => {
                resultValue = val;
                hasResult = true;
                maybeResolve();
              })
              .catch((err) => {
                const normalized = normalizeStorageError(err, 'IndexedDB transaction failed.');
                try {
                  tx.abort();
                } catch {
                  // ignore abort errors
                }
                finish(() => reject(normalized));
              });
          }
        } catch (err) {
          finish(() => reject(normalizeStorageError(err, 'IndexedDB transaction failed.')));
        }
      })
  );
}

export async function getVaultMetadata(): Promise<VaultMetadata | null> {
  const record = await runTx<VaultMetadata | undefined>('readonly', [STORE_META], (tx) =>
    tx.objectStore(STORE_META).get(META_KEY)
  );
  if (!record) return null;

  return {
    ...record,
    schemaVersion: record.schemaVersion ?? CURRENT_SCHEMA_VERSION,
    failedAttempts: typeof record.failedAttempts === 'number' ? record.failedAttempts : 0,
    lockedUntil: typeof record.lockedUntil === 'number' ? record.lockedUntil : null,
    recoveryKeyConfigured: Boolean(record.recoveryKeyConfigured && record.recoveryEnvelope),
    recoveryKeyVerifiedAt:
      typeof record.recoveryKeyVerifiedAt === 'number' ? record.recoveryKeyVerifiedAt : null,
    lastBackupAt: typeof record.lastBackupAt === 'number' ? record.lastBackupAt : null,
    backupReminderDismissedAt:
      typeof record.backupReminderDismissedAt === 'number'
        ? record.backupReminderDismissedAt
        : null,
    masterEnvelope: record.masterEnvelope ?? null,
    recoveryEnvelope: record.recoveryEnvelope ?? null,
    biometric: record.biometric ?? null,
    biometricEnvelope: record.biometricEnvelope ?? null,
    preferences: {
      autoLockMinutes:
        typeof record.preferences?.autoLockMinutes === 'number'
          ? record.preferences.autoLockMinutes
          : DEFAULT_PREFERENCES.autoLockMinutes,
      lockOnHide:
        typeof record.preferences?.lockOnHide === 'boolean'
          ? record.preferences.lockOnHide
          : DEFAULT_PREFERENCES.lockOnHide,
      language:
        record.preferences?.language === 'bn' || record.preferences?.language === 'en'
          ? record.preferences.language
          : DEFAULT_PREFERENCES.language,
      clipboardClearSeconds:
        typeof record.preferences?.clipboardClearSeconds === 'number'
          ? record.preferences.clipboardClearSeconds
          : DEFAULT_PREFERENCES.clipboardClearSeconds,
      ...(record.preferences?.vaultCardDensity === 'compact' ||
      record.preferences?.vaultCardDensity === 'comfortable'
        ? { vaultCardDensity: record.preferences.vaultCardDensity }
        : {}),
      ...(typeof record.preferences?.onboardingCompletedAt === 'number' ||
      record.preferences?.onboardingCompletedAt === null
        ? { onboardingCompletedAt: record.preferences.onboardingCompletedAt }
        : {}),
      ...(typeof record.preferences?.onboardingDismissedAt === 'number' ||
      record.preferences?.onboardingDismissedAt === null
        ? { onboardingDismissedAt: record.preferences.onboardingDismissedAt }
        : {}),
      ...(typeof record.preferences?.checklistDismissedAt === 'number' ||
      record.preferences?.checklistDismissedAt === null
        ? { checklistDismissedAt: record.preferences.checklistDismissedAt }
        : {}),
      ...(typeof record.preferences?.lockOnHideReviewedAt === 'number' ||
      record.preferences?.lockOnHideReviewedAt === null
        ? { lockOnHideReviewedAt: record.preferences.lockOnHideReviewedAt }
        : {}),
    },
  };
}

export async function getEncryptedVault(): Promise<EncryptedVaultRecord | null> {
  const record = await runTx<EncryptedVaultRecord | undefined>('readonly', [STORE_VAULT], (tx) =>
    tx.objectStore(STORE_VAULT).get(VAULT_KEY)
  );
  return record ?? null;
}

export async function initializeLocalVault(
  metadata: VaultMetadata,
  encryptedRecord: EncryptedVaultRecord
): Promise<void> {
  await runTx<void>('readwrite', [STORE_META, STORE_VAULT], (tx) => {
    return new Promise<void>((resolve, reject) => {
      const metaReq = tx.objectStore(STORE_META).put(metadata);
      metaReq.onerror = () => reject(metaReq.error);
      const vaultReq = tx.objectStore(STORE_VAULT).put(encryptedRecord);
      vaultReq.onerror = () => reject(vaultReq.error);
      vaultReq.onsuccess = () => resolve();
    });
  });
}

export async function saveVaultMetadata(metadata: VaultMetadata): Promise<void> {
  await runTx<IDBValidKey>('readwrite', [STORE_META], (tx) =>
    tx.objectStore(STORE_META).put(metadata)
  );
}

export interface SaveEncryptedVaultOptions {
  /**
   * When provided, atomically verifies inside the IndexedDB transaction that no other tab
   * has persisted a newer encrypted vault record (`existing.updatedAt > expectedVaultUpdatedAt`).
   */
  expectedVaultUpdatedAt?: number;
}

export async function saveEncryptedVault(
  encryptedRecord: EncryptedVaultRecord,
  updatedMetadata?: VaultMetadata,
  options?: SaveEncryptedVaultOptions
): Promise<number> {
  const stores = updatedMetadata ? [STORE_META, STORE_VAULT] : [STORE_VAULT];

  return runTx<number>('readwrite', stores, (tx) => {
    return new Promise<number>((resolve, reject) => {
      const vaultStore = tx.objectStore(STORE_VAULT);
      const existingReq = vaultStore.get(VAULT_KEY);

      existingReq.onerror = () => reject(existingReq.error ?? new Error('Failed to check vault version.'));
      existingReq.onsuccess = () => {
        const existing = existingReq.result as EncryptedVaultRecord | undefined;
        const existingUpdatedAt =
          existing && typeof existing.updatedAt === 'number' ? existing.updatedAt : null;

        if (
          typeof options?.expectedVaultUpdatedAt === 'number' &&
          existingUpdatedAt !== null &&
          existingUpdatedAt > options.expectedVaultUpdatedAt
        ) {
          reject(
            new VaultStorageError(
              'stale_vault',
              'Vault was modified by another tab or window.'
            )
          );
          return;
        }

        const effectiveUpdatedAt =
          existingUpdatedAt !== null
            ? Math.max(encryptedRecord.updatedAt, existingUpdatedAt + 1)
            : encryptedRecord.updatedAt;

        const recordToStore: EncryptedVaultRecord = {
          ...encryptedRecord,
          updatedAt: effectiveUpdatedAt,
        };

        if (updatedMetadata) {
          const metaToStore: VaultMetadata = {
            ...updatedMetadata,
            updatedAt: Math.max(updatedMetadata.updatedAt, effectiveUpdatedAt),
          };
          const metaReq = tx.objectStore(STORE_META).put(metaToStore);
          metaReq.onerror = () => reject(metaReq.error);
        }

        const vaultReq = vaultStore.put(recordToStore);
        vaultReq.onerror = () => reject(vaultReq.error);
        vaultReq.onsuccess = () => resolve(effectiveUpdatedAt);
      };
    });
  });
}

export async function updateLanguagePreference(
  metadata: VaultMetadata,
  language: AppLanguage
): Promise<VaultMetadata> {
  const next: VaultMetadata = {
    ...metadata,
    updatedAt: Date.now(),
    preferences: {
      ...metadata.preferences,
      language,
    },
  };
  await saveVaultMetadata(next);
  return next;
}

export async function wipeLocalVault(): Promise<void> {
  await runTx<void>('readwrite', [STORE_META, STORE_VAULT], (tx) => {
    return new Promise<void>((resolve, reject) => {
      const r1 = tx.objectStore(STORE_META).clear();
      r1.onerror = () => reject(r1.error);
      const r2 = tx.objectStore(STORE_VAULT).clear();
      r2.onerror = () => reject(r2.error);
      r2.onsuccess = () => resolve();
    });
  });
}

export interface StorageHealthInfo {
  supported: boolean;
  persisted: boolean | null;
  canRequestPersist: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
}

export type StoragePersistStatus = 'granted' | 'denied' | 'unsupported';

/**
 * Requests browser persistent storage so local IndexedDB vault data is less likely
 * to be evicted under disk pressure. Handles denial and unsupported browsers gracefully.
 */
export async function requestPersistentStorage(): Promise<StoragePersistStatus> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return 'unsupported';
  }

  try {
    if (typeof navigator.storage.persisted === 'function') {
      const alreadyPersisted = await navigator.storage.persisted();
      if (alreadyPersisted) return 'granted';
    }
  } catch {
    // Fall through to persist() attempt if supported
  }

  if (typeof navigator.storage.persist !== 'function') {
    return 'unsupported';
  }

  try {
    const granted = await navigator.storage.persist();
    return granted ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function getStorageHealth(): Promise<StorageHealthInfo> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return {
      supported: false,
      persisted: null,
      canRequestPersist: false,
      usageBytes: null,
      quotaBytes: null,
    };
  }

  const canRequestPersist = typeof navigator.storage.persist === 'function';
  let persisted: boolean | null = null;
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;

  try {
    if (typeof navigator.storage.persisted === 'function') {
      persisted = await navigator.storage.persisted();
    }
  } catch {
    persisted = null;
  }

  try {
    if (typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      usageBytes = typeof est.usage === 'number' ? est.usage : null;
      quotaBytes = typeof est.quota === 'number' ? est.quota : null;
    }
  } catch {
    usageBytes = null;
    quotaBytes = null;
  }

  return { supported: true, persisted, canRequestPersist, usageBytes, quotaBytes };
}
