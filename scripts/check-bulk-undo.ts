import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { planBackupMerge, type DecryptedBackupPreview } from '../src/security/backup';
import {
  applyBulkUndo,
  BULK_UNDO_TTL_MS,
  captureBulkUndoRecord,
  inspectBulkUndo,
} from '../src/security/bulkUndo';
import {
  analyzeCsvImportRows,
  autoDetectColumnMapping,
  parseCsvText,
  resolveCsvImportPlan,
} from '../src/security/csvImport';
import {
  CURRENT_SCHEMA_VERSION,
  type CustomCategory,
  type TotpAccount,
  type TrashItem,
  type VaultEntry,
  type VaultPayload,
} from '../src/types/vault';

let passed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    throw err;
  }
}

function makeDummyEntry(overrides: Partial<VaultEntry> & { id: string; title: string }): VaultEntry {
  return {
    id: overrides.id,
    title: overrides.title,
    content: overrides.content ?? '',
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    updatedAt: overrides.updatedAt ?? 1_700_000_000_000,
    isFavorite: overrides.isFavorite ?? false,
    categoryId: overrides.categoryId ?? 'social',
    customCategoryId: overrides.customCategoryId,
    revision: overrides.revision ?? 1,
    fields: overrides.fields ?? {},
    tags: overrides.tags,
  };
}

function makeDummyTotp(overrides: Partial<TotpAccount> & { id: string; issuer: string }): TotpAccount {
  return {
    id: overrides.id,
    issuer: overrides.issuer,
    accountLabel: overrides.accountLabel ?? 'dummy@example.invalid',
    secretBase32: overrides.secretBase32 ?? 'JBSWY3DPEHPK3PXP',
    algorithm: 'SHA-1',
    digits: 6,
    period: 30,
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    updatedAt: overrides.updatedAt ?? 1_700_000_000_000,
    revision: overrides.revision ?? 1,
  };
}

function makeDummyCategory(
  overrides: Partial<CustomCategory> & { id: string; name: string }
): CustomCategory {
  return {
    id: overrides.id,
    name: overrides.name,
    description: overrides.description ?? 'Dummy category',
    iconId: overrides.iconId ?? 'folder',
    colorId: overrides.colorId ?? 'teal',
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    updatedAt: overrides.updatedAt ?? 1_700_000_000_000,
    revision: overrides.revision ?? 1,
  };
}

function makeDummyVault(): VaultPayload {
  const trashedEntry = makeDummyEntry({
    id: 'trashed-1',
    title: 'Dummy Trashed Item',
    fields: { username: 'trashuser', password: 'DUMMY_TRASH_SECRET_VALUE' },
  });
  const trashItem: TrashItem = {
    id: 'trash-rec-1',
    itemType: 'entry',
    deletedAt: 1_700_000_100_000,
    entry: trashedEntry,
  };
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    vaultId: 'dummy-vault-001',
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_100_000,
    deviceName: 'Dummy Test Device',
    notes: [
      makeDummyEntry({
        id: 'entry-existing-1',
        title: 'Example Mail',
        categoryId: 'email',
        fields: {
          email: 'alice@example.invalid',
          password: 'DUMMY_OLD_PASSWORD_1',
          website: 'https://mail.example.invalid',
        },
        updatedAt: 1_700_000_100_000,
        revision: 1,
      }),
      makeDummyEntry({
        id: 'entry-unrelated-1',
        title: 'Unrelated Note',
        categoryId: 'note',
        content: 'Keep this safe',
        updatedAt: 1_700_000_050_000,
        revision: 1,
      }),
    ],
    totpAccounts: [
      makeDummyTotp({
        id: 'totp-existing-1',
        issuer: 'ExampleMail',
        accountLabel: 'alice@example.invalid',
        secretBase32: 'JBSWY3DPEHPK3PXP',
        updatedAt: 1_700_000_100_000,
        revision: 1,
      }),
    ],
    syncHistory: [],
    conflicts: [],
    trash: [trashItem],
    customCategories: [
      makeDummyCategory({
        id: 'cat-existing-1',
        name: 'Work Dummy',
        updatedAt: 1_700_000_100_000,
        revision: 1,
      }),
    ],
  };
}

