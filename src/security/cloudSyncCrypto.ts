import { migrateVaultPayload } from '../storage/migrations';
import { CURRENT_SCHEMA_VERSION, type VaultPayload } from '../types/vault';
import {
  AES_GCM_IV_LENGTH,
  DEFAULT_PBKDF2_ITERATIONS,
  MAX_KDF_ITERATIONS,
  MIN_KDF_ITERATIONS,
  SALT_BYTE_LENGTH,
  base64ToBytes,
  bytesToBase64,
  deriveVaultKey,
  generateRawAesKeyBytes,
  generateSaltBase64,
  importNonExtractableAesKey,
  tryDecodeBase64Bytes,
} from './crypto';
import { normalizeRecoveryKey } from './recoveryKey';

export const CLOUD_SYNC_ENVELOPE_FORMAT = 'msi-lock-cloud-e2ee-v1' as const;
export const CLOUD_SYNC_DOC_ID = 'vault' as const;
export const CLOUD_SYNC_PBKDF2_ITERATIONS = DEFAULT_PBKDF2_ITERATIONS; // 310,000

/**
 * Hard safety limits well below Firestore's 1,048,576-byte document cap so
 * opt-in single-blob E2EE sync stays safely within the $0 Spark free tier.
 */
export const MAX_CLOUD_SYNC_CIPHERTEXT_CHARS = 750_000;
export const MAX_CLOUD_SYNC_ENVELOPE_BYTES = 800_000;
export const MIN_CLOUD_SYNC_PASSPHRASE_LENGTH = 10;

export interface CloudSyncEnvelopeData {
  format: typeof CLOUD_SYNC_ENVELOPE_FORMAT;
  uid: string;
  schemaVersion: number;
  revision: number;
  kdfAlgorithm: 'PBKDF2';
  kdfHash: 'SHA-256';
  kdfIterations: number;
  passphraseSaltBase64: string;
  passphraseWrapIvBase64: string;
  passphraseWrappedKeyBase64: string;
  recoverySaltBase64: string;
  recoveryWrapIvBase64: string;
  recoveryWrappedKeyBase64: string;
  cipherAlgorithm: 'AES-GCM';
  cipherKeyLength: 256;
  payloadIvBase64: string;
  payloadCiphertextBase64: string;
  payloadSizeBytes: number;
  payloadSha256Hex: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export const CLOUD_SYNC_ALLOWED_FIRESTORE_KEYS: readonly string[] = [
  'format',
  'uid',
  'schemaVersion',
  'revision',
  'kdfAlgorithm',
  'kdfHash',
  'kdfIterations',
  'passphraseSaltBase64',
  'passphraseWrapIvBase64',
  'passphraseWrappedKeyBase64',
  'recoverySaltBase64',
  'recoveryWrapIvBase64',
  'recoveryWrappedKeyBase64',
  'cipherAlgorithm',
  'cipherKeyLength',
  'payloadIvBase64',
  'payloadCiphertextBase64',
  'payloadSizeBytes',
  'payloadSha256Hex',
  'createdAt',
  'updatedAt',
] as const;

export type CloudSyncUnlockMethod = 'passphrase' | 'recovery';

export interface CloudSyncSessionMaterial {
  uid: string;
  dataKey: CryptoKey;
  passphraseSaltBase64: string;
  passphraseWrapIvBase64: string;
  passphraseWrappedKeyBase64: string;
  recoverySaltBase64: string;
  recoveryWrapIvBase64: string;
  recoveryWrappedKeyBase64: string;
  kdfIterations: number;
}

export class CloudSyncCryptoError extends Error {
  readonly code:
    | 'invalid_passphrase'
    | 'invalid_recovery_key'
    | 'payload_too_large'
    | 'wrong_secret'
    | 'corrupted_envelope';

