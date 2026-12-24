import { isValidCategoryId } from '../data/categories';
import {
  sanitizeCustomCategories,
  sanitizeCustomCategoryId,
} from '../security/customCategories';
import {
  getPrimarySecretFromFields,
  sanitizePasswordUpdatedAt,
} from '../security/passwordChangeTracking';
import { normalizeTags } from '../security/tagSearch';
import {
  CURRENT_SCHEMA_VERSION,
  type SyncConflictItem,
  type SyncHistoryRecord,
  type TotpAccount,
  type TotpAlgorithm,
  type TrashItem,
  type VaultCategoryId,
  type VaultEntry,
  type VaultEntryFields,
  type VaultPayload,
} from '../types/vault';

type MigrationStep = (data: Record<string, unknown>) => Record<string, unknown>;

function sanitizeFields(raw: unknown): VaultEntryFields {
  if (!raw || typeof raw !== 'object') return {};
  const f = raw as Record<string, unknown>;
  const out: VaultEntryFields = {};

  const keys: (keyof VaultEntryFields)[] = [
    'platform',
    'registrationContact',
    'username',
    'email',
    'password',
    'website',
    'provider',
    'recoveryInfo',
    'phoneNumber',
    'bankName',
    'accountHolder',
    'accountNumber',
    'cardNumber',
    'routingNumber',
    'routingOrBranch',
    'iban',
    'swiftBic',
    'pinOrPassword',
    'entryDate',
    'mood',
    'codeLanguage',
    'secretValue',
  ];

  for (const key of keys) {
    const val = f[key];
    if (typeof val === 'string' && val.length > 0) {
      out[key] = val;
    }
  }

  return out;
}

function sanitizeTotp(raw: unknown): TotpAccount | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  if (typeof t.secretBase32 !== 'string') return null;
  const cleanedSecret = t.secretBase32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  if (cleanedSecret.length < 16) return null;
  const now = Date.now();
  const algorithm: TotpAlgorithm = t.algorithm === 'SHA-256' ? 'SHA-256' : 'SHA-1';
  const digits: 6 | 8 = t.digits === 8 ? 8 : 6;
  const period =
    typeof t.period === 'number' && Number.isInteger(t.period) && t.period >= 15 && t.period <= 120
      ? t.period
      : 30;

  const linkedEntryId =
    typeof t.linkedEntryId === 'string' && t.linkedEntryId.trim()
      ? t.linkedEntryId.trim()
      : undefined;
  const tags = normalizeTags(t.tags);

  return {
    id: typeof t.id === 'string' && t.id.trim() ? t.id : crypto.randomUUID(),
    issuer: typeof t.issuer === 'string' ? t.issuer : '',
    accountLabel: typeof t.accountLabel === 'string' ? t.accountLabel : '',
    secretBase32: cleanedSecret,
    algorithm,
    digits,
    period,
    ...(linkedEntryId ? { linkedEntryId } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    createdAt: typeof t.createdAt === 'number' && Number.isFinite(t.createdAt) ? t.createdAt : now,
    updatedAt: typeof t.updatedAt === 'number' && Number.isFinite(t.updatedAt) ? t.updatedAt : now,
    revision:
      typeof t.revision === 'number' && Number.isInteger(t.revision) && t.revision >= 1
        ? t.revision
        : 1,
  };
}

function sanitizeSyncHistory(raw: unknown): SyncHistoryRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const status =
    r.status === 'success' || r.status === 'conflict' || r.status === 'cancelled'
      ? r.status
      : 'success';
  const transport = r.transport === 'lan-webrtc' ? 'lan-webrtc' : 'local-package';
  return {
    id: typeof r.id === 'string' && r.id.trim() ? r.id : crypto.randomUUID(),
    timestamp:
      typeof r.timestamp === 'number' && Number.isFinite(r.timestamp) ? r.timestamp : Date.now(),
    peerDeviceName: typeof r.peerDeviceName === 'string' ? r.peerDeviceName : 'Local Peer',
    transport,
    status,
    addedEntries: typeof r.addedEntries === 'number' ? r.addedEntries : 0,
    updatedEntries: typeof r.updatedEntries === 'number' ? r.updatedEntries : 0,
    mergedTotp: typeof r.mergedTotp === 'number' ? r.mergedTotp : 0,
    conflictCount: typeof r.conflictCount === 'number' ? r.conflictCount : 0,
    note: typeof r.note === 'string' ? r.note : undefined,
  };
}

