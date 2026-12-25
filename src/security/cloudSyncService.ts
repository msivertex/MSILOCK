import {
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore';
import { getFirebaseDb } from '../firebase';
import {
  CURRENT_SCHEMA_VERSION,
  type CustomCategory,
  type TotpAccount,
  type VaultEntry,
  type VaultPayload,
} from '../types/vault';
import { sanitizeCustomCategories } from './customCategories';
import {
  CLOUD_SYNC_DOC_ID,
  CLOUD_SYNC_ENVELOPE_FORMAT,
  CloudSyncCryptoError,
  computeVaultSyncContentHash,
  createInitialCloudSyncEnvelope,
  decryptCloudSyncPayload,
  encryptVaultForCloudSync,
  rewrapCloudSyncPassphrase,
  rotateCloudSyncRecoveryKey,
  unlockCloudSyncEnvelope,
  validateCloudSyncEnvelopeShape,
  type CloudSyncEnvelopeData,
  type CloudSyncSessionMaterial,
  type CloudSyncUnlockMethod,
} from './cloudSyncCrypto';

/**
 * Free-tier (Spark $0) throttling & coalescing guards.
 * Zero real-time listeners (`onSnapshot`) and zero polling timers.
 */
export const CLOUD_SYNC_DEBOUNCE_MS = 12_000;
export const CLOUD_SYNC_MIN_AUTO_WRITE_INTERVAL_MS = 15_000;
export const CLOUD_SYNC_MANUAL_THROTTLE_MS = 3_000;

export type CloudSyncErrorCode =
  | 'not_signed_in'
  | 'offline'
  | 'quota_exceeded'
  | 'permission_denied'
  | 'payload_too_large'
  | 'wrong_secret'
  | 'invalid_passphrase'
  | 'invalid_recovery_key'
  | 'corrupted_envelope'
  | 'remote_not_found'
  | 'remote_already_exists'
  | 'revision_conflict'
  | 'throttled'
  | 'unknown';

export type CloudSyncConflictStrategy = 'keep_local' | 'keep_remote' | 'merge_both';

export interface CloudSyncLocalPrefs {
  enabled: boolean;
  lastSyncedRevision: number | null;
  lastSyncedAt: number | null;
  lastSyncedHash: string | null;
  lastPayloadBytes: number | null;
  pendingOfflineSync: boolean;
}

export const DEFAULT_CLOUD_SYNC_LOCAL_PREFS: CloudSyncLocalPrefs = {
  enabled: false, // STRICTLY OPT-IN, OFF BY DEFAULT
  lastSyncedRevision: null,
  lastSyncedAt: null,
  lastSyncedHash: null,
  lastPayloadBytes: null,
  pendingOfflineSync: false,
};

export interface CloudSyncConflictState {
  localVault: VaultPayload;
  remoteVault: VaultPayload;
  remoteEnvelope: CloudSyncEnvelopeData;
  localEntryCount: number;
  remoteEntryCount: number;
  localTotpCount: number;
  remoteTotpCount: number;
  localUpdatedAt: number;
  remoteUpdatedAt: number;
  baseRevision: number | null;
  remoteRevision: number;
}

export type CloudSyncStoreWriteResult =
  | { ok: true; envelope: CloudSyncEnvelopeData }
  | { ok: false; code: 'revision_conflict'; remoteEnvelope: CloudSyncEnvelopeData }
  | { ok: false; code: 'remote_already_exists'; remoteEnvelope: CloudSyncEnvelopeData }
  | {
      ok: false;
      code: Exclude<CloudSyncErrorCode, 'revision_conflict' | 'remote_already_exists'>;
    };

export type CloudSyncStoreReadResult =
  | { ok: true; exists: false }
  | { ok: true; exists: true; envelope: CloudSyncEnvelopeData }
  | { ok: false; code: CloudSyncErrorCode };

export interface CloudSyncStoreAdapter {
  getEnvelope(uid: string): Promise<CloudSyncStoreReadResult>;
  createEnvelope(
    uid: string,
    envelope: CloudSyncEnvelopeData
  ): Promise<CloudSyncStoreWriteResult>;
  updateEnvelopeTransactional(
    uid: string,
    expectedRevision: number,
    nextEnvelope: CloudSyncEnvelopeData
  ): Promise<CloudSyncStoreWriteResult>;
  deleteEnvelope(uid: string): Promise<{ ok: true } | { ok: false; code: CloudSyncErrorCode }>;
}

const LOCAL_PREFS_PREFIX = 'msi_lock_cloud_sync_meta_v1:';

export function getCloudSyncFirestorePath(uid: string): string {
  return `users/${uid}/sync/${CLOUD_SYNC_DOC_ID}`;
}

export function loadCloudSyncLocalPrefs(uid: string): CloudSyncLocalPrefs {
  if (typeof window === 'undefined' || !uid) {
    return { ...DEFAULT_CLOUD_SYNC_LOCAL_PREFS };
  }
  try {
    const raw = window.localStorage.getItem(`${LOCAL_PREFS_PREFIX}${uid}`);
    if (!raw) return { ...DEFAULT_CLOUD_SYNC_LOCAL_PREFS };
    const parsed = JSON.parse(raw) as Partial<CloudSyncLocalPrefs>;
    return {
      enabled: parsed.enabled === true,
      lastSyncedRevision:
        typeof parsed.lastSyncedRevision === 'number' && Number.isInteger(parsed.lastSyncedRevision)
          ? parsed.lastSyncedRevision
          : null,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
      lastSyncedHash: typeof parsed.lastSyncedHash === 'string' ? parsed.lastSyncedHash : null,
      lastPayloadBytes:
        typeof parsed.lastPayloadBytes === 'number' ? parsed.lastPayloadBytes : null,
      pendingOfflineSync: parsed.pendingOfflineSync === true,
    };
  } catch {
    return { ...DEFAULT_CLOUD_SYNC_LOCAL_PREFS };
  }
}

export function saveCloudSyncLocalPrefs(uid: string, prefs: CloudSyncLocalPrefs): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    // Strictly non-secret metadata only; never persists passphrases, recovery keys, DEKs, or vault data.
    const safePayload: CloudSyncLocalPrefs = {
      enabled: Boolean(prefs.enabled),
      lastSyncedRevision: prefs.lastSyncedRevision ?? null,
      lastSyncedAt: prefs.lastSyncedAt ?? null,
      lastSyncedHash: prefs.lastSyncedHash ?? null,
      lastPayloadBytes: prefs.lastPayloadBytes ?? null,
      pendingOfflineSync: Boolean(prefs.pendingOfflineSync),
    };
    window.localStorage.setItem(`${LOCAL_PREFS_PREFIX}${uid}`, JSON.stringify(safePayload));
  } catch {
    // Ignore storage restriction errors gracefully
  }
}

