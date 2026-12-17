import assert from 'node:assert/strict';
import {
  createEncryptedBackupFile,
  decryptBackupArchive,
  parseBackupFileText,
  planBackupMerge,
  type DecryptedBackupPreview,
} from '../src/security/backup';
import { applyBulkUndo, captureBulkUndoRecord } from '../src/security/bulkUndo';
import {
  analyzeCsvImportRows,
  autoDetectColumnMapping,
  parseCsvText,
  resolveCsvImportPlan,
} from '../src/security/csvImport';
import { buildDuplicatedEntryDraft } from '../src/security/entryDetailHelpers';
import { applyConflictResolution, reconcileSyncPayloads } from '../src/security/localSync';
import {
  resolveEffectivePasswordAge,
  resolvePasswordUpdatedAtOnSave,
  sanitizePasswordUpdatedAt,
} from '../src/security/passwordChangeTracking';
import {
  analyzeVaultPasswordHealth,
  DEFAULT_GENERATOR_OPTIONS,
  generateSecurePassword,
} from '../src/security/passwordTools';
import { moveEntryToTrash, restoreTrashItem } from '../src/security/trash';
import { migrateVaultPayload } from '../src/storage/migrations';
import {
  CURRENT_SCHEMA_VERSION,
  type VaultEntry,
  type VaultPayload,
} from '../src/types/vault';

const DAY_MS = 24 * 60 * 60 * 1000;
let passed = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    throw err;
  }
}

function makeDummyEntry(overrides: Partial<VaultEntry> & { id: string; title: string }): VaultEntry {
  const baseTime = Date.now() - 10 * DAY_MS;
  return {
    id: overrides.id,
    title: overrides.title,
    content: overrides.content ?? '',
    createdAt: overrides.createdAt ?? baseTime,
    updatedAt: overrides.updatedAt ?? baseTime,
    ...(overrides.passwordUpdatedAt !== undefined
      ? { passwordUpdatedAt: overrides.passwordUpdatedAt }
      : {}),
    isFavorite: overrides.isFavorite ?? false,
    categoryId: overrides.categoryId ?? 'social',
    revision: overrides.revision ?? 1,
    fields: overrides.fields ?? {},
    ...(overrides.tags ? { tags: overrides.tags } : {}),
  };
}

function makeDummyVault(notes: VaultEntry[]): VaultPayload {
  const now = Date.now();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    vaultId: 'dummy-vault-pw-age-001',
    createdAt: now - 300 * DAY_MS,
    updatedAt: now,
    deviceName: 'Dummy Test Device',
    notes,
    totpAccounts: [],
    syncHistory: [],
    conflicts: [],
    trash: [],
  };
}