  constructor(
    code:
      | 'invalid_passphrase'
      | 'invalid_recovery_key'
      | 'payload_too_large'
      | 'wrong_secret'
      | 'corrupted_envelope',
    message: string
  ) {
    super(message);
    this.name = 'CloudSyncCryptoError';
    this.code = code;
  }
}

function encodeAad(label: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(label);
  const out = new Uint8Array(new ArrayBuffer(encoded.length));
  out.set(encoded);
  return out;
}

function getWrapAad(uid: string, slot: 'passphrase' | 'recovery'): Uint8Array<ArrayBuffer> {
  return encodeAad(`msi-lock-cloud-wrap-v1:${uid}:${slot}`);
}

function getPayloadAad(uid: string, schemaVersion: number): Uint8Array<ArrayBuffer> {
  return encodeAad(`msi-lock-cloud-payload-v1:${uid}:s${schemaVersion}`);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = toArrayBuffer(bytes);
  try {
    const digest = await crypto.subtle.digest('SHA-256', copy);
    const out = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < out.length; i += 1) {
      hex += out[i].toString(16).padStart(2, '0');
    }
    return hex;
  } finally {
    new Uint8Array(copy).fill(0);
  }
}

/**
 * Deterministic SHA-256 content hash of the user-facing vault data (excluding transient
 * sync metadata) so identical vault states skip redundant Firestore writes.
 */
export async function computeVaultSyncContentHash(vault: VaultPayload): Promise<string> {
  const canonical = JSON.stringify({
    schemaVersion: CURRENT_SCHEMA_VERSION,
    notes: vault.notes,
    totpAccounts: vault.totpAccounts,
    trash: vault.trash,
    customCategories: vault.customCategories ?? [],
  });
  const bytes = new TextEncoder().encode(canonical);
  try {
    return await computeSha256Hex(bytes);
  } finally {
    bytes.fill(0);
  }
}

async function wrapSyncDekWithAad(
  kek: CryptoKey,
  rawDek: Uint8Array,
  uid: string,
  slot: 'passphrase' | 'recovery'
): Promise<{ ivBase64: string; wrappedKeyBase64: string }> {
  const iv = new Uint8Array(AES_GCM_IV_LENGTH);
  crypto.getRandomValues(iv);
  const dekBuf = toArrayBuffer(rawDek);
  const aad = getWrapAad(uid, slot);

  try {
    const wrappedBuffer = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aad },
      kek,
      dekBuf
    );
    return {
      ivBase64: bytesToBase64(iv),
      wrappedKeyBase64: bytesToBase64(new Uint8Array(wrappedBuffer)),
    };
  } finally {
    iv.fill(0);
    aad.fill(0);
    new Uint8Array(dekBuf).fill(0);
  }
}

async function unwrapSyncDekWithAad(
  kek: CryptoKey,
  ivBase64: string,
  wrappedKeyBase64: string,
  uid: string,
  slot: 'passphrase' | 'recovery'
): Promise<Uint8Array> {
  const iv = tryDecodeBase64Bytes(ivBase64);
  const wrapped = tryDecodeBase64Bytes(wrappedKeyBase64);
  if (!iv || iv.length !== AES_GCM_IV_LENGTH || !wrapped || wrapped.length < 48) {
    if (iv) iv.fill(0);
    if (wrapped) wrapped.fill(0);
    throw new CloudSyncCryptoError('corrupted_envelope', 'Corrupted wrapped key envelope.');
  }

  const ivBuf = toArrayBuffer(iv);
  const wrappedBuf = toArrayBuffer(wrapped);
  const aad = getWrapAad(uid, slot);

  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(ivBuf), additionalData: aad },
      kek,
      wrappedBuf
    );
    const bytes = new Uint8Array(decrypted);
    if (bytes.length !== 32) {
      bytes.fill(0);
      throw new CloudSyncCryptoError('corrupted_envelope', 'Invalid unwrapped sync key length.');
    }
    return bytes;
  } catch (err) {
    if (err instanceof CloudSyncCryptoError) throw err;
    throw new CloudSyncCryptoError('wrong_secret', 'Passphrase or recovery key did not match.');
  } finally {
    iv.fill(0);
    wrapped.fill(0);
    aad.fill(0);
    new Uint8Array(ivBuf).fill(0);
    new Uint8Array(wrappedBuf).fill(0);
  }
}