export function classifyFirestoreSyncError(error: unknown): CloudSyncErrorCode {
  if (error instanceof CloudSyncCryptoError) {
    return error.code;
  }
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();

  if (
    code.includes('resource-exhausted') ||
    msg.includes('quota exceeded') ||
    msg.includes('resource-exhausted')
  ) {
    return 'quota_exceeded';
  }
  if (
    code.includes('unavailable') ||
    code.includes('failed-precondition') && msg.includes('offline') ||
    msg.includes('client is offline') ||
    msg.includes('network')
  ) {
    return 'offline';
  }
  if (code.includes('permission-denied') || msg.includes('missing or insufficient permissions')) {
    return 'permission_denied';
  }
  if (code.includes('unauthenticated')) {
    return 'not_signed_in';
  }
  return 'unknown';
}

function timestampToMs(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return undefined;
}

function parseFirestoreSnapshotDoc(
  uid: string,
  rawData: Record<string, unknown>
): CloudSyncEnvelopeData {
  const candidate: CloudSyncEnvelopeData = {
    format: rawData.format as typeof CLOUD_SYNC_ENVELOPE_FORMAT,
    uid: String(rawData.uid ?? ''),
    schemaVersion: Number(rawData.schemaVersion),
    revision: Number(rawData.revision),
    kdfAlgorithm: rawData.kdfAlgorithm as 'PBKDF2',
    kdfHash: rawData.kdfHash as 'SHA-256',
    kdfIterations: Number(rawData.kdfIterations),
    passphraseSaltBase64: String(rawData.passphraseSaltBase64 ?? ''),
    passphraseWrapIvBase64: String(rawData.passphraseWrapIvBase64 ?? ''),
    passphraseWrappedKeyBase64: String(rawData.passphraseWrappedKeyBase64 ?? ''),
    recoverySaltBase64: String(rawData.recoverySaltBase64 ?? ''),
    recoveryWrapIvBase64: String(rawData.recoveryWrapIvBase64 ?? ''),
    recoveryWrappedKeyBase64: String(rawData.recoveryWrappedKeyBase64 ?? ''),
    cipherAlgorithm: rawData.cipherAlgorithm as 'AES-GCM',
    cipherKeyLength: Number(rawData.cipherKeyLength) as 256,
    payloadIvBase64: String(rawData.payloadIvBase64 ?? ''),
    payloadCiphertextBase64: String(rawData.payloadCiphertextBase64 ?? ''),
    payloadSizeBytes: Number(rawData.payloadSizeBytes),
    payloadSha256Hex: String(rawData.payloadSha256Hex ?? ''),
    createdAtMs: timestampToMs(rawData.createdAt),
    updatedAtMs: timestampToMs(rawData.updatedAt),
  };

  const check = validateCloudSyncEnvelopeShape(candidate, uid);
  if (!check.valid) {
    throw new CloudSyncCryptoError('corrupted_envelope', check.reason);
  }
  return candidate;
}