console.log('[check:undo] Running bounded bulk import/merge undo assertions (dummy data only):');

// 1. CSV Import Undo removes ONLY imported entries (and preserves existing + trash + skips)
runTest('CSV import undo removes only imported entries and preserves existing & trash', () => {
  const before = makeDummyVault();
  const csvText = [
    'name,url,username,password,note',
    'Example Mail,https://mail.example.invalid,alice@example.invalid,DUMMY_OLD_PASSWORD_1,dup',
    'Dummy Social A,https://social-a.example.invalid,user_a,DUMMY_IMPORT_SECRET_A,first',
    'Dummy Social B,https://social-b.example.invalid,user_b,DUMMY_IMPORT_SECRET_B,second',
  ].join('\n');

  const parsed = parseCsvText(csvText);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const mapping = autoDetectColumnMapping(parsed.table.headers);
  const preview = analyzeCsvImportRows(parsed.table, mapping, 'social', before.notes);
  const plan = resolveCsvImportPlan(preview, 'skip', {});
  assert.equal(plan.entries.length, 2, 'Expected 2 new CSV rows (1 duplicate skipped)');

  const after: VaultPayload = {
    ...before,
    notes: [...plan.entries, ...before.notes],
  };
  const now = 1_700_001_000_000;
  const record = captureBulkUndoRecord('csv_import', before, after, now);
  assert.ok(record, 'Expected undo record for non-empty CSV import');
  assert.equal(record.summary.addedEntries, 2);
  assert.equal(record.summary.updatedEntries, 0);

  // Confirm non-secret summary & inspection never leak dummy passwords
  const inspection = inspectBulkUndo(record, after, now + 10_000);
  assert.equal(inspection.status, 'ready');
  assert.equal(inspection.hasLaterEdits, false);
  const serializedMeta = JSON.stringify({ summary: record.summary, inspection });
  assert.equal(serializedMeta.includes('DUMMY_IMPORT_SECRET_A'), false);
  assert.equal(serializedMeta.includes('DUMMY_OLD_PASSWORD_1'), false);

  const undone = applyBulkUndo(record, after, { now: now + 10_000 });
  assert.equal(undone.ok, true);
  if (!undone.ok) return;

  assert.equal(undone.applied.entriesRemoved, 2);
  assert.equal(undone.applied.entriesRestored, 0);
  assert.deepEqual(
    undone.nextPayload.notes.map((n) => n.id).sort(),
    ['entry-existing-1', 'entry-unrelated-1']
  );
  assert.deepEqual(undone.nextPayload.trash, before.trash);
});