/**
 * Strips local-only sync logs/conflicts before encrypting for cloud storage so
 * the cloud blob stays compact and strictly focused on vault data.
 */
export function buildCleanCloudVaultSnapshot(vault: VaultPayload): VaultPayload {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    vaultId: vault.vaultId,
    createdAt: vault.createdAt,
    updatedAt: vault.updatedAt,
    deviceName: vault.deviceName,
    notes: vault.notes,
    totpAccounts: vault.totpAccounts,
    trash: vault.trash,
    customCategories: vault.customCategories ?? [],
    syncHistory: [],
    conflicts: [],
  };
}

export function estimateCloudEnvelopeBytes(payloadCiphertextBase64: string): number {
  // Base64 ciphertext chars are ASCII (1 byte/char) + ~1.5 KiB fixed envelope metadata overhead.
  return payloadCiphertextBase64.length + 1_600;
}

export async function encryptVaultForCloudSync(
  uid: string,
  dataKey: CryptoKey,
  vault: VaultPayload
): Promise<{
  schemaVersion: number;
  payloadIvBase64: string;
  payloadCiphertextBase64: string;
  payloadSizeBytes: number;
  payloadSha256Hex: string;
}> {
  const snapshot = buildCleanCloudVaultSnapshot(vault);
  const iv = new Uint8Array(AES_GCM_IV_LENGTH);
  crypto.getRandomValues(iv);
  const plaintext = new TextEncoder().encode(JSON.stringify(snapshot));
  const aad = getPayloadAad(uid, CURRENT_SCHEMA_VERSION);

  try {
    const encryptedBuffer = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aad },
      dataKey,
      plaintext
    );
    const cipherBytes = new Uint8Array(encryptedBuffer);
    const payloadCiphertextBase64 = bytesToBase64(cipherBytes);
    const payloadSizeBytes = estimateCloudEnvelopeBytes(payloadCiphertextBase64);

    if (
      payloadCiphertextBase64.length > MAX_CLOUD_SYNC_CIPHERTEXT_CHARS ||
      payloadSizeBytes > MAX_CLOUD_SYNC_ENVELOPE_BYTES
    ) {
      throw new CloudSyncCryptoError(
        'payload_too_large',
        'Encrypted vault exceeds the free-tier cloud sync document size limit.'
      );
    }

    const payloadSha256Hex = await computeSha256Hex(cipherBytes);
    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      payloadIvBase64: bytesToBase64(iv),
      payloadCiphertextBase64,
      payloadSizeBytes,
      payloadSha256Hex,
    };
  } finally {
    plaintext.fill(0);
    iv.fill(0);
    aad.fill(0);
  }
}