function toFirestoreWriteFields(
  envelope: CloudSyncEnvelopeData,
  isCreate: boolean
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    format: envelope.format,
    uid: envelope.uid,
    schemaVersion: envelope.schemaVersion,
    revision: envelope.revision,
    kdfAlgorithm: envelope.kdfAlgorithm,
    kdfHash: envelope.kdfHash,
    kdfIterations: envelope.kdfIterations,
    passphraseSaltBase64: envelope.passphraseSaltBase64,
    passphraseWrapIvBase64: envelope.passphraseWrapIvBase64,
    passphraseWrappedKeyBase64: envelope.passphraseWrappedKeyBase64,
    recoverySaltBase64: envelope.recoverySaltBase64,
    recoveryWrapIvBase64: envelope.recoveryWrapIvBase64,
    recoveryWrappedKeyBase64: envelope.recoveryWrappedKeyBase64,
    cipherAlgorithm: envelope.cipherAlgorithm,
    cipherKeyLength: envelope.cipherKeyLength,
    payloadIvBase64: envelope.payloadIvBase64,
    payloadCiphertextBase64: envelope.payloadCiphertextBase64,
    payloadSizeBytes: envelope.payloadSizeBytes,
    payloadSha256Hex: envelope.payloadSha256Hex,
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    base.createdAt = serverTimestamp();
  }
  return base;
}

/**
 * Production Firestore adapter targeting strictly `/users/{uid}/sync/vault`.
 * Uses one-shot reads and transactions only — zero `onSnapshot` listeners or polling.
 */
export function createFirestoreCloudSyncStore(): CloudSyncStoreAdapter {
  return {
    async getEnvelope(uid: string): Promise<CloudSyncStoreReadResult> {
      const db = getFirebaseDb();
      if (!db || !uid) return { ok: false, code: 'not_signed_in' };
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { ok: false, code: 'offline' };
      }
      try {
        const ref = doc(db, 'users', uid, 'sync', CLOUD_SYNC_DOC_ID);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          return { ok: true, exists: false };
        }
        const parsed = parseFirestoreSnapshotDoc(uid, snap.data() as Record<string, unknown>);
        return { ok: true, exists: true, envelope: parsed };
      } catch (err) {
        return { ok: false, code: classifyFirestoreSyncError(err) };
      }
    },

    async createEnvelope(
      uid: string,
      envelope: CloudSyncEnvelopeData
    ): Promise<CloudSyncStoreWriteResult> {
      const db = getFirebaseDb();
      if (!db || !uid) return { ok: false, code: 'not_signed_in' };
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { ok: false, code: 'offline' };
      }
      const validation = validateCloudSyncEnvelopeShape(envelope, uid);
      if (!validation.valid) {
        return { ok: false, code: 'corrupted_envelope' };
      }

      try {
        const ref = doc(db, 'users', uid, 'sync', CLOUD_SYNC_DOC_ID);
        let conflictEnvelope: CloudSyncEnvelopeData | null = null;
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          if (snap.exists()) {
            conflictEnvelope = parseFirestoreSnapshotDoc(
              uid,
              snap.data() as Record<string, unknown>
            );
            return;
          }
          tx.set(ref, toFirestoreWriteFields(envelope, true));
        });
        if (conflictEnvelope) {
          return { ok: false, code: 'remote_already_exists', remoteEnvelope: conflictEnvelope };
        }
        return {
          ok: true,
          envelope: { ...envelope, createdAtMs: Date.now(), updatedAtMs: Date.now() },
        };
      } catch (err) {
        const classified = classifyFirestoreSyncError(err);
        return {
          ok: false,
          code:
            classified === 'revision_conflict' || classified === 'remote_already_exists'
              ? 'unknown'
              : classified,
        };
      }
    },

    async updateEnvelopeTransactional(
      uid: string,
      expectedRevision: number,
      nextEnvelope: CloudSyncEnvelopeData
    ): Promise<CloudSyncStoreWriteResult> {
      const db = getFirebaseDb();
      if (!db || !uid) return { ok: false, code: 'not_signed_in' };
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { ok: false, code: 'offline' };
      }
      const validation = validateCloudSyncEnvelopeShape(nextEnvelope, uid);
      if (!validation.valid) {
        return { ok: false, code: 'corrupted_envelope' };
      }

      try {
        const ref = doc(db, 'users', uid, 'sync', CLOUD_SYNC_DOC_ID);
        let conflictEnvelope: CloudSyncEnvelopeData | null = null;
        let missing = false;

        await runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          if (!snap.exists()) {
            missing = true;
            return;
          }
          const remote = parseFirestoreSnapshotDoc(uid, snap.data() as Record<string, unknown>);
          if (remote.revision !== expectedRevision) {
            conflictEnvelope = remote;
            return;
          }
          tx.update(ref, toFirestoreWriteFields(nextEnvelope, false));
        });

        if (missing) {
          return { ok: false, code: 'remote_not_found' };
        }
        if (conflictEnvelope) {
          return { ok: false, code: 'revision_conflict', remoteEnvelope: conflictEnvelope };
        }
        return {
          ok: true,
          envelope: { ...nextEnvelope, updatedAtMs: Date.now() },
        };
      } catch (err) {
        const classified = classifyFirestoreSyncError(err);
        return {
          ok: false,
          code:
            classified === 'revision_conflict' || classified === 'remote_already_exists'
              ? 'unknown'
              : classified,
        };
      }
    },

    async deleteEnvelope(
      uid: string
    ): Promise<{ ok: true } | { ok: false; code: CloudSyncErrorCode }> {
      const db = getFirebaseDb();
      if (!db || !uid) return { ok: false, code: 'not_signed_in' };
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { ok: false, code: 'offline' };
      }
      try {
        const ref = doc(db, 'users', uid, 'sync', CLOUD_SYNC_DOC_ID);
        await deleteDoc(ref);
        return { ok: true };
      } catch (err) {
        return { ok: false, code: classifyFirestoreSyncError(err) };
      }
    },
  };
}

