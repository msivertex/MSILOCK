import { migrateVaultPayload } from '../storage/migrations';
import {
  CURRENT_SCHEMA_VERSION,
  type SelfkeepBackupFile,
  type VaultCategoryId,
  type VaultEntry,
  type VaultMetadata,
  type VaultPayload,
} from '../types/vault';
import {
  AES_GCM_IV_LENGTH,
  createDefaultKdfParams,
  decryptVaultPayload,
  deriveVaultKey,
  encryptVaultPayload,
  validateImportedEnvelopeCrypto,
} from './crypto';
import {
  getPrimarySecretFromFields,
  resolveMergedPasswordUpdatedAt,
  sanitizePasswordUpdatedAt,
} from './passwordChangeTracking';

export const MAX_BACKUP_FILE_BYTES = 15 * 1024 * 1024;
export const BACKUP_REMINDER_INTERVAL_DAYS = 30;
export const BACKUP_REMINDER_INTERVAL_MS = BACKUP_REMINDER_INTERVAL_DAYS * 24 * 60 * 60 * 1000;
export const BACKUP_REMINDER_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

export interface BackupReminderState {
  shouldRemind: boolean;
  reason: 'never' | 'overdue' | 'ok';
  daysSinceBackup: number | null;
}

export function evaluateBackupReminder(
  metadata: VaultMetadata,
  entryCount: number,
  now: number = Date.now()
): BackupReminderState {
  const { lastBackupAt, backupReminderDismissedAt } = metadata;
  const snoozed =
    typeof backupReminderDismissedAt === 'number' &&
    now - backupReminderDismissedAt < BACKUP_REMINDER_SNOOZE_MS;

  if (lastBackupAt === null) {
    return {
      shouldRemind: !snoozed && entryCount > 0,
      reason: 'never',
      daysSinceBackup: null,
    };
  }

  const elapsedMs = Math.max(0, now - lastBackupAt);
  const daysSinceBackup = Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
  const overdue = elapsedMs >= BACKUP_REMINDER_INTERVAL_MS;

  return {
    shouldRemind: overdue && !snoozed,
    reason: overdue ? 'overdue' : 'ok',
    daysSinceBackup,
  };
}

/**
 * Encrypts the current vault payload into a self-contained `.msi-lock.json` backup archive
 * using a dedicated PBKDF2-SHA256 derivation (fresh random salt) + AES-256-GCM (fresh 12-byte IV).
 * Preserves the wire envelope identifiers (`format: 'selfkeep-encrypted-backup'`, `appName: 'Selfkeep'`)
 * for full backward/forward compatibility with existing Selfkeep and MSI Hifz backups. Never includes unencrypted secrets.
 */
export async function createEncryptedBackupFile(
  payload: VaultPayload,
  passphrase: string
): Promise<{ file: SelfkeepBackupFile; jsonText: string; filename: string }> {
  const now = Date.now();
  const kdf = createDefaultKdfParams();
  const backupKey = await deriveVaultKey(passphrase, kdf);

  const normalizedPayload: VaultPayload = {
    ...payload,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: payload.updatedAt || now,
  };

  const { ivBase64, ciphertextBase64 } = await encryptVaultPayload(backupKey, normalizedPayload);

  const file: SelfkeepBackupFile = {
    format: 'selfkeep-encrypted-backup',
    appName: 'Selfkeep',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: now,
    kdf,
    cipher: {
      algorithm: 'AES-GCM',
      keyLength: 256,
      ivBytes: AES_GCM_IV_LENGTH,
    },
    ivBase64,
    ciphertextBase64,
  };

  const datePart = new Date(now).toISOString().slice(0, 10);
  const filename = `msi-lock-backup-${datePart}.msi-lock.json`;
  const jsonText = JSON.stringify(file, null, 2);

  return { file, jsonText, filename };
}

export type BackupValidationErrorCode =
  | 'file_too_large'
  | 'invalid_json'
  | 'invalid_format'
  | 'unsupported_schema'
  | 'invalid_kdf_iterations'
  | 'invalid_cipher'
  | 'invalid_iv_or_salt'
  | 'corrupted_envelope';

export type ParsedBackupResult =
  | { ok: true; backup: SelfkeepBackupFile }
  | { ok: false; code: BackupValidationErrorCode; detectedVersion?: number };