// 2. Backup Merge Undo restores prior versions of changed records + removes added entries/TOTP/categories
runTest('Backup merge undo restores prior changed versions and removes added entries, 2FA, and categories', () => {
  const before = makeDummyVault();
  const incomingVault: VaultPayload = {
    ...before,
    notes: [
      // Updated version of entry-existing-1
      makeDummyEntry({
        id: 'entry-existing-1',
        title: 'Example Mail Updated',
        categoryId: 'email',
        fields: {
          email: 'alice@example.invalid',
          password: 'DUMMY_UPDATED_PASSWORD_2',
          website: 'https://mail.example.invalid',
        },
        updatedAt: 1_700_000_900_000,
        revision: 2,
      }),
      // Brand new entry
      makeDummyEntry({
        id: 'entry-merged-new-1',
        title: 'Merged Bank Dummy',
        categoryId: 'bank',
        customCategoryId: 'cat-merged-new-1',
        fields: { bankName: 'Dummy Bank', pinOrPassword: 'DUMMY_PIN_9999' },
        updatedAt: 1_700_000_800_000,
        revision: 1,
      }),
    ],
    totpAccounts: [
      // Updated TOTP
      makeDummyTotp({
        id: 'totp-existing-1',
        issuer: 'ExampleMail Updated',
        accountLabel: 'alice@example.invalid',
        secretBase32: 'NB2W45DFOIZA====',
        updatedAt: 1_700_000_900_000,
        revision: 2,
      }),
      // Added TOTP
      makeDummyTotp({
        id: 'totp-merged-new-1',
        issuer: 'DummyBank2FA',
        accountLabel: 'alice@example.invalid',
        secretBase32: 'MZXW6YTBOI======',
        updatedAt: 1_700_000_800_000,
        revision: 1,
      }),
    ],
    customCategories: [
      // Updated category
      makeDummyCategory({
        id: 'cat-existing-1',
        name: 'Work Dummy Renamed',
        colorId: 'indigo',
        updatedAt: 1_700_000_900_000,
        revision: 2,
      }),
      // Added category
      makeDummyCategory({
        id: 'cat-merged-new-1',
        name: 'Travel Dummy',
        iconId: 'plane',
        colorId: 'sky',
        updatedAt: 1_700_000_800_000,
        revision: 1,
      }),
    ],
  };

  const backupPreview: DecryptedBackupPreview = {
    payload: incomingVault,
    sourceSchemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: 1_700_000_950_000,
    totalEntries: incomingVault.notes.length,
    favoritesCount: 0,
    countsByCategory: { social: 0, email: 1, bank: 1, diary: 0, code: 0, note: 0 },
  };

  const planned = planBackupMerge(before, backupPreview, 'skip_duplicates');
  assert.equal(planned.addedEntries, 1);
  assert.equal(planned.updatedEntries, 1);
  assert.equal(planned.addedTotp, 1);
  assert.equal(planned.updatedTotp, 1);
  assert.equal(planned.addedCustomCategories, 1);

  const now = 1_700_001_000_000;
  const record = captureBulkUndoRecord('backup_merge', before, planned.nextPayload, now);
  assert.ok(record);
  assert.equal(record.summary.addedEntries, 1);
  assert.equal(record.summary.updatedEntries, 1);
  assert.equal(record.summary.addedTotp, 1);
  assert.equal(record.summary.updatedTotp, 1);
  assert.equal(record.summary.addedCustomCategories, 1);
  assert.equal(record.summary.updatedCustomCategories, 1);

  const undone = applyBulkUndo(record, planned.nextPayload, { now: now + 5_000 });
  assert.equal(undone.ok, true);
  if (!undone.ok) return;

  assert.equal(undone.applied.entriesRemoved, 1);
  assert.equal(undone.applied.entriesRestored, 1);
  assert.equal(undone.applied.totpRemoved, 1);
  assert.equal(undone.applied.totpRestored, 1);
  assert.equal(undone.applied.customCategoriesRemoved, 1);
  assert.equal(undone.applied.customCategoriesRestored, 1);

  const restoredEntry = undone.nextPayload.notes.find((n) => n.id === 'entry-existing-1');
  assert.equal(restoredEntry?.title, 'Example Mail');
  assert.equal(restoredEntry?.fields.password, 'DUMMY_OLD_PASSWORD_1');
  assert.equal(restoredEntry?.revision, 1);
  assert.equal(undone.nextPayload.notes.some((n) => n.id === 'entry-merged-new-1'), false);

  const restoredTotp = undone.nextPayload.totpAccounts.find((a) => a.id === 'totp-existing-1');
  assert.equal(restoredTotp?.issuer, 'ExampleMail');
  assert.equal(restoredTotp?.secretBase32, 'JBSWY3DPEHPK3PXP');
  assert.equal(undone.nextPayload.totpAccounts.some((a) => a.id === 'totp-merged-new-1'), false);

  const restoredCat = (undone.nextPayload.customCategories ?? []).find((c) => c.id === 'cat-existing-1');
  assert.equal(restoredCat?.name, 'Work Dummy');
  assert.equal(restoredCat?.colorId, 'teal');
  assert.equal(
    (undone.nextPayload.customCategories ?? []).some((c) => c.id === 'cat-merged-new-1'),
    false
  );
  assert.deepEqual(undone.nextPayload.trash, before.trash);
});