/**
 * Pure in-memory mock store for automated dummy tests — performs zero network calls
 * and enforces exact revision monotonicity and error-injection simulation.
 */
export function createMockCloudSyncStore(options?: {
  simulateError?: CloudSyncErrorCode | null;
}): CloudSyncStoreAdapter & {
  docs: Map<string, CloudSyncEnvelopeData>;
  setSimulatedError(code: CloudSyncErrorCode | null): void;
  getReadCount(): number;
  getWriteCount(): number;
} {
  const docs = new Map<string, CloudSyncEnvelopeData>();
  let simulatedError: CloudSyncErrorCode | null = options?.simulateError ?? null;
  let readCount = 0;
  let writeCount = 0;

  return {
    docs,
    setSimulatedError(code) {
      simulatedError = code;
    },
    getReadCount: () => readCount,
    getWriteCount: () => writeCount,

    async getEnvelope(uid: string): Promise<CloudSyncStoreReadResult> {
      readCount += 1;
      if (simulatedError) return { ok: false, code: simulatedError };
      const existing = docs.get(uid);
      if (!existing) return { ok: true, exists: false };
      return { ok: true, exists: true, envelope: { ...existing } };
    },

    async createEnvelope(
      uid: string,
      envelope: CloudSyncEnvelopeData
    ): Promise<CloudSyncStoreWriteResult> {
      writeCount += 1;
      if (simulatedError) {
        return {
          ok: false,
          code:
            simulatedError === 'revision_conflict' || simulatedError === 'remote_already_exists'
              ? 'unknown'
              : simulatedError,
        };
      }
      const check = validateCloudSyncEnvelopeShape(envelope, uid);
      if (!check.valid) return { ok: false, code: 'corrupted_envelope' };
      if (envelope.revision !== 1) return { ok: false, code: 'corrupted_envelope' };
      const existing = docs.get(uid);
      if (existing) {
        return { ok: false, code: 'remote_already_exists', remoteEnvelope: { ...existing } };
      }
      const stored: CloudSyncEnvelopeData = {
        ...envelope,
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
      docs.set(uid, stored);
      return { ok: true, envelope: { ...stored } };
    },

    async updateEnvelopeTransactional(
      uid: string,
      expectedRevision: number,
      nextEnvelope: CloudSyncEnvelopeData
    ): Promise<CloudSyncStoreWriteResult> {
      writeCount += 1;
      if (simulatedError) {
        return {
          ok: false,
          code:
            simulatedError === 'revision_conflict' || simulatedError === 'remote_already_exists'
              ? 'unknown'
              : simulatedError,
        };
      }
      const check = validateCloudSyncEnvelopeShape(nextEnvelope, uid);
      if (!check.valid) return { ok: false, code: 'corrupted_envelope' };
      const existing = docs.get(uid);
      if (!existing) return { ok: false, code: 'remote_not_found' };
      if (existing.revision !== expectedRevision) {
        return { ok: false, code: 'revision_conflict', remoteEnvelope: { ...existing } };
      }
      if (nextEnvelope.revision !== existing.revision + 1) {
        return { ok: false, code: 'corrupted_envelope' };
      }
      const stored: CloudSyncEnvelopeData = {
        ...nextEnvelope,
        createdAtMs: existing.createdAtMs,
        updatedAtMs: Date.now(),
      };
      docs.set(uid, stored);
      return { ok: true, envelope: { ...stored } };
    },

    async deleteEnvelope(uid: string) {
      writeCount += 1;
      if (simulatedError) return { ok: false, code: simulatedError };
      docs.delete(uid);
      return { ok: true };
    },
  };
}

function entryFingerprint(entry: VaultEntry): string {
  return JSON.stringify({
    categoryId: entry.categoryId,
    customCategoryId: entry.customCategoryId ?? '',
    title: entry.title,
    content: entry.content,
    isFavorite: Boolean(entry.isFavorite),
    fields: entry.fields,
    tags: [...(entry.tags ?? [])].sort(),
  });
}

function totpFingerprint(acc: TotpAccount): string {
  return JSON.stringify({
    issuer: acc.issuer,
    accountLabel: acc.accountLabel,
    secretBase32: acc.secretBase32,
    algorithm: acc.algorithm,
    digits: acc.digits,
    period: acc.period,
    linkedEntryId: acc.linkedEntryId ?? '',
  });
}

/**
 * Safely merges local and remote VaultPayloads without silently dropping either
 * side's edits: unique IDs are combined, identical items are deduplicated, and
 * diverging edits to the same entry preserve BOTH versions (keeping the newer
 * primary and adding a clearly labeled conflict copy of the other version).
 */
export function mergeCloudVaultPayloads(
  local: VaultPayload,
  remote: VaultPayload,
  now = Date.now()
): VaultPayload {
  const mergedEntries = new Map<string, VaultEntry>();
  for (const entry of local.notes) {
    mergedEntries.set(entry.id, { ...entry, fields: { ...entry.fields } });
  }

  for (const remEntry of remote.notes) {
    const locEntry = mergedEntries.get(remEntry.id);
    if (!locEntry) {
      mergedEntries.set(remEntry.id, { ...remEntry, fields: { ...remEntry.fields } });
      continue;
    }
    if (entryFingerprint(locEntry) === entryFingerprint(remEntry)) {
      if (remEntry.updatedAt > locEntry.updatedAt || remEntry.revision > locEntry.revision) {
        mergedEntries.set(remEntry.id, {
          ...locEntry,
          revision: Math.max(locEntry.revision, remEntry.revision),
          updatedAt: Math.max(locEntry.updatedAt, remEntry.updatedAt),
        });
      }
      continue;
    }

    // Both sides edited the same entry differently — keep newer as primary AND preserve the other as a copy so zero data is lost
    const remoteWinsPrimary = remEntry.updatedAt > locEntry.updatedAt;
    const primary = remoteWinsPrimary ? remEntry : locEntry;
    const secondary = remoteWinsPrimary ? locEntry : remEntry;
    const copyId = `${secondary.id}-cloud-copy-${now}`;

    mergedEntries.set(primary.id, {
      ...primary,
      fields: { ...primary.fields },
      revision: Math.max(locEntry.revision, remEntry.revision) + 1,
      updatedAt: now,
    });
    mergedEntries.set(copyId, {
      ...secondary,
      id: copyId,
      title: `${secondary.title || 'Entry'} (Cloud Copy)`,
      fields: { ...secondary.fields },
      updatedAt: now,
      revision: 1,
    });
  }

  const mergedTotp = new Map<string, TotpAccount>();
  for (const acc of local.totpAccounts) {
    mergedTotp.set(acc.id, { ...acc });
  }
  for (const remAcc of remote.totpAccounts) {
    const locAcc = mergedTotp.get(remAcc.id);
    if (!locAcc) {
      mergedTotp.set(remAcc.id, { ...remAcc });
      continue;
    }
    if (totpFingerprint(locAcc) === totpFingerprint(remAcc)) {
      if (remAcc.updatedAt > locAcc.updatedAt) {
        mergedTotp.set(remAcc.id, { ...remAcc });
      }
      continue;
    }
    const primary = remAcc.updatedAt > locAcc.updatedAt ? remAcc : locAcc;
    const secondary = remAcc.updatedAt > locAcc.updatedAt ? locAcc : remAcc;
    mergedTotp.set(primary.id, { ...primary, updatedAt: now });
    const copyId = `${secondary.id}-cloud-copy-${now}`;
    mergedTotp.set(copyId, {
      ...secondary,
      id: copyId,
      issuer: `${secondary.issuer} (Cloud Copy)`,
      updatedAt: now,
    });
  }

  const customCatMap = new Map<string, CustomCategory>();
  for (const cat of sanitizeCustomCategories(local.customCategories)) {
    customCatMap.set(cat.id, cat);
  }
  for (const cat of sanitizeCustomCategories(remote.customCategories)) {
    const existing = customCatMap.get(cat.id);
    if (!existing || cat.updatedAt > existing.updatedAt) {
      customCatMap.set(cat.id, cat);
    }
  }

  const trashMap = new Map<string, VaultPayload['trash'][number]>();
  for (const tItem of local.trash) trashMap.set(tItem.id, tItem);
  for (const tItem of remote.trash) {
    if (!trashMap.has(tItem.id)) trashMap.set(tItem.id, tItem);
  }

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    vaultId: local.vaultId || remote.vaultId,
    createdAt: Math.min(local.createdAt, remote.createdAt),
    updatedAt: now,
    deviceName: local.deviceName || remote.deviceName,
    notes: Array.from(mergedEntries.values()),
    totpAccounts: Array.from(mergedTotp.values()),
    trash: Array.from(trashMap.values()),
    customCategories: sanitizeCustomCategories(Array.from(customCatMap.values())),
    syncHistory: local.syncHistory ?? [],
    conflicts: local.conflicts ?? [],
  };
}