export function parseBackupFileText(rawText: string): ParsedBackupResult {
  if (rawText.length > MAX_BACKUP_FILE_BYTES) {
    return { ok: false, code: 'file_too_large' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, code: 'invalid_json' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, code: 'invalid_format' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== 'selfkeep-encrypted-backup' || obj.appName !== 'Selfkeep') {
    return { ok: false, code: 'invalid_format' };
  }

  const schemaVersion = obj.schemaVersion;
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    return { ok: false, code: 'unsupported_schema' };
  }

  if (schemaVersion > CURRENT_SCHEMA_VERSION) {
    return { ok: false, code: 'unsupported_schema', detectedVersion: schemaVersion };
  }

  const cryptoCheck = validateImportedEnvelopeCrypto(
    obj.kdf,
    obj.cipher,
    obj.ivBase64,
    obj.ciphertextBase64
  );
  if (!cryptoCheck.ok) {
    return { ok: false, code: cryptoCheck.code };
  }

  return {
    ok: true,
    backup: {
      format: 'selfkeep-encrypted-backup',
      appName: 'Selfkeep',
      schemaVersion,
      exportedAt:
        typeof obj.exportedAt === 'number' && Number.isFinite(obj.exportedAt)
          ? obj.exportedAt
          : Date.now(),
      kdf: cryptoCheck.kdf,
      cipher: {
        algorithm: 'AES-GCM',
        keyLength: 256,
        ivBytes: AES_GCM_IV_LENGTH,
      },
      ivBase64: cryptoCheck.ivBase64,
      ciphertextBase64: cryptoCheck.ciphertextBase64,
    },
  };
}

export interface DecryptedBackupPreview {
  payload: VaultPayload;
  sourceSchemaVersion: number;
  exportedAt: number;
  totalEntries: number;
  favoritesCount: number;
  countsByCategory: Record<VaultCategoryId, number>;
}

/**
 * Decrypts and migrates an encrypted MSI LOCK (or legacy .selfkeep.json / .msi-hifz.json) backup file locally in memory for user preview.
 */
export async function decryptBackupArchive(
  backup: SelfkeepBackupFile,
  passphrase: string
): Promise<DecryptedBackupPreview> {
  const key = await deriveVaultKey(passphrase, backup.kdf);
  const rawPayload = await decryptVaultPayload(key, backup.ivBase64, backup.ciphertextBase64);

  const sourceVersion =
    typeof (rawPayload as { schemaVersion?: unknown })?.schemaVersion === 'number'
      ? (rawPayload as { schemaVersion: number }).schemaVersion
      : backup.schemaVersion;

  const { payload } = migrateVaultPayload(rawPayload, sourceVersion, CURRENT_SCHEMA_VERSION);

  const countsByCategory: Record<VaultCategoryId, number> = {
    social: 0,
    email: 0,
    bank: 0,
    diary: 0,
    code: 0,
    note: 0,
  };

  let favoritesCount = 0;
  for (const entry of payload.notes) {
    countsByCategory[entry.categoryId] = (countsByCategory[entry.categoryId] ?? 0) + 1;
    if (entry.isFavorite) favoritesCount += 1;
  }

  return {
    payload,
    sourceSchemaVersion: sourceVersion,
    exportedAt: backup.exportedAt,
    totalEntries: payload.notes.length,
    favoritesCount,
    countsByCategory,
  };
}

/**
 * Merges restored entries into existing vault entries safely without losing newer edits.
 */
export function mergeVaultEntries(
  existing: VaultEntry[],
  incoming: VaultEntry[]
): { merged: VaultEntry[]; addedCount: number; updatedCount: number } {
  const map = new Map<string, VaultEntry>();
  for (const entry of existing) {
    map.set(entry.id, entry);
  }

  let addedCount = 0;
  let updatedCount = 0;

  for (const item of incoming) {
    const current = map.get(item.id);
    if (!current) {
      const sanitizedTs = sanitizePasswordUpdatedAt(
        item.passwordUpdatedAt,
        getPrimarySecretFromFields(item.categoryId, item.fields).length > 0
      );
      const nextItem: VaultEntry = { ...item };
      if (sanitizedTs !== undefined) {
        nextItem.passwordUpdatedAt = sanitizedTs;
      } else {
        delete nextItem.passwordUpdatedAt;
      }
      map.set(item.id, nextItem);
      addedCount += 1;
    } else if (
      item.updatedAt > current.updatedAt ||
      (item.updatedAt === current.updatedAt && item.revision > current.revision)
    ) {
      const mergedTs = resolveMergedPasswordUpdatedAt(current, item);
      const nextItem: VaultEntry = { ...item };
      if (mergedTs !== undefined) {
        nextItem.passwordUpdatedAt = mergedTs;
      } else {
        delete nextItem.passwordUpdatedAt;
      }
      map.set(item.id, nextItem);
      updatedCount += 1;
    }
  }

  const merged = Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  return { merged, addedCount, updatedCount };
}