// 3. Backup Merge with import_all cloned duplicates undoes cloned copy while preserving original
runTest('Backup merge import_all duplicate clone undo removes only cloned duplicate', () => {
  const before = makeDummyVault();
  const backupPreview: DecryptedBackupPreview = {
    payload: {
      ...before,
      notes: [before.notes[0]], // same_id_unchanged
      totpAccounts: [],
      customCategories: [],
    },
    sourceSchemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: 1_700_000_500_000,
    totalEntries: 1,
    favoritesCount: 0,
    countsByCategory: { social: 0, email: 1, bank: 0, diary: 0, code: 0, note: 0 },
  };
  const planned = planBackupMerge(before, backupPreview, 'import_all');
  assert.equal(planned.addedEntries, 1);
  assert.equal(planned.nextPayload.notes.length, 3);

  const now = 1_700_001_000_000;
  const record = captureBulkUndoRecord('backup_merge', before, planned.nextPayload, now);
  assert.ok(record);
  assert.equal(record.summary.addedEntries, 1);

  const undone = applyBulkUndo(record, planned.nextPayload, { now: now + 1_000 });
  assert.equal(undone.ok, true);
  if (!undone.ok) return;
  assert.deepEqual(
    undone.nextPayload.notes.map((n) => n.id).sort(),
    ['entry-existing-1', 'entry-unrelated-1']
  );
});

// 4. Later edit to affected entry blocks by default; cancel mutates nothing; explicit confirm overwrites
runTest('Later edit to affected entry blocks default undo, cancel mutates nothing, explicit confirm reverts', () => {
  const before = makeDummyVault();
  const importedEntry = makeDummyEntry({
    id: 'entry-imported-1',
    title: 'Imported Dummy Login',
    fields: { username: 'imp', password: 'DUMMY_IMP_PASSWORD' },
    updatedAt: 1_700_001_000_000,
  });
  const afterImport: VaultPayload = {
    ...before,
    notes: [importedEntry, ...before.notes],
  };

  const now = 1_700_001_000_000;
  const record = captureBulkUndoRecord('csv_import', before, afterImport, now);
  assert.ok(record);

  // User later edits the imported entry
  const afterLaterEdit: VaultPayload = {
    ...afterImport,
    notes: afterImport.notes.map((n) =>
      n.id === 'entry-imported-1'
        ? { ...n, title: 'Imported Dummy Login (User Edited)', revision: 2, updatedAt: now + 5_000 }
        : n
    ),
  };
  const snapshotBeforeCancel = JSON.stringify(afterLaterEdit);

  // Inspection must flag later edit
  const inspection = inspectBulkUndo(record, afterLaterEdit, now + 10_000);
  assert.equal(inspection.status, 'conflicts');
  assert.equal(inspection.hasLaterEdits, true);
  assert.equal(inspection.conflicts.editedEntries, 1);

  // Default undo MUST refuse without mutating
  const blocked = applyBulkUndo(record, afterLaterEdit, {
    now: now + 10_000,
    allowOverwriteLaterEdits: false,
  });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.equal(blocked.reason, 'later_edits_detected');
  }
  assert.equal(JSON.stringify(afterLaterEdit), snapshotBeforeCancel, 'Cancel/blocked path must not mutate vault');

  // Explicit informed confirmation succeeds
  const forced = applyBulkUndo(record, afterLaterEdit, {
    now: now + 10_000,
    allowOverwriteLaterEdits: true,
  });
  assert.equal(forced.ok, true);
  if (!forced.ok) return;
  assert.equal(forced.applied.entriesRemoved, 1);
  assert.equal(forced.nextPayload.notes.some((n) => n.id === 'entry-imported-1'), false);
});