export type SetupCloudSyncResult =
  | {
      ok: true;
      envelope: CloudSyncEnvelopeData;
      session: CloudSyncSessionMaterial;
      contentHash: string;
    }
  | { ok: false; code: 'remote_already_exists'; remoteEnvelope: CloudSyncEnvelopeData }
  | { ok: false; code: Exclude<CloudSyncErrorCode, 'remote_already_exists'> };

export async function setupInitialCloudSync(params: {
  uid: string;
  vault: VaultPayload;
  syncPassphrase: string;
  recoveryKey: string;
  store: CloudSyncStoreAdapter;
  kdfIterations?: number;
}): Promise<SetupCloudSyncResult> {
  const { uid, vault, syncPassphrase, recoveryKey, store, kdfIterations } = params;
  try {
    const { envelope, session } = await createInitialCloudSyncEnvelope({
      uid,
      vault,
      syncPassphrase,
      recoveryKey,
      kdfIterations,
    });
    const writeRes = await store.createEnvelope(uid, envelope);
    if (!writeRes.ok) {
      if (writeRes.code === 'remote_already_exists') {
        return {
          ok: false,
          code: 'remote_already_exists',
          remoteEnvelope: writeRes.remoteEnvelope,
        };
      }
      return { ok: false, code: writeRes.code };
    }
    const contentHash = await computeVaultSyncContentHash(vault);
    return { ok: true, envelope: writeRes.envelope, session, contentHash };
  } catch (err) {
    const classified = classifyFirestoreSyncError(err);
    return { ok: false, code: classified === 'remote_already_exists' ? 'unknown' : classified };
  }
}

