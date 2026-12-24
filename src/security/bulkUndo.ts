import type {
  CustomCategory,
  TotpAccount,
  VaultEntry,
  VaultPayload,
} from '../types/vault';

/**
 * Bounded active-session expiry window for bulk import/merge undo.
 * Undo records live strictly in volatile memory (never written plaintext outside AES-256-GCM)
 * and expire automatically on vault lock, next bulk operation, successful undo, or after 10 minutes.
 */
export const BULK_UNDO_TTL_MS = 10 * 60 * 1000;

export type BulkUndoOperationKind = 'csv_import' | 'ai_import' | 'backup_merge';

export interface UpdatedItemSnapshot<T> {
  id: string;
  before: T;
  after: T;
}

export interface BulkUndoCounts {
  addedEntries: number;
  updatedEntries: number;
  addedTotp: number;
  updatedTotp: number;
  addedCustomCategories: number;
  updatedCustomCategories: number;
  totalAffected: number;
}

/**
 * Memory-only journal capturing the exact pre/post snapshots of records added or updated
 * by a single bulk CSV import or encrypted backup merge.
 * Never persisted in plaintext; wiped on lock, expiry, next bulk operation, or consumption.
 */
export interface BulkUndoRecord {
  id: string;
  kind: BulkUndoOperationKind;
  vaultId: string;
  createdAt: number;
  expiresAt: number;
  addedEntryIds: string[];
  afterAddedEntries: Record<string, VaultEntry>;
  updatedEntries: Array<UpdatedItemSnapshot<VaultEntry>>;
  addedTotpIds: string[];
  afterAddedTotp: Record<string, TotpAccount>;
  updatedTotp: Array<UpdatedItemSnapshot<TotpAccount>>;
  addedCustomCategoryIds: string[];
  afterAddedCustomCategories: Record<string, CustomCategory>;
  updatedCustomCategories: Array<UpdatedItemSnapshot<CustomCategory>>;
  summary: BulkUndoCounts;
}

export interface BulkUndoConflictDetails {
  editedEntries: number;
  deletedEntries: number;
  editedTotp: number;
  deletedTotp: number;
  editedCustomCategories: number;
  deletedCustomCategories: number;
  inUseAddedCustomCategories: number;
  totalConflicts: number;
}

export interface BulkUndoPlannedEffect {
  entriesToRemove: number;
  entriesToRestore: number;
  totpToRemove: number;
  totpToRestore: number;
  customCategoriesToRemove: number;
  customCategoriesKeptBecauseInUse: number;
  customCategoriesToRestore: number;
}

export interface BulkUndoInspection {
  status: 'ready' | 'conflicts' | 'expired' | 'wrong_vault';
  remainingMs: number;
  hasLaterEdits: boolean;
  conflicts: BulkUndoConflictDetails;
  plannedEffect: BulkUndoPlannedEffect;
  inUseAddedCategoryIds: string[];
}

export interface BulkUndoAppliedCounts {
  entriesRemoved: number;
  entriesRestored: number;
  totpRemoved: number;
  totpRestored: number;
  customCategoriesRemoved: number;
  customCategoriesRestored: number;
  customCategoriesKeptInUse: number;
}

export type BulkUndoApplyResult =
  | {
      ok: true;
      nextPayload: VaultPayload;
      applied: BulkUndoAppliedCounts;
      inspection: BulkUndoInspection;
      affectedEntryIds: string[];
      affectedTotpIds: string[];
      affectedCustomCategoryIds: string[];
    }
  | {
      ok: false;
      reason: 'expired' | 'wrong_vault' | 'already_consumed' | 'later_edits_detected';
      inspection: BulkUndoInspection;
    };

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Deterministic canonical JSON comparison for change detection on affected vault records.
 * Purely in-memory; never logs or returns field values.
 */