export async function decryptCloudSyncPayload(
  uid: string,
  dataKey: CryptoKey,
  envelope: Pick<
    CloudSyncEnvelopeData,
    'schemaVersion' | 'payloadIvBase64' | 'payloadCiphertextBase64' | 'payloadSha256Hex'
  >
): Promise<VaultPayload> {
  const iv = tryDecodeBase64Bytes(envelope.payloadIvBase64);
  const ciphertext = tryDecodeBase64Bytes(envelope.payloadCiphertextBase64);
  if (!iv || iv.length !== AES_GCM_IV_LENGTH || !ciphertext || ciphertext.length < 16) {
    if (iv) iv.fill(0);
    if (ciphertext) ciphertext.fill(0);
    throw new CloudSyncCryptoError('corrupted_envelope', 'Corrupted encrypted cloud payload.');
  }

  const computedHash = await computeSha256Hex(ciphertext);
  if (envelope.payloadSha256Hex && computedHash !== envelope.payloadSha256Hex) {
    iv.fill(0);
    ciphertext.fill(0);
    throw new CloudSyncCryptoError('corrupted_envelope', 'Encrypted payload checksum mismatch.');
  }

  const ivBuf = toArrayBuffer(iv);
  const ctBuf = toArrayBuffer(ciphertext);
  const aad = getPayloadAad(uid, envelope.schemaVersion);
  let decryptedBuffer: ArrayBuffer | null = null;

  try {
    decryptedBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(ivBuf), additionalData: aad },
      dataKey,
      ctBuf
    );
    const json = new TextDecoder().decode(decryptedBuffer);
    const parsed = JSON.parse(json) as unknown;
    const migrated = migrateVaultPayload(parsed, envelope.schemaVersion);
    return migrated.payload;
  } catch (err) {
    if (err instanceof CloudSyncCryptoError) throw err;
    throw new CloudSyncCryptoError('corrupted_envelope', 'Failed to decrypt cloud vault payload.');
  } finally {
    iv.fill(0);
    ciphertext.fill(0);
    aad.fill(0);
    new Uint8Array(ivBuf).fill(0);
    new Uint8Array(ctBuf).fill(0);
    if (decryptedBuffer) {
      new Uint8Array(decryptedBuffer).fill(0);
    }
  }
}

/**
 * Creates a brand-new encrypted cloud sync envelope (revision 1) from a user-chosen
 * Sync Passphrase and generated 24-character Recovery Key, returning both the opaque
 * envelope for Firestore and the in-memory non-extractable session key material.
 */
export async function createInitialCloudSyncEnvelope(params: {
  uid: string;
  vault: VaultPayload;
  syncPassphrase: string;
  recoveryKey: string;
  kdfIterations?: number;
}): Promise<{ envelope: CloudSyncEnvelopeData; session: CloudSyncSessionMaterial }> {
  const {
    uid,
    vault,
    syncPassphrase,
    recoveryKey,
    kdfIterations = CLOUD_SYNC_PBKDF2_ITERATIONS,
  } = params;

  if (syncPassphrase.length < MIN_CLOUD_SYNC_PASSPHRASE_LENGTH) {
    throw new CloudSyncCryptoError('invalid_passphrase', 'Sync passphrase is too short.');
  }
  const normalizedRecovery = normalizeRecoveryKey(recoveryKey);
  if (normalizedRecovery.length !== 24) {
    throw new CloudSyncCryptoError('invalid_recovery_key', 'Recovery key must be 24 characters.');
  }

  const rawDek = generateRawAesKeyBytes();
  try {
    const passphraseSaltBase64 = generateSaltBase64();
    const recoverySaltBase64 = generateSaltBase64();

    const passphraseKek = await deriveVaultKey(syncPassphrase, {
      algorithm: 'PBKDF2',
      hash: 'SHA-256',
      iterations: kdfIterations,
      saltBase64: passphraseSaltBase64,
    });
    const recoveryKek = await deriveVaultKey(normalizedRecovery, {
      algorithm: 'PBKDF2',
      hash: 'SHA-256',
      iterations: kdfIterations,
      saltBase64: recoverySaltBase64,
    });

    const passphraseWrapped = await wrapSyncDekWithAad(passphraseKek, rawDek, uid, 'passphrase');
    const recoveryWrapped = await wrapSyncDekWithAad(recoveryKek, rawDek, uid, 'recovery');
    const dataKey = await importNonExtractableAesKey(rawDek);
    const encryptedPayload = await encryptVaultForCloudSync(uid, dataKey, vault);

    const envelope: CloudSyncEnvelopeData = {
      format: CLOUD_SYNC_ENVELOPE_FORMAT,
      uid,
      schemaVersion: encryptedPayload.schemaVersion,
      revision: 1,
      kdfAlgorithm: 'PBKDF2',
      kdfHash: 'SHA-256',
      kdfIterations,
      passphraseSaltBase64,
      passphraseWrapIvBase64: passphraseWrapped.ivBase64,
      passphraseWrappedKeyBase64: passphraseWrapped.wrappedKeyBase64,
      recoverySaltBase64,
      recoveryWrapIvBase64: recoveryWrapped.ivBase64,
      recoveryWrappedKeyBase64: recoveryWrapped.wrappedKeyBase64,
      cipherAlgorithm: 'AES-GCM',
      cipherKeyLength: 256,
      payloadIvBase64: encryptedPayload.payloadIvBase64,
      payloadCiphertextBase64: encryptedPayload.payloadCiphertextBase64,
      payloadSizeBytes: encryptedPayload.payloadSizeBytes,
      payloadSha256Hex: encryptedPayload.payloadSha256Hex,
    };

    const session: CloudSyncSessionMaterial = {
      uid,
      dataKey,
      passphraseSaltBase64,
      passphraseWrapIvBase64: passphraseWrapped.ivBase64,
      passphraseWrappedKeyBase64: passphraseWrapped.wrappedKeyBase64,
      recoverySaltBase64,
      recoveryWrapIvBase64: recoveryWrapped.ivBase64,
      recoveryWrappedKeyBase64: recoveryWrapped.wrappedKeyBase64,
      kdfIterations,
    };

    return { envelope, session };
  } finally {
    rawDek.fill(0);
  }
}