async function main() {
  console.log('[check:password-age] Running password-change date tracking assertions (dummy data only):');

  // 1. Create sets passwordUpdatedAt only when password exists
  await runTest('New entry sets passwordUpdatedAt when password is present and omits when empty', () => {
    const now = Date.now();
    const withPassword = resolvePasswordUpdatedAtOnSave(
      null,
      'social',
      { username: 'dummy_user', password: 'DUMMY_CREATE_PW_99!' },
      now
    );
    assert.equal(withPassword, now);

    const bankWithPin = resolvePasswordUpdatedAtOnSave(
      null,
      'bank',
      { bankName: 'Dummy Bank', pinOrPassword: 'DUMMY_PIN_4321' },
      now
    );
    assert.equal(bankWithPin, now);

    const plainNote = resolvePasswordUpdatedAtOnSave(null, 'note', {}, now);
    assert.equal(plainNote, undefined);
  });

  // 2. Edit entry: password change (manual or generator) updates; non-password edit preserves; clearing removes
  await runTest('Edit entry updates passwordUpdatedAt on actual password/generator change and preserves on non-password edits', () => {
    const t0 = Date.now() - 200 * DAY_MS;
    const t1 = Date.now() - 5 * DAY_MS;
    const t2 = Date.now();

    const original = makeDummyEntry({
      id: 'e-edit-1',
      title: 'Example Login',
      createdAt: t0,
      updatedAt: t0,
      passwordUpdatedAt: t0,
      fields: { username: 'alice', password: 'DUMMY_INITIAL_PW_1!' },
    });

    // Non-password edit (username/website/notes) MUST preserve original passwordUpdatedAt
    const afterNonPwEdit = resolvePasswordUpdatedAtOnSave(
      original,
      'social',
      {
        username: 'alice_new_handle',
        website: 'https://example.invalid',
        password: 'DUMMY_INITIAL_PW_1!',
      },
      t1
    );
    assert.equal(afterNonPwEdit, t0);

    // Generator-applied password change MUST update passwordUpdatedAt
    const generated = generateSecurePassword(DEFAULT_GENERATOR_OPTIONS);
    const afterGenEdit = resolvePasswordUpdatedAtOnSave(
      original,
      'social',
      { username: 'alice_new_handle', password: generated },
      t2
    );
    assert.equal(afterGenEdit, t2);

    // Clearing password MUST clear passwordUpdatedAt
    const afterCleared = resolvePasswordUpdatedAtOnSave(
      original,
      'social',
      { username: 'alice_new_handle' },
      t2
    );
    assert.equal(afterCleared, undefined);
  });

  // 3. Old/legacy entry fallback does not fabricate a known change date and ignores later note edits
  await runTest('Legacy entry without passwordUpdatedAt falls back to createdAt as estimated and ignores later non-password edits', () => {
    const now = Date.now();
    const created220DaysAgo = now - 220 * DAY_MS;
    const legacyEntry = makeDummyEntry({
      id: 'e-legacy-1',
      title: 'Old Legacy Login',
      createdAt: created220DaysAgo,
      updatedAt: now - 1 * DAY_MS, // notes were edited yesterday
      fields: { username: 'bob', password: 'DUMMY_LEGACY_STRONG_PW_2025!' },
    });
    assert.equal(legacyEntry.passwordUpdatedAt, undefined);

    // Non-password edit on legacy entry keeps passwordUpdatedAt undefined (never claims today!)
    const stillUndefined = resolvePasswordUpdatedAtOnSave(
      legacyEntry,
      'social',
      { username: 'bob_updated', password: 'DUMMY_LEGACY_STRONG_PW_2025!' },
      now
    );
    assert.equal(stillUndefined, undefined);

    const resolved = resolveEffectivePasswordAge(legacyEntry, now);
    assert.ok(resolved);
    assert.equal(resolved.isEstimated, true);
    assert.equal(resolved.timestamp, created220DaysAgo);
    assert.equal(resolved.ageDays, 220);
  });

  // 4. Invalid, future, negative, pre-2000, and passwordless timestamps are sanitized cleanly
  await runTest('Invalid, pre-2000, far-future, and passwordless passwordUpdatedAt values are sanitized away', () => {
    const now = Date.now();
    assert.equal(sanitizePasswordUpdatedAt(NaN, true, now), undefined);
    assert.equal(sanitizePasswordUpdatedAt(-1000, true, now), undefined);
    assert.equal(sanitizePasswordUpdatedAt(0, true, now), undefined);
    assert.equal(sanitizePasswordUpdatedAt(Date.UTC(1999, 11, 31), true, now), undefined);
    assert.equal(sanitizePasswordUpdatedAt(now + 60 * DAY_MS, true, now), undefined);
    assert.equal(sanitizePasswordUpdatedAt('2026-01-01', true, now), undefined);
    assert.equal(sanitizePasswordUpdatedAt(now - DAY_MS, false, now), undefined);
    assert.equal(sanitizePasswordUpdatedAt(now - DAY_MS, true, now), Math.floor(now - DAY_MS));

    // Also verify via migrateVaultPayload
    const dirtyVault = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      vaultId: 'dirty-vault',
      createdAt: now - 100 * DAY_MS,
      updatedAt: now,
      deviceName: 'Dummy',
      notes: [
        {
          id: 'bad-future',
          title: 'Future TS',
          content: '',
          createdAt: now - 10 * DAY_MS,
          updatedAt: now - 10 * DAY_MS,
          passwordUpdatedAt: now + 365 * DAY_MS,
          isFavorite: false,
          categoryId: 'social',
          revision: 1,
          fields: { password: 'DUMMY_PW_FUTURE' },
        },
        {
          id: 'bad-no-pw',
          title: 'No Password',
          content: 'Just text',
          createdAt: now - 10 * DAY_MS,
          updatedAt: now - 10 * DAY_MS,
          passwordUpdatedAt: now - 5 * DAY_MS,
          isFavorite: false,
          categoryId: 'note',
          revision: 1,
          fields: {},
        },
      ],
      totpAccounts: [],
      syncHistory: [],
      conflicts: [],
      trash: [],
    };

    const { payload } = migrateVaultPayload(dirtyVault, CURRENT_SCHEMA_VERSION, CURRENT_SCHEMA_VERSION);
    assert.equal(payload.notes.find((n) => n.id === 'bad-future')?.passwordUpdatedAt, undefined);
    assert.equal(payload.notes.find((n) => n.id === 'bad-no-pw')?.passwordUpdatedAt, undefined);
  });

  // 5. CSV import sets passwordUpdatedAt on imported password entries only
  await runTest('CSV import sets passwordUpdatedAt on imported entries with passwords and omits on passwordless rows', () => {
    const csv = [
      'name,url,username,password,note',
      'CSV Login,https://csv.example.invalid,csvuser,DUMMY_CSV_PW_88!,imported',
      'CSV Note Only,,,,just a note without password',
    ].join('\n');
    const parsed = parseCsvText(csv);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const mapping = autoDetectColumnMapping(parsed.table.headers);
    const preview = analyzeCsvImportRows(parsed.table, mapping, 'social', []);
    const plan = resolveCsvImportPlan(preview, 'skip', {});
    assert.equal(plan.entries.length, 2);

    const loginEntry = plan.entries.find((e) => e.title === 'CSV Login');
    const noteEntry = plan.entries.find((e) => e.title === 'CSV Note Only');
    assert.ok(loginEntry?.passwordUpdatedAt && loginEntry.passwordUpdatedAt === loginEntry.createdAt);
    assert.equal(noteEntry?.passwordUpdatedAt, undefined);
  });

  // 6. Backup export/import AES-256-GCM round-trip preserves passwordUpdatedAt & old backups import cleanly
  await runTest('Encrypted backup export/import round-trip preserves passwordUpdatedAt and legacy backups merge cleanly', async () => {
    const now = Date.now();
    const trackedTs = now - 90 * DAY_MS;
    const sourceEntry = makeDummyEntry({
      id: 'e-roundtrip-1',
      title: 'Roundtrip Account',
      createdAt: now - 120 * DAY_MS,
      updatedAt: now - 10 * DAY_MS,
      passwordUpdatedAt: trackedTs,
      fields: { username: 'rt', password: 'DUMMY_ROUNDTRIP_PW_1!' },
    });
    const sourceVault = makeDummyVault([sourceEntry]);

    // Real AES-256-GCM backup export + parse + decrypt round-trip
    const { jsonText } = await createEncryptedBackupFile(sourceVault, 'DUMMY_BACKUP_PASSPHRASE_123');
    const parsed = parseBackupFileText(jsonText);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const decrypted = await decryptBackupArchive(parsed.backup, 'DUMMY_BACKUP_PASSPHRASE_123');
    assert.equal(decrypted.payload.notes[0].passwordUpdatedAt, trackedTs);

    // Merge an older backup (missing passwordUpdatedAt) that updates non-password metadata only
    const legacyIncomingEntry = makeDummyEntry({
      id: 'e-roundtrip-1',
      title: 'Roundtrip Account Renamed',
      createdAt: now - 120 * DAY_MS,
      updatedAt: now - 1 * DAY_MS,
      revision: 2,
      // intentionally no passwordUpdatedAt, same password
      fields: { username: 'rt', password: 'DUMMY_ROUNDTRIP_PW_1!' },
    });
    const legacyPreview: DecryptedBackupPreview = {
      payload: makeDummyVault([legacyIncomingEntry]),
      sourceSchemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: now,
      totalEntries: 1,
      favoritesCount: 0,
      countsByCategory: { social: 1, email: 0, bank: 0, diary: 0, code: 0, note: 0 },
    };
    const mergedSamePw = planBackupMerge(sourceVault, legacyPreview, 'skip_duplicates');
    assert.equal(
      mergedSamePw.nextPayload.notes.find((n) => n.id === 'e-roundtrip-1')?.passwordUpdatedAt,
      trackedTs,
      'Merging legacy backup with same password must preserve local valid passwordUpdatedAt'
    );
  });

  // 7. Local Sync merge & conflict resolution preserve newer/valid passwordUpdatedAt
  await runTest('Local sync merge and conflict resolution preserve valid/newer passwordUpdatedAt', () => {
    const now = Date.now();
    const olderTs = now - 150 * DAY_MS;
    const newerTs = now - 20 * DAY_MS;

    const localEntry = makeDummyEntry({
      id: 'e-sync-1',
      title: 'Sync Login',
      createdAt: olderTs,
      updatedAt: olderTs,
      passwordUpdatedAt: olderTs,
      revision: 1,
      fields: { username: 'syncer', password: 'DUMMY_SYNC_OLD_PW!' },
    });
    const incomingEntry = makeDummyEntry({
      id: 'e-sync-1',
      title: 'Sync Login',
      createdAt: olderTs,
      updatedAt: newerTs,
      passwordUpdatedAt: newerTs,
      revision: 2,
      fields: { username: 'syncer', password: 'DUMMY_SYNC_NEW_PW!' },
    });

    const synced = reconcileSyncPayloads(
      makeDummyVault([localEntry]),
      makeDummyVault([incomingEntry]),
      'Dummy Peer',
      'local-package'
    );
    assert.equal(synced.nextPayload.notes[0].passwordUpdatedAt, newerTs);

    // Conflict resolution (acceptIncoming & keepBoth) preserves incoming passwordUpdatedAt
    const localDiverged = makeDummyEntry({
      id: 'e-conflict-1',
      title: 'Conflict Local',
      createdAt: olderTs,
      updatedAt: now - 10 * DAY_MS,
      passwordUpdatedAt: olderTs,
      revision: 2,
      fields: { username: 'local_u', password: 'DUMMY_CONFLICT_LOCAL!' },
    });
    const incDiverged = makeDummyEntry({
      id: 'e-conflict-1',
      title: 'Conflict Remote',
      createdAt: olderTs,
      updatedAt: now - 5 * DAY_MS,
      passwordUpdatedAt: newerTs,
      revision: 2,
      fields: { username: 'remote_u', password: 'DUMMY_CONFLICT_REMOTE!' },
    });
    const withConflict = reconcileSyncPayloads(
      makeDummyVault([localDiverged]),
      makeDummyVault([incDiverged]),
      'Dummy Peer',
      'local-package'
    );
    assert.equal(withConflict.newConflicts.length, 1);
    const conflictId = withConflict.newConflicts[0].id;

    const accepted = applyConflictResolution(withConflict.nextPayload, conflictId, 'acceptIncoming', 'Copy');
    assert.equal(accepted.notes.find((n) => n.id === 'e-conflict-1')?.passwordUpdatedAt, newerTs);

    const keptBoth = applyConflictResolution(withConflict.nextPayload, conflictId, 'keepBoth', 'Copy');
    const copyEntry = keptBoth.notes.find((n) => n.id !== 'e-conflict-1');
    assert.equal(copyEntry?.passwordUpdatedAt, newerTs);
  });

  // 8. Duplicate entry & Trash restore preserve passwordUpdatedAt
  await runTest('Duplicate entry and Trash restore preserve tracked passwordUpdatedAt', () => {
    const now = Date.now();
    const pwChanged100d = now - 100 * DAY_MS;
    const entry = makeDummyEntry({
      id: 'e-dup-trash-1',
      title: 'Clone & Trash Login',
      createdAt: pwChanged100d,
      updatedAt: pwChanged100d,
      passwordUpdatedAt: pwChanged100d,
      fields: { username: 'ct', password: 'DUMMY_CLONE_TRASH_PW!' },
    });

    const dupDraft = buildDuplicatedEntryDraft(entry, '(Copy)', 'Untitled');
    assert.equal(dupDraft.passwordUpdatedAt, pwChanged100d);

    const trashedVault = moveEntryToTrash(makeDummyVault([entry]), 'e-dup-trash-1', now - DAY_MS);
    assert.equal(trashedVault.trash[0].entry?.passwordUpdatedAt, pwChanged100d);

    const { nextPayload: restoredVault } = restoreTrashItem(
      trashedVault,
      trashedVault.trash[0].id,
      now
    );
    const restored = restoredVault.notes.find((n) => n.id === 'e-dup-trash-1');
    assert.equal(restored?.updatedAt, now);
    assert.equal(restored?.passwordUpdatedAt, pwChanged100d, 'Trash restore must preserve passwordUpdatedAt');
  });

  // 9. Password Health age uses passwordUpdatedAt (editing notes/title does NOT reset password age)
  await runTest('Password Health uses passwordUpdatedAt so editing notes/title does not reset password age', () => {
    const now = Date.now();
    const oldPwTracked = makeDummyEntry({
      id: 'e-health-tracked-old',
      title: 'Old Password But Fresh Notes',
      createdAt: now - 300 * DAY_MS,
      updatedAt: now, // edited notes just now!
      passwordUpdatedAt: now - 210 * DAY_MS,
      fields: {
        username: 'tracked',
        website: 'https://tracked.example.invalid',
        password: 'DUMMY_StrongUniqueTracked#2025!',
      },
    });
    const freshPwTracked = makeDummyEntry({
      id: 'e-health-tracked-fresh',
      title: 'Freshly Rotated Password',
      createdAt: now - 300 * DAY_MS,
      updatedAt: now - 2 * DAY_MS,
      passwordUpdatedAt: now - 2 * DAY_MS,
      fields: {
        username: 'fresh',
        website: 'https://fresh.example.invalid',
        password: 'DUMMY_StrongUniqueFresh#2026!',
      },
    });
    const legacyOld = makeDummyEntry({
      id: 'e-health-legacy-old',
      title: 'Legacy Untracked Old Entry',
      createdAt: now - 205 * DAY_MS,
      updatedAt: now, // edited title just now!
      fields: {
        username: 'legacy',
        website: 'https://legacy.example.invalid',
        password: 'DUMMY_StrongUniqueLegacy#2024!',
      },
    });

    const summary = analyzeVaultPasswordHealth([oldPwTracked, freshPwTracked, legacyOld], [], now);
    assert.equal(summary.oldCount, 2);

    const trackedHealth = summary.byEntryId['e-health-tracked-old'];
    assert.equal(trackedHealth.isOld, true);
    assert.equal(trackedHealth.ageDays, 210);
    assert.equal(trackedHealth.passwordAgeEstimated, false);
    assert.equal(trackedHealth.passwordUpdatedAt, now - 210 * DAY_MS);

    const freshHealth = summary.byEntryId['e-health-tracked-fresh'];
    assert.equal(freshHealth.isOld, false);
    assert.equal(freshHealth.ageDays, 2);
    assert.equal(freshHealth.passwordAgeEstimated, false);

    const legacyHealth = summary.byEntryId['e-health-legacy-old'];
    assert.equal(legacyHealth.isOld, true);
    assert.equal(legacyHealth.ageDays, 205);
    assert.equal(legacyHealth.passwordAgeEstimated, true);
    assert.equal(legacyHealth.passwordUpdatedAt, undefined);

    const trackedFinding = summary.findings.find(
      (f) => f.entryId === 'e-health-tracked-old' && f.category === 'old'
    );
    const legacyFinding = summary.findings.find(
      (f) => f.entryId === 'e-health-legacy-old' && f.category === 'old'
    );
    assert.equal(trackedFinding?.ageEstimated, false);
    assert.equal(trackedFinding?.passwordUpdatedAt, now - 210 * DAY_MS);
    assert.equal(legacyFinding?.ageEstimated, true);
  });

  // 10. Item 6 Bulk Undo restores prior passwordUpdatedAt accurately
  await runTest('Item 6 bulk undo journal restores prior passwordUpdatedAt after backup merge', () => {
    const now = Date.now();
    const priorPwTs = now - 195 * DAY_MS;
    const mergedPwTs = now - 3 * DAY_MS;

    const beforeEntry = makeDummyEntry({
      id: 'e-undo-pw-1',
      title: 'Undo Target',
      createdAt: priorPwTs,
      updatedAt: priorPwTs,
      passwordUpdatedAt: priorPwTs,
      revision: 1,
      fields: { username: 'undo_u', password: 'DUMMY_BEFORE_MERGE_PW!' },
    });
    const beforeVault = makeDummyVault([beforeEntry]);

    const incomingUpdated = makeDummyEntry({
      id: 'e-undo-pw-1',
      title: 'Undo Target',
      createdAt: priorPwTs,
      updatedAt: mergedPwTs,
      passwordUpdatedAt: mergedPwTs,
      revision: 2,
      fields: { username: 'undo_u', password: 'DUMMY_AFTER_MERGE_PW!' },
    });
    const preview: DecryptedBackupPreview = {
      payload: makeDummyVault([incomingUpdated]),
      sourceSchemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: now,
      totalEntries: 1,
      favoritesCount: 0,
      countsByCategory: { social: 1, email: 0, bank: 0, diary: 0, code: 0, note: 0 },
    };

    const planned = planBackupMerge(beforeVault, preview, 'skip_duplicates');
    assert.equal(planned.nextPayload.notes[0].passwordUpdatedAt, mergedPwTs);

    const undoRecord = captureBulkUndoRecord('backup_merge', beforeVault, planned.nextPayload, now);
    assert.ok(undoRecord);

    const undone = applyBulkUndo(undoRecord, planned.nextPayload, { now: now + 2_000 });
    assert.equal(undone.ok, true);
    if (!undone.ok) return;
    assert.equal(undone.nextPayload.notes[0].passwordUpdatedAt, priorPwTs);
    assert.equal(undone.nextPayload.notes[0].fields.password, 'DUMMY_BEFORE_MERGE_PW!');
  });

  console.log(`[check:password-age] PASS — all ${passed} dummy-data password-change tracking assertions passed.`);
}

void main();