function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(',')}}`;
}

function recordsEqual(a: unknown, b: unknown): boolean {
  return canonicalStringify(a) === canonicalStringify(b);
}

/**
 * Diffs exact pre-operation and post-operation VaultPayloads to build a bounded,
 * atomic BulkUndoRecord. Returns null if the operation made no effective changes.
 */
export function captureBulkUndoRecord(
  kind: BulkUndoOperationKind,
  beforePayload: VaultPayload,
  afterPayload: VaultPayload,
  now: number = Date.now(),
  ttlMs: number = BULK_UNDO_TTL_MS
): BulkUndoRecord | null {
  const beforeEntries = new Map<string, VaultEntry>(beforePayload.notes.map((e) => [e.id, e]));
  const addedEntryIds: string[] = [];
  const afterAddedEntries: Record<string, VaultEntry> = {};
  const updatedEntries: Array<UpdatedItemSnapshot<VaultEntry>> = [];

  for (const afterEntry of afterPayload.notes) {
    const beforeEntry = beforeEntries.get(afterEntry.id);
    if (!beforeEntry) {
      addedEntryIds.push(afterEntry.id);
      afterAddedEntries[afterEntry.id] = deepClone(afterEntry);
    } else if (!recordsEqual(beforeEntry, afterEntry)) {
      updatedEntries.push({
        id: afterEntry.id,
        before: deepClone(beforeEntry),
        after: deepClone(afterEntry),
      });
    }
  }

  const beforeTotp = new Map<string, TotpAccount>(beforePayload.totpAccounts.map((a) => [a.id, a]));
  const addedTotpIds: string[] = [];
  const afterAddedTotp: Record<string, TotpAccount> = {};
  const updatedTotp: Array<UpdatedItemSnapshot<TotpAccount>> = [];

  for (const afterAcc of afterPayload.totpAccounts) {
    const beforeAcc = beforeTotp.get(afterAcc.id);
    if (!beforeAcc) {
      addedTotpIds.push(afterAcc.id);
      afterAddedTotp[afterAcc.id] = deepClone(afterAcc);
    } else if (!recordsEqual(beforeAcc, afterAcc)) {
      updatedTotp.push({
        id: afterAcc.id,
        before: deepClone(beforeAcc),
        after: deepClone(afterAcc),
      });
    }
  }

  const beforeCats = new Map<string, CustomCategory>(
    (beforePayload.customCategories ?? []).map((c) => [c.id, c])
  );
  const addedCustomCategoryIds: string[] = [];
  const afterAddedCustomCategories: Record<string, CustomCategory> = {};
  const updatedCustomCategories: Array<UpdatedItemSnapshot<CustomCategory>> = [];

  for (const afterCat of afterPayload.customCategories ?? []) {
    const beforeCat = beforeCats.get(afterCat.id);
    if (!beforeCat) {
      addedCustomCategoryIds.push(afterCat.id);
      afterAddedCustomCategories[afterCat.id] = deepClone(afterCat);
    } else if (!recordsEqual(beforeCat, afterCat)) {
      updatedCustomCategories.push({
        id: afterCat.id,
        before: deepClone(beforeCat),
        after: deepClone(afterCat),
      });
    }
  }

  const totalAffected =
    addedEntryIds.length +
    updatedEntries.length +
    addedTotpIds.length +
    updatedTotp.length +
    addedCustomCategoryIds.length +
    updatedCustomCategories.length;

  if (totalAffected === 0) {
    return null;
  }

  return {
    id: crypto.randomUUID(),
    kind,
    vaultId: beforePayload.vaultId,
    createdAt: now,
    expiresAt: now + Math.max(1_000, ttlMs),
    addedEntryIds,
    afterAddedEntries,
    updatedEntries,
    addedTotpIds,
    afterAddedTotp,
    updatedTotp,
    addedCustomCategoryIds,
    afterAddedCustomCategories,
    updatedCustomCategories,
    summary: {
      addedEntries: addedEntryIds.length,
      updatedEntries: updatedEntries.length,
      addedTotp: addedTotpIds.length,
      updatedTotp: updatedTotp.length,
      addedCustomCategories: addedCustomCategoryIds.length,
      updatedCustomCategories: updatedCustomCategories.length,
      totalAffected,
    },
  };
}

/**
 * Inspects whether a BulkUndoRecord can be applied cleanly against the current vault state
 * or whether any affected record was edited/deleted after the bulk operation.
 * Pure & side-effect free (never mutates currentVault).
 */
export function inspectBulkUndo(
  record: BulkUndoRecord,
  currentVault: VaultPayload,
  now: number = Date.now()
): BulkUndoInspection {
  const emptyConflicts: BulkUndoConflictDetails = {
    editedEntries: 0,
    deletedEntries: 0,
    editedTotp: 0,
    deletedTotp: 0,
    editedCustomCategories: 0,
    deletedCustomCategories: 0,
    inUseAddedCustomCategories: 0,
    totalConflicts: 0,
  };
  const emptyEffect: BulkUndoPlannedEffect = {
    entriesToRemove: 0,
    entriesToRestore: 0,
    totpToRemove: 0,
    totpToRestore: 0,
    customCategoriesToRemove: 0,
    customCategoriesKeptBecauseInUse: 0,
    customCategoriesToRestore: 0,
  };

  if (currentVault.vaultId !== record.vaultId) {
    return {
      status: 'wrong_vault',
      remainingMs: 0,
      hasLaterEdits: false,
      conflicts: emptyConflicts,
      plannedEffect: emptyEffect,
      inUseAddedCategoryIds: [],
    };
  }

  const remainingMs = Math.max(0, record.expiresAt - now);
  if (now >= record.expiresAt) {
    return {
      status: 'expired',
      remainingMs: 0,
      hasLaterEdits: false,
      conflicts: emptyConflicts,
      plannedEffect: emptyEffect,
      inUseAddedCategoryIds: [],
    };
  }

  const currentEntriesById = new Map<string, VaultEntry>(
    currentVault.notes.map((e) => [e.id, e])
  );
  const currentTotpById = new Map<string, TotpAccount>(
    currentVault.totpAccounts.map((a) => [a.id, a])
  );
  const currentCatsById = new Map<string, CustomCategory>(
    (currentVault.customCategories ?? []).map((c) => [c.id, c])
  );

  let editedEntries = 0;
  let deletedEntries = 0;
  let entriesToRemove = 0;
  let entriesToRestore = 0;

  for (const id of record.addedEntryIds) {
    const current = currentEntriesById.get(id);
    if (!current) {
      deletedEntries += 1;
    } else {
      entriesToRemove += 1;
      if (!recordsEqual(current, record.afterAddedEntries[id])) {
        editedEntries += 1;
      }
    }
  }

  for (const snap of record.updatedEntries) {
    entriesToRestore += 1;
    const current = currentEntriesById.get(snap.id);
    if (!current) {
      deletedEntries += 1;
    } else if (!recordsEqual(current, snap.after)) {
      editedEntries += 1;
    }
  }

  let editedTotp = 0;
  let deletedTotp = 0;
  let totpToRemove = 0;
  let totpToRestore = 0;

  for (const id of record.addedTotpIds) {
    const current = currentTotpById.get(id);
    if (!current) {
      deletedTotp += 1;
    } else {
      totpToRemove += 1;
      if (!recordsEqual(current, record.afterAddedTotp[id])) {
        editedTotp += 1;
      }
    }
  }

  for (const snap of record.updatedTotp) {
    totpToRestore += 1;
    const current = currentTotpById.get(snap.id);
    if (!current) {
      deletedTotp += 1;
    } else if (!recordsEqual(current, snap.after)) {
      editedTotp += 1;
    }
  }

  // Check if any unrelated surviving entry references a custom category added by the bulk op
  const addedEntryIdSet = new Set(record.addedEntryIds);
  const updatedEntryBeforeById = new Map(record.updatedEntries.map((u) => [u.id, u.before]));
  const addedCatIdSet = new Set(record.addedCustomCategoryIds);
  const inUseCategorySet = new Set<string>();

  if (addedCatIdSet.size > 0) {
    for (const entry of currentVault.notes) {
      if (addedEntryIdSet.has(entry.id)) continue;
      // If entry will be restored to its pre-merge version, check its pre-merge category reference
      const effectiveEntry = updatedEntryBeforeById.get(entry.id) ?? entry;
      if (effectiveEntry.customCategoryId && addedCatIdSet.has(effectiveEntry.customCategoryId)) {
        inUseCategorySet.add(effectiveEntry.customCategoryId);
      }
    }
  }

  let editedCustomCategories = 0;
  let deletedCustomCategories = 0;
  let customCategoriesToRemove = 0;
  let customCategoriesKeptBecauseInUse = 0;
  let customCategoriesToRestore = 0;

  for (const id of record.addedCustomCategoryIds) {
    const current = currentCatsById.get(id);
    if (!current) {
      deletedCustomCategories += 1;
    } else {
      if (inUseCategorySet.has(id)) {
        customCategoriesKeptBecauseInUse += 1;
      } else {
        customCategoriesToRemove += 1;
      }
      if (!recordsEqual(current, record.afterAddedCustomCategories[id])) {
        editedCustomCategories += 1;
      }
    }
  }

  for (const snap of record.updatedCustomCategories) {
    customCategoriesToRestore += 1;
    const current = currentCatsById.get(snap.id);
    if (!current) {
      deletedCustomCategories += 1;
    } else if (!recordsEqual(current, snap.after)) {
      editedCustomCategories += 1;
    }
  }

  const inUseAddedCustomCategories = inUseCategorySet.size;
  const totalConflicts =
    editedEntries +
    deletedEntries +
    editedTotp +
    deletedTotp +
    editedCustomCategories +
    deletedCustomCategories +
    inUseAddedCustomCategories;

  const hasLaterEdits = totalConflicts > 0;

  return {
    status: hasLaterEdits ? 'conflicts' : 'ready',
    remainingMs,
    hasLaterEdits,
    conflicts: {
      editedEntries,
      deletedEntries,
      editedTotp,
      deletedTotp,
      editedCustomCategories,
      deletedCustomCategories,
      inUseAddedCustomCategories,
      totalConflicts,
    },
    plannedEffect: {
      entriesToRemove,
      entriesToRestore,
      totpToRemove,
      totpToRestore,
      customCategoriesToRemove,
      customCategoriesKeptBecauseInUse,
      customCategoriesToRestore,
    },
    inUseAddedCategoryIds: Array.from(inUseCategorySet),
  };
}

/**
 * Atomically computes the undone VaultPayload in memory without mutating `currentVault`.
 * - Preserves all unrelated entries, 2FA accounts, custom categories, sync history, conflicts,
 *   and `vault.trash` exactly as-is (no trash-merge semantics).
 * - Blocks by default if any affected record was modified/deleted after the bulk operation
 *   unless `allowOverwriteLaterEdits: true` is explicitly passed after user confirmation.
 * - Prevents double-undo via `consumedUndoIds`.
 */
export function applyBulkUndo(
  record: BulkUndoRecord,
  currentVault: VaultPayload,
  options?: {
    now?: number;
    allowOverwriteLaterEdits?: boolean;
    consumedUndoIds?: ReadonlySet<string>;
  }
): BulkUndoApplyResult {
  const now = options?.now ?? Date.now();
  const allowOverwriteLaterEdits = Boolean(options?.allowOverwriteLaterEdits);

  const inspection = inspectBulkUndo(record, currentVault, now);

  if (options?.consumedUndoIds?.has(record.id)) {
    return { ok: false, reason: 'already_consumed', inspection };
  }
  if (inspection.status === 'wrong_vault') {
    return { ok: false, reason: 'wrong_vault', inspection };
  }
  if (inspection.status === 'expired') {
    return { ok: false, reason: 'expired', inspection };
  }
  if (inspection.hasLaterEdits && !allowOverwriteLaterEdits) {
    return { ok: false, reason: 'later_edits_detected', inspection };
  }

  // 1. Revert entries strictly by affected IDs; keep all unrelated entries untouched
  const addedEntryIdSet = new Set(record.addedEntryIds);
  const updatedEntryBeforeMap = new Map<string, VaultEntry>(
    record.updatedEntries.map((u) => [u.id, deepClone(u.before)])
  );

  const nextNotes: VaultEntry[] = [];
  const restoredEntryIds = new Set<string>();
  let entriesRemoved = 0;
  let entriesRestored = 0;

  for (const existing of currentVault.notes) {
    if (addedEntryIdSet.has(existing.id)) {
      entriesRemoved += 1;
      continue;
    }
    const prior = updatedEntryBeforeMap.get(existing.id);
    if (prior) {
      nextNotes.push(prior);
      restoredEntryIds.add(existing.id);
      entriesRestored += 1;
      continue;
    }
    nextNotes.push(existing);
  }
  // If an updated entry had been deleted after merge and user confirmed undo, restore its prior version
  for (const [id, prior] of updatedEntryBeforeMap.entries()) {
    if (!restoredEntryIds.has(id)) {
      nextNotes.push(prior);
      entriesRestored += 1;
    }
  }
  nextNotes.sort((a, b) => b.updatedAt - a.updatedAt);

  // 2. Revert TOTP accounts strictly by affected IDs; keep all unrelated 2FA accounts untouched
  const addedTotpIdSet = new Set(record.addedTotpIds);
  const updatedTotpBeforeMap = new Map<string, TotpAccount>(
    record.updatedTotp.map((u) => [u.id, deepClone(u.before)])
  );

  const nextTotp: TotpAccount[] = [];
  const restoredTotpIds = new Set<string>();
  let totpRemoved = 0;
  let totpRestored = 0;

  for (const existing of currentVault.totpAccounts) {
    if (addedTotpIdSet.has(existing.id)) {
      totpRemoved += 1;
      continue;
    }
    const prior = updatedTotpBeforeMap.get(existing.id);
    if (prior) {
      nextTotp.push(prior);
      restoredTotpIds.add(existing.id);
      totpRestored += 1;
      continue;
    }
    nextTotp.push(existing);
  }
  for (const [id, prior] of updatedTotpBeforeMap.entries()) {
    if (!restoredTotpIds.has(id)) {
      nextTotp.push(prior);
      totpRestored += 1;
    }
  }
  nextTotp.sort((a, b) => a.issuer.localeCompare(b.issuer));

  // 3. Revert custom categories strictly by affected IDs; preserve any added category now used by an unrelated entry
  const inUseCategorySet = new Set(inspection.inUseAddedCategoryIds);
  const addedCatIdSet = new Set(record.addedCustomCategoryIds);
  const updatedCatBeforeMap = new Map<string, CustomCategory>(
    record.updatedCustomCategories.map((u) => [u.id, deepClone(u.before)])
  );

  const nextCategories: CustomCategory[] = [];
  const restoredCatIds = new Set<string>();
  let customCategoriesRemoved = 0;
  let customCategoriesRestored = 0;
  let customCategoriesKeptInUse = 0;

  for (const existing of currentVault.customCategories ?? []) {
    if (addedCatIdSet.has(existing.id)) {
      if (inUseCategorySet.has(existing.id)) {
        nextCategories.push(existing);
        customCategoriesKeptInUse += 1;
      } else {
        customCategoriesRemoved += 1;
      }
      continue;
    }
    const prior = updatedCatBeforeMap.get(existing.id);
    if (prior) {
      nextCategories.push(prior);
      restoredCatIds.add(existing.id);
      customCategoriesRestored += 1;
      continue;
    }
    nextCategories.push(existing);
  }
  for (const [id, prior] of updatedCatBeforeMap.entries()) {
    if (!restoredCatIds.has(id)) {
      nextCategories.push(prior);
      customCategoriesRestored += 1;
    }
  }

  // Construct next VaultPayload preserving trash, syncHistory, conflicts, vaultId, schemaVersion, deviceName
  const nextPayload: VaultPayload = {
    ...currentVault,
    notes: nextNotes,
    totpAccounts: nextTotp,
    updatedAt: now,
  };
  if (nextCategories.length > 0) {
    nextPayload.customCategories = nextCategories;
  } else {
    delete nextPayload.customCategories;
  }

  return {
    ok: true,
    nextPayload,
    applied: {
      entriesRemoved,
      entriesRestored,
      totpRemoved,
      totpRestored,
      customCategoriesRemoved,
      customCategoriesRestored,
      customCategoriesKeptInUse,
    },
    inspection,
    affectedEntryIds: [
      ...record.addedEntryIds,
      ...record.updatedEntries.map((u) => u.id),
    ],
    affectedTotpIds: [
      ...record.addedTotpIds,
      ...record.updatedTotp.map((u) => u.id),
    ],
    affectedCustomCategoryIds: [
      ...record.addedCustomCategoryIds,
      ...record.updatedCustomCategories.map((u) => u.id),
    ],
  };
}