export type PushCloudSyncResult =
  | {
      ok: true;
      skippedNoOp: boolean;
      revision: number;
      payloadSizeBytes: number;
      contentHash: string;
    }
  | { ok: false; code: 'revision_conflict'; conflict: CloudSyncConflictState }
  | { ok: false; code: Exclude<CloudSyncErrorCode, 'revision_conflict'> };

/**
 * Uploads the encrypted local vault using optimistic-concurrency Firestore transactions.
 * - Skips redundant writes when local content hash === lastSyncedHash (saves free-tier writes).
 * - Never silently overwrites if remote revision advanced; decrypts remote locally and returns
 *   a `revision_conflict` payload for the user to resolve.
 */
export async function syncLocalVaultToCloud(params: {
  uid: string;
  vault: VaultPayload;
  session: CloudSyncSessionMaterial;
  expectedRevision: number;
  lastSyncedHash: string | null;
  store: CloudSyncStoreAdapter;
  forceUpload?: boolean;
}): Promise<PushCloudSyncResult> {
  const { uid, vault, session, expectedRevision, lastSyncedHash, store, forceUpload = false } =
    params;

  try {
    const localHash = await computeVaultSyncContentHash(vault);

    // Check remote first to detect conflicts and avoid wasted writes
    const remoteRead = await store.getEnvelope(uid);
    if (!remoteRead.ok) {
      return {
        ok: false,
        code: remoteRead.code === 'revision_conflict' ? 'unknown' : remoteRead.code,
      };
    }
    if (!remoteRead.exists) {
      return { ok: false, code: 'remote_not_found' };
    }

    const remoteEnvelope = remoteRead.envelope;
    if (remoteEnvelope.revision !== expectedRevision) {
      const remoteVault = await decryptCloudSyncPayload(uid, session.dataKey, remoteEnvelope);
      const remoteHash = await computeVaultSyncContentHash(remoteVault);
      if (remoteHash === localHash) {
        return {
          ok: true,
          skippedNoOp: true,
          revision: remoteEnvelope.revision,
          payloadSizeBytes: remoteEnvelope.payloadSizeBytes,
          contentHash: localHash,
        };
      }
      return {
        ok: false,
        code: 'revision_conflict',
        conflict: {
          localVault: vault,
          remoteVault,
          remoteEnvelope,
          localEntryCount: vault.notes.length,
          remoteEntryCount: remoteVault.notes.length,
          localTotpCount: vault.totpAccounts.length,
          remoteTotpCount: remoteVault.totpAccounts.length,
          localUpdatedAt: vault.updatedAt,
          remoteUpdatedAt: remoteVault.updatedAt,
          baseRevision: expectedRevision,
          remoteRevision: remoteEnvelope.revision,
        },
      };
    }

    if (!forceUpload && lastSyncedHash && localHash === lastSyncedHash) {
      return {
        ok: true,
        skippedNoOp: true,
        revision: expectedRevision,
        payloadSizeBytes: remoteEnvelope.payloadSizeBytes,
        contentHash: localHash,
      };
    }

    const encrypted = await encryptVaultForCloudSync(uid, session.dataKey, vault);
    const nextEnvelope: CloudSyncEnvelopeData = {
      format: CLOUD_SYNC_ENVELOPE_FORMAT,
      uid,
      schemaVersion: encrypted.schemaVersion,
      revision: expectedRevision + 1,
      kdfAlgorithm: 'PBKDF2',
      kdfHash: 'SHA-256',
      kdfIterations: session.kdfIterations,
      passphraseSaltBase64: session.passphraseSaltBase64,
      passphraseWrapIvBase64: session.passphraseWrapIvBase64,
      passphraseWrappedKeyBase64: session.passphraseWrappedKeyBase64,
      recoverySaltBase64: session.recoverySaltBase64,
      recoveryWrapIvBase64: session.recoveryWrapIvBase64,
      recoveryWrappedKeyBase64: session.recoveryWrappedKeyBase64,
      cipherAlgorithm: 'AES-GCM',
      cipherKeyLength: 256,
      payloadIvBase64: encrypted.payloadIvBase64,
      payloadCiphertextBase64: encrypted.payloadCiphertextBase64,
      payloadSizeBytes: encrypted.payloadSizeBytes,
      payloadSha256Hex: encrypted.payloadSha256Hex,
    };

    const writeRes = await store.updateEnvelopeTransactional(uid, expectedRevision, nextEnvelope);
    if (!writeRes.ok) {
      if (writeRes.code === 'revision_conflict') {
        const remoteVault = await decryptCloudSyncPayload(
          uid,
          session.dataKey,
          writeRes.remoteEnvelope
        );
        return {
          ok: false,
          code: 'revision_conflict',
          conflict: {
            localVault: vault,
            remoteVault,
            remoteEnvelope: writeRes.remoteEnvelope,
            localEntryCount: vault.notes.length,
            remoteEntryCount: remoteVault.notes.length,
            localTotpCount: vault.totpAccounts.length,
            remoteTotpCount: remoteVault.totpAccounts.length,
            localUpdatedAt: vault.updatedAt,
            remoteUpdatedAt: remoteVault.updatedAt,
            baseRevision: expectedRevision,
            remoteRevision: writeRes.remoteEnvelope.revision,
          },
        };
      }
      return { ok: false, code: writeRes.code };
    }

    return {
      ok: true,
      skippedNoOp: false,
      revision: writeRes.envelope.revision,
      payloadSizeBytes: writeRes.envelope.payloadSizeBytes,
      contentHash: localHash,
    };
  } catch (err) {
    const classified = classifyFirestoreSyncError(err);
    return { ok: false, code: classified === 'revision_conflict' ? 'unknown' : classified };
  }
}