/**
 * Unlocks an existing cloud sync envelope using either the Sync Passphrase OR
 * the 24-character Recovery Key, returning the decrypted vault and session key material.
 */
export async function unlockCloudSyncEnvelope(params: {
  uid: string;
  envelope: CloudSyncEnvelopeData;
  secret: string;
  method: CloudSyncUnlockMethod;
}): Promise<{ vault: VaultPayload; session: CloudSyncSessionMaterial }> {
  const { uid, envelope, secret, method } = params;
  const validation = validateCloudSyncEnvelopeShape(envelope, uid);
  if (!validation.valid) {
    throw new CloudSyncCryptoError('corrupted_envelope', validation.reason);
  }

  const derivedInput = method === 'recovery' ? normalizeRecoveryKey(secret) : secret;
  if (!derivedInput) {
    throw new CloudSyncCryptoError('wrong_secret', 'Secret is required.');
  }

  const saltBase64 =
    method === 'recovery' ? envelope.recoverySaltBase64 : envelope.passphraseSaltBase64;
  const wrapIvBase64 =
    method === 'recovery' ? envelope.recoveryWrapIvBase64 : envelope.passphraseWrapIvBase64;
  const wrappedKeyBase64 =
    method === 'recovery' ? envelope.recoveryWrappedKeyBase64 : envelope.passphraseWrappedKeyBase64;

  const kek = await deriveVaultKey(derivedInput, {
    algorithm: 'PBKDF2',
    hash: 'SHA-256',
    iterations: envelope.kdfIterations,
    saltBase64,
  });

  const rawDek = await unwrapSyncDekWithAad(kek, wrapIvBase64, wrappedKeyBase64, uid, method);
  try {
    const dataKey = await importNonExtractableAesKey(rawDek);
    const vault = await decryptCloudSyncPayload(uid, dataKey, envelope);
    const session: CloudSyncSessionMaterial = {
      uid,
      dataKey,
      passphraseSaltBase64: envelope.passphraseSaltBase64,
      passphraseWrapIvBase64: envelope.passphraseWrapIvBase64,
      passphraseWrappedKeyBase64: envelope.passphraseWrappedKeyBase64,
      recoverySaltBase64: envelope.recoverySaltBase64,
      recoveryWrapIvBase64: envelope.recoveryWrapIvBase64,
      recoveryWrappedKeyBase64: envelope.recoveryWrappedKeyBase64,
      kdfIterations: envelope.kdfIterations,
    };
    return { vault, session };
  } finally {
    rawDek.fill(0);
  }
}

/**
 * Re-wraps ONLY the Sync Passphrase slot (leaving the vault ciphertext untouched)
 * after verifying the user's current Sync Passphrase or 24-character Recovery Key.
 */
