import { CURRENT_SCHEMA_VERSION, type VaultPayload } from '../types/vault';

/**
 * Isolated encrypted device-local vault storage for Google Account Mode.
 *
 * Security & Isolation Guarantees:
 * 1. Uses a completely separate IndexedDB database (`msi-lock-google-vault-v1`),
 *    never touching or sharing keys/records with the Offline local vault.
 * 2. Each Google UID gets its own randomly generated, NON-EXTRACTABLE
 *    256-bit AES-GCM WebCrypto `CryptoKey` stored in IndexedDB (`device_keys`).
 *    Encryption keys are NEVER derived from uid or email.
 * 3. Every write uses a fresh random 96-bit IV and UID-bound AAD.
 * 4. Plaintext vault entries/secrets NEVER leave the device and are NEVER
 *    written to Firestore or any cloud database.
 */

const GOOGLE_VAULT_DB_NAME = 'msi-lock-google-vault-v1';
const GOOGLE_VAULT_DB_VERSION = 1;
const STORE_DEVICE_KEYS = 'device_keys';
const STORE_ENCRYPTED_VAULTS = 'encrypted_vaults';

export interface EncryptedGoogleVaultRecord {
  version: 1;
  uid: string;
  ivB64: string;
  ciphertextB64: string;
  createdAt: number;
  updatedAt: number;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(b64, 'base64');
    const out = new Uint8Array(new ArrayBuffer(buf.length));
    out.set(buf);
    return out;
  }
  const binary = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function getAadBytes(uid: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(`msi-lock-google-vault-v1:${uid}`);
  const out = new Uint8Array(new ArrayBuffer(encoded.length));
  out.set(encoded);
  return out;
}

export function createEmptyGoogleModeVaultPayload(
  uid: string,
  displayName?: string | null,
  nowMs = Date.now()
): VaultPayload {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    vaultId: `google-isolated-${uid}`,
    createdAt: nowMs,
    updatedAt: nowMs,
    notes: [],
    deviceName: displayName?.trim() || 'Google Session',
    totpAccounts: [],
    syncHistory: [],
    conflicts: [],
    trash: [],
    customCategories: [],
  };
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openGoogleVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(GOOGLE_VAULT_DB_NAME, GOOGLE_VAULT_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_DEVICE_KEYS)) {
        db.createObjectStore(STORE_DEVICE_KEYS);
      }
      if (!db.objectStoreNames.contains(STORE_ENCRYPTED_VAULTS)) {
        db.createObjectStore(STORE_ENCRYPTED_VAULTS, { keyPath: 'uid' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open Google vault DB'));
  });
}

async function idbGet<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error ?? new Error(`IndexedDB read failed on ${storeName}`));
  });
}

async function idbPut<T>(
  db: IDBDatabase,
  storeName: string,
  value: T,
  key?: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = key !== undefined ? store.put(value, key) : store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error(`IndexedDB write failed on ${storeName}`));
  });
}

// Memory-only fallback used solely in headless Node tests where IndexedDB is absent.
const memoryKeys = new Map<string, CryptoKey>();
const memoryRecords = new Map<string, EncryptedGoogleVaultRecord>();

export async function generateNonExtractableGoogleVaultKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false, // NON-EXTRACTABLE: raw key material cannot be exported by JS
    ['encrypt', 'decrypt']
  );
}

async function getOrCreateDeviceKeyForUid(uid: string): Promise<CryptoKey> {
  if (!hasIndexedDb()) {
    const existing = memoryKeys.get(uid);
    if (existing) return existing;
    const created = await generateNonExtractableGoogleVaultKey();
    memoryKeys.set(uid, created);
    return created;
  }

  const db = await openGoogleVaultDb();
  try {
    const existing = await idbGet<CryptoKey>(db, STORE_DEVICE_KEYS, uid);
    if (existing) {
      return existing;
    }
    const created = await generateNonExtractableGoogleVaultKey();
    await idbPut(db, STORE_DEVICE_KEYS, created, uid);
    return created;
  } finally {
    db.close();
  }
}