export type ResolveConflictSyncResult =
  | {
      ok: true;
      resolvedVault: VaultPayload;
      revision: number;
      payloadSizeBytes: number;
      contentHash: string;
    }
  | { ok: false; code: 'revision_conflict'; conflict: CloudSyncConflictState }
  | { ok: false; code: Exclude<CloudSyncErrorCode, 'revision_conflict'> };

export async function resolveCloudSyncConflict(params: {
  uid: string;
  conflict: CloudSyncConflictState;
  strategy: CloudSyncConflictStrategy;
  session: CloudSyncSessionMaterial;
  store: CloudSyncStoreAdapter;
}): Promise<ResolveConflictSyncResult> {
  const { uid, conflict, strategy, session, store } = params;

  if (strategy === 'keep_remote') {
    const contentHash = await computeVaultSyncContentHash(conflict.remoteVault);
    return {
      ok: true,
      resolvedVault: conflict.remoteVault,
      revision: conflict.remoteRevision,
      payloadSizeBytes: conflict.remoteEnvelope.payloadSizeBytes,
      contentHash,
    };
  }

  const chosenVault =
    strategy === 'keep_local'
      ? conflict.localVault
      : mergeCloudVaultPayloads(conflict.localVault, conflict.remoteVault);

  const pushRes = await syncLocalVaultToCloud({
    uid,
    vault: chosenVault,
    session,
    expectedRevision: conflict.remoteRevision,
    lastSyncedHash: null,
    store,
    forceUpload: true,
  });

  if (!pushRes.ok) {
    if (pushRes.code === 'revision_conflict') {
      return { ok: false, code: 'revision_conflict', conflict: pushRes.conflict };
    }
    return { ok: false, code: pushRes.code };
  }

  return {
    ok: true,
    resolvedVault: chosenVault,
    revision: pushRes.revision,
    payloadSizeBytes: pushRes.payloadSizeBytes,
    contentHash: pushRes.contentHash,
  };
}

export type UnlockOrRestoreCloudResult =
  | {
      ok: true;
      status: 'matched' | 'restored_remote' | 'conflict';
      remoteVault: VaultPayload;
      remoteEnvelope: CloudSyncEnvelopeData;
      session: CloudSyncSessionMaterial;
      contentHash: string;
      conflict?: CloudSyncConflictState;
    }
  | { ok: false; code: CloudSyncErrorCode };