export async function rewrapCloudSyncPassphrase(params: {
  uid: string;
  currentEnvelope: CloudSyncEnvelopeData;
  currentSecret: string;
  currentMethod: CloudSyncUnlockMethod;
  newPassphrase: string;
}): Promise<{ nextEnvelope: CloudSyncEnvelopeData; nextSession: CloudSyncSessionMaterial }> {
  const { uid, currentEnvelope, currentSecret, currentMethod, newPassphrase } = params;
  if (newPassphrase.length < MIN_CLOUD_SYNC_PASSPHRASE_LENGTH) {
    throw new CloudSyncCryptoError('invalid_passphrase', 'New sync passphrase is too short.');
  }

  const derivedCurrent =
    currentMethod === 'recovery' ? normalizeRecoveryKey(currentSecret) : currentSecret;
  const currentSalt =
    currentMethod === 'recovery'
      ? currentEnvelope.recoverySaltBase64
      : currentEnvelope.passphraseSaltBase64;
  const currentIv =
    currentMethod === 'recovery'
      ? currentEnvelope.recoveryWrapIvBase64
      : currentEnvelope.passphraseWrapIvBase64;
  const currentWrapped =
    currentMethod === 'recovery'
      ? currentEnvelope.recoveryWrappedKeyBase64
      : currentEnvelope.passphraseWrappedKeyBase64;

  const currentKek = await deriveVaultKey(derivedCurrent, {
    algorithm: 'PBKDF2',
    hash: 'SHA-256',
    iterations: currentEnvelope.kdfIterations,
    saltBase64: currentSalt,
  });

  const rawDek = await unwrapSyncDekWithAad(
    currentKek,
    currentIv,
    currentWrapped,
    uid,
    currentMethod
  );
  try {
    const nextPassphraseSaltBase64 = generateSaltBase64();
    const nextKek = await deriveVaultKey(newPassphrase, {
      algorithm: 'PBKDF2',
      hash: 'SHA-256',
      iterations: currentEnvelope.kdfIterations,
      saltBase64: nextPassphraseSaltBase64,
    });
    const nextWrapped = await wrapSyncDekWithAad(nextKek, rawDek, uid, 'passphrase');
    const dataKey = await importNonExtractableAesKey(rawDek);

    const nextEnvelope: CloudSyncEnvelopeData = {
      ...currentEnvelope,
      revision: currentEnvelope.revision + 1,
      passphraseSaltBase64: nextPassphraseSaltBase64,
      passphraseWrapIvBase64: nextWrapped.ivBase64,
      passphraseWrappedKeyBase64: nextWrapped.wrappedKeyBase64,
    };

    const nextSession: CloudSyncSessionMaterial = {
      uid,
      dataKey,
      passphraseSaltBase64: nextEnvelope.passphraseSaltBase64,
      passphraseWrapIvBase64: nextEnvelope.passphraseWrapIvBase64,
      passphraseWrappedKeyBase64: nextEnvelope.passphraseWrappedKeyBase64,
      recoverySaltBase64: nextEnvelope.recoverySaltBase64,
      recoveryWrapIvBase64: nextEnvelope.recoveryWrapIvBase64,
      recoveryWrappedKeyBase64: nextEnvelope.recoveryWrappedKeyBase64,
      kdfIterations: nextEnvelope.kdfIterations,
    };

    return { nextEnvelope, nextSession };
  } finally {
    rawDek.fill(0);
  }
}

/**
 * Rotates ONLY the 24-character Recovery Key wrap slot (leaving the vault ciphertext
 * and Sync Passphrase wrap untouched) after verifying the current passphrase or old recovery key.
 */