export async function encryptGoogleVaultPayload(
  uid: string,
  key: CryptoKey,
  vault: VaultPayload,
  createdAt?: number
): Promise<EncryptedGoogleVaultRecord> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(vault));
  const cipherBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: getAadBytes(uid),
    },
    key,
    plaintext
  );
  const now = Date.now();
  return {
    version: 1,
    uid,
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuffer)),
    createdAt: createdAt ?? now,
    updatedAt: now,
  };
}

export async function decryptGoogleVaultPayload(
  uid: string,
  key: CryptoKey,
  record: EncryptedGoogleVaultRecord
): Promise<VaultPayload> {
  const iv = base64ToBytes(record.ivB64);
  const ciphertext = base64ToBytes(record.ciphertextB64);
  const plainBuffer = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: getAadBytes(uid),
    },
    key,
    ciphertext
  );
  const json = new TextDecoder().decode(plainBuffer);
  const parsed = JSON.parse(json) as VaultPayload;
  return {
    ...createEmptyGoogleModeVaultPayload(uid, parsed.deviceName, record.updatedAt),
    ...parsed,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    vaultId: parsed.vaultId || `google-isolated-${uid}`,
    notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    totpAccounts: Array.isArray(parsed.totpAccounts) ? parsed.totpAccounts : [],
    trash: Array.isArray(parsed.trash) ? parsed.trash : [],
    customCategories: Array.isArray(parsed.customCategories) ? parsed.customCategories : [],
    syncHistory: [],
    conflicts: [],
  };
}

/**
 * Loads the separate encrypted device-local vault for this Google UID.
 * On first sign-in, initializes and encrypts an empty Google-mode vault.
 * Never reads or writes the offline master-password vault.
 */
export async function loadOrCreateEncryptedGoogleVault(
  uid: string,
  displayName?: string | null
): Promise<{
  vault: VaultPayload;
  createdAt: number;
  updatedAt: number;
  isFirstSignIn: boolean;
}> {
  const key = await getOrCreateDeviceKeyForUid(uid);

  let existingRecord: EncryptedGoogleVaultRecord | undefined;
  if (!hasIndexedDb()) {
    existingRecord = memoryRecords.get(uid);
  } else {
    const db = await openGoogleVaultDb();
    try {
      existingRecord = await idbGet<EncryptedGoogleVaultRecord>(db, STORE_ENCRYPTED_VAULTS, uid);
    } finally {
      db.close();
    }
  }

  if (existingRecord) {
    const vault = await decryptGoogleVaultPayload(uid, key, existingRecord);
    return {
      vault,
      createdAt: existingRecord.createdAt,
      updatedAt: existingRecord.updatedAt,
      isFirstSignIn: false,
    };
  }

  const now = Date.now();
  const emptyVault = createEmptyGoogleModeVaultPayload(uid, displayName, now);
  const encrypted = await encryptGoogleVaultPayload(uid, key, emptyVault, now);

  if (!hasIndexedDb()) {
    memoryRecords.set(uid, encrypted);
  } else {
    const db = await openGoogleVaultDb();
    try {
      await idbPut(db, STORE_ENCRYPTED_VAULTS, encrypted);
    } finally {
      db.close();
    }
  }

  return {
    vault: emptyVault,
    createdAt: encrypted.createdAt,
    updatedAt: encrypted.updatedAt,
    isFirstSignIn: true,
  };
}

/**
 * Encrypts and persists updated Google-mode vault data strictly in the
 * separate Google-mode IndexedDB store (`msi-lock-google-vault-v1`).
 */
export async function saveEncryptedGoogleVault(
  uid: string,
  vault: VaultPayload,
  createdAt?: number
): Promise<{ updatedAt: number }> {
  const key = await getOrCreateDeviceKeyForUid(uid);
  const encrypted = await encryptGoogleVaultPayload(uid, key, vault, createdAt);

  if (!hasIndexedDb()) {
    memoryRecords.set(uid, encrypted);
    return { updatedAt: encrypted.updatedAt };
  }

  const db = await openGoogleVaultDb();
  try {
    await idbPut(db, STORE_ENCRYPTED_VAULTS, encrypted);
  } finally {
    db.close();
  }
  return { updatedAt: encrypted.updatedAt };
}

export function clearGoogleVaultMemoryFallbackForTests(): void {
  memoryKeys.clear();
  memoryRecords.clear();
}