export async function unlockAndInspectCloudSync(params: {
  uid: string;
  localVault: VaultPayload;
  secret: string;
  method: CloudSyncUnlockMethod;
  store: CloudSyncStoreAdapter;
}): Promise<UnlockOrRestoreCloudResult> {
  const { uid, localVault, secret, method, store } = params;
  try {
    const readRes = await store.getEnvelope(uid);
    if (!readRes.ok) return { ok: false, code: readRes.code };
    if (!readRes.exists) return { ok: false, code: 'remote_not_found' };

    const { vault: remoteVault, session } = await unlockCloudSyncEnvelope({
      uid,
      envelope: readRes.envelope,
      secret,
      method,
    });

    const localHash = await computeVaultSyncContentHash(localVault);
    const remoteHash = await computeVaultSyncContentHash(remoteVault);
    const localIsEmpty =
      localVault.notes.length === 0 &&
      localVault.totpAccounts.length === 0 &&
      (localVault.customCategories?.length ?? 0) === 0;

    if (localHash === remoteHash) {
      return {
        ok: true,
        status: 'matched',
        remoteVault,
        remoteEnvelope: readRes.envelope,
        session,
        contentHash: remoteHash,
      };
    }

    if (localIsEmpty) {
      return {
        ok: true,
        status: 'restored_remote',
        remoteVault,
        remoteEnvelope: readRes.envelope,
        session,
        contentHash: remoteHash,
      };
    }

    // Both local and remote contain distinct data -> ALWAYS prompt the user, never silently overwrite!
    return {
      ok: true,
      status: 'conflict',
      remoteVault,
      remoteEnvelope: readRes.envelope,
      session,
      contentHash: remoteHash,
      conflict: {
        localVault,
        remoteVault,
        remoteEnvelope: readRes.envelope,
        localEntryCount: localVault.notes.length,
        remoteEntryCount: remoteVault.notes.length,
        localTotpCount: localVault.totpAccounts.length,
        remoteTotpCount: remoteVault.totpAccounts.length,
        localUpdatedAt: localVault.updatedAt,
        remoteUpdatedAt: remoteVault.updatedAt,
        baseRevision: null,
        remoteRevision: readRes.envelope.revision,
      },
    };
  } catch (err) {
    return { ok: false, code: classifyFirestoreSyncError(err) };
  }
}

export async function changeCloudSyncPassphraseRemote(params: {
  uid: string;
  currentSecret: string;
  currentMethod: CloudSyncUnlockMethod;
  newPassphrase: string;
  store: CloudSyncStoreAdapter;
}): Promise<
  | { ok: true; envelope: CloudSyncEnvelopeData; session: CloudSyncSessionMaterial }
  | { ok: false; code: CloudSyncErrorCode }
> {
  const { uid, currentSecret, currentMethod, newPassphrase, store } = params;
  try {
    const readRes = await store.getEnvelope(uid);
    if (!readRes.ok) return { ok: false, code: readRes.code };
    if (!readRes.exists) return { ok: false, code: 'remote_not_found' };

    const { nextEnvelope, nextSession } = await rewrapCloudSyncPassphrase({
      uid,
      currentEnvelope: readRes.envelope,
      currentSecret,
      currentMethod,
      newPassphrase,
    });

    const writeRes = await store.updateEnvelopeTransactional(
      uid,
      readRes.envelope.revision,
      nextEnvelope
    );
    if (!writeRes.ok) {
      return { ok: false, code: writeRes.code };
    }
    return { ok: true, envelope: writeRes.envelope, session: nextSession };
  } catch (err) {
    return { ok: false, code: classifyFirestoreSyncError(err) };
  }
}

export async function rotateCloudSyncRecoveryKeyRemote(params: {
  uid: string;
  currentSecret: string;
  currentMethod: CloudSyncUnlockMethod;
  newRecoveryKey: string;
  store: CloudSyncStoreAdapter;
}): Promise<
  | { ok: true; envelope: CloudSyncEnvelopeData; session: CloudSyncSessionMaterial }
  | { ok: false; code: CloudSyncErrorCode }
> {
  const { uid, currentSecret, currentMethod, newRecoveryKey, store } = params;
  try {
    const readRes = await store.getEnvelope(uid);
    if (!readRes.ok) return { ok: false, code: readRes.code };
    if (!readRes.exists) return { ok: false, code: 'remote_not_found' };

    const { nextEnvelope, nextSession } = await rotateCloudSyncRecoveryKey({
      uid,
      currentEnvelope: readRes.envelope,
      currentSecret,
      currentMethod,
      newRecoveryKey,
    });

    const writeRes = await store.updateEnvelopeTransactional(
      uid,
      readRes.envelope.revision,
      nextEnvelope
    );
    if (!writeRes.ok) {
      return { ok: false, code: writeRes.code };
    }
    return { ok: true, envelope: writeRes.envelope, session: nextSession };
  } catch (err) {
    return { ok: false, code: classifyFirestoreSyncError(err) };
  }
}