function sanitizeConflict(raw: unknown): SyncConflictItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  if (typeof c.itemId !== 'string') return null;
  const itemType = c.itemType === 'totp' ? 'totp' : 'entry';
  const status = c.status === 'resolved' ? 'resolved' : 'pending';
  const resolution =
    c.resolution === 'keepLocal' ||
    c.resolution === 'acceptIncoming' ||
    c.resolution === 'keepBoth'
      ? c.resolution
      : undefined;

  return {
    id: typeof c.id === 'string' && c.id.trim() ? c.id : crypto.randomUUID(),
    itemType,
    itemId: c.itemId,
    title: typeof c.title === 'string' ? c.title : '',
    peerDeviceName: typeof c.peerDeviceName === 'string' ? c.peerDeviceName : 'Local Peer',
    detectedAt:
      typeof c.detectedAt === 'number' && Number.isFinite(c.detectedAt) ? c.detectedAt : Date.now(),
    status,
    resolution,
    resolvedAt: typeof c.resolvedAt === 'number' ? c.resolvedAt : undefined,
    localEntry: c.localEntry ? sanitizeEntry(c.localEntry) ?? undefined : undefined,
    incomingEntry: c.incomingEntry ? sanitizeEntry(c.incomingEntry) ?? undefined : undefined,
    localTotp: c.localTotp ? sanitizeTotp(c.localTotp) ?? undefined : undefined,
    incomingTotp: c.incomingTotp ? sanitizeTotp(c.incomingTotp) ?? undefined : undefined,
  };
}

function sanitizeTrashItem(raw: unknown): TrashItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const itemType = item.itemType === 'totp' ? 'totp' : 'entry';
  const deletedAt =
    typeof item.deletedAt === 'number' && Number.isFinite(item.deletedAt)
      ? item.deletedAt
      : Date.now();
  const id = typeof item.id === 'string' && item.id.trim() ? item.id : crypto.randomUUID();

  if (itemType === 'totp') {
    const totp = sanitizeTotp(item.totp);
    if (!totp) return null;
    return { id, itemType: 'totp', deletedAt, totp };
  }

  const entry = sanitizeEntry(item.entry);
  if (!entry) return null;
  return { id, itemType: 'entry', deletedAt, entry };
}

function getDefaultDeviceName(): string {
  if (typeof navigator === 'undefined') return 'This Device';
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone/.test(ua)) return 'iPhone';
  if (/ipad/.test(ua)) return 'iPad';
  if (/android/.test(ua)) return 'Android Phone';
  if (/macintosh|mac os/.test(ua)) return 'Mac';
  if (/windows/.test(ua)) return 'Windows PC';
  if (/linux/.test(ua)) return 'Linux PC';
  return 'This Device';
}

/**
 * Forward-compatible migration registry keyed by source schemaVersion.
 * v1 -> v2: upgrades Step 1 plain notes to structured category entries (defaulting to 'note').
 * v2 -> v3: upgrades Step 2 vaults to schemaVersion 3 with recovery/backup metadata support.
 * v3 -> v4: adds encrypted TOTP accounts, device name, sync history, and conflict log arrays
 *           while keeping all existing notes, categories, favorites, and fields intact.
 */
const MIGRATION_STEPS: Record<number, MigrationStep> = {
  1: (v1) => {
    const rawNotes = Array.isArray(v1.notes) ? v1.notes : [];
    const upgradedNotes = rawNotes.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const note = item as Record<string, unknown>;
      const categoryId: VaultCategoryId = isValidCategoryId(note.categoryId)
        ? note.categoryId
        : 'note';
      return {
        ...note,
        categoryId,
        fields: sanitizeFields(note.fields),
      };
    });

    return {
      ...v1,
      schemaVersion: 2,
      notes: upgradedNotes,
    };
  },
  2: (v2) => {
    const rawNotes = Array.isArray(v2.notes) ? v2.notes : [];
    const preservedNotes = rawNotes.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const note = item as Record<string, unknown>;
      return {
        ...note,
        categoryId: isValidCategoryId(note.categoryId) ? note.categoryId : 'note',
        isFavorite: Boolean(note.isFavorite),
        fields: sanitizeFields(note.fields),
      };
    });

    return {
      ...v2,
      schemaVersion: 3,
      notes: preservedNotes,
    };
  },
  3: (v3) => {
    return {
      ...v3,
      schemaVersion: 4,
      deviceName:
        typeof v3.deviceName === 'string' && v3.deviceName.trim()
          ? v3.deviceName
          : getDefaultDeviceName(),
      totpAccounts: Array.isArray(v3.totpAccounts) ? v3.totpAccounts : [],
      syncHistory: Array.isArray(v3.syncHistory) ? v3.syncHistory : [],
      conflicts: Array.isArray(v3.conflicts) ? v3.conflicts : [],
    };
  },
  4: (v4) => {
    return {
      ...v4,
      schemaVersion: 5,
      trash: Array.isArray(v4.trash) ? v4.trash : [],
    };
  },
};