export type BackupMergePolicy = 'skip_duplicates' | 'import_all';

export type BackupDuplicateReason = 'same_id_unchanged' | 'title_identity' | 'website_identity' | 'same_secret';

export interface SafeBackupMergeRow {
  entryId: string;
  title: string;
  categoryId: VaultCategoryId;
  nonSecretSubtitle: string;
  kind: 'new' | 'update' | 'duplicate' | 'invalid';
  duplicateReasons: BackupDuplicateReason[];
  hasPassword: boolean;
  hasWeakPassword: boolean;
  missingTitle: boolean;
  missingUsername: boolean;
  hasLinkedTotp: boolean;
}

export interface BackupMergeAnalysis {
  totalIncomingEntries: number;
  totalIncomingTotp: number;
  newEntriesCount: number;
  updatedEntriesCount: number;
  likelyDuplicateEntriesCount: number;
  invalidEntriesCount: number;
  weakPasswordCount: number;
  missingTitleCount: number;
  missingUsernameCount: number;
  totpAccountsToAddCount: number;
  totpDuplicatesSkippedCount: number;
  newTagsToCreate: string[];
  newCustomCategoriesToCreate: string[];
  rows: SafeBackupMergeRow[];
}

export interface PlannedBackupMergeResult {
  nextPayload: VaultPayload;
  addedEntries: number;
  updatedEntries: number;
  skippedEntries: number;
  addedTotp: number;
  updatedTotp: number;
  skippedTotp: number;
  addedCustomCategories: number;
}

function normStr(val: string | undefined): string {
  return (val ?? '').normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normHost(url: string | undefined): string {
  const raw = (url ?? '').trim();
  if (!raw) return '';
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    return new URL(withProto).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return normStr(raw);
  }
}

function extractBackupEntrySecret(entry: VaultEntry): string {
  const f = entry.fields;
  if (!f) return '';
  if (entry.categoryId === 'bank') return (f.pinOrPassword ?? '').trim();
  if (entry.categoryId === 'code') return (f.secretValue ?? '').trim();
  if (entry.categoryId === 'social' || entry.categoryId === 'email') return (f.password ?? '').trim();
  return '';
}

function makeBackupTitleIdentityKeys(entry: VaultEntry): string[] {
  const title = normStr(entry.title);
  if (!title) return [];
  const f = entry.fields ?? {};
  const candidates = [
    normStr(f.email),
    normStr(f.username),
    normStr(f.registrationContact),
    normStr(f.accountNumber),
    normHost(f.website),
  ].filter((v) => v.length > 0);
  if (candidates.length > 0) {
    return Array.from(new Set(candidates.map((id) => `${title}::${id}`)));
  }
  return [`${title}::${normStr(entry.content).slice(0, 60)}`];
}

function makeBackupWebsiteIdentityKeys(entry: VaultEntry): string[] {
  const f = entry.fields ?? {};
  const host = normHost(f.website || f.platform);
  if (!host) return [];
  const ids = [normStr(f.email), normStr(f.username), normStr(f.registrationContact)].filter(
    (v) => v.length > 0
  );
  return Array.from(new Set(ids.map((id) => `${host}::${id}`)));
}

function isWeakLocalPassword(secret: string): boolean {
  if (!secret) return false;
  if (secret.length < 10) return true;
  let classes = 0;
  if (/[a-z]/.test(secret)) classes += 1;
  if (/[A-Z]/.test(secret)) classes += 1;
  if (/[0-9]/.test(secret)) classes += 1;
  if (/[^a-zA-Z0-9]/.test(secret)) classes += 1;
  return classes <= 2 && secret.length < 14;
}

function isInvalidIncomingEntry(entry: VaultEntry): boolean {
  const f = entry.fields ?? {};
  const hasAnyField = Object.values(f).some((v) => typeof v === 'string' && v.trim().length > 0);
  const titleText = typeof entry.title === 'string' ? entry.title.trim() : '';
  const contentText = typeof entry.content === 'string' ? entry.content.trim() : '';
  return !titleText && !contentText && !hasAnyField;
}