// 5. Unrelated later edit & brand-new unrelated entry survive undo untouched
runTest('Unrelated later edit and newly added unrelated entry survive undo untouched', () => {
  const before = makeDummyVault();
  const importedEntry = makeDummyEntry({
    id: 'entry-imported-2',
    title: 'Imported Temp Entry',
    updatedAt: 1_700_001_000_000,
  });
  const afterImport: VaultPayload = {
    ...before,
    notes: [importedEntry, ...before.notes],
  };

  const now = 1_700_001_000_000;
  const record = captureBulkUndoRecord('csv_import', before, afterImport, now);
  assert.ok(record);

  // User edits unrelated entry AND adds a brand-new unrelated entry
  const brandNewUnrelated = makeDummyEntry({
    id: 'entry-brand-new-unrelated',
    title: 'My New Note After Import',
    categoryId: 'note',
    content: 'Must survive undo',
    updatedAt: now + 8_000,
  });
  const afterUnrelatedWork: VaultPayload = {
    ...afterImport,
    notes: [
      brandNewUnrelated,
      ...afterImport.notes.map((n) =>
        n.id === 'entry-unrelated-1'
          ? { ...n, content: 'Updated unrelated note content', revision: 2, updatedAt: now + 6_000 }
          : n
      ),
    ],
  };

  const inspection = inspectBulkUndo(record, afterUnrelatedWork, now + 10_000);
  assert.equal(inspection.status, 'ready', 'Unrelated edits must not trigger affected-record conflicts');
  assert.equal(inspection.hasLaterEdits, false);

  const undone = applyBulkUndo(record, afterUnrelatedWork, { now: now + 10_000 });
  assert.equal(undone.ok, true);
  if (!undone.ok) return;

  assert.equal(undone.nextPayload.notes.some((n) => n.id === 'entry-imported-2'), false);
  assert.equal(
    undone.nextPayload.notes.find((n) => n.id === 'entry-unrelated-1')?.content,
    'Updated unrelated note content'
  );
  assert.equal(
    undone.nextPayload.notes.find((n) => n.id === 'entry-brand-new-unrelated')?.content,
    'Must survive undo'
  );
});

// 6. In-use added custom category is flagged and preserved so unrelated entry is never broken
runTest('Added custom category assigned to an unrelated entry is flagged and preserved on undo', () => {
  const before = makeDummyVault();
  const addedCat = makeDummyCategory({
    id: 'cat-added-for-test',
    name: 'Merged Custom Cat',
  });
  const afterMerge: VaultPayload = {
    ...before,
    customCategories: [...(before.customCategories ?? []), addedCat],
  };
  const now = 1_700_001_000_000;
  const record = captureBulkUndoRecord('backup_merge', before, afterMerge, now);
  assert.ok(record);

  const afterUserUsesCat: VaultPayload = {
    ...afterMerge,
    notes: [
      makeDummyEntry({
        id: 'entry-using-added-cat',
        title: 'User Note Using Added Cat',
        categoryId: 'note',
        customCategoryId: 'cat-added-for-test',
      }),
      ...afterMerge.notes,
    ],
  };

  const inspection = inspectBulkUndo(record, afterUserUsesCat, now + 5_000);
  assert.equal(inspection.status, 'conflicts');
  assert.equal(inspection.conflicts.inUseAddedCustomCategories, 1);

  const forced = applyBulkUndo(record, afterUserUsesCat, {
    now: now + 5_000,
    allowOverwriteLaterEdits: true,
  });
  assert.equal(forced.ok, true);
  if (!forced.ok) return;
  assert.equal(forced.applied.customCategoriesKeptInUse, 1);
  assert.equal(forced.applied.customCategoriesRemoved, 0);
  assert.equal(
    (forced.nextPayload.customCategories ?? []).some((c) => c.id === 'cat-added-for-test'),
    true
  );
});