function sanitizeEntry(raw: unknown): VaultEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const n = raw as Record<string, unknown>;
  const now = Date.now();
  const id = typeof n.id === 'string' && n.id.trim() ? n.id : crypto.randomUUID();
  const title = typeof n.title === 'string' ? n.title : '';
  const content = typeof n.content === 'string' ? n.content : '';
  const createdAt =
    typeof n.createdAt === 'number' && Number.isFinite(n.createdAt) ? n.createdAt : now;
  const updatedAt =
    typeof n.updatedAt === 'number' && Number.isFinite(n.updatedAt) ? n.updatedAt : createdAt;
  const isFavorite = typeof n.isFavorite === 'boolean' ? n.isFavorite : false;
  const categoryId: VaultCategoryId = isValidCategoryId(n.categoryId) ? n.categoryId : 'note';
  const revision =
    typeof n.revision === 'number' && Number.isInteger(n.revision) && n.revision >= 1
      ? n.revision
      : 1;
  const fields = sanitizeFields(n.fields);
  const tags = normalizeTags(n.tags);
  const customCategoryId = sanitizeCustomCategoryId(n.customCategoryId);
  const hasPassword = getPrimarySecretFromFields(categoryId, fields).length > 0;
  const passwordUpdatedAt = sanitizePasswordUpdatedAt(n.passwordUpdatedAt, hasPassword, now);

  return {
    id,
    title,
    content,
    createdAt,
    updatedAt,
    ...(passwordUpdatedAt !== undefined ? { passwordUpdatedAt } : {}),
    isFavorite,
    categoryId,
    ...(customCategoryId ? { customCategoryId } : {}),
    revision,
    fields,
    ...(tags.length > 0 ? { tags } : {}),
  };
}

/**
 * Safely upgrades a decrypted vault payload from `fromVersion` to `toVersion`.
 * Supports v1 -> v2 -> v3 -> v4 seamlessly and protects against downgrades.
 */
export function migrateVaultPayload(
  payload: unknown,
  fromVersion: number,
  toVersion: number = CURRENT_SCHEMA_VERSION
): { payload: VaultPayload; migrated: boolean } {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid vault payload structure.');
  }

  if (!Number.isInteger(fromVersion) || fromVersion < 1) {
    throw new Error(`Unsupported vault schema version: ${String(fromVersion)}`);
  }

  if (fromVersion > toVersion) {
    throw new Error(
      `Vault schema v${fromVersion} is newer than this app version (v${toVersion}). Update MSI LOCK before opening.`
    );
  }

  let working: Record<string, unknown> = { ...(payload as Record<string, unknown>) };
  let current = fromVersion;
  let migrated = false;

  while (current < toVersion) {
    const step = MIGRATION_STEPS[current];
    if (!step) {
      throw new Error(`Missing migration path from schema v${current} to v${current + 1}.`);
    }
    working = step(working);
    current += 1;
    migrated = true;
  }

  const now = Date.now();
  const rawNotes = Array.isArray(working.notes) ? working.notes : [];
  const notes = rawNotes
    .map(sanitizeEntry)
    .filter((entry): entry is VaultEntry => entry !== null);

  const rawTotp = Array.isArray(working.totpAccounts) ? working.totpAccounts : [];
  const totpAccounts = rawTotp
    .map(sanitizeTotp)
    .filter((acc): acc is TotpAccount => acc !== null);

  const rawHistory = Array.isArray(working.syncHistory) ? working.syncHistory : [];
  const syncHistory = rawHistory
    .map(sanitizeSyncHistory)
    .filter((h): h is SyncHistoryRecord => h !== null)
    .slice(0, 50);

  const rawConflicts = Array.isArray(working.conflicts) ? working.conflicts : [];
  const conflicts = rawConflicts
    .map(sanitizeConflict)
    .filter((c): c is SyncConflictItem => c !== null)
    .slice(0, 100);

  const rawTrash = Array.isArray(working.trash) ? working.trash : [];
  const trash = rawTrash
    .map(sanitizeTrashItem)
    .filter((item): item is TrashItem => item !== null)
    .sort((a, b) => b.deletedAt - a.deletedAt);

  const customCategories = sanitizeCustomCategories(working.customCategories);

  const normalized: VaultPayload = {
    schemaVersion: toVersion,
    vaultId:
      typeof working.vaultId === 'string' && working.vaultId.trim()
        ? working.vaultId
        : crypto.randomUUID(),
    createdAt:
      typeof working.createdAt === 'number' && Number.isFinite(working.createdAt)
        ? working.createdAt
        : now,
    updatedAt:
      typeof working.updatedAt === 'number' && Number.isFinite(working.updatedAt)
        ? working.updatedAt
        : now,
    notes,
    deviceName:
      typeof working.deviceName === 'string' && working.deviceName.trim()
        ? working.deviceName.trim()
        : getDefaultDeviceName(),
    totpAccounts,
    syncHistory,
    conflicts,
    trash,
    ...(customCategories.length > 0 ? { customCategories } : {}),
  };

  return { payload: normalized, migrated };
}

export { getDefaultDeviceName };