export async function rotateCloudSyncRecoveryKey(params: {
  uid: string;
  currentEnvelope: CloudSyncEnvelopeData;
  currentSecret: string;
  currentMethod: CloudSyncUnlockMethod;
  newRecoveryKey: string;
}): Promise<{ nextEnvelope: CloudSyncEnvelopeData; nextSession: CloudSyncSessionMaterial }> {
  const { uid, currentEnvelope, currentSecret, currentMethod, newRecoveryKey } = params;
  const normalizedNew = normalizeRecoveryKey(newRecoveryKey);
  if (normalizedNew.length !== 24) {
    throw new CloudSyncCryptoError('invalid_recovery_key', 'New recovery key must be 24 chars.');
  }

  const derivedCurrent =
    currentMethod === 'recovery' ? normalizeRecoveryKey(currentSecret) : currentSecret;
  const currentSalt =
    currentMethod === 'recovery'
      ? currentEnvelope.recoverySaltBase64
      : currentEnvelope.passphraseSaltBase64;
  const currentIv =
    currentMethod === 'recovery'
      ? currentEnvelope.recoveryWrapIvBase64
      : currentEnvelope.passphraseWrapIvBase64;
  const currentWrapped =
    currentMethod === 'recovery'
      ? currentEnvelope.recoveryWrappedKeyBase64
      : currentEnvelope.passphraseWrappedKeyBase64;

  const currentKek = await deriveVaultKey(derivedCurrent, {
    algorithm: 'PBKDF2',
    hash: 'SHA-256',
    iterations: currentEnvelope.kdfIterations,
    saltBase64: currentSalt,
  });

  const rawDek = await unwrapSyncDekWithAad(
    currentKek,
    currentIv,
    currentWrapped,
    uid,
    currentMethod
  );
  try {
    const nextRecoverySaltBase64 = generateSaltBase64();
    const nextRecoveryKek = await deriveVaultKey(normalizedNew, {
      algorithm: 'PBKDF2',
      hash: 'SHA-256',
      iterations: currentEnvelope.kdfIterations,
      saltBase64: nextRecoverySaltBase64,
    });
    const nextWrapped = await wrapSyncDekWithAad(nextRecoveryKek, rawDek, uid, 'recovery');
    const dataKey = await importNonExtractableAesKey(rawDek);

    const nextEnvelope: CloudSyncEnvelopeData = {
      ...currentEnvelope,
      revision: currentEnvelope.revision + 1,
      recoverySaltBase64: nextRecoverySaltBase64,
      recoveryWrapIvBase64: nextWrapped.ivBase64,
      recoveryWrappedKeyBase64: nextWrapped.wrappedKeyBase64,
    };

    const nextSession: CloudSyncSessionMaterial = {
      uid,
      dataKey,
      passphraseSaltBase64: nextEnvelope.passphraseSaltBase64,
      passphraseWrapIvBase64: nextEnvelope.passphraseWrapIvBase64,
      passphraseWrappedKeyBase64: nextEnvelope.passphraseWrappedKeyBase64,
      recoverySaltBase64: nextEnvelope.recoverySaltBase64,
      recoveryWrapIvBase64: nextEnvelope.recoveryWrapIvBase64,
      recoveryWrappedKeyBase64: nextEnvelope.recoveryWrappedKeyBase64,
      kdfIterations: nextEnvelope.kdfIterations,
    };

    return { nextEnvelope, nextSession };
  } finally {
    rawDek.fill(0);
  }
}

/**
 * Validates that an untrusted Firestore envelope strictly matches the hardened
 * schema & firestore.rules constraints with zero plaintext or unexpected fields.
 */