/**
 * Produces a strictly masked pre-restore merge analysis comparing an incoming decrypted backup
 * against the currently unlocked vault. Never returns passwords, PINs, or TOTP secrets.
 */
export function analyzeBackupMergePreview(
  existingVault: VaultPayload,
  incomingPreview: DecryptedBackupPreview
): BackupMergeAnalysis {
  const existingById = new Map<string, VaultEntry>();
  const existingTitleKeys = new Set<string>();
  const existingWebsiteKeys = new Set<string>();
  const existingSecrets = new Set<string>();
  const existingTagSet = new Set<string>();

  for (const e of existingVault.notes) {
    existingById.set(e.id, e);
    for (const tk of makeBackupTitleIdentityKeys(e)) existingTitleKeys.add(tk);
    for (const wk of makeBackupWebsiteIdentityKeys(e)) existingWebsiteKeys.add(wk);
    const sec = extractBackupEntrySecret(e);
    if (sec.length >= 6) existingSecrets.add(sec);
    for (const tag of e.tags ?? []) existingTagSet.add(tag.toLowerCase());
  }
  for (const acc of existingVault.totpAccounts) {
    for (const tag of acc.tags ?? []) existingTagSet.add(tag.toLowerCase());
  }

  const incomingTotpLinkedEntryIds = new Set<string>(
    incomingPreview.payload.totpAccounts
      .map((a) => a.linkedEntryId)
      .filter((id): id is string => Boolean(id))
  );

  const existingTotpById = new Map(existingVault.totpAccounts.map((a) => [a.id, a]));
  const existingTotpIdentity = new Set(
    existingVault.totpAccounts.map(
      (a) => `${normStr(a.issuer)}::${normStr(a.accountLabel)}`
    )
  );

  let totpAccountsToAddCount = 0;
  let totpDuplicatesSkippedCount = 0;
  const newTagsSet = new Set<string>();

  for (const acc of incomingPreview.payload.totpAccounts) {
    for (const tag of acc.tags ?? []) {
      const n = tag.trim().toLowerCase();
      if (n && !existingTagSet.has(n)) newTagsSet.add(n);
    }
    const existingByIdAcc = existingTotpById.get(acc.id);
    if (existingByIdAcc) {
      if (
        acc.updatedAt > existingByIdAcc.updatedAt ||
        (acc.updatedAt === existingByIdAcc.updatedAt && acc.revision > existingByIdAcc.revision)
      ) {
        totpAccountsToAddCount += 1;
      } else {
        totpDuplicatesSkippedCount += 1;
      }
      continue;
    }
    const identKey = `${normStr(acc.issuer)}::${normStr(acc.accountLabel)}`;
    if (existingTotpIdentity.has(identKey)) {
      totpDuplicatesSkippedCount += 1;
    } else {
      totpAccountsToAddCount += 1;
    }
  }

  const existingCustomCatIds = new Set((existingVault.customCategories ?? []).map((c) => c.id));
  const existingCustomCatNames = new Set(
    (existingVault.customCategories ?? []).map((c) => normStr(c.name))
  );
  const newCustomCategoriesToCreate: string[] = [];
  for (const cat of incomingPreview.payload.customCategories ?? []) {
    if (!existingCustomCatIds.has(cat.id) && !existingCustomCatNames.has(normStr(cat.name))) {
      newCustomCategoriesToCreate.push(cat.name);
    }
  }

  let newEntriesCount = 0;
  let updatedEntriesCount = 0;
  let likelyDuplicateEntriesCount = 0;
  let invalidEntriesCount = 0;
  let weakPasswordCount = 0;
  let missingTitleCount = 0;
  let missingUsernameCount = 0;
  const rows: SafeBackupMergeRow[] = [];

  for (const entry of incomingPreview.payload.notes) {
    const f = entry.fields ?? {};
    const invalid = isInvalidIncomingEntry(entry);
    const secret = extractBackupEntrySecret(entry);
    const hasPassword = secret.length > 0;
    const hasWeakPassword = !invalid && hasPassword && isWeakLocalPassword(secret);
    const titleTrimmed = typeof entry.title === 'string' ? entry.title.trim() : '';
    const missingTitle = !invalid && !titleTrimmed;
    const missingUsername =
      !invalid &&
      hasPassword &&
      (entry.categoryId === 'social' || entry.categoryId === 'email') &&
      !(f.username && f.username.trim()) &&
      !(f.email && f.email.trim()) &&
      !(f.registrationContact && f.registrationContact.trim());

    const subtitleParts = [
      f.email || f.username || f.registrationContact,
      f.website ? normHost(f.website) : f.bankName || f.platform || f.provider,
    ].filter((v): v is string => Boolean(v && v.trim()));

    const duplicateReasons: BackupDuplicateReason[] = [];
    let kind: SafeBackupMergeRow['kind'] = 'new';

    if (invalid) {
      kind = 'invalid';
      invalidEntriesCount += 1;
    } else {
      for (const tag of entry.tags ?? []) {
        const n = tag.trim().toLowerCase();
        if (n && !existingTagSet.has(n)) newTagsSet.add(n);
      }

      const existingSameId = existingById.get(entry.id);
      if (existingSameId) {
        if (
          entry.updatedAt > existingSameId.updatedAt ||
          (entry.updatedAt === existingSameId.updatedAt && entry.revision > existingSameId.revision)
        ) {
          kind = 'update';
          updatedEntriesCount += 1;
        } else {
          kind = 'duplicate';
          duplicateReasons.push('same_id_unchanged');
          likelyDuplicateEntriesCount += 1;
        }
      } else {
        const titleKeys = makeBackupTitleIdentityKeys(entry);
        const webKeys = makeBackupWebsiteIdentityKeys(entry);
        if (titleKeys.some((k) => existingTitleKeys.has(k))) {
          duplicateReasons.push('title_identity');
        }
        if (webKeys.some((k) => existingWebsiteKeys.has(k))) {
          duplicateReasons.push('website_identity');
        }
        if (secret.length >= 6 && existingSecrets.has(secret)) duplicateReasons.push('same_secret');

        if (duplicateReasons.length > 0) {
          kind = 'duplicate';
          likelyDuplicateEntriesCount += 1;
        } else {
          kind = 'new';
          newEntriesCount += 1;
        }
      }

      if (hasWeakPassword) weakPasswordCount += 1;
      if (missingTitle) missingTitleCount += 1;
      if (missingUsername) missingUsernameCount += 1;
    }

    rows.push({
      entryId: entry.id,
      title: titleTrimmed || 'Untitled',
      categoryId: entry.categoryId,
      nonSecretSubtitle: subtitleParts.join(' · '),
      kind,
      duplicateReasons,
      hasPassword,
      hasWeakPassword,
      missingTitle,
      missingUsername,
      hasLinkedTotp: incomingTotpLinkedEntryIds.has(entry.id),
    });
  }

  existingSecrets.clear();

  return {
    totalIncomingEntries: incomingPreview.payload.notes.length,
    totalIncomingTotp: incomingPreview.payload.totpAccounts.length,
    newEntriesCount,
    updatedEntriesCount,
    likelyDuplicateEntriesCount,
    invalidEntriesCount,
    weakPasswordCount,
    missingTitleCount,
    missingUsernameCount,
    totpAccountsToAddCount,
    totpDuplicatesSkippedCount,
    newTagsToCreate: Array.from(newTagsSet).sort((a, b) => a.localeCompare(b)),
    newCustomCategoriesToCreate,
    rows,
  };
}