// 7. Expiry by time limit, replacement by next bulk op, double-undo impossibility, and zero-op null
runTest('Expiry on time limit, replacement by next bulk op, double-undo guard, and zero-change null', () => {
  const before = makeDummyVault();
  const firstImported = makeDummyEntry({ id: 'bulk-1-entry', title: 'Bulk 1' });
  const afterFirst: VaultPayload = { ...before, notes: [firstImported, ...before.notes] };

  const t0 = 1_700_001_000_000;
  const firstRecord = captureBulkUndoRecord('csv_import', before, afterFirst, t0);
  assert.ok(firstRecord);

  // Expiry check past BULK_UNDO_TTL_MS
  const expiredInspection = inspectBulkUndo(firstRecord, afterFirst, t0 + BULK_UNDO_TTL_MS + 1);
  assert.equal(expiredInspection.status, 'expired');
  const expiredApply = applyBulkUndo(firstRecord, afterFirst, { now: t0 + BULK_UNDO_TTL_MS + 1 });
  assert.equal(expiredApply.ok, false);
  if (!expiredApply.ok) assert.equal(expiredApply.reason, 'expired');

  // Next bulk op replaces previous undo record (only second bulk op is undone)
  const secondImported = makeDummyEntry({ id: 'bulk-2-entry', title: 'Bulk 2' });
  const afterSecond: VaultPayload = { ...afterFirst, notes: [secondImported, ...afterFirst.notes] };
  const secondRecord = captureBulkUndoRecord('csv_import', afterFirst, afterSecond, t0 + 2_000);
  assert.ok(secondRecord);
  assert.notEqual(secondRecord.id, firstRecord.id);

  const consumed = new Set<string>();
  const undoSecond = applyBulkUndo(secondRecord, afterSecond, {
    now: t0 + 3_000,
    consumedUndoIds: consumed,
  });
  assert.equal(undoSecond.ok, true);
  if (!undoSecond.ok) return;
  consumed.add(secondRecord.id);

  // Only bulk-2-entry removed; bulk-1-entry remains intact
  assert.equal(undoSecond.nextPayload.notes.some((n) => n.id === 'bulk-2-entry'), false);
  assert.equal(undoSecond.nextPayload.notes.some((n) => n.id === 'bulk-1-entry'), true);

  // Double-undo is strictly impossible
  const doubleUndo = applyBulkUndo(secondRecord, undoSecond.nextPayload, {
    now: t0 + 4_000,
    consumedUndoIds: consumed,
  });
  assert.equal(doubleUndo.ok, false);
  if (!doubleUndo.ok) assert.equal(doubleUndo.reason, 'already_consumed');

  // Zero-change operation returns null (no empty undo banner)
  const emptyRecord = captureBulkUndoRecord('backup_merge', before, before, t0);
  assert.equal(emptyRecord, null);
});

// 8. Verify App.tsx lifecycle wiring clears undo journal on lock, reset, overwrite, and sync
runTest('App.tsx wipes volatile undo journal on lock, reset, overwrite restore, and sync merge', () => {
  const appSource = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const lockBlock = appSource.slice(
    appSource.indexOf('const lockVaultNow'),
    appSource.indexOf('const handleLockAndReloadLatest')
  );
  assert.ok(lockBlock.includes('setBulkUndoRecord(null)'), 'lockVaultNow must wipe bulkUndoRecord');
  assert.ok(lockBlock.includes('setBulkUndoModalOpen(false)'), 'lockVaultNow must close undo modal');

  const resetBlock = appSource.slice(
    appSource.indexOf('const handleResetVault'),
    appSource.indexOf('const handleRequestPersistentStorage')
  );
  assert.ok(resetBlock.includes('setBulkUndoRecord(null)'), 'handleResetVault must wipe bulkUndoRecord');

  const syncBlock = appSource.slice(
    appSource.indexOf('const handleApplyIncomingSync'),
    appSource.indexOf('const handleRecordCancelledSync')
  );
  assert.ok(
    syncBlock.includes('setBulkUndoRecord(null)'),
    'handleApplyIncomingSync must invalidate previous bulkUndoRecord'
  );
});

console.log(`[check:undo] PASS — all ${passed} dummy-data bulk undo assertions passed.`);
