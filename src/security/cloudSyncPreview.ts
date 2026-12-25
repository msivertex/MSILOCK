import { AES_GCM_IV_LENGTH, base64ToBytes, bytesToBase64, generateSaltBase64 } from './crypto';

export type CloudSyncProviderOptionId =
  | 'firebase-firestore'
  | 'google-drive-appdata'
  | 'local-only';

export type CloudSyncPreviewStage =
  | 'idle'
  | 'encrypted_local'
  | 'uploaded_preview'
  | 'downloaded_verified'
  | 'conflict_detected'
  | 'conflict_resolved';

export type CloudSyncConflictResolution = 'keep_local' | 'keep_remote' | 'merge_both';

export interface DummySyncEntry {
  id: string;
  category: 'email' | 'bank' | 'social';
  title: string;
  identifier: string;
  secret: string;
  note: string;
  updatedAt: string;
}

export interface DummySyncVaultSnapshot {
  deviceLabel: string;
  revision: number;
  updatedAt: string;
  entries: DummySyncEntry[];
}

export interface DummyEncryptedCloudEnvelope {
  format: 'msi-lock-cloud-preview-v1';
  previewOnly: true;
  networkSent: false;
  providerPreview: Exclude<CloudSyncProviderOptionId, 'local-only'>;
  revision: number;
  updatedAt: string;
  kdf: {
    algorithm: 'PBKDF2';
    hash: 'SHA-256';
    iterations: number;
    saltBase64: string;
  };
  cipher: {
    algorithm: 'AES-GCM';
    keyLength: 256;
    ivBytes: 12;
  };
  aad: string;
  ivBase64: string;
  ciphertextBase64: string;
  ciphertextBytes: number;
  sha256Prefix: string;
}

export interface DummySyncDecryptionResult {
  ok: true;
  snapshot: DummySyncVaultSnapshot;
}

export interface DummySyncDecryptionFailure {
  ok: false;
  reason: 'decryption_failed' | 'invalid_payload';
}

export const DUMMY_SYNC_PASSPHRASE = 'Dummy-Sync-Preview!2026#Safe';
export const PREVIEW_PBKDF2_ITERATIONS = 100_000;

/**
 * Strictly fictional dummy vault records used ONLY inside the in-memory
 * encrypted sync preview. Never reads or modifies the user's real vault.
 */
export const DUMMY_LOCAL_SYNC_VAULT: DummySyncVaultSnapshot = {
  deviceLabel: 'Preview Phone (Local)',
  revision: 4,
  updatedAt: '2026-06-15T09:30:00.000Z',
  entries: [
    {
      id: 'dummy-email-1',
      category: 'email',
      title: 'Dummy Primary Mail',
      identifier: 'dummy.user@example.com',
      secret: 'DummyMail!84x#Local',
      note: 'Updated recovery note on local preview device.',
      updatedAt: '2026-06-15T09:30:00.000Z',
    },
    {
      id: 'dummy-bank-1',
      category: 'bank',
      title: 'Example Savings Bank',
      identifier: '0001-9988-7766',
      secret: 'DummyPin#4029',
      note: 'Branch code EX-104 (fictional sample).',
      updatedAt: '2026-06-14T18:10:00.000Z',
    },
  ],
};

export const DUMMY_REMOTE_SYNC_VAULT: DummySyncVaultSnapshot = {
  deviceLabel: 'Preview Laptop (Simulated Remote)',
  revision: 5,
  updatedAt: '2026-06-15T09:42:00.000Z',
  entries: [
    {
      id: 'dummy-email-1',
      category: 'email',
      title: 'Dummy Primary Mail',
      identifier: 'dummy.user@example.com',
      secret: 'DummyMail!99z#Remote',
      note: 'Rotated sample password on second preview device.',
      updatedAt: '2026-06-15T09:42:00.000Z',
    },
    {
      id: 'dummy-social-1',
      category: 'social',
      title: 'Example Social Profile',
      identifier: 'dummy.social@example.com',
      secret: 'DummySoc!55k#Remote',
      note: 'Added while local preview device was offline.',
      updatedAt: '2026-06-15T09:40:00.000Z',
    },
  ],
};