/**
 * Builds the complete merged VaultPayload atomically in memory according to the chosen
 * duplicate policy (default 'skip_duplicates') before a single encrypted IndexedDB write.
 */
export function planBackupMerge(
  existingVault: VaultPayload,
  incomingPreview: DecryptedBackupPreview,
  policy: BackupMergePolicy = 'skip_duplicates'
): PlannedBackupMergeResult {
  const analysis = analyzeBackupMergePreview(existingVault, incomingPreview);
  const rowKindById = new Map(analysis.rows.map((r) => [r.entryId, r]));

  const noteMap = new Map<string, VaultEntry>();
  for (const e of existingVault.notes) noteMap.set(e.id, e);

  let addedEntries = 0;
  let updatedEntries = 0;
  let skippedEntries = 0;

  const withNormalizedPasswordTs = (
    localEntry: VaultEntry | undefined,
    incomingEntry: VaultEntry
  ): VaultEntry => {
    const mergedTs = resolveMergedPasswordUpdatedAt(localEntry, incomingEntry);
    const nextItem: VaultEntry = { ...incomingEntry };
    if (mergedTs !== undefined) {
      nextItem.passwordUpdatedAt = mergedTs;
    } else {
      delete nextItem.passwordUpdatedAt;
    }
    return nextItem;
  };

  for (const incoming of incomingPreview.payload.notes) {
    const info = rowKindById.get(incoming.id);
    if (!info || info.kind === 'invalid') {
      skippedEntries += 1;
      continue;
    }
    if (info.kind === 'new') {
      noteMap.set(incoming.id, withNormalizedPasswordTs(undefined, incoming));
      addedEntries += 1;
    } else if (info.kind === 'update') {
      noteMap.set(incoming.id, withNormalizedPasswordTs(noteMap.get(incoming.id), incoming));
      updatedEntries += 1;
    } else if (info.kind === 'duplicate') {
      if (policy === 'skip_duplicates') {
        skippedEntries += 1;
      } else if (info.duplicateReasons.includes('same_id_unchanged')) {
        // Keep existing copy and import duplicate with fresh ID so nothing is silently overwritten
        const clonedId = crypto.randomUUID();
        const cloned = withNormalizedPasswordTs(undefined, incoming);
        noteMap.set(clonedId, { ...cloned, id: clonedId });
        addedEntries += 1;
      } else {
        noteMap.set(incoming.id, withNormalizedPasswordTs(undefined, incoming));
        addedEntries += 1;
      }
    }
  }

  // Merge TOTP accounts cleanly
  const totpMap = new Map(existingVault.totpAccounts.map((a) => [a.id, a]));
  const existingTotpIdentity = new Set(
    existingVault.totpAccounts.map((a) => `${normStr(a.issuer)}::${normStr(a.accountLabel)}`)
  );
  let addedTotp = 0;
  let updatedTotp = 0;
  let skippedTotp = 0;

  for (const incomingAcc of incomingPreview.payload.totpAccounts) {
    const existingAcc = totpMap.get(incomingAcc.id);
    if (existingAcc) {
      if (
        incomingAcc.updatedAt > existingAcc.updatedAt ||
        (incomingAcc.updatedAt === existingAcc.updatedAt &&
          incomingAcc.revision > existingAcc.revision)
      ) {
        totpMap.set(incomingAcc.id, incomingAcc);
        updatedTotp += 1;
      } else {
        skippedTotp += 1;
      }
      continue;
    }

    const identKey = `${normStr(incomingAcc.issuer)}::${normStr(incomingAcc.accountLabel)}`;
    if (policy === 'skip_duplicates' && existingTotpIdentity.has(identKey)) {
      skippedTotp += 1;
      continue;
    }

    totpMap.set(incomingAcc.id, incomingAcc);
    existingTotpIdentity.add(identKey);
    addedTotp += 1;
  }

  // Merge custom categories cleanly by ID
  const customCatMap = new Map((existingVault.customCategories ?? []).map((c) => [c.id, c]));
  let addedCustomCategories = 0;
  for (const incomingCat of incomingPreview.payload.customCategories ?? []) {
    const existingCat = customCatMap.get(incomingCat.id);
    if (!existingCat) {
      customCatMap.set(incomingCat.id, incomingCat);
      addedCustomCategories += 1;
    } else if (
      incomingCat.updatedAt > existingCat.updatedAt ||
      (incomingCat.updatedAt === existingCat.updatedAt &&
        incomingCat.revision > existingCat.revision)
    ) {
      customCatMap.set(incomingCat.id, incomingCat);
    }
  }

  const mergedCustomCategories = Array.from(customCatMap.values());
  const nextPayload: VaultPayload = {
    ...existingVault,
    notes: Array.from(noteMap.values()).sort((a, b) => b.updatedAt - a.updatedAt),
    totpAccounts: Array.from(totpMap.values()).sort((a, b) =>
      a.issuer.localeCompare(b.issuer)
    ),
  };
  if (mergedCustomCategories.length > 0) {
    nextPayload.customCategories = mergedCustomCategories;
  } else {
    delete nextPayload.customCategories;
  }

  return {
    nextPayload,
    addedEntries,
    updatedEntries,
    skippedEntries,
    addedTotp,
    updatedTotp,
    skippedTotp,
    addedCustomCategories,
  };
}