export function validateCloudSyncEnvelopeShape(
  raw: unknown,
  expectedUid?: string
): { valid: true } | { valid: false; reason: string } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, reason: 'Envelope is not an object.' };
  }
  const data = raw as Record<string, unknown>;

  const allowedSet = new Set([
    ...CLOUD_SYNC_ALLOWED_FIRESTORE_KEYS,
    'createdAtMs',
    'updatedAtMs',
  ]);
  for (const key of Object.keys(data)) {
    if (!allowedSet.has(key)) {
      return { valid: false, reason: `Unexpected field in cloud sync envelope: ${key}` };
    }
  }

  if (data.format !== CLOUD_SYNC_ENVELOPE_FORMAT) {
    return { valid: false, reason: 'Unsupported cloud sync envelope format.' };
  }
  if (typeof data.uid !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(data.uid)) {
    return { valid: false, reason: 'Invalid uid in envelope.' };
  }
  if (expectedUid && data.uid !== expectedUid) {
    return { valid: false, reason: 'Envelope uid does not match authenticated user.' };
  }
  if (
    typeof data.schemaVersion !== 'number' ||
    !Number.isInteger(data.schemaVersion) ||
    data.schemaVersion < 1 ||
    data.schemaVersion > 20
  ) {
    return { valid: false, reason: 'Invalid schemaVersion.' };
  }
  if (
    typeof data.revision !== 'number' ||
    !Number.isInteger(data.revision) ||
    data.revision < 1
  ) {
    return { valid: false, reason: 'Invalid revision number.' };
  }
  if (data.kdfAlgorithm !== 'PBKDF2' || data.kdfHash !== 'SHA-256') {
    return { valid: false, reason: 'Invalid KDF algorithm.' };
  }
  if (
    typeof data.kdfIterations !== 'number' ||
    !Number.isInteger(data.kdfIterations) ||
    data.kdfIterations < MIN_KDF_ITERATIONS ||
    data.kdfIterations > MAX_KDF_ITERATIONS
  ) {
    return { valid: false, reason: 'Invalid KDF iterations.' };
  }
  if (data.cipherAlgorithm !== 'AES-GCM' || data.cipherKeyLength !== 256) {
    return { valid: false, reason: 'Invalid cipher specification.' };
  }

  const saltA = tryDecodeBase64Bytes(data.passphraseSaltBase64);
  const saltB = tryDecodeBase64Bytes(data.recoverySaltBase64);
  const ivA = tryDecodeBase64Bytes(data.passphraseWrapIvBase64);
  const ivB = tryDecodeBase64Bytes(data.recoveryWrapIvBase64);
  const ivPayload = tryDecodeBase64Bytes(data.payloadIvBase64);
  const wrapA = tryDecodeBase64Bytes(data.passphraseWrappedKeyBase64);
  const wrapB = tryDecodeBase64Bytes(data.recoveryWrappedKeyBase64);
  const ct = tryDecodeBase64Bytes(data.payloadCiphertextBase64);

  if (!saltA || saltA.length < SALT_BYTE_LENGTH || !saltB || saltB.length < SALT_BYTE_LENGTH) {
    return { valid: false, reason: 'Invalid KDF salt length.' };
  }
  if (
    !ivA ||
    ivA.length !== AES_GCM_IV_LENGTH ||
    !ivB ||
    ivB.length !== AES_GCM_IV_LENGTH ||
    !ivPayload ||
    ivPayload.length !== AES_GCM_IV_LENGTH
  ) {
    return { valid: false, reason: 'Invalid AES-GCM IV length.' };
  }
  if (!wrapA || wrapA.length !== 48 || !wrapB || wrapB.length !== 48) {
    return { valid: false, reason: 'Invalid wrapped key envelope length.' };
  }
  if (
    typeof data.payloadCiphertextBase64 !== 'string' ||
    data.payloadCiphertextBase64.length > MAX_CLOUD_SYNC_CIPHERTEXT_CHARS ||
    !ct ||
    ct.length < 16
  ) {
    return { valid: false, reason: 'Invalid or oversized ciphertext.' };
  }
  if (
    typeof data.payloadSizeBytes !== 'number' ||
    !Number.isInteger(data.payloadSizeBytes) ||
    data.payloadSizeBytes < 16 ||
    data.payloadSizeBytes > MAX_CLOUD_SYNC_ENVELOPE_BYTES
  ) {
    return { valid: false, reason: 'Invalid payloadSizeBytes.' };
  }
  if (
    typeof data.payloadSha256Hex !== 'string' ||
    !/^[0-9a-f]{64}$/.test(data.payloadSha256Hex)
  ) {
    return { valid: false, reason: 'Invalid payloadSha256Hex.' };
  }

  return { valid: true };
}