async function derivePreviewAesKey(
  passphrase: string,
  saltBase64: string,
  iterations: number
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passphraseBytes = encoder.encode(passphrase);
  const saltBytes = base64ToBytes(saltBase64);
  const saltBuffer = saltBytes.buffer.slice(
    saltBytes.byteOffset,
    saltBytes.byteOffset + saltBytes.byteLength
  ) as ArrayBuffer;

  try {
    const baseKey = await crypto.subtle.importKey(
      'raw',
      passphraseBytes,
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    return await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBuffer,
        iterations,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  } finally {
    passphraseBytes.fill(0);
    saltBytes.fill(0);
    new Uint8Array(saltBuffer).fill(0);
  }
}

async function computeSha256HexPrefix(bytes: Uint8Array, hexLength = 16): Promise<string> {
  const copy = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  const digest = await crypto.subtle.digest('SHA-256', copy);
  const digestBytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < digestBytes.length && hex.length < hexLength; i += 1) {
    hex += digestBytes[i].toString(16).padStart(2, '0');
  }
  return hex.slice(0, hexLength);
}

/**
 * Encrypts a dummy vault snapshot strictly on-device with WebCrypto AES-256-GCM
 * and PBKDF2-SHA256. Performs ZERO network requests and never touches real vault data.
 */
export async function encryptDummySyncEnvelope(
  snapshot: DummySyncVaultSnapshot,
  passphrase: string = DUMMY_SYNC_PASSPHRASE,
  providerPreview: Exclude<CloudSyncProviderOptionId, 'local-only'> = 'firebase-firestore'
): Promise<DummyEncryptedCloudEnvelope> {
  const saltBase64 = generateSaltBase64();
  const iv = new Uint8Array(AES_GCM_IV_LENGTH);
  crypto.getRandomValues(iv);

  const aad = `msi-lock-cloud-preview-v1:${providerPreview}:rev-${snapshot.revision}`;
  const encoder = new TextEncoder();
  const aadBytes = encoder.encode(aad);
  const plaintextBytes = encoder.encode(JSON.stringify(snapshot));

  try {
    const key = await derivePreviewAesKey(passphrase, saltBase64, PREVIEW_PBKDF2_ITERATIONS);
    const encryptedBuffer = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData: aadBytes,
      },
      key,
      plaintextBytes
    );
    const cipherBytes = new Uint8Array(encryptedBuffer);
    const sha256Prefix = await computeSha256HexPrefix(cipherBytes, 16);

    return {
      format: 'msi-lock-cloud-preview-v1',
      previewOnly: true,
      networkSent: false,
      providerPreview,
      revision: snapshot.revision,
      updatedAt: snapshot.updatedAt,
      kdf: {
        algorithm: 'PBKDF2',
        hash: 'SHA-256',
        iterations: PREVIEW_PBKDF2_ITERATIONS,
        saltBase64,
      },
      cipher: {
        algorithm: 'AES-GCM',
        keyLength: 256,
        ivBytes: 12,
      },
      aad,
      ivBase64: bytesToBase64(iv),
      ciphertextBase64: bytesToBase64(cipherBytes),
      ciphertextBytes: cipherBytes.byteLength,
      sha256Prefix,
    };
  } finally {
    plaintextBytes.fill(0);
    aadBytes.fill(0);
    iv.fill(0);
  }
}

/**
 * Decrypts a preview cloud envelope locally with WebCrypto AES-256-GCM.
 */
export async function decryptDummySyncEnvelope(
  envelope: DummyEncryptedCloudEnvelope,
  passphrase: string = DUMMY_SYNC_PASSPHRASE
): Promise<DummySyncDecryptionResult | DummySyncDecryptionFailure> {
  const ivBytes = base64ToBytes(envelope.ivBase64);
  const cipherBytes = base64ToBytes(envelope.ciphertextBase64);
  const ivBuffer = ivBytes.buffer.slice(
    ivBytes.byteOffset,
    ivBytes.byteOffset + ivBytes.byteLength
  ) as ArrayBuffer;
  const cipherBuffer = cipherBytes.buffer.slice(
    cipherBytes.byteOffset,
    cipherBytes.byteOffset + cipherBytes.byteLength
  ) as ArrayBuffer;
  const aadBytes = new TextEncoder().encode(envelope.aad);

  try {
    const key = await derivePreviewAesKey(
      passphrase,
      envelope.kdf.saltBase64,
      envelope.kdf.iterations
    );
    const decryptedBuffer = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: ivBuffer,
        additionalData: aadBytes,
      },
      key,
      cipherBuffer
    );
    const json = new TextDecoder().decode(decryptedBuffer);
    const parsed = JSON.parse(json) as Partial<DummySyncVaultSnapshot>;
    if (!parsed || !Array.isArray(parsed.entries) || typeof parsed.revision !== 'number') {
      return { ok: false, reason: 'invalid_payload' };
    }
    return {
      ok: true,
      snapshot: parsed as DummySyncVaultSnapshot,
    };
  } catch {
    return { ok: false, reason: 'decryption_failed' };
  } finally {
    ivBytes.fill(0);
    cipherBytes.fill(0);
    aadBytes.fill(0);
  }
}

/**
 * Verifies that none of the dummy plaintext tokens (titles, emails, secrets, notes)
 * appear inside the serialized encrypted cloud envelope.
 */
export function verifyZeroPlaintextLeakage(
  envelope: DummyEncryptedCloudEnvelope,
  snapshot: DummySyncVaultSnapshot
): boolean {
  const serialized = JSON.stringify(envelope).toLowerCase();
  for (const entry of snapshot.entries) {
    const sensitiveTokens = [
      entry.title,
      entry.identifier,
      entry.secret,
      entry.note,
    ].filter((token) => token.trim().length >= 4);
    for (const token of sensitiveTokens) {
      if (serialized.includes(token.toLowerCase())) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Pure conflict resolver for the in-memory dummy sync simulation.
 */
export function resolveDummySyncConflict(
  local: DummySyncVaultSnapshot,
  remote: DummySyncVaultSnapshot,
  strategy: CloudSyncConflictResolution
): DummySyncVaultSnapshot {
  const nextRevision = Math.max(local.revision, remote.revision) + 1;
  const resolvedAt = '2026-06-15T09:45:00.000Z';

  if (strategy === 'keep_local') {
    return {
      deviceLabel: 'Resolved Preview (Kept Local)',
      revision: nextRevision,
      updatedAt: resolvedAt,
      entries: local.entries.map((entry) => ({ ...entry })),
    };
  }

  if (strategy === 'keep_remote') {
    return {
      deviceLabel: 'Resolved Preview (Kept Remote)',
      revision: nextRevision,
      updatedAt: resolvedAt,
      entries: remote.entries.map((entry) => ({ ...entry })),
    };
  }

  // Merge both: keep newer version for matching IDs, preserve distinct entries from both sides.
  const mergedMap = new Map<string, DummySyncEntry>();
  for (const entry of local.entries) {
    mergedMap.set(entry.id, { ...entry });
  }
  for (const entry of remote.entries) {
    const existing = mergedMap.get(entry.id);
    if (!existing || entry.updatedAt >= existing.updatedAt) {
      mergedMap.set(entry.id, { ...entry });
    }
  }

  return {
    deviceLabel: 'Resolved Preview (Merged)',
    revision: nextRevision,
    updatedAt: resolvedAt,
    entries: Array.from(mergedMap.values()),
  };
}
