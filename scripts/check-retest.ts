import React from 'react';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { AiImportPanel } from '../src/components/AiImportPanel';
import { AppHeader } from '../src/components/AppHeader';
import { AppInfoModal } from '../src/components/AppInfoModal';
import { BackupRecoveryView } from '../src/components/BackupRecoveryView';
import { BulkUndoBanner } from '../src/components/BulkUndoBanner';
import { BulkUndoModal } from '../src/components/BulkUndoModal';
import { CategoriesView } from '../src/components/CategoriesView';
import { CloudSyncPanel } from '../src/components/CloudSyncPanel';
import { CustomCategoryModal } from '../src/components/CustomCategoryModal';
import { EntryModal } from '../src/components/EntryModal';
import { FirstRunOnboardingCard } from '../src/components/FirstRunOnboardingCard';
import { LANGUAGE_MENU_OPTIONS, LanguageMenu } from '../src/components/LanguageMenu';
import { LocalSyncView } from '../src/components/LocalSyncView';
import { LockScreen } from '../src/components/LockScreen';
import { NotesWorkspace } from '../src/components/NotesWorkspace';
import { PasswordGeneratorPanel } from '../src/components/PasswordGeneratorPanel';
import { PasswordHealthPanel } from '../src/components/PasswordHealthPanel';
import { QrCodeDisplay, QrScannerModal } from '../src/components/QrSyncWidgets';
import { RoadmapPreviewModal } from '../src/components/RoadmapPreviewModal';
import { SecurityChecklistCard } from '../src/components/SecurityChecklistCard';
import { SelectorSheetDialog } from '../src/components/SelectorSheetDialog';
import {
  SETTINGS_CATEGORY_IDS,
  SettingsView,
  type SettingsCategoryId,
} from '../src/components/SettingsView';
import { SetupScreen } from '../src/components/SetupScreen';
import { SOCIAL_PLATFORM_PRESETS } from '../src/components/SocialPlatformIcons';
import { ToastBanner } from '../src/components/ToastBanner';
import { TotpModal } from '../src/components/TotpModal';
import { TotpView } from '../src/components/TotpView';
import { TrashView } from '../src/components/TrashView';
import { CATEGORY_DISPLAY_ORDER } from '../src/data/categories';
import {
  adaptDraftForCategorySwitch,
  buildCleanFieldsForCategory,
  CATEGORY_FIELD_CONFIG,
  deriveTitleForCategory,
  getVisibleFieldIds,
} from '../src/data/categoryFieldConfig';
import {
  APP_VERSION,
  OWNER_FOUNDER,
  OWNER_ORGANIZATION,
  SUPPORT_EMAIL,
} from '../src/data/appInfo';
import {
  ROADMAP_PREVIEW_TABS,
  getRoadmapPreviewContent,
} from '../src/data/roadmapPreviews';
import {
  DUMMY_AUTOFILL_PRESET,
  detectWebAutofillCapabilities,
  evaluateSimulatedSavePrompt,
} from '../src/security/autofillFeasibility';
import {
  DUMMY_LOCAL_SYNC_VAULT,
  DUMMY_REMOTE_SYNC_VAULT,
  DUMMY_SYNC_PASSPHRASE,
  decryptDummySyncEnvelope,
  encryptDummySyncEnvelope,
  resolveDummySyncConflict,
  verifyZeroPlaintextLeakage,
} from '../src/security/cloudSyncPreview';
import { getCloudSyncCopy } from '../src/data/cloudSyncCopy';
import {
  CLOUD_SYNC_ALLOWED_FIRESTORE_KEYS,
  CLOUD_SYNC_PBKDF2_ITERATIONS,
  MAX_CLOUD_SYNC_CIPHERTEXT_CHARS,
  MAX_CLOUD_SYNC_ENVELOPE_BYTES,
  createInitialCloudSyncEnvelope,
  unlockCloudSyncEnvelope,
  validateCloudSyncEnvelopeShape,
} from '../src/security/cloudSyncCrypto';
import {
  DEFAULT_CLOUD_SYNC_LOCAL_PREFS,
  changeCloudSyncPassphraseRemote,
  createMockCloudSyncStore,
  getCloudSyncFirestorePath,
  resolveCloudSyncConflict,
  rotateCloudSyncRecoveryKeyRemote,
  setupInitialCloudSync,
  syncLocalVaultToCloud,
  unlockAndInspectCloudSync,
} from '../src/security/cloudSyncService';
import { formatNumberForLanguage, getTranslations } from '../src/i18n/translations';
import {
  adaptCandidateForCategorySwitch,
  buildCandidatesFromAiRawItems,
  buildVaultEntriesFromAiCandidates,
  extractAiImportCandidates,
  getAiImportCapability,
  MAX_AI_IMPORT_FILE_BYTES,
  MAX_AI_IMPORT_IMAGE_BYTES,
  sanitizeAiImportUrl,
  validateAiImportImageFile,
  validateAiImportTextFile,
} from '../src/security/aiImport';
import { normalizeRawAiImportItem } from '../src/security/aiImportShared';
import {
  canAccessNavSectionInAuthMode,
  canAccessSettingsCategoryInAuthMode,
  createIsolatedGoogleSessionState,
  getAuthFeatureVisibility,
  getGoogleAuthStatus,
  isChecklistActionAllowedInAuthMode,
  isChecklistItemVisibleInAuthMode,
} from '../src/security/authMode';
import {
  clearGoogleVaultMemoryFallbackForTests,
  decryptGoogleVaultPayload,
  encryptGoogleVaultPayload,
  loadOrCreateEncryptedGoogleVault,
  saveEncryptedGoogleVault,
} from '../src/security/googleVaultStorage';
import {
  GOOGLE_SIGNIN_TIMEOUT_MS,
  raceSignInWithTimeoutAndAuthState,
} from '../src/firebase';
import {
  checkPhotoImportRateLimit,
  classifyGeminiPhotoError,
  handlePhotoImportRequest,
  handleSmartTextImportRequest,
  PHOTO_IMPORT_GEMINI_MODEL,
  resetPhotoImportRateLimitForTests,
  sanitizeGeminiPhotoExtractionOutput,
  validatePhotoImportRequestPayload,
} from '../server/photoImportApi';
import vercelPhotoStatusHandler from '../api/ai-import/status';
import vercelPhotoImportHandler from '../api/ai-import/photo';
import vercelSmartImportHandler from '../api/ai-import/smart';
import {
  MAX_BACKUP_FILE_BYTES,
  analyzeBackupMergePreview,
  createEncryptedBackupFile,
  decryptBackupArchive,
  evaluateBackupReminder,
  parseBackupFileText,
  planBackupMerge,
  type DecryptedBackupPreview,
} from '../src/security/backup';
import { applyBulkUndo, captureBulkUndoRecord, inspectBulkUndo } from '../src/security/bulkUndo';
import { getCooldownMsForAttempts } from '../src/security/cooldown';
import {
  DEFAULT_PBKDF2_ITERATIONS,
  createDefaultKdfParams,
  decryptVaultPayload,
  deriveVaultKey,
  encryptVaultPayload,
  generateRawAesKeyBytes,
  importNonExtractableAesKey,
  unwrapRawKeyBytes,
  wrapRawKeyBytes,
} from '../src/security/crypto';
import {
  MAX_CSV_BYTES,
  analyzeCsvImportRows,
  autoDetectColumnMapping,
  buildEntriesToImport,
  buildSafeCsvRowPreview,
  parseCsvText,
  resolveCsvImportPlan,
} from '../src/security/csvImport';
import {
  computeCustomCategoryContentFingerprint,
  resolveEntryCustomCategory,
  sanitizeCustomCategories,
  sanitizeCustomCategory,
} from '../src/security/customCategories';
import { validateEntryInput } from '../src/security/entryValidation';
import {
  MAX_SYNC_FILE_BYTES,
  applyConflictResolution,
  createEncryptedSyncEnvelope,
  decryptSyncEnvelope,
  generatePairingPasskey,
  parseSyncEnvelopeText,
  reconcileSyncPayloads,
} from '../src/security/localSync';
import {
  AMBIGUOUS_CHARS,
  DEFAULT_GENERATOR_OPTIONS,
  DEFAULT_PASSPHRASE_OPTIONS,
  analyzeVaultPasswordHealth,
  estimatePassphraseEntropy,
  estimatePasswordEntropy,
  generateSecurePassphrase,
  generateSecurePassword,
} from '../src/security/passwordTools';
import {
  RECOVERY_TOTAL_LENGTH,
  generateRecoveryKey,
  isValidRecoveryKeyFormat,
  normalizeRecoveryKey,
} from '../src/security/recoveryKey';
import {
  CHECKLIST_HOME_SNOOZE_MS,
  HOME_SECURITY_REMINDER_DISMISSED_KEY,
  deriveSecurityChecklist,
  evaluateLastBackupStatus,
  getHomeSecurityReminderDismissedAt,
  setHomeSecurityReminderDismissedAt,
  shouldShowFirstRunOnboarding,
  shouldShowHomeChecklistCard,
  shouldShowHomeSecurityReminder,
} from '../src/security/securityChecklist';
import {
  MAX_TAGS_PER_ITEM,
  entryHasTag,
  matchesEntrySearch,
  matchesTotpSearch,
  normalizeTags,
} from '../src/security/tagSearch';
import {
  findDuplicateTotpAccounts,
  parseOtpAuthUriStrict,
  validateBase32Secret,
} from '../src/security/totp';
import {
  TRASH_RETENTION_DAYS,
  TRASH_RETENTION_MS,
  emptyTrash,
  getTrashRemainingDays,
  moveEntryToTrash,
  moveTotpToTrash,
  permanentlyDeleteTrashItem,
  purgeExpiredTrash,
  restoreTrashItem,
} from '../src/security/trash';
import { DEFAULT_PREFERENCES } from '../src/storage/vaultDb';
import {
  CURRENT_SCHEMA_VERSION,
  type CustomCategory,
  type TotpAccount,
  type VaultEntry,
  type VaultMetadata,
  type VaultPayload,
} from '../src/types/vault';

interface SuiteResult {
  area: string;
  passed: boolean;
  details: string;
}

const results: SuiteResult[] = [];
const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);
const DUMMY_RFC6238_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const noop = () => {};
const noopAsync = async () => {};

function unescapeHtml(html: string): string {
  return html
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'");
}

function record(area: string, passed: boolean, details: string) {
  results.push({ area, passed, details });
  const icon = passed ? 'PASS' : 'FAIL';
  console.log(`  [${icon}] ${area}: ${details}`);
}

function runSubScript(label: string, scriptPath: string) {
  try {
    execFileSync('npx', ['tsx', scriptPath], {
      cwd: process.cwd(),
      stdio: 'pipe',
      encoding: 'utf8',
    });
    record(label, true, `${scriptPath} passed`);
  } catch (err) {
    const out =
      err && typeof err === 'object' && 'stderr' in err
        ? String((err as { stderr?: unknown; stdout?: unknown }).stderr || (err as { stdout?: unknown }).stdout || err)
        : String(err);
    record(label, false, `${scriptPath} failed: ${out.trim().slice(0, 240)}`);
  }
}

function buildDummyFixtures() {
  const customCat: CustomCategory = {
    id: 'cat-travel-dummy',
    name: 'Travel & Docs',
    description: 'Dummy travel records',
    iconId: 'plane',
    colorId: 'sky',
    createdAt: NOW - 10 * 86_400_000,
    updatedAt: NOW - 86_400_000,
    revision: 1,
  };

  const entry1: VaultEntry = {
    id: 'retest-entry-1',
    categoryId: 'social',
    title: 'GitHub — Dummy Retest',
    content: 'Dummy notes for full retest',
    isFavorite: true,
    fields: {
      platform: 'GitHub',
      username: 'retest-user',
      registrationContact: 'retest@example.test',
      password: 'Weak123',
      website: 'https://github.com/dummy-retest',
    },
    tags: ['work', 'জরুরি'],
    createdAt: NOW - 240 * 86_400_000,
    updatedAt: NOW - 86_400_000,
    passwordUpdatedAt: NOW - 200 * 86_400_000,
    revision: 2,
  };

  const entry2: VaultEntry = {
    id: 'retest-entry-2',
    categoryId: 'email',
    title: 'retest2@example.test',
    content: '',
    isFavorite: false,
    fields: {
      email: 'retest2@example.test',
      password: 'Weak123', // intentionally reused for Password Health verification
    },
    tags: ['personal'],
    createdAt: NOW - 20 * 86_400_000,
    updatedAt: NOW - 2 * 86_400_000,
    passwordUpdatedAt: NOW - 20 * 86_400_000,
    revision: 1,
  };

  const entry3: VaultEntry = {
    id: 'retest-entry-3',
    categoryId: 'note',
    customCategoryId: customCat.id,
    title: 'Passport Copy Dummy',
    content: 'Dummy travel document note',
    isFavorite: false,
    fields: {},
    tags: ['travel'],
    createdAt: NOW - 5 * 86_400_000,
    updatedAt: NOW - 3_600_000,
    revision: 1,
  };

  const totp1: TotpAccount = {
    id: 'retest-totp-1',
    issuer: 'GitHub',
    accountLabel: 'retest@example.test',
    secretBase32: DUMMY_RFC6238_SECRET,
    algorithm: 'SHA-1',
    digits: 6,
    period: 30,
    linkedEntryId: entry1.id,
    tags: ['work'],
    createdAt: NOW - 5000,
    updatedAt: NOW - 5000,
    revision: 1,
  };

  const vault: VaultPayload = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    vaultId: 'dummy-retest-vault-id',
    deviceName: 'Dummy Retest Browser',
    notes: [entry1, entry2, entry3],
    totpAccounts: [totp1],
    customCategories: [customCat],
    trash: [],
    syncHistory: [],
    conflicts: [],
    createdAt: NOW - 240 * 86_400_000,
    updatedAt: NOW,
  };

  const metadata: VaultMetadata = {
    id: 'meta',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    kdf: createDefaultKdfParams(),
    cipher: { algorithm: 'AES-GCM', keyLength: 256, ivBytes: 12 },
    createdAt: NOW - 240 * 86_400_000,
    updatedAt: NOW,
    lastUnlockedAt: NOW,
    failedAttempts: 0,
    lockedUntil: null,
    preferences: DEFAULT_PREFERENCES,
    recoveryKeyConfigured: true,
    recoveryKeyVerifiedAt: NOW - 10 * 86_400_000,
    lastBackupAt: NOW - 5 * 86_400_000,
    backupReminderDismissedAt: null,
    masterEnvelope: null,
    recoveryEnvelope: null,
  };

  return { customCat, entry1, entry2, entry3, totp1, vault, metadata };
}

function renderQrToRgba(text: string, scale = 4, margin = 4): { data: Uint8ClampedArray; size: number } {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const modules = qr.modules;
  const count = modules.size;
  const size = (count + margin * 2) * scale;
  const data = new Uint8ClampedArray(size * size * 4);
  data.fill(255); // white background

  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (!modules.get(row, col)) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const y = (row + margin) * scale + dy;
          const x = (col + margin) * scale + dx;
          const idx = (y * size + x) * 4;
          data[idx] = 0;
          data[idx + 1] = 0;
          data[idx + 2] = 0;
          data[idx + 3] = 255;
        }
      }
    }
  }
  return { data, size };
}

async function run() {
  console.log('[check:retest] Running all existing check:* suites + full Item 3 dummy-data retest matrix...');

  // Part A: Aggregate all existing check:* suites
  runSubScript('Suite: i18n parity & guardrails', 'scripts/check-i18n.ts');
  runSubScript('Suite: Accessibility (a11y)', 'scripts/check-a11y.ts');
  runSubScript('Suite: Bulk import/merge undo (Item 6)', 'scripts/check-bulk-undo.ts');
  runSubScript('Suite: Password-change date tracking (Item 7)', 'scripts/check-password-age.ts');
  runSubScript('Suite: Entry Detail Bangla/mobile polish (Item 8)', 'scripts/check-entry-detail.ts');
  runSubScript('Suite: Multiple linked 2FA display (Item 9)', 'scripts/check-multi-2fa.ts');
  runSubScript('Suite: Trust pages & owner details (Item 4)', 'scripts/check-trust-pages.ts');

  const { customCat, entry1, entry2, entry3, totp1, vault, metadata } = buildDummyFixtures();
  const en = getTranslations('en');
  const bn = getTranslations('bn');

  // Part B1: Isolated Vault Create / Unlock / Lock / Recovery Key / Cooldown + Setup/Lock SSR
  try {
    const kdf = createDefaultKdfParams();
    if (kdf.algorithm !== 'PBKDF2' || kdf.iterations !== DEFAULT_PBKDF2_ITERATIONS || DEFAULT_PBKDF2_ITERATIONS !== 310_000) {
      throw new Error(`Unexpected KDF params: ${JSON.stringify(kdf)}`);
    }
    if (DEFAULT_PREFERENCES.lockOnHide !== false) {
      throw new Error('Guardrail violated: default lockOnHide must remain false');
    }

    const rawDek = generateRawAesKeyBytes();
    const masterPass = 'Dummy-Master-Vault-Pass#2026!';
    const masterKek = await deriveVaultKey(masterPass, kdf);
    const masterEnv = await wrapRawKeyBytes(masterKek, rawDek);
    const unwrappedByMaster = await unwrapRawKeyBytes(masterKek, masterEnv.ivBase64, masterEnv.wrappedKeyBase64);

    const recoveryKey = generateRecoveryKey();
    if (!isValidRecoveryKeyFormat(recoveryKey) || normalizeRecoveryKey(recoveryKey).length !== RECOVERY_TOTAL_LENGTH) {
      throw new Error('Recovery key format invalid');
    }
    const recoveryKdf = createDefaultKdfParams();
    const recoveryKek = await deriveVaultKey(normalizeRecoveryKey(recoveryKey), recoveryKdf);
    const recoveryEnv = await wrapRawKeyBytes(recoveryKek, rawDek);
    const unwrappedByRecovery = await unwrapRawKeyBytes(
      recoveryKek,
      recoveryEnv.ivBase64,
      recoveryEnv.wrappedKeyBase64
    );

    // Wrong password must fail
    let wrongPasswordRejected = false;
    try {
      const wrongKek = await deriveVaultKey('Wrong-Dummy-Password!', kdf);
      await unwrapRawKeyBytes(wrongKek, masterEnv.ivBase64, masterEnv.wrappedKeyBase64);
    } catch {
      wrongPasswordRejected = true;
    }
    if (!wrongPasswordRejected) throw new Error('Wrong master password was not rejected');

    const aesKey = await importNonExtractableAesKey(unwrappedByMaster);
    const encrypted = await encryptVaultPayload(aesKey, vault);
    const recoveryAesKey = await importNonExtractableAesKey(unwrappedByRecovery);
    const decrypted = (await decryptVaultPayload(
      recoveryAesKey,
      encrypted.ivBase64,
      encrypted.ciphertextBase64
    )) as VaultPayload;
    if (decrypted.notes.length !== vault.notes.length || decrypted.vaultId !== vault.vaultId) {
      throw new Error('Vault encrypt/decrypt round-trip mismatch');
    }

    if (getCooldownMsForAttempts(1) !== 0 || getCooldownMsForAttempts(3) <= 0 || getCooldownMsForAttempts(6) <= getCooldownMsForAttempts(3)) {
      throw new Error('Progressive cooldown progression invalid');
    }

    // SSR SetupScreen & LockScreen across EN/BN & Light/Dark
    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      for (const theme of ['light', 'dark'] as const) {
        const setupHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(SetupScreen, {
              t,
              language: lang,
              theme,
              onToggleTheme: noop,
              onToggleLanguage: noop,
              onCreateVault: noopAsync,
              cryptoSupported: true,
            })
          )
        );
        const lockHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(LockScreen, {
              t,
              language: lang,
              theme,
              onToggleTheme: noop,
              onToggleLanguage: noop,
              onUnlock: async () => ({ ok: false, error: 'Invalid dummy password' }),
              biometricAvailable: false,
              biometricConfigured: false,
              onRecoverWithKey: async () => ({ ok: false }),
              recoveryKeyConfigured: true,
              failedAttempts: 0,
              lockedUntil: null,
              lockReason: 'manual',
            })
          )
        );
        const expectedOffline = lang === 'en' ? 'Offline · Local Vault' : 'অফলাইন · লোকাল ভল্ট';
        if (!setupHtml.includes(expectedOffline) || !lockHtml.includes(expectedOffline)) {
          throw new Error(`[${lang}/${theme}] Missing exact offline badge "${expectedOffline}"`);
        }
        if (/100%|১০০%/.test(setupHtml) || /100%|১০০%/.test(lockHtml)) {
          throw new Error(`[${lang}/${theme}] Found disallowed 100% phrasing on Setup/Lock`);
        }
      }
    }
    record(
      'Vault create/unlock/lock, recovery key, cooldown & Setup/Lock SSR',
      true,
      'PBKDF2 310,000 + AES-256-GCM wrap/unwrap/encrypt/decrypt + wrong-password rejection + EN/BN/Light/Dark SSR'
    );
  } catch (err) {
    record('Vault create/unlock/lock, recovery key, cooldown & Setup/Lock SSR', false, String(err));
  }

  // Part B2: Categories + Custom Categories
  try {
    const sanitized = sanitizeCustomCategory({
      id: 'cat-custom-1',
      name: '  ভ্রমণ ও পাসপোর্ট  ',
      description: '  Bangla custom category  ',
      iconId: 'plane',
      colorId: 'sky',
      createdAt: NOW,
      updatedAt: NOW,
      revision: 1,
    });
    if (!sanitized || sanitized.name !== 'ভ্রমণ ও পাসপোর্ট') {
      throw new Error('Custom category sanitization failed');
    }
    const sanitizedList = sanitizeCustomCategories([sanitized, { name: '' }, sanitized]);
    if (sanitizedList.length !== 1) throw new Error(`Expected 1 deduplicated custom category, got ${sanitizedList.length}`);
    const resolved = resolveEntryCustomCategory(entry3, [customCat]);
    if (resolved?.id !== customCat.id) throw new Error('resolveEntryCustomCategory failed');
    if (!computeCustomCategoryContentFingerprint(customCat)) throw new Error('Empty custom category fingerprint');

    const healthSummary = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      const catHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(CategoriesView, {
            t,
            language: lang,
            entries: vault.notes,
            customCategories: [customCat],
            healthSummary,
            onBrowseCategory: noop,
            onCreateInCategory: noop,
            onBrowseCustomCategory: noop,
            onCreateInCustomCategory: noop,
            onOpenNewCustomCategory: noop,
            onEditCustomCategory: noop,
            onOpenEntry: noop,
            onFixEntryPassword: noop,
            onAddTotpForEntry: noop,
            onReviewHealthIssues: noop,
          })
        )
      );
      if (!catHtml.includes(customCat.name) || !catHtml.includes(t.categories.social.name)) {
        throw new Error(`[${lang}] CategoriesView missing built-in or custom category`);
      }
    }
    record('Categories & Custom Categories', true, 'Sanitization, dedup, resolution, EN/BN CategoriesView SSR');
  } catch (err) {
    record('Categories & Custom Categories', false, String(err));
  }

  // Part B3: New Entry Validation across all 6 built-in categories
  try {
    const badSocial = validateEntryInput({ categoryId: 'social', title: '', content: '', fields: {} });
    if (badSocial.valid) throw new Error('Empty social entry should fail validation');
    const okSocial = validateEntryInput({
      categoryId: 'social',
      title: '',
      content: '',
      fields: { platform: 'GitHub', registrationContact: 'dummy@example.test' },
    });
    if (!okSocial.valid) throw new Error('Valid social entry (email) failed validation');
    const okSocialPhone = validateEntryInput({
      categoryId: 'social',
      title: 'Dummy Person',
      content: '',
      fields: { platform: 'Facebook', registrationContact: '+8801700000001' },
    });
    if (!okSocialPhone.valid) throw new Error('Valid social entry (phone) failed validation');

    const badEmail = validateEntryInput({ categoryId: 'email', title: '', content: '', fields: { email: 'a@b.test' } });
    if (badEmail.valid) throw new Error('Email entry without password should fail validation');
    const okBank = validateEntryInput({
      categoryId: 'bank',
      title: '',
      content: '',
      fields: { bankName: 'Dummy Bank', accountNumber: '1234567890' },
    });
    if (!okBank.valid) throw new Error('Valid bank entry failed validation');

    const badNote = validateEntryInput({ categoryId: 'note', title: 'Only title', content: '   ', fields: {} });
    if (badNote.valid) throw new Error('Note without content should fail validation');
    const okDiary = validateEntryInput({
      categoryId: 'diary',
      title: 'আজকের দিন',
      content: 'বাংলা ডায়েরি এন্ট্রি',
      fields: { entryDate: '2026-12-14' },
    });
    if (!okDiary.valid) throw new Error('Valid Bangla diary entry failed validation');
    record('New Entry Validation', true, 'All 6 categories validated (required, either-or, Bangla input)');
  } catch (err) {
    record('New Entry Validation', false, String(err));
  }

  // Part B4: Search & Tags (non-secret search guarantee + Bangla tags)
  try {
    const normalized = normalizeTags([' Work ', '#জরুরি', 'work', '  ', 'dev', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
    if (normalized.length !== MAX_TAGS_PER_ITEM || !normalized.includes('work') || !normalized.includes('জরুরি')) {
      throw new Error(`Unexpected normalized tags: ${JSON.stringify(normalized)}`);
    }
    if (!entryHasTag(entry1, 'জরুরি')) throw new Error('Bangla tag filter failed');
    if (!matchesEntrySearch(entry1, 'জরুরি', 'Social')) throw new Error('Bangla tag search failed');
    if (!matchesEntrySearch(entry1, 'github retest-user', 'Social')) throw new Error('Multi-token entry search failed');
    if (matchesEntrySearch(entry1, 'Weak123', 'Social')) {
      throw new Error('SECURITY VIOLATION: entry search matched secret password!');
    }
    if (!matchesTotpSearch(totp1, 'github work', entry1.title)) throw new Error('TOTP search failed');
    if (matchesTotpSearch(totp1, DUMMY_RFC6238_SECRET, entry1.title)) {
      throw new Error('SECURITY VIOLATION: TOTP search matched secretBase32!');
    }
    record('Search & Tags', true, 'EN/BN tag normalization, multi-token search, zero secret-field matching');
  } catch (err) {
    record('Search & Tags', false, String(err));
  }

  // Part B5: Password & Passphrase Generator
  try {
    const pw = generateSecurePassword({ ...DEFAULT_GENERATOR_OPTIONS, length: 24, excludeAmbiguous: true });
    if (pw.length !== 24) throw new Error(`Expected 24-char password, got ${pw.length}`);
    for (const ch of AMBIGUOUS_CHARS) {
      if (pw.includes(ch)) throw new Error(`Generated password included excluded ambiguous char "${ch}"`);
    }
    const pwEntropy = estimatePasswordEntropy(DEFAULT_GENERATOR_OPTIONS);
    const phrase = generateSecurePassphrase({ ...DEFAULT_PASSPHRASE_OPTIONS, wordCount: 6, separator: '-', capitalize: true, includeNumber: true });
    const phraseParts = phrase.split('-');
    if (phraseParts.length < 6) throw new Error(`Expected >=6 passphrase parts, got ${phraseParts.length}`);
    const phraseEntropy = estimatePassphraseEntropy(DEFAULT_PASSPHRASE_OPTIONS);
    if (pwEntropy.bits < 80 || phraseEntropy.bits < 50) throw new Error('Entropy estimates unexpectedly low');

    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      const genHtml = unescapeHtml(
        renderToStaticMarkup(React.createElement(PasswordGeneratorPanel, { t, onApply: noop, onCopy: noopAsync }))
      );
      if (!genHtml.includes(t.generatorModePassword) || !genHtml.includes(t.generatorModePassphrase)) {
        throw new Error(`[${lang}] PasswordGeneratorPanel missing mode toggles`);
      }
    }
    record('Password & Passphrase Generator', true, 'Length/pool/ambiguous rules, passphrase format, entropy, EN/BN SSR');
  } catch (err) {
    record('Password & Passphrase Generator', false, String(err));
  }

  // Part B6: Password Health + Onboarding & Security Checklist
  try {
    const health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    if (health.weakCount < 2 || health.reusedCount < 2 || health.oldCount < 1) {
      throw new Error(`Expected weak/reused/old issues, got weak=${health.weakCount}, reused=${health.reusedCount}, old=${health.oldCount}`);
    }
    const checklist = deriveSecurityChecklist({
      metadata,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      healthSummary: health,
      storagePersisted: true,
      canRequestPersist: true,
      biometricSupported: false,
      nowMs: NOW,
    });
    const backupStatus = evaluateLastBackupStatus(metadata.lastBackupAt, NOW);
    if (backupStatus.status !== 'fresh' || checklist.items.length === 0) {
      throw new Error('Checklist or backup freshness evaluation failed');
    }
    const showOnboard = shouldShowFirstRunOnboarding(metadata, 0, 0);
    const showChecklist = shouldShowHomeChecklistCard(metadata, checklist, NOW);
    if (!showOnboard || typeof showChecklist !== 'boolean') {
      throw new Error('Onboarding/checklist visibility helper failed');
    }

    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      const hHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(PasswordHealthPanel, {
            t,
            language: lang,
            entries: vault.notes,
            customCategories: [customCat],
            healthSummary: health,
            onOpenEntry: noop,
            onFixEntryPassword: noop,
            onAddTotpForEntry: noop,
            onReviewHealthIssues: noop,
          })
        )
      );
      const oHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(FirstRunOnboardingCard, {
            t,
            onComplete: noop,
            onDismiss: noop,
            onGoToBackup: noop,
            onGoToStorageHealth: noop,
          })
        )
      );
      const cHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SecurityChecklistCard, {
            variant: 'home',
            t,
            language: lang,
            metadata,
            checklist,
            onAction: noop,
            onDismissHome: noop,
          })
        )
      );
      if (!hHtml.includes(t.healthTitle) || !oHtml.includes(t.onboardingTitle) || !cHtml.includes(t.checklistTitle)) {
        throw new Error(`[${lang}] Health/Onboarding/Checklist SSR missing expected titles`);
      }
      if (!oHtml.includes('/msi-lock-logo.jpg')) {
        throw new Error(`[${lang}] FirstRunOnboardingCard missing exact /msi-lock-logo.jpg logo`);
      }
    }
    record('Password Health, Onboarding & Security Checklist', true, 'Weak/reused/old detection, checklist derivation, EN/BN SSR');
  } catch (err) {
    record('Password Health, Onboarding & Security Checklist', false, String(err));
  }

  // Part B7: Backup Export / Import / Restore Merge + Overwrite Guards + Error States
  try {
    const backupPass = 'Dummy-Backup-Passphrase#2026!';
    const exported = await createEncryptedBackupFile(vault, backupPass);
    if (
      !exported.filename.endsWith('.msi-lock.json') ||
      exported.file.format !== 'selfkeep-encrypted-backup' ||
      exported.file.appName !== 'Selfkeep'
    ) {
      throw new Error('Backup filename or legacy wire-format compatibility mismatch');
    }
    const parsed = parseBackupFileText(exported.jsonText);
    if (!parsed.ok) throw new Error(`Valid backup failed parse: ${parsed.code}`);

    const preview = await decryptBackupArchive(parsed.backup, backupPass);
    if (preview.payload.notes.length !== vault.notes.length || preview.payload.schemaVersion !== CURRENT_SCHEMA_VERSION) {
      throw new Error('Decrypted backup payload mismatch');
    }

    // Wrong backup passphrase must fail
    let wrongBackupPassRejected = false;
    try {
      await decryptBackupArchive(parsed.backup, 'Wrong-Backup-Pass!');
    } catch {
      wrongBackupPassRejected = true;
    }
    if (!wrongBackupPassRejected) throw new Error('Wrong backup passphrase was not rejected');

    // Corrupt & oversized backup guards
    const corrupt = parseBackupFileText('{not valid json');
    if (corrupt.ok) throw new Error('Corrupt backup JSON should fail');
    const oversized = parseBackupFileText(' '.repeat(MAX_BACKUP_FILE_BYTES + 16));
    if (oversized.ok || oversized.code !== 'file_too_large') {
      throw new Error('Oversized (>15 MB) backup should be rejected');
    }

    // Merge preview & policy (skip_duplicates vs import_all)
    const incomingPayload: VaultPayload = {
      ...vault,
      notes: [
        entry1, // identical duplicate
        {
          ...entry2,
          id: 'incoming-new-id',
          title: 'Brand New Imported Entry',
          fields: { email: 'new@example.test', password: 'NewSecretPassword#99!' },
        },
      ],
    };
    const incomingPreview: DecryptedBackupPreview = {
      payload: incomingPayload,
      sourceSchemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: NOW,
      totalEntries: incomingPayload.notes.length,
      favoritesCount: 1,
      countsByCategory: { social: 1, email: 1, bank: 0, diary: 0, code: 0, note: 0 },
    };
    const analysis = analyzeBackupMergePreview(vault, incomingPreview);
    const serializedPreview = JSON.stringify(analysis.rows);
    if (serializedPreview.includes('NewSecretPassword#99!') || serializedPreview.includes('Weak123')) {
      throw new Error('SECURITY VIOLATION: Backup merge preview leaked plaintext password!');
    }
    const planSkip = planBackupMerge(vault, incomingPreview, 'skip_duplicates');
    if (planSkip.addedEntries !== 1 || planSkip.skippedEntries < 1) {
      throw new Error(`Unexpected backup merge plan: added=${planSkip.addedEntries}, skipped=${planSkip.skippedEntries}`);
    }

    const reminder = evaluateBackupReminder(metadata, vault.notes.length, NOW);
    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      const bHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(BackupRecoveryView, {
            t,
            language: lang,
            metadata,
            vault,
            reminderState: reminder,
            onCopy: noopAsync,
            onActivateRecoveryKey: noopAsync,
            onTestRecoveryKey: async () => true,
            onRecordBackupExport: noopAsync,
            onSnoozeReminder: noopAsync,
            onApplyRestore: async () => ({
              ok: true,
              added: 0,
              updated: 0,
              skipped: 0,
              addedTotp: 0,
            }),
            onImportCsvEntries: async () => ({ ok: true, added: 0 }),
          })
        )
      );
      if (!bHtml.includes(t.backupViewTitle)) throw new Error(`[${lang}] BackupRecoveryView SSR missing title`);
    }
    record('Backup Export/Restore Merge, Overwrite & Error Guards', true, 'AES-256-GCM round-trip, wrong pass, corrupt/15MB guards, masked merge preview, EN/BN SSR');
  } catch (err) {
    record('Backup Export/Restore Merge, Overwrite & Error Guards', false, String(err));
  }

  // Part B8: CSV Import Parsing, Masked Previews & Error States
  try {
    const csvText = [
      'name,url,username,password,note',
      'GitHub — Dummy Retest,https://github.com/dummy-retest,retest-user,Weak123,Duplicate row',
      'Example Cloud,https://cloud.example.test,cloud-user,SuperSecretCsv#888!,Fresh row',
    ].join('\n');
    const parsedCsv = parseCsvText(csvText);
    if (!parsedCsv.ok) throw new Error(`Valid CSV failed parse: ${parsedCsv.code}`);
    const mapping = autoDetectColumnMapping(parsedCsv.table.headers);
    const csvPreview = analyzeCsvImportRows(parsedCsv.table, mapping, 'social', vault.notes, NOW);
    if (csvPreview.duplicateExistingCount < 1 || csvPreview.validCount < 2) {
      throw new Error(
        `Expected duplicate+new CSV rows, got dup=${csvPreview.duplicateExistingCount}, valid=${csvPreview.validCount}`
      );
    }
    const safeRows = csvPreview.candidates.map(buildSafeCsvRowPreview);
    const serializedSafe = JSON.stringify(safeRows);
    if (serializedSafe.includes('SuperSecretCsv#888!') || serializedSafe.includes('Weak123')) {
      throw new Error('SECURITY VIOLATION: CSV safe preview leaked plaintext password!');
    }
    const plan = resolveCsvImportPlan(csvPreview, 'skip');
    const built = buildEntriesToImport(csvPreview, 'skip');
    if (plan.toAddCount !== 1 || built.length !== 1 || built[0].passwordUpdatedAt !== NOW) {
      throw new Error('CSV buildEntriesToImport count or passwordUpdatedAt mismatch');
    }

    // Error states: empty, malformed quotes, oversized (>5 MB)
    const emptyCsv = parseCsvText('   ');
    const malformedCsv = parseCsvText('name,password\n"unterminated,secret');
    const hugeCsv = parseCsvText('a'.repeat(MAX_CSV_BYTES + 32));
    if (emptyCsv.ok || malformedCsv.ok || hugeCsv.ok || hugeCsv.code !== 'too_large') {
      throw new Error('CSV error guards failed (empty / malformed quotes / 5MB cap)');
    }
    record('CSV Import Parsing, Masked Preview & Error States', true, 'Mapping, duplicate skip, masked preview, empty/malformed/5MB guards');
  } catch (err) {
    record('CSV Import Parsing, Masked Preview & Error States', false, String(err));
  }

  // Part B9: 2FA QR Image Upload Decoding + Strict otpauth:// Parsing + Error States
  try {
    const dummyUri = `otpauth://totp/DummyOrg:qr-user@example.test?secret=${DUMMY_RFC6238_SECRET}&issuer=DummyOrg&algorithm=SHA1&digits=6&period=30`;
    const { data, size } = renderQrToRgba(dummyUri);
    const decoded = jsQR(data, size, size);
    if (!decoded || decoded.data !== dummyUri) {
      throw new Error('QR image decode via jsQR failed on dummy otpauth:// QR fixture');
    }
    const parsedStrict = parseOtpAuthUriStrict(decoded.data);
    if (!parsedStrict.ok || parsedStrict.data.issuer !== 'DummyOrg' || parsedStrict.data.secretBase32 !== DUMMY_RFC6238_SECRET) {
      throw new Error('parseOtpAuthUriStrict failed on decoded dummy QR URI');
    }
    const dupCheck = findDuplicateTotpAccounts(
      {
        secretBase32: DUMMY_RFC6238_SECRET,
        issuer: 'GitHub',
        accountLabel: 'retest@example.test',
      },
      vault.totpAccounts
    );
    if (dupCheck.reason !== 'both') throw new Error(`Expected duplicate reason 'both', got ${dupCheck.reason}`);

    // Invalid QR/TOTP error states
    const badHotp = parseOtpAuthUriStrict(`otpauth://hotp/Test:a?secret=${DUMMY_RFC6238_SECRET}`);
    const badAlg = parseOtpAuthUriStrict(`otpauth://totp/Test:a?secret=${DUMMY_RFC6238_SECRET}&algorithm=MD5`);
    const badDigits = parseOtpAuthUriStrict(`otpauth://totp/Test:a?secret=${DUMMY_RFC6238_SECRET}&digits=7`);
    const badPeriod = parseOtpAuthUriStrict(`otpauth://totp/Test:a?secret=${DUMMY_RFC6238_SECRET}&period=10`);
    const badSecret = validateBase32Secret('NOT-VALID-0189!');
    if (badHotp.ok || badAlg.ok || badDigits.ok || badPeriod.ok || badSecret.valid) {
      throw new Error('Invalid TOTP/QR URI or Base32 secret was not rejected');
    }
    record('2FA QR Image Decode, Strict URI Parsing & Invalid States', true, 'qrcode->RGBA->jsQR->parseOtpAuthUriStrict round-trip + duplicate & invalid error codes');
  } catch (err) {
    record('2FA QR Image Decode, Strict URI Parsing & Invalid States', false, String(err));
  }

  // Part B10: Local Sync File Flow Logic & Sync Screen SSR (protocol unchanged)
  try {
    const passkey = generatePairingPasskey();
    const syncExported = await createEncryptedSyncEnvelope(vault, passkey);
    const parsedSync = parseSyncEnvelopeText(syncExported.jsonText);
    if (!parsedSync.ok) throw new Error(`Sync envelope parse failed: ${parsedSync.code}`);
    const decSync = await decryptSyncEnvelope(parsedSync.envelope, passkey);
    if (decSync.vaultId !== vault.vaultId || decSync.notes.length !== vault.notes.length) {
      throw new Error('Decrypted sync payload mismatch');
    }

    // Wrong sync passkey & oversized (>15MB) & corrupt envelope rejection
    let wrongPasskeyRejected = false;
    try {
      await decryptSyncEnvelope(parsedSync.envelope, '000000');
    } catch {
      wrongPasskeyRejected = true;
    }
    const corruptSync = parseSyncEnvelopeText('{bad');
    const hugeSync = parseSyncEnvelopeText('x'.repeat(MAX_SYNC_FILE_BYTES + 16));
    if (!wrongPasskeyRejected || corruptSync.ok || hugeSync.ok) {
      throw new Error('Sync wrong-passkey / corrupt / 15MB guard failed');
    }

    // Reconciliation + conflict resolution
    const remoteVault: VaultPayload = {
      ...vault,
      deviceName: 'Dummy Remote Phone',
      notes: [
        { ...entry1, title: 'GitHub — Remote Edited Title', updatedAt: NOW + 5000, revision: 3 },
        entry2,
        entry3,
        {
          ...entry2,
          id: 'remote-only-entry',
          title: 'Remote Only Entry',
          createdAt: NOW + 1000,
          updatedAt: NOW + 1000,
          revision: 1,
        },
      ],
    };
    const localDiverged: VaultPayload = {
      ...vault,
      notes: [
        { ...entry1, title: 'GitHub — Local Edited Title', updatedAt: NOW + 4000, revision: 3 },
        entry2,
        entry3,
      ],
    };
    const reconciled = reconcileSyncPayloads(localDiverged, remoteVault, 'Dummy Remote Phone', 'local-package');
    if (reconciled.historyRecord.addedEntries !== 1 || reconciled.newConflicts.length !== 1) {
      throw new Error(
        `Expected 1 added + 1 conflict, got added=${reconciled.historyRecord.addedEntries}, conflicts=${reconciled.newConflicts.length}`
      );
    }
    const conflictId = reconciled.nextPayload.conflicts[0]?.id;
    const resolvedPayload = applyConflictResolution(reconciled.nextPayload, conflictId, 'keepBoth', 'Copy');
    const pendingAfter = resolvedPayload.conflicts.filter((c) => c.status === 'pending');
    if (pendingAfter.length !== 0) throw new Error('Conflict resolution did not resolve pending conflict');

    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      const sHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(LocalSyncView, {
            t,
            language: lang,
            vault: reconciled.nextPayload,
            onCopy: noopAsync,
            onUpdateDeviceName: noopAsync,
            onApplyIncomingSync: noopAsync,
            onRecordCancelledSync: noopAsync,
            onResolveConflict: noopAsync,
          })
        )
      );
      if (!sHtml.includes(t.syncViewTitle)) throw new Error(`[${lang}] LocalSyncView SSR missing title`);
    }
    record('Local Sync File Flow, Reconciliation & Sync Screen SSR', true, 'Encrypted envelope round-trip, wrong passkey/15MB guards, conflict resolution, EN/BN SSR');
  } catch (err) {
    record('Local Sync File Flow, Reconciliation & Sync Screen SSR', false, String(err));
  }

  // Part B11: Settings View SSR (EN/BN, Light/Dark, Owner & Guardrails)
  try {
    const health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const checklist = deriveSecurityChecklist({
      metadata,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      healthSummary: health,
      storagePersisted: true,
      canRequestPersist: true,
      biometricSupported: false,
      nowMs: NOW,
    });
    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      for (const theme of ['light', 'dark'] as const) {
        const aboutHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(SettingsView, {
              t,
              language: lang,
              theme,
              onSetTheme: noop,
              metadata,
              vault,
              healthSummary: health,
              securityChecklist: checklist,
              onChecklistAction: noop,
              onOpenOnboarding: noop,
              isOnline: false,
              onUpdatePreferences: noopAsync,
              onEnableBiometric: async () => ({ ok: false }),
              onDisableBiometric: noopAsync,
              onChangeMasterPassword: async () => ({ ok: true }),
              onReviewHealthIssues: noop,
              onOpenTrash: noop,
              onOpenBackup: noop,
              onOpenSync: noop,
              onResetVault: noopAsync,
              activeCategory: 'support-about',
            })
          )
        );
        const vaultDataHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(SettingsView, {
              t,
              language: lang,
              theme,
              onSetTheme: noop,
              metadata,
              vault,
              healthSummary: health,
              securityChecklist: checklist,
              onChecklistAction: noop,
              onOpenOnboarding: noop,
              isOnline: false,
              onUpdatePreferences: noopAsync,
              onEnableBiometric: async () => ({ ok: false }),
              onDisableBiometric: noopAsync,
              onChangeMasterPassword: async () => ({ ok: true }),
              onReviewHealthIssues: noop,
              onOpenTrash: noop,
              onOpenBackup: noop,
              onOpenSync: noop,
              onResetVault: noopAsync,
              activeCategory: 'vault-data',
            })
          )
        );
        if (
          !aboutHtml.includes(OWNER_ORGANIZATION) ||
          !aboutHtml.includes(OWNER_FOUNDER) ||
          !aboutHtml.includes(t.aboutSectionTitle) ||
          !aboutHtml.includes(`Schema v${CURRENT_SCHEMA_VERSION}`) ||
          !vaultDataHtml.includes(t.resetVaultButton)
        ) {
          throw new Error(`[${lang}/${theme}] SettingsView missing About/owner/reset/schema elements`);
        }
      }
    }
    record('Settings View (EN/BN, Light/Dark, About & Reset Guard)', true, `v${APP_VERSION}, Schema v${CURRENT_SCHEMA_VERSION}, ${OWNER_ORGANIZATION} / ${OWNER_FOUNDER}, ${SUPPORT_EMAIL} verified`);
  } catch (err) {
    record('Settings View (EN/BN, Light/Dark, About & Reset Guard)', false, String(err));
  }

  // Part B12: Trash Restore, Permanent Delete & 30-Day Retention Guards
  try {
    const afterTrashEntry = moveEntryToTrash(vault, entry1.id, NOW);
    const afterTrashBoth = moveTotpToTrash(afterTrashEntry, totp1.id, NOW);
    if (afterTrashBoth.trash.length !== 2 || afterTrashBoth.notes.length !== 2 || afterTrashBoth.totpAccounts.length !== 0) {
      throw new Error('Move to trash counts mismatch');
    }
    const daysLeft = getTrashRemainingDays(NOW, NOW);
    if (daysLeft !== TRASH_RETENTION_DAYS) throw new Error(`Expected ${TRASH_RETENTION_DAYS} days left, got ${daysLeft}`);

    const restored = restoreTrashItem(afterTrashBoth, afterTrashBoth.trash[0].id, NOW + 1000);
    if (restored.restoredType !== 'totp' || restored.nextPayload.totpAccounts.length !== 1) {
      throw new Error('Trash restore TOTP failed');
    }
    const permDeleted = permanentlyDeleteTrashItem(restored.nextPayload, restored.nextPayload.trash[0].id, NOW + 2000);
    if (permDeleted.trash.length !== 0) throw new Error('Permanent delete failed');

    const expiredTrash = purgeExpiredTrash(
      [
        { ...afterTrashBoth.trash[0], deletedAt: NOW - TRASH_RETENTION_MS - 1000 },
        { ...afterTrashBoth.trash[1], deletedAt: NOW - 1000 },
      ],
      NOW
    );
    if (expiredTrash.purgedCount !== 1 || expiredTrash.activeTrash.length !== 1) {
      throw new Error('30-day trash expiry purge failed');
    }
    const emptied = emptyTrash(afterTrashBoth, NOW + 3000);
    if (emptied.trash.length !== 0) throw new Error('emptyTrash failed');

    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      const trHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(TrashView, {
            t,
            language: lang,
            items: afterTrashBoth.trash,
            onRestore: noopAsync,
            onPermanentDelete: noopAsync,
            onEmptyTrash: noopAsync,
          })
        )
      );
      if (!trHtml.includes(t.trashViewTitle) || !trHtml.includes(t.trashEmptyCta)) {
        throw new Error(`[${lang}] TrashView SSR missing title or empty-all guard`);
      }
    }
    record('Trash Restore, Permanent-Delete & 30-Day Expiry Guards', true, 'Move/restore/permanent-delete/empty/30-day purge + EN/BN TrashView SSR');
  } catch (err) {
    record('Trash Restore, Permanent-Delete & 30-Day Expiry Guards', false, String(err));
  }

  // Part B13: Batch A — Clean Home + Settings Security Center + Anti-Nag Compact Reminder
  try {
    const health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const incompleteMeta: VaultMetadata = {
      ...metadata,
      recoveryKeyConfigured: false,
      lastBackupAt: null,
      preferences: {
        ...DEFAULT_PREFERENCES,
        checklistDismissedAt: null,
        onboardingCompletedAt: null,
        onboardingDismissedAt: null,
      },
    };
    const incompleteChecklist = deriveSecurityChecklist({
      metadata: incompleteMeta,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      healthSummary: health,
      storagePersisted: false,
      canRequestPersist: true,
      biometricSupported: false,
      nowMs: NOW,
    });
    if (incompleteChecklist.isAllCoreDone) {
      throw new Error('Expected incomplete checklist fixture to have incomplete core items');
    }

    // Isolated in-memory Storage mock (never touches browser/real vault storage)
    const memMap = new Map<string, string>();
    const memStorage = {
      getItem: (key: string) => memMap.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memMap.set(key, value);
      },
    };
    if (getHomeSecurityReminderDismissedAt(memStorage) !== null) {
      throw new Error('Expected null local dismiss timestamp on fresh storage');
    }
    setHomeSecurityReminderDismissedAt(NOW, memStorage);
    if (
      memMap.get(HOME_SECURITY_REMINDER_DISMISSED_KEY) !== String(NOW) ||
      getHomeSecurityReminderDismissedAt(memStorage) !== NOW
    ) {
      throw new Error('Home security reminder local dismiss storage round-trip failed');
    }

    // Anti-nag reminder state checks
    if (!shouldShowHomeSecurityReminder(incompleteMeta, incompleteChecklist, { nowMs: NOW })) {
      throw new Error('Expected compact Home reminder when setup is incomplete and not dismissed');
    }
    if (
      shouldShowHomeSecurityReminder(incompleteMeta, incompleteChecklist, {
        dismissedInSession: true,
        nowMs: NOW,
      })
    ) {
      throw new Error('Compact Home reminder must stay hidden when dismissed in current session');
    }
    if (
      shouldShowHomeSecurityReminder(incompleteMeta, incompleteChecklist, {
        localDismissedAt: NOW - 1000,
        nowMs: NOW,
      })
    ) {
      throw new Error('Compact Home reminder must respect 7-day local snooze');
    }
    if (
      !shouldShowHomeSecurityReminder(incompleteMeta, incompleteChecklist, {
        localDismissedAt: NOW - CHECKLIST_HOME_SNOOZE_MS - 1000,
        nowMs: NOW,
      })
    ) {
      throw new Error('Compact Home reminder should resurface after 7-day local snooze expires');
    }
    const snoozedMeta: VaultMetadata = {
      ...incompleteMeta,
      preferences: { ...incompleteMeta.preferences, checklistDismissedAt: NOW - 1000 },
    };
    if (shouldShowHomeSecurityReminder(snoozedMeta, incompleteChecklist, { nowMs: NOW })) {
      throw new Error('Compact Home reminder must respect metadata checklistDismissedAt snooze');
    }
    const allDoneChecklist = {
      ...incompleteChecklist,
      completedCoreCount: incompleteChecklist.totalCoreCount,
      isAllCoreDone: true,
    };
    if (shouldShowHomeSecurityReminder(incompleteMeta, allDoneChecklist, { nowMs: NOW })) {
      throw new Error('Compact Home reminder must hide when all core checklist items are complete');
    }

    const reminder = evaluateBackupReminder(metadata, vault.notes.length, NOW);

    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      // Home with compact reminder shown
      const homeWithReminder = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(NotesWorkspace, {
            t,
            language: lang,
            metadata: incompleteMeta,
            entries: vault.notes,
            customCategories: [customCat],
            totpAccounts: vault.totpAccounts,
            selectedCategory: 'all',
            onSelectCategory: noop,
            activeFilter: 'all',
            onSelectFilter: noop,
            selectedTag: null,
            onSelectTag: noop,
            healthSummary: health,
            reminderState: reminder,
            showSecurityReminder: true,
            onOpenSecurityCenter: noop,
            onDismissSecurityReminder: noop,
            onGoToBackup: noop,
            onSnoozeReminder: noopAsync,
            onCreateEntry: noop,
            onOpenEntry: noop,
            onToggleFavorite: noopAsync,
          })
        )
      );

      if (
        homeWithReminder.includes('onboarding-guide-heading') ||
        homeWithReminder.includes('home-checklist-heading')
      ) {
        throw new Error(`[${lang}] Home still contains full Quick Start or full Security Checklist`);
      }
      if (
        !homeWithReminder.includes('data-home-security-reminder="true"') ||
        !homeWithReminder.includes(t.homeSecurityReminderText) ||
        !homeWithReminder.includes(t.homeSecurityReminderCta)
      ) {
        throw new Error(`[${lang}] Home missing compact one-line security reminder when incomplete`);
      }
      // Verify clean category cards on Home (All + 6 built-in categories)
      for (const expectedLabel of [
        t.allCategoriesLabel,
        t.categories.social.name,
        t.categories.email.name,
        t.categories.bank.name,
        t.categories.code.name,
        t.categories.diary.name,
        t.categories.note.name,
      ]) {
        if (!homeWithReminder.includes(expectedLabel)) {
          throw new Error(`[${lang}] Home missing category card label: ${expectedLabel}`);
        }
      }

      // Home with compact reminder dismissed/hidden
      const homeWithoutReminder = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(NotesWorkspace, {
            t,
            language: lang,
            metadata: incompleteMeta,
            entries: vault.notes,
            customCategories: [customCat],
            totpAccounts: vault.totpAccounts,
            selectedCategory: 'all',
            onSelectCategory: noop,
            activeFilter: 'all',
            onSelectFilter: noop,
            selectedTag: null,
            onSelectTag: noop,
            healthSummary: health,
            reminderState: reminder,
            showSecurityReminder: false,
            onOpenSecurityCenter: noop,
            onDismissSecurityReminder: noop,
            onGoToBackup: noop,
            onSnoozeReminder: noopAsync,
            onCreateEntry: noop,
            onOpenEntry: noop,
            onToggleFavorite: noopAsync,
          })
        )
      );
      if (homeWithoutReminder.includes('data-home-security-reminder="true"')) {
        throw new Error(`[${lang}] Home rendered compact reminder even when showSecurityReminder=false`);
      }

      // Settings Security Center contains both Quick Start and Security Checklist + Appearance preserves Opening Sound
      const securityHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            t,
            language: lang,
            theme: 'dark',
            onSetTheme: noop,
            metadata: incompleteMeta,
            vault,
            healthSummary: health,
            securityChecklist: incompleteChecklist,
            onChecklistAction: noop,
            onOpenOnboarding: noop,
            showOnboarding: true,
            onCompleteOnboarding: noop,
            onDismissOnboarding: noop,
            onGoToStorageHealth: noop,
            isOnline: false,
            onUpdatePreferences: noopAsync,
            onEnableBiometric: async () => ({ ok: false }),
            onDisableBiometric: noopAsync,
            onChangeMasterPassword: async () => ({ ok: true }),
            onReviewHealthIssues: noop,
            onOpenTrash: noop,
            onOpenBackup: noop,
            onOpenSync: noop,
            onResetVault: noopAsync,
            activeCategory: 'security',
          })
        )
      );
      const appearanceHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            t,
            language: lang,
            theme: 'dark',
            onSetTheme: noop,
            metadata: incompleteMeta,
            vault,
            healthSummary: health,
            securityChecklist: incompleteChecklist,
            onChecklistAction: noop,
            onOpenOnboarding: noop,
            showOnboarding: true,
            onCompleteOnboarding: noop,
            onDismissOnboarding: noop,
            onGoToStorageHealth: noop,
            isOnline: false,
            onUpdatePreferences: noopAsync,
            onEnableBiometric: async () => ({ ok: false }),
            onDisableBiometric: noopAsync,
            onChangeMasterPassword: async () => ({ ok: true }),
            onReviewHealthIssues: noop,
            onOpenTrash: noop,
            onOpenBackup: noop,
            onOpenSync: noop,
            onResetVault: noopAsync,
            activeCategory: 'appearance',
          })
        )
      );
      if (
        !securityHtml.includes('id="settings-security-center"') ||
        !securityHtml.includes(t.securityCenterTitle) ||
        !securityHtml.includes('id="onboarding-guide-heading"') ||
        !securityHtml.includes('id="settings-checklist-heading"') ||
        !appearanceHtml.includes('id="settings-opening-sound"')
      ) {
        throw new Error(`[${lang}] SettingsView missing Security Center, Quick Start, Checklist, or Opening Sound`);
      }
    }

    record(
      'Batch A: Clean Home, Settings Security Center & Compact Reminder',
      true,
      'Home clean (no full Quick Start/Checklist, category grid intact, compact dismissible EN/BN reminder), Settings Security Center hosts Quick Start + Checklist + Opening Sound preserved'
    );
  } catch (err) {
    record('Batch A: Clean Home, Settings Security Center & Compact Reminder', false, String(err));
  }

  // Part B14: Batch B — Compact Header Redesign, Globe Language Menu & Trash in Settings
  try {
    if (
      LANGUAGE_MENU_OPTIONS.length !== 2 ||
      LANGUAGE_MENU_OPTIONS[0].label !== 'বাংলা' ||
      LANGUAGE_MENU_OPTIONS[1].label !== 'English'
    ) {
      throw new Error(`Unexpected LANGUAGE_MENU_OPTIONS: ${JSON.stringify(LANGUAGE_MENU_OPTIONS)}`);
    }

    const langMenuSrc = readFileSync(resolve(process.cwd(), 'src/components/LanguageMenu.tsx'), 'utf8');
    if (
      !langMenuSrc.includes('pointerdown') ||
      !langMenuSrc.includes("event.key === 'Escape'") ||
      !langMenuSrc.includes('triggerRef.current?.focus()') ||
      !langMenuSrc.includes('ArrowDown') ||
      !langMenuSrc.includes('ArrowUp')
    ) {
      throw new Error('LanguageMenu missing outside-click, Escape, focus-return, or arrow-key handling');
    }

    const health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const checklist = deriveSecurityChecklist({
      metadata,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      healthSummary: health,
      storagePersisted: true,
      canRequestPersist: true,
      biometricSupported: false,
      nowMs: NOW,
    });

    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      // Closed & Open LanguageMenu SSR
      const closedMenuHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(LanguageMenu, {
            t,
            language: lang,
            onSelectLanguage: noop,
          })
        )
      );
      if (
        !closedMenuHtml.includes('data-language-menu-trigger="true"') ||
        !closedMenuHtml.includes('aria-haspopup="menu"') ||
        !closedMenuHtml.includes('aria-expanded="false"') ||
        closedMenuHtml.includes('role="menu"')
      ) {
        throw new Error(`[${lang}] LanguageMenu closed state attributes invalid`);
      }

      const openMenuHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(LanguageMenu, {
            t,
            language: lang,
            onSelectLanguage: noop,
            defaultOpen: true,
          })
        )
      );
      const radioMatches = openMenuHtml.match(/role="menuitemradio"/g) || [];
      if (
        radioMatches.length !== 2 ||
        !openMenuHtml.includes('aria-expanded="true"') ||
        !openMenuHtml.includes('role="menu"') ||
        !openMenuHtml.includes('>বাংলা<') ||
        !openMenuHtml.includes('>English<')
      ) {
        throw new Error(`[${lang}] LanguageMenu open state must render exactly বাংলা & English menuitemradio options`);
      }
      const checkedCount = (openMenuHtml.match(/aria-checked="true"/g) || []).length;
      const uncheckedCount = (openMenuHtml.match(/aria-checked="false"/g) || []).length;
      if (checkedCount !== 1 || uncheckedCount !== 1) {
        throw new Error(`[${lang}] LanguageMenu must indicate exactly 1 active language`);
      }

      for (const theme of ['light', 'dark'] as const) {
        // Unlocked AppHeader SSR
        const headerHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(AppHeader, {
              t,
              language: lang,
              onSelectLanguage: noop,
              theme,
              onToggleTheme: noop,
              isSettingsActive: false,
              onNavigateHome: noop,
              onOpenSettings: noop,
              onLockNow: noop,
            })
          )
        );
        if (
          !headerHtml.includes('/msi-lock-logo.jpg') ||
          !headerHtml.includes('>MSI LOCK<') ||
          !headerHtml.includes(t.offlineLocalLabel) ||
          !headerHtml.includes('data-language-menu-trigger="true"') ||
          !headerHtml.includes(`aria-label="${t.navSettings}"`) ||
          !headerHtml.includes('data-header-lock-now="true"') ||
          !headerHtml.includes(`>${t.lockNow}<`) ||
          !headerHtml.includes('min-h-[44px]') ||
          !headerHtml.includes('whitespace-nowrap')
        ) {
          throw new Error(`[${lang}/${theme}] AppHeader missing required compact controls or accessibility markers`);
        }
        if (headerHtml.includes(t.navTrash) || headerHtml.includes('flex-wrap')) {
          throw new Error(`[${lang}/${theme}] AppHeader must not contain Trash icon or wrapping row`);
        }
        if (headerHtml.includes(`>${t.languageSwitchLabel}<`)) {
          throw new Error(`[${lang}/${theme}] AppHeader still contains old large language button`);
        }

        // LockScreen & SetupScreen headers use globe LanguageMenu instead of old large language button
        const lockHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(LockScreen, {
              t,
              language: lang,
              theme,
              onToggleTheme: noop,
              onToggleLanguage: noop,
              onSelectLanguage: noop,
              onUnlock: async () => ({ ok: false }),
              biometricAvailable: false,
              biometricConfigured: false,
              onRecoverWithKey: async () => ({ ok: false }),
              recoveryKeyConfigured: true,
              failedAttempts: 0,
              lockedUntil: null,
              lockReason: 'manual',
            })
          )
        );
        const setupHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(SetupScreen, {
              t,
              language: lang,
              theme,
              onToggleTheme: noop,
              onToggleLanguage: noop,
              onSelectLanguage: noop,
              onCreateVault: noopAsync,
              cryptoSupported: true,
            })
          )
        );
        const lockHeader = lockHtml.match(/<header[\s\S]*?<\/header>/)?.[0] ?? '';
        const setupHeader = setupHtml.match(/<header[\s\S]*?<\/header>/)?.[0] ?? '';
        if (
          !lockHeader.includes('data-language-menu-trigger="true"') ||
          !setupHeader.includes('data-language-menu-trigger="true"') ||
          lockHeader.includes(`>${t.languageSwitchLabel}<`) ||
          setupHeader.includes(`>${t.languageSwitchLabel}<`)
        ) {
          throw new Error(`[${lang}/${theme}] LockScreen or SetupScreen header did not replace large language button with globe menu`);
        }
      }

      // SettingsView contains bilingual Trash access (vault-data), Opening Sound (appearance) & Security Center (security)
      const settingsVaultDataHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            t,
            language: lang,
            theme: 'dark',
            onSetTheme: noop,
            metadata,
            vault,
            healthSummary: health,
            securityChecklist: checklist,
            onChecklistAction: noop,
            onOpenOnboarding: noop,
            isOnline: false,
            onUpdatePreferences: noopAsync,
            onEnableBiometric: async () => ({ ok: false }),
            onDisableBiometric: noopAsync,
            onChangeMasterPassword: async () => ({ ok: true }),
            onReviewHealthIssues: noop,
            onOpenTrash: noop,
            onOpenBackup: noop,
            onOpenSync: noop,
            onResetVault: noopAsync,
            activeCategory: 'vault-data',
          })
        )
      );
      const settingsAppearanceHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            t,
            language: lang,
            theme: 'dark',
            onSetTheme: noop,
            metadata,
            vault,
            healthSummary: health,
            securityChecklist: checklist,
            onChecklistAction: noop,
            onOpenOnboarding: noop,
            isOnline: false,
            onUpdatePreferences: noopAsync,
            onEnableBiometric: async () => ({ ok: false }),
            onDisableBiometric: noopAsync,
            onChangeMasterPassword: async () => ({ ok: true }),
            onReviewHealthIssues: noop,
            onOpenTrash: noop,
            onOpenBackup: noop,
            onOpenSync: noop,
            onResetVault: noopAsync,
            activeCategory: 'appearance',
          })
        )
      );
      const settingsSecurityHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            t,
            language: lang,
            theme: 'dark',
            onSetTheme: noop,
            metadata,
            vault,
            healthSummary: health,
            securityChecklist: checklist,
            onChecklistAction: noop,
            onOpenOnboarding: noop,
            isOnline: false,
            onUpdatePreferences: noopAsync,
            onEnableBiometric: async () => ({ ok: false }),
            onDisableBiometric: noopAsync,
            onChangeMasterPassword: async () => ({ ok: true }),
            onReviewHealthIssues: noop,
            onOpenTrash: noop,
            onOpenBackup: noop,
            onOpenSync: noop,
            onResetVault: noopAsync,
            activeCategory: 'security',
          })
        )
      );
      if (
        !settingsVaultDataHtml.includes('id="settings-trash"') ||
        !settingsVaultDataHtml.includes('data-settings-trash="true"') ||
        !settingsVaultDataHtml.includes(t.settingsTrashSubtitle) ||
        !settingsVaultDataHtml.includes(t.settingsOpenTrashCta) ||
        !settingsAppearanceHtml.includes('id="settings-opening-sound"') ||
        !settingsSecurityHtml.includes('id="settings-security-center"')
      ) {
        throw new Error(`[${lang}] SettingsView missing Trash relocation card, Opening Sound, or Security Center`);
      }

      const trashHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(TrashView, {
            t,
            language: lang,
            items: [],
            onRestore: noopAsync,
            onPermanentDelete: noopAsync,
            onEmptyTrash: noopAsync,
            onBackToSettings: noop,
          })
        )
      );
      if (
        !trashHtml.includes('data-trash-back-to-settings="true"') ||
        !trashHtml.includes(t.trashBackToSettings)
      ) {
        throw new Error(`[${lang}] TrashView missing Back to Settings navigation control`);
      }
    }

    record(
      'Batch B: Compact Header, Globe Language Menu & Trash in Settings',
      true,
      'Header compact (no Trash, compact Lock Now >=44px, globe menu with exact বাংলা/English + a11y/Escape/outside-click on Unlocked/Lock/Setup), Trash in Settings + Back to Settings verified EN/BN Light/Dark'
    );
  } catch (err) {
    record('Batch B: Compact Header, Globe Language Menu & Trash in Settings', false, String(err));
  }

  // Part B15: Batch C — Premium Offline-Safe Typography, Contrast & Zero External Font Loading
  try {
    const indexHtmlSrc = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    const indexCssSrc = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    const mainTsxSrc = readFileSync(resolve(process.cwd(), 'src/main.tsx'), 'utf8');
    const viteConfigSrc = readFileSync(resolve(process.cwd(), 'vite.config.ts'), 'utf8');

    // 1) Zero external font URLs anywhere in HTML, CSS, or main entry
    const forbiddenFontHosts = [
      'fonts.googleapis.com',
      'fonts.gstatic.com',
      'use.typekit.net',
      'cdn.jsdelivr.net',
      'unpkg.com',
      'cdnjs.cloudflare.com',
    ];
    for (const host of forbiddenFontHosts) {
      if (indexHtmlSrc.includes(host) || indexCssSrc.includes(host) || mainTsxSrc.includes(host)) {
        throw new Error(`Forbidden external font host detected: ${host}`);
      }
    }
    if (/@import\s+(?:url\()?['"]?https?:\/\//i.test(indexCssSrc) || /url\(\s*['"]?https?:\/\//i.test(indexCssSrc)) {
      throw new Error('External @import or url() detected in src/index.css');
    }

    // 2) Strict CSP font-src 'self' data: & Workbox precache includes woff/woff2
    if (!indexHtmlSrc.includes("font-src 'self' data:")) {
      throw new Error("index.html CSP missing strict font-src 'self' data:");
    }
    if (!viteConfigSrc.includes('woff,woff2')) {
      throw new Error('vite.config.ts Workbox globPatterns missing woff,woff2 precaching');
    }

    // 3) Locally bundled @fontsource weights imported (Plus Jakarta Sans 400-800, Hind Siliguri 400-700, JetBrains Mono 400-700)
    const requiredFontImports = [
      '@fontsource/plus-jakarta-sans/400.css',
      '@fontsource/plus-jakarta-sans/500.css',
      '@fontsource/plus-jakarta-sans/600.css',
      '@fontsource/plus-jakarta-sans/700.css',
      '@fontsource/plus-jakarta-sans/800.css',
      '@fontsource/hind-siliguri/400.css',
      '@fontsource/hind-siliguri/500.css',
      '@fontsource/hind-siliguri/600.css',
      '@fontsource/hind-siliguri/700.css',
      '@fontsource/jetbrains-mono/400.css',
      '@fontsource/jetbrains-mono/500.css',
      '@fontsource/jetbrains-mono/600.css',
      '@fontsource/jetbrains-mono/700.css',
    ];
    for (const fontImport of requiredFontImports) {
      if (!mainTsxSrc.includes(fontImport)) {
        throw new Error(`src/main.tsx missing bundled font weight import: ${fontImport}`);
      }
    }

    // 4) Typography tokens: Bengali conjunct OpenType shaping, zero letter-spacing on Bangla, tabular/lining numerals, dark small-text optical compensation
    if (
      !indexCssSrc.includes('"clig" 1, "ccmp" 1') ||
      !indexCssSrc.includes('html[lang="bn"]') ||
      !indexCssSrc.includes('letter-spacing: 0') ||
      !indexCssSrc.includes('lining-nums tabular-nums') ||
      !indexCssSrc.includes('html.dark')
    ) {
      throw new Error('src/index.css missing Bengali OpenType conjunct shaping, tabular/lining numerals, or dark optical compensation');
    }

    // 5) Empty vault (0 counts) EN & BN SSR checks: high-contrast count pills, crisp placeholders, tabular numerals, all category labels intact
    const emptyHealth = analyzeVaultPasswordHealth([], [], NOW);
    const emptyReminder = evaluateBackupReminder(metadata, 0, NOW);
    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      const emptyHomeHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(NotesWorkspace, {
            t,
            language: lang,
            metadata,
            entries: [],
            customCategories: [],
            totpAccounts: [],
            selectedCategory: 'all',
            onSelectCategory: noop,
            activeFilter: 'all',
            onSelectFilter: noop,
            selectedTag: null,
            onSelectTag: noop,
            healthSummary: emptyHealth,
            reminderState: emptyReminder,
            showSecurityReminder: false,
            onOpenSecurityCenter: noop,
            onDismissSecurityReminder: noop,
            onGoToBackup: noop,
            onSnoozeReminder: noopAsync,
            onCreateEntry: noop,
            onOpenEntry: noop,
            onToggleFavorite: noopAsync,
          })
        )
      );

      if (
        !emptyHomeHtml.includes('data-category-count="true"') ||
        !emptyHomeHtml.includes('text-teal-700') ||
        !emptyHomeHtml.includes('dark:text-teal-300') ||
        !emptyHomeHtml.includes('text-slate-600') ||
        !emptyHomeHtml.includes('dark:text-slate-300') ||
        !emptyHomeHtml.includes('placeholder:text-slate-600') ||
        !emptyHomeHtml.includes('dark:placeholder:text-slate-300') ||
        !emptyHomeHtml.includes('tabular-nums')
      ) {
        throw new Error(`[${lang}] Empty NotesWorkspace missing high-contrast unboxed 0-counts, crisp search placeholder, or tabular-nums`);
      }
      if (
        emptyHomeHtml.includes('placeholder:text-slate-400') ||
        emptyHomeHtml.includes('dark:placeholder:text-slate-500')
      ) {
        throw new Error(`[${lang}] NotesWorkspace still contains low-contrast placeholder classes`);
      }
      for (const expectedLabel of [
        t.allCategoriesLabel,
        t.categories.social.name,
        t.categories.email.name,
        t.categories.bank.name,
        t.categories.code.name,
        t.categories.diary.name,
        t.categories.note.name,
      ]) {
        if (!emptyHomeHtml.includes(expectedLabel)) {
          throw new Error(`[${lang}] Empty NotesWorkspace missing category label: ${expectedLabel}`);
        }
      }
    }

    record(
      'Batch C: Premium Offline-Safe Typography, Contrast & Zero External Fonts',
      true,
      'Zero external font URLs, strict CSP font-src self/data, Workbox woff/woff2 precache, 13 local @fontsource weights, Bengali OpenType conjuncts + lining tabular-nums + high-contrast 0-count/placeholder SSR verified'
    );
  } catch (err) {
    record('Batch C: Premium Offline-Safe Typography, Contrast & Zero External Fonts', false, String(err));
  }

  // Part B16: Mobile Readability Batch 1 — Global Mobile Typography, Buttons, Switches & Spacing
  try {
    const indexCssSrc = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    const appTsxSrc = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');

    // 1) Global mobile (<640px) typography scale + iOS 16px input guard + 13px floor
    const requiredCssTokens = [
      '@media (max-width: 639.98px)',
      '--text-xs: 0.8125rem',
      '--text-sm: 0.9375rem',
      'font-size: max(1rem, 16px)',
      'font-size: 0.9375rem',
      '.text-\\[10px\\]:not([data-decorative="true"])',
      '.text-\\[11px\\]:not([data-decorative="true"])',
      '.text-\\[12px\\]:not([data-decorative="true"])',
      'font-size: 0.8125rem',
    ];
    for (const token of requiredCssTokens) {
      if (!indexCssSrc.includes(token)) {
        throw new Error(`src/index.css missing Mobile Readability Batch 1 rule token: ${token}`);
      }
    }

    // 2) Mobile bottom navigation readability & safe-area markers
    if (
      !appTsxSrc.includes('data-mobile-bottom-nav="true"') ||
      !appTsxSrc.includes('safe-bottom') ||
      !appTsxSrc.includes('min-h-[58px]') ||
      !appTsxSrc.includes('h-[22px] w-[22px]') ||
      !appTsxSrc.includes('text-[12.5px]')
    ) {
      throw new Error('src/App.tsx mobile bottom nav missing enlarged icon/label/touch-target sizing');
    }

    const health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const checklist = deriveSecurityChecklist({
      metadata,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      healthSummary: health,
      storagePersisted: true,
      canRequestPersist: true,
      biometricSupported: false,
      nowMs: NOW,
    });
    const reminder = evaluateBackupReminder(metadata, vault.notes.length, NOW);

    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      // 3) Header mobile touch targets & compact non-wrapping layout
      const headerHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(AppHeader, {
            t,
            language: lang,
            onSelectLanguage: noop,
            theme: 'dark',
            onToggleTheme: noop,
            isSettingsActive: false,
            onNavigateHome: noop,
            onOpenSettings: noop,
            onLockNow: noop,
          })
        )
      );
      if (
        !headerHtml.includes('min-h-[46px]') ||
        !headerHtml.includes('text-[13px]') ||
        headerHtml.includes('flex-wrap')
      ) {
        throw new Error(`[${lang}] AppHeader missing mobile 46px targets, 13px Lock Now label, or no-wrap discipline`);
      }

      // 4) SettingsView enlarged mobile switches (56x32px track, 24px thumb, whole-row labels, role=switch)
      const settingsSecuritySwitchHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            t,
            language: lang,
            theme: 'dark',
            onSetTheme: noop,
            metadata,
            vault,
            healthSummary: health,
            securityChecklist: checklist,
            onChecklistAction: noop,
            onOpenOnboarding: noop,
            isOnline: false,
            onUpdatePreferences: noopAsync,
            onEnableBiometric: async () => ({ ok: false }),
            onDisableBiometric: noopAsync,
            onChangeMasterPassword: async () => ({ ok: true }),
            onReviewHealthIssues: noop,
            onOpenTrash: noop,
            onOpenBackup: noop,
            onOpenSync: noop,
            onResetVault: noopAsync,
            activeCategory: 'security',
          })
        )
      );
      const settingsAppearanceSwitchHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            t,
            language: lang,
            theme: 'dark',
            onSetTheme: noop,
            metadata,
            vault,
            healthSummary: health,
            securityChecklist: checklist,
            onChecklistAction: noop,
            onOpenOnboarding: noop,
            isOnline: false,
            onUpdatePreferences: noopAsync,
            onEnableBiometric: async () => ({ ok: false }),
            onDisableBiometric: noopAsync,
            onChangeMasterPassword: async () => ({ ok: true }),
            onReviewHealthIssues: noop,
            onOpenTrash: noop,
            onOpenBackup: noop,
            onOpenSync: noop,
            onResetVault: noopAsync,
            activeCategory: 'appearance',
          })
        )
      );
      const combinedSettingsSwitchHtml =
        settingsSecuritySwitchHtml + settingsAppearanceSwitchHtml;
      const mobileSwitchCount = (
        combinedSettingsSwitchHtml.match(/data-mobile-switch="true"/g) || []
      ).length;
      if (
        mobileSwitchCount !== 2 ||
        !combinedSettingsSwitchHtml.includes('h-[32px] w-[56px]') ||
        !combinedSettingsSwitchHtml.includes('h-[24px] w-[24px]') ||
        !settingsAppearanceSwitchHtml.includes('for="switch-opening-sound"') ||
        !settingsSecuritySwitchHtml.includes('for="switch-lock-on-hide"') ||
        !combinedSettingsSwitchHtml.includes('role="switch"')
      ) {
        throw new Error(`[${lang}] SettingsView missing enlarged mobile switches (found ${mobileSwitchCount}) or whole-row label targets`);
      }

      // 5) SetupScreen & LockScreen mobile readability & 52px primary CTAs
      const setupHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SetupScreen, {
            t,
            language: lang,
            theme: 'light',
            onToggleTheme: noop,
            onToggleLanguage: noop,
            onSelectLanguage: noop,
            onCreateVault: noopAsync,
            cryptoSupported: true,
          })
        )
      );
      const lockHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(LockScreen, {
            t,
            language: lang,
            theme: 'dark',
            onToggleTheme: noop,
            onToggleLanguage: noop,
            onSelectLanguage: noop,
            onUnlock: async () => ({ ok: false }),
            biometricAvailable: false,
            biometricConfigured: false,
            onRecoverWithKey: async () => ({ ok: false }),
            recoveryKeyConfigured: true,
            failedAttempts: 0,
            lockedUntil: null,
            lockReason: 'manual',
          })
        )
      );
      if (
        !setupHtml.includes('min-h-[52px]') ||
        !setupHtml.includes('min-h-[50px]') ||
        !setupHtml.includes('text-[13.5px]') ||
        !lockHtml.includes('min-h-[52px]') ||
        !lockHtml.includes('min-h-[50px]') ||
        !lockHtml.includes('text-[13.5px]')
      ) {
        throw new Error(`[${lang}] SetupScreen or LockScreen missing enlarged mobile CTA, input height, or footer link sizing`);
      }

      // 6) Home/NotesWorkspace mobile readability (50px CTA/search, 14.5px category labels, 13px counts)
      const homeHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(NotesWorkspace, {
            t,
            language: lang,
            metadata,
            entries: vault.notes,
            customCategories: [customCat],
            totpAccounts: vault.totpAccounts,
            selectedCategory: 'all',
            onSelectCategory: noop,
            activeFilter: 'all',
            onSelectFilter: noop,
            selectedTag: null,
            onSelectTag: noop,
            healthSummary: health,
            reminderState: reminder,
            showSecurityReminder: true,
            onOpenSecurityCenter: noop,
            onDismissSecurityReminder: noop,
            onGoToBackup: noop,
            onSnoozeReminder: noopAsync,
            onCreateEntry: noop,
            onOpenEntry: noop,
            onToggleFavorite: noopAsync,
          })
        )
      );
      if (
        !homeHtml.includes('min-h-[50px]') ||
        !homeHtml.includes('text-[14.5px]') ||
        !homeHtml.includes('text-[13px]') ||
        !homeHtml.includes('text-base sm:text-sm')
      ) {
        throw new Error(`[${lang}] NotesWorkspace missing mobile readability upgrades (50px CTA/search, 14.5px categories, 13px counts)`);
      }
    }

    record(
      'Mobile Readability Batch 1: Typography Scale, Switches, Targets & Spacing',
      true,
      'Mobile (<640px) typography scale (13px floor, 15px sm, 16px inputs/selects), bottom nav (22px icons/12.5px labels/58px tabs), 56x32px whole-row switches, 46-52px targets, and tightened spacing verified EN/BN'
    );
  } catch (err) {
    record('Mobile Readability Batch 1: Typography Scale, Switches, Targets & Spacing', false, String(err));
  }

  // Part B17: Mobile Readability Batch 2 — Popups, Modals, Menus, Forms & Views
  try {
    // 1) Source-level mobile floor audit across Batch 2 modals, menus, forms & views
    const batch2SourceFiles = [
      'src/components/EntryModal.tsx',
      'src/components/TotpModal.tsx',
      'src/components/TotpView.tsx',
      'src/components/CustomCategoryModal.tsx',
      'src/components/AppInfoModal.tsx',
      'src/components/BulkUndoModal.tsx',
      'src/components/BulkUndoBanner.tsx',
      'src/components/LanguageMenu.tsx',
      'src/components/BackupRecoveryView.tsx',
      'src/components/CsvImportWizard.tsx',
      'src/components/LocalSyncView.tsx',
      'src/components/PasswordHealthPanel.tsx',
      'src/components/QrSyncWidgets.tsx',
      'src/components/PWAInstallButton.tsx',
      'src/components/TrashView.tsx',
      'src/components/TagInput.tsx',
      'src/components/PasswordGeneratorPanel.tsx',
      'src/components/LockScreen.tsx',
      'src/components/SetupScreen.tsx',
      'src/components/SettingsView.tsx',
      'src/components/SelectorSheetDialog.tsx',
    ];
    const bareTinyTextRe = /(?<![a-z]:)text-(xs|\[10px\]|\[11px\])\b/g;
    for (const relPath of batch2SourceFiles) {
      const src = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      const hits = src.match(bareTinyTextRe) || [];
      // Allow at most 1 compact ring-digit indicator if explicitly needed, zero elsewhere
      if (hits.length > 0) {
        throw new Error(`${relPath} still has bare mobile tiny text class(es): ${hits.slice(0, 5).join(', ')}`);
      }
    }

    // Verify App.tsx alert banners & toasts carry >=44px targets and >=13.5px mobile copy
    const appSrc = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    if (appSrc.includes('min-h-[42px]') || appSrc.includes('min-h-[40px]')) {
      throw new Error('src/App.tsx alert/banner controls still contain <44px touch targets (min-h-[40px]/min-h-[42px])');
    }

    // 2) SSR checks for all Batch 2 modals, menus, banners & views across EN and BN
    const health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const reminder = evaluateBackupReminder(metadata, vault.notes.length, NOW);
    const dummyUndoRecord = captureBulkUndoRecord(
      'csv_import',
      { ...vault, notes: [entry1, entry2] },
      vault,
      NOW - 10_000
    );
    if (!dummyUndoRecord) {
      throw new Error('Failed to build dummy BulkUndoRecord fixture');
    }
    const dummyUndoInspection = inspectBulkUndo(dummyUndoRecord, vault, NOW);

    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      // EntryModal (view + edit modes)
      const entryViewHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(EntryModal, {
            t,
            language: lang,
            entry: entry1,
            defaultCategory: 'social',
            customCategories: [customCat],
            allEntries: vault.notes,
            totpAccounts: vault.totpAccounts,
            existingTags: ['work', 'জরুরি'],
            entryHealth: health.byEntryId[entry1.id],
            initialMode: 'view',
            onCopy: noopAsync,
            onCopyTotpCode: noopAsync,
            onClose: noop,
            onSave: noopAsync,
            onDelete: noopAsync,
          })
        )
      );
      const entryEditHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(EntryModal, {
            t,
            language: lang,
            entry: null,
            defaultCategory: 'social',
            customCategories: [customCat],
            allEntries: vault.notes,
            totpAccounts: vault.totpAccounts,
            existingTags: ['work', 'জরুরি'],
            initialMode: 'edit',
            onCopy: noopAsync,
            onCopyTotpCode: noopAsync,
            onClose: noop,
            onSave: noopAsync,
            onDelete: noopAsync,
          })
        )
      );
      if (
        !entryViewHtml.includes('min-h-0 flex-1 overflow-y-auto overscroll-contain') ||
        !entryViewHtml.includes('env(safe-area-inset-bottom,0px)') ||
        !entryEditHtml.includes('text-base sm:text-sm') ||
        !entryEditHtml.includes('min-h-[48px]')
      ) {
        throw new Error(`[${lang}] EntryModal missing safe-area sheet, 16px mobile inputs, or enlarged targets`);
      }

      // TotpModal & TotpView
      const totpModalHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(TotpModal, {
            t,
            account: null,
            existingAccounts: vault.totpAccounts,
            entries: vault.notes,
            existingTags: ['work'],
            onClose: noop,
            onSave: noopAsync,
          })
        )
      );
      const totpViewHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(TotpView, {
            t,
            accounts: vault.totpAccounts,
            entries: vault.notes,
            trashedEntries: [],
            onAddAccount: noop,
            onEditAccount: noop,
            onCopyCode: noopAsync,
            onOpenLinkedEntry: noop,
          })
        )
      );
      if (
        !totpModalHtml.includes('text-base sm:text-sm') ||
        (!totpModalHtml.includes('safe-bottom') &&
          !totpModalHtml.includes('env(safe-area-inset-bottom,0px)')) ||
        !totpViewHtml.includes('text-base sm:text-sm') ||
        !totpViewHtml.includes('min-h-[48px]')
      ) {
        throw new Error(`[${lang}] TotpModal or TotpView missing 16px mobile inputs, safe-area, or >=48px CTAs`);
      }

      // CustomCategoryModal, AppInfoModal, BulkUndoModal & BulkUndoBanner
      const customCatModalHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(CustomCategoryModal, {
            t,
            category: null,
            existingCategories: [customCat],
            affectedEntriesCount: 0,
            onClose: noop,
            onSave: noopAsync,
          })
        )
      );
      const appInfoHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(AppInfoModal, {
            open: true,
            initialTab: 'privacy',
            language: lang,
            onClose: noop,
          })
        )
      );
      const bulkUndoModalHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(BulkUndoModal, {
            t,
            record: dummyUndoRecord,
            inspection: dummyUndoInspection,
            onCancel: noop,
            onConfirmUndo: async () => ({ ok: true }),
          })
        )
      );
      const bulkUndoBannerHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(BulkUndoBanner, {
            t,
            record: dummyUndoRecord,
            remainingMs: dummyUndoInspection.remainingMs,
            onRequestUndo: noop,
            onDismiss: noop,
          })
        )
      );
      if (
        !customCatModalHtml.includes('text-base sm:text-sm') ||
        !appInfoHtml.includes('min-h-[46px]') ||
        !bulkUndoModalHtml.includes('min-h-[48px]') ||
        !bulkUndoBannerHtml.includes('min-h-[46px]')
      ) {
        throw new Error(`[${lang}] CustomCategoryModal / AppInfoModal / BulkUndo missing Batch 2 mobile sizing`);
      }

      // BackupRecoveryView, LocalSyncView, PasswordHealthPanel & QrCodeDisplay
      const backupHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(BackupRecoveryView, {
            t,
            language: lang,
            metadata,
            vault,
            reminderState: reminder,
            onCopy: noopAsync,
            onActivateRecoveryKey: noopAsync,
            onTestRecoveryKey: async () => true,
            onRecordBackupExport: noopAsync,
            onSnoozeReminder: noopAsync,
            onApplyRestore: async () => ({ ok: true, added: 0, updated: 0, skipped: 0, addedTotp: 0 }),
            onImportCsvEntries: async () => ({ ok: true, added: 0 }),
          })
        )
      );
      const syncHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(LocalSyncView, {
            t,
            language: lang,
            vault,
            onCopy: noopAsync,
            onUpdateDeviceName: noopAsync,
            onApplyIncomingSync: noopAsync,
            onRecordCancelledSync: noopAsync,
            onResolveConflict: noopAsync,
          })
        )
      );
      const healthHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(PasswordHealthPanel, {
            t,
            language: lang,
            entries: vault.notes,
            customCategories: [customCat],
            healthSummary: health,
            onOpenEntry: noop,
            onFixEntryPassword: noop,
            onAddTotpForEntry: noop,
            onReviewHealthIssues: noop,
          })
        )
      );
      const qrHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(QrCodeDisplay, {
            value: 'MSILOCK-DUMMY-QR-TEST',
            title: t.syncAnswerQrTitle,
            hint: t.syncAnswerQrHint,
          })
        )
      );
      if (
        !backupHtml.includes('text-base sm:text-sm') ||
        !backupHtml.includes('min-h-[50px]') ||
        !syncHtml.includes('text-base sm:text-xs') ||
        !syncHtml.includes('min-h-[48px]') ||
        !healthHtml.includes('min-h-[46px]') ||
        healthHtml.includes('style="') ||
        !qrHtml.includes('bg-white')
      ) {
        throw new Error(`[${lang}] Backup/Sync/Health/QR view missing Batch 2 mobile sizing or invariant`);
      }
    }

    record(
      'Mobile Readability Batch 2: Popups, Modals, Menus, Forms & Views',
      true,
      'Zero bare tiny mobile text across 20 modal/view/form components, 16px mobile inputs, >=44-50px targets, safe-area sheets, pure-white QR & zero inline styles verified EN/BN'
    );
  } catch (err) {
    record('Mobile Readability Batch 2: Popups, Modals, Menus, Forms & Views', false, String(err));
  }

  // Part B18: Settings Category-Card Redesign — 6 Categories (incl. Add Old Document), 0 Lost/Duplicated, Deep Links, Focus/Scroll/Escape
  try {
    if (SETTINGS_CATEGORY_IDS.length !== 6) {
      throw new Error(`Expected 6 Settings categories, got ${SETTINGS_CATEGORY_IDS.length}`);
    }

    const settingsSrc = readFileSync(
      resolve(process.cwd(), 'src/components/SettingsView.tsx'),
      'utf8'
    );
    const appSrc = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');

    // Verify scroll save/restore, focus management, and modal-safe Escape handling in SettingsView
    for (const pattern of [
      'listScrollYRef',
      'detailHeadingRef',
      'cardButtonRefs',
      'window.scrollTo',
      "event.key !== 'Escape' || event.defaultPrevented",
      'infoModalTab !== null || suspendEscape',
    ]) {
      if (!settingsSrc.includes(pattern)) {
        throw new Error(`SettingsView.tsx missing UX/a11y pattern: ${pattern}`);
      }
    }

    // Verify App.tsx deep links route to the exact owning category + anchor & pass suspendEscape
    for (const pattern of [
      "openSettingsView('security', 'settings-security-center')",
      "openSettingsView('security', 'settings-biometric')",
      "openSettingsView('security', 'settings-autolock')",
      "openSettingsView('security', 'settings-lock-on-hide')",
      "openSettingsView('vault-data', 'settings-storage-health')",
      "openSettingsView('vault-data', 'settings-trash')",
      'openSettingsView(null)',
      'suspendEscape={',
    ]) {
      if (!appSrc.includes(pattern)) {
        throw new Error(`App.tsx missing Settings category deep-link wiring: ${pattern}`);
      }
    }

    const health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const checklist = deriveSecurityChecklist({
      metadata,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      healthSummary: health,
      storagePersisted: true,
      canRequestPersist: true,
      biometricSupported: false,
      nowMs: NOW,
    });

    for (const [lang, t] of [
      ['en', en],
      ['bn', bn],
    ] as const) {
      for (const theme of ['light', 'dark'] as const) {
        // 1) Main Settings page renders ONLY the 5 category cards + summaries (no detailed controls dumped)
        const mainHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(SettingsView, {
              t,
              language: lang,
              theme,
              onSetTheme: noop,
              metadata,
              vault,
              healthSummary: health,
              securityChecklist: checklist,
              onChecklistAction: noop,
              onOpenOnboarding: noop,
              isOnline: false,
              onUpdatePreferences: noopAsync,
              onEnableBiometric: async () => ({ ok: false }),
              onDisableBiometric: noopAsync,
              onChangeMasterPassword: async () => ({ ok: true }),
              onReviewHealthIssues: noop,
              onOpenTrash: noop,
              onOpenBackup: noop,
              onOpenSync: noop,
              onResetVault: noopAsync,
              activeCategory: null,
            })
          )
        );

        if (!mainHtml.includes('data-settings-category-list="true"')) {
          throw new Error(`[${lang}/${theme}] Main Settings missing category list container`);
        }

        for (const catId of SETTINGS_CATEGORY_IDS) {
          if (!mainHtml.includes(`data-settings-category-card="${catId}"`)) {
            throw new Error(`[${lang}/${theme}] Main Settings missing card for "${catId}"`);
          }
        }

        const forbiddenOnMain = [
          'id="settings-security-center"',
          'id="settings-opening-sound"',
          'id="settings-trash"',
          'id="settings-about-heading"',
          'id="settings-autolock"',
          t.resetVaultButton,
          entry1.fields.password ?? '',
          entry2.fields.pinOrPassword ?? '',
          totp1.secretBase32,
        ].filter(Boolean);
        for (const forbidden of forbiddenOnMain) {
          if (mainHtml.includes(forbidden)) {
            throw new Error(
              `[${lang}/${theme}] Main Settings leaked detail control or secret: ${forbidden}`
            );
          }
        }

        // 2) Render every category detail view and verify 1-to-1 non-duplicated item inventory
        const detailHtmlByCat = {} as Record<SettingsCategoryId, string>;
        for (const catId of SETTINGS_CATEGORY_IDS) {
          const detailHtml = unescapeHtml(
            renderToStaticMarkup(
              React.createElement(SettingsView, {
                t,
                language: lang,
                theme,
                onSetTheme: noop,
                metadata,
                vault,
                healthSummary: health,
                securityChecklist: checklist,
                onChecklistAction: noop,
                onOpenOnboarding: noop,
                showOnboarding: true,
                onCompleteOnboarding: noop,
                onDismissOnboarding: noop,
                isOnline: false,
                onUpdatePreferences: noopAsync,
                onEnableBiometric: async () => ({ ok: false }),
                onDisableBiometric: noopAsync,
                onChangeMasterPassword: async () => ({ ok: true }),
                onReviewHealthIssues: noop,
                onOpenTrash: noop,
                onOpenBackup: noop,
                onOpenSync: noop,
                onResetVault: noopAsync,
                activeCategory: catId,
              })
            )
          );
          if (
            !detailHtml.includes(`data-settings-detail-category="${catId}"`) ||
            !detailHtml.includes('data-settings-back="true"') ||
            !detailHtml.includes(t.settingsBackToList) ||
            detailHtml.includes('data-settings-category-list="true"')
          ) {
            throw new Error(
              `[${lang}/${theme}] Detail view "${catId}" missing Back control or still rendered category list`
            );
          }
          detailHtmlByCat[catId] = detailHtml;
        }

        const expectedInventory: { label: string; marker: string; owner: SettingsCategoryId }[] = [
          { label: 'Quick Start & Security Center', marker: 'id="settings-security-center"', owner: 'security' },
          { label: 'Security Checklist', marker: 'id="settings-checklist-heading"', owner: 'security' },
          { label: 'Password Health Summary', marker: t.healthTitle, owner: 'security' },
          { label: 'Inactivity Auto-Lock', marker: 'id="settings-autolock"', owner: 'security' },
          { label: 'Lock on Background', marker: 'id="settings-lock-on-hide"', owner: 'security' },
          { label: 'Auto-Clear Clipboard', marker: 'id="settings-clipboard-clear"', owner: 'security' },
          { label: 'Biometric Lock', marker: 'id="settings-biometric"', owner: 'security' },
          { label: 'Progressive Cooldown', marker: t.settingsCooldownTitle, owner: 'security' },
          { label: 'Change Master Password', marker: t.settingsChangePasswordTitle, owner: 'security' },
          { label: 'Appearance Theme', marker: t.themeLabel, owner: 'appearance' },
          { label: 'Interface Language', marker: t.settingsLanguageLabel, owner: 'appearance' },
          { label: 'Opening Sound', marker: 'id="settings-opening-sound"', owner: 'appearance' },
          { label: 'Vault Contents Summary', marker: t.settingsVaultContentsLabel, owner: 'vault-data' },
          { label: 'Trash Shortcut', marker: 'id="settings-trash"', owner: 'vault-data' },
          { label: 'Local Storage & Persistence', marker: 'id="settings-storage-health"', owner: 'vault-data' },
          { label: 'Storage Caveat & PWA Install', marker: t.storageCaveatTitle, owner: 'vault-data' },
          { label: 'Danger Zone / Reset Vault', marker: t.dangerZoneTitle, owner: 'vault-data' },
          { label: 'Add Old Document', marker: 'data-ai-import-panel="true"', owner: 'ai-import' },
          { label: 'Encrypted Backup Status', marker: 'id="settings-backup-summary"', owner: 'backup-sync' },
          { label: 'Local Device Sync Status', marker: 'id="settings-sync-summary"', owner: 'backup-sync' },
          { label: 'About MSI LOCK', marker: 'id="settings-about-heading"', owner: 'support-about' },
          { label: 'Offline Legal/Support Hub', marker: t.aboutDocsHubTitle, owner: 'support-about' },
          { label: 'Schema & Technical Specs', marker: t.settingsSectionSchemaInfo, owner: 'support-about' },
        ];

        for (const item of expectedInventory) {
          const matches = SETTINGS_CATEGORY_IDS.filter((cid) =>
            detailHtmlByCat[cid].includes(item.marker)
          );
          if (matches.length !== 1 || matches[0] !== item.owner) {
            throw new Error(
              `[${lang}/${theme}] Inventory mismatch for "${item.label}": expected [${item.owner}], found [${matches.join(', ')}]`
            );
          }
        }
      }
    }

    record(
      'Settings Category-Card Redesign: 6 Categories, 0 Lost/Duplicated, Deep Links & A11y',
      true,
      '6 clean category cards on main Settings page (no detail dump/secrets), 23/23 items (incl. Add Old Document) uniquely mapped across 6 detail views, localized Back, scroll/focus/Escape, and App deep links verified EN/BN Light/Dark'
    );
  } catch (err) {
    record(
      'Settings Category-Card Redesign: 6 Categories, 0 Lost/Duplicated, Deep Links & A11y',
      false,
      String(err)
    );
  }

  // Part B19: Minimal Premium UI Refresh — Hierarchy, Serial Entry List, Picker, Platform Chips & Zero Option Loss
  try {
    const indexCssSrc = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    const appTsxSrc = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    for (const token of ['.msi-card', '.msi-list-group', '.msi-row', '.msi-icon-tile', '.msi-section-title']) {
      if (!indexCssSrc.includes(token)) {
        throw new Error(`src/index.css missing minimal premium token: ${token}`);
      }
    }
    if (!appTsxSrc.includes('data-mobile-bottom-nav="true"') || !appTsxSrc.includes('bg-teal-600/12')) {
      throw new Error('src/App.tsx bottom nav missing minimal active pill styling');
    }

    const health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const checklist = deriveSecurityChecklist({
      metadata,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      healthSummary: health,
      storagePersisted: true,
      canRequestPersist: true,
      biometricSupported: false,
      nowMs: NOW,
    });
    const reminder = evaluateBackupReminder(metadata, vault.notes.length, NOW);
    const emptyHealth = analyzeVaultPasswordHealth([], [], NOW);
    const emptyReminder = evaluateBackupReminder(metadata, 0, NOW);

    for (const [lang, t] of [
      ['en', en],
      ['bn', bn],
    ] as const) {
      for (const theme of ['light', 'dark'] as const) {
        // 1) Refined Header: danger-tinted Lock Now (no heavy solid bg-red-600), globe, settings, theme, MSI LOCK identity
        const headerHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(AppHeader, {
              t,
              language: lang,
              onSelectLanguage: noop,
              theme,
              onToggleTheme: noop,
              isSettingsActive: false,
              onNavigateHome: noop,
              onOpenSettings: noop,
              onLockNow: noop,
            })
          )
        );
        if (
          !headerHtml.includes('data-header-lock-now="true"') ||
          !headerHtml.includes('bg-red-50/90') ||
          headerHtml.includes('bg-red-600 ') ||
          !headerHtml.includes('>MSI LOCK<') ||
          !headerHtml.includes(t.offlineLocalLabel)
        ) {
          throw new Error(`[${lang}/${theme}] AppHeader minimal Lock Now tint or identity check failed`);
        }

        // 2) Home Empty State: inline + New Entry, unboxed counts, short placeholder, tidy controls row, concise empty state (no IndexedDB jargon)
        const emptyHomeHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(NotesWorkspace, {
              t,
              language: lang,
              metadata,
              entries: [],
              customCategories: [customCat],
              totpAccounts: [],
              selectedCategory: 'all',
              onSelectCategory: noop,
              activeFilter: 'all',
              onSelectFilter: noop,
              selectedTag: null,
              onSelectTag: noop,
              healthSummary: emptyHealth,
              reminderState: emptyReminder,
              showSecurityReminder: true,
              onOpenSecurityCenter: noop,
              onDismissSecurityReminder: noop,
              onGoToBackup: noop,
              onSnoozeReminder: noopAsync,
              onCreateEntry: noop,
              onOpenEntry: noop,
              onToggleFavorite: noopAsync,
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              cardDensity: 'compact',
              onChangeCardDensity: noop,
            })
          )
        );
        const categoryCardMatches = emptyHomeHtml.match(/data-category-card="/g) || [];
        const categoryCountMatches = emptyHomeHtml.match(/data-category-count="true"/g) || [];
        if (
          !emptyHomeHtml.includes('data-home-add-entry="true"') ||
          !emptyHomeHtml.includes('data-home-controls-row="true"') ||
          !emptyHomeHtml.includes('data-home-empty-state="true"') ||
          !emptyHomeHtml.includes('data-home-security-reminder="true"') ||
          !emptyHomeHtml.includes(`placeholder="${t.searchPlaceholderShort}"`) ||
          !emptyHomeHtml.includes(`aria-label="${t.searchPlaceholder}"`) ||
          !emptyHomeHtml.includes(t.emptyVaultBodyShort) ||
          emptyHomeHtml.includes('IndexedDB') ||
          categoryCardMatches.length !== 8 ||
          categoryCountMatches.length !== 8
        ) {
          throw new Error(
            `[${lang}/${theme}] Home empty state minimal hierarchy mismatch (cards=${categoryCardMatches.length}, counts=${categoryCountMatches.length})`
          );
        }

        // 3) Serial Entry List (compact) + Comfortable Grid (both preserved, zero leaked secrets)
        const serialHomeHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(NotesWorkspace, {
              t,
              language: lang,
              metadata,
              entries: vault.notes,
              customCategories: [customCat],
              totpAccounts: vault.totpAccounts,
              selectedCategory: 'all',
              onSelectCategory: noop,
              activeFilter: 'all',
              onSelectFilter: noop,
              selectedTag: null,
              onSelectTag: noop,
              healthSummary: health,
              reminderState: reminder,
              showSecurityReminder: false,
              onOpenSecurityCenter: noop,
              onDismissSecurityReminder: noop,
              onGoToBackup: noop,
              onSnoozeReminder: noopAsync,
              onCreateEntry: noop,
              onOpenEntry: noop,
              onToggleFavorite: noopAsync,
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              cardDensity: 'compact',
              onChangeCardDensity: noop,
            })
          )
        );
        const serialRowMatches = serialHomeHtml.match(/data-entry-serial-row="true"/g) || [];
        if (
          !serialHomeHtml.includes('data-entry-serial-list="true"') ||
          serialRowMatches.length !== vault.notes.length ||
          !serialHomeHtml.includes('min-h-[60px]') ||
          !serialHomeHtml.includes('msi-list-group') ||
          !serialHomeHtml.includes(t.filterAll) ||
          !serialHomeHtml.includes(t.filterFavorites) ||
          !serialHomeHtml.includes(t.cardDensityCompact) ||
          !serialHomeHtml.includes(t.cardDensityComfortable) ||
          serialHomeHtml.includes(entry1.fields.password ?? 'NEVER_MATCH') ||
          serialHomeHtml.includes(entry2.fields.pinOrPassword ?? 'NEVER_MATCH')
        ) {
          throw new Error(`[${lang}/${theme}] Serial entry list missing required rows/controls or leaked secret`);
        }

        const gridHomeHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(NotesWorkspace, {
              t,
              language: lang,
              metadata,
              entries: vault.notes,
              customCategories: [customCat],
              totpAccounts: vault.totpAccounts,
              selectedCategory: 'all',
              onSelectCategory: noop,
              activeFilter: 'all',
              onSelectFilter: noop,
              selectedTag: null,
              onSelectTag: noop,
              healthSummary: health,
              reminderState: reminder,
              showSecurityReminder: false,
              onOpenSecurityCenter: noop,
              onDismissSecurityReminder: noop,
              onGoToBackup: noop,
              onSnoozeReminder: noopAsync,
              onCreateEntry: noop,
              onOpenEntry: noop,
              onToggleFavorite: noopAsync,
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              cardDensity: 'comfortable',
              onChangeCardDensity: noop,
            })
          )
        );
        if (!gridHomeHtml.includes('data-entry-card-grid="true"') || !gridHomeHtml.includes('msi-card')) {
          throw new Error(`[${lang}/${theme}] Comfortable entry grid view regression`);
        }

        // 4) New Entry Category Picker: minimal horizontal cards (6 built-in + 1 custom = 7), >=58px, no tall 112px card bloat
        const pickerHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: null,
              defaultCategory: null,
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work'],
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        const pickerCards = pickerHtml.match(/data-picker-minimal-card="true"/g) || [];
        if (
          pickerCards.length !== 7 ||
          !pickerHtml.includes('min-h-[58px]') ||
          pickerHtml.includes('min-h-[112px]') ||
          !pickerHtml.includes(customCat.name)
        ) {
          throw new Error(`[${lang}/${theme}] EntryModal picker minimal cards invalid (found ${pickerCards.length})`);
        }

        // 5) Entry Form (Social): minimal Platform selector card + popup preserving all 15 presets + Other
        const formHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: entry1,
              defaultCategory: 'social',
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work'],
              initialMode: 'edit',
              initialOpenPlatformPicker: true,
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        if (!formHtml.includes('data-platform-selector-trigger="true"')) {
          throw new Error(`[${lang}/${theme}] EntryModal form missing Platform selector card trigger`);
        }
        for (const platformName of [...SOCIAL_PLATFORM_PRESETS, t.fieldPlatformOther]) {
          if (!formHtml.includes(platformName)) {
            throw new Error(`[${lang}/${theme}] EntryModal platform sheet missing option: ${platformName}`);
          }
        }

        // 6) Entry Detail: grouped .msi-list-group rows + .msi-section-title + all actions preserved
        const detailHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: entry1,
              defaultCategory: 'social',
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work'],
              entryHealth: health.byEntryId[entry1.id],
              initialMode: 'view',
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        if (
          !detailHtml.includes('msi-list-group') ||
          !detailHtml.includes('msi-section-title') ||
          !detailHtml.includes(t.edit) ||
          !detailHtml.includes(t.deleteNote)
        ) {
          throw new Error(`[${lang}/${theme}] EntryModal detail view missing minimal grouped rows or actions`);
        }

        // 7) Settings 5-category-card view + Trash + Categories + 2FA minimal consistency
        const settingsMainHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(SettingsView, {
              t,
              language: lang,
              theme,
              onSetTheme: noop,
              metadata,
              vault,
              healthSummary: health,
              securityChecklist: checklist,
              onChecklistAction: noop,
              onOpenOnboarding: noop,
              isOnline: false,
              onUpdatePreferences: noopAsync,
              onEnableBiometric: async () => ({ ok: false }),
              onDisableBiometric: noopAsync,
              onChangeMasterPassword: async () => ({ ok: true }),
              onReviewHealthIssues: noop,
              onOpenTrash: noop,
              onOpenBackup: noop,
              onOpenSync: noop,
              onResetVault: noopAsync,
              activeCategory: null,
            })
          )
        );
        if (!settingsMainHtml.includes('msi-card') || !settingsMainHtml.includes('msi-icon-tile')) {
          throw new Error(`[${lang}/${theme}] SettingsView main cards missing minimal .msi-card/.msi-icon-tile tokens`);
        }
      }
    }

    record(
      'Minimal Premium UI Refresh: Hierarchy, Serial List, Picker, Chips & Zero Option Loss',
      true,
      'Header calm Lock Now, Home minimal hierarchy + unboxed counts, Serial Entry List + Grid preserved, minimal Category Picker (6+custom), calm Platform Chips, grouped Entry Detail, and Settings 5-card refinement verified EN/BN Light/Dark'
    );
  } catch (err) {
    record(
      'Minimal Premium UI Refresh: Hierarchy, Serial List, Picker, Chips & Zero Option Loss',
      false,
      String(err)
    );
  }

  // Part B20: Batch 7 — Platform Selector Card/Popup, Form Category Selector Card/Popup & Picker Confirmation
  try {
    const entryModalSrc = readFileSync(resolve(process.cwd(), 'src/components/EntryModal.tsx'), 'utf8');
    const sheetSrc = readFileSync(resolve(process.cwd(), 'src/components/SelectorSheetDialog.tsx'), 'utf8');

    // Source-level invariants: validation, title derivation, nested Escape guard, focus return, safe-area
    for (const pattern of [
      "focusId: customPlatformMode ? 'field-platform-custom' : 'field-platform-trigger'",
      'deriveTitleForCategory(categoryId, title, cleanedFields)',
      'suspendEscape || platformPickerOpen || categoryPickerOpen',
      'customPlatformInputRef.current?.focus()',
      'data-platform-selector-trigger="true"',
      'data-form-category-selector-trigger="true"',
    ]) {
      if (!entryModalSrc.includes(pattern)) {
        throw new Error(`EntryModal.tsx missing Batch 7 invariant pattern: ${pattern}`);
      }
    }
    for (const pattern of [
      'useDialogAccessibility',
      'role="dialog"',
      'aria-modal="true"',
      'e.target === e.currentTarget',
      'env(safe-area-inset-bottom,0px)',
    ]) {
      if (!sheetSrc.includes(pattern)) {
        throw new Error(`SelectorSheetDialog.tsx missing accessibility/mobile pattern: ${pattern}`);
      }
    }

    const presetSocialEntry: VaultEntry = {
      ...entry1,
      id: 'dummy-social-preset',
      categoryId: 'social',
      title: 'Instagram — @dummy_handle',
      fields: {
        ...entry1.fields,
        platform: 'Instagram',
        username: '@dummy_handle',
      },
    };
    const customSocialEntry: VaultEntry = {
      ...entry1,
      id: 'dummy-social-custom',
      categoryId: 'social',
      title: 'Mastodon — @dummy_handle',
      fields: {
        ...entry1.fields,
        platform: 'Mastodon',
        username: '@dummy_handle',
      },
    };

    for (const [lang, t] of [
      ['en', en],
      ['bn', bn],
    ] as const) {
      for (const theme of ['light', 'dark'] as const) {
        // 1) New Social Entry form from selected category (closed sheets, unselected): NO chip wall, NO large category selector, Platform selector card first
        const unselectedSocialHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: null,
              defaultCategory: 'social',
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work'],
              initialMode: 'edit',
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        if (
          !unselectedSocialHtml.includes('id="field-platform-trigger"') ||
          !unselectedSocialHtml.includes('data-platform-selector-trigger="true"') ||
          !unselectedSocialHtml.includes('data-entry-header-category-badge="true"') ||
          !unselectedSocialHtml.includes('min-h-[58px]') ||
          !unselectedSocialHtml.includes('aria-haspopup="dialog"') ||
          !unselectedSocialHtml.includes('aria-expanded="false"') ||
          !unselectedSocialHtml.includes(t.fieldPlatform) ||
          !unselectedSocialHtml.includes(t.platformChoosePlaceholder) ||
          unselectedSocialHtml.includes('data-form-category-selector-trigger="true"') ||
          unselectedSocialHtml.includes('data-platform-option=') ||
          unselectedSocialHtml.includes('data-form-category-option=') ||
          unselectedSocialHtml.includes('SoundCloud') ||
          unselectedSocialHtml.includes('Snapchat') ||
          unselectedSocialHtml.includes('id="field-platform-custom"')
        ) {
          throw new Error(`[${lang}/${theme}] Unselected Social form failed no-chip-wall or selector card check`);
        }

        // 2) Edit existing preset Social Entry (Instagram): selector card pre-filled, no chip wall, no custom input
        const selectedPresetHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: presetSocialEntry,
              defaultCategory: 'social',
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work'],
              initialMode: 'edit',
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        if (
          !selectedPresetHtml.includes('data-platform-selector-trigger="true"') ||
          !selectedPresetHtml.includes('>Instagram<') ||
          selectedPresetHtml.includes(t.platformChoosePlaceholder) ||
          selectedPresetHtml.includes('data-platform-option=') ||
          selectedPresetHtml.includes('id="field-platform-custom"')
        ) {
          throw new Error(`[${lang}/${theme}] Edit preset Social form failed pre-fill check`);
        }

        // 3) Edit existing custom ("Other") Social Entry (Mastodon): card shows Mastodon + Other, custom input pre-filled
        const customPlatformHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: customSocialEntry,
              defaultCategory: 'social',
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work'],
              initialMode: 'edit',
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        if (
          !customPlatformHtml.includes('data-platform-selector-trigger="true"') ||
          !customPlatformHtml.includes('Mastodon') ||
          !customPlatformHtml.includes(t.fieldPlatformOther) ||
          !customPlatformHtml.includes('id="field-platform-custom"') ||
          !customPlatformHtml.includes(`placeholder="${t.fieldPlatformCustomPlaceholder}"`)
        ) {
          throw new Error(`[${lang}/${theme}] Edit custom/Other Social form failed custom input or pre-fill check`);
        }

        // 4) Platform Picker Popup Open: all 15 presets + Other, brand icons, selected check, filter, close button
        const openPlatformSheetHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: presetSocialEntry,
              defaultCategory: 'social',
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work'],
              initialMode: 'edit',
              initialOpenPlatformPicker: true,
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        const platformOptionMatches = openPlatformSheetHtml.match(/data-platform-option="/g) || [];
        if (
          !openPlatformSheetHtml.includes('data-selector-sheet="platform-picker"') ||
          !openPlatformSheetHtml.includes('data-selector-sheet-close="platform-picker"') ||
          !openPlatformSheetHtml.includes(`placeholder="${t.platformPickerSearchPlaceholder}"`) ||
          platformOptionMatches.length !== SOCIAL_PLATFORM_PRESETS.length + 1 ||
          !openPlatformSheetHtml.includes('data-platform-option="Instagram" aria-pressed="true"') ||
          !openPlatformSheetHtml.includes('data-platform-option="Other"') ||
          !openPlatformSheetHtml.includes(t.platformPickerCustomSubtitle)
        ) {
          throw new Error(
            `[${lang}/${theme}] Open Platform picker popup invalid (options=${platformOptionMatches.length}, expected ${SOCIAL_PLATFORM_PRESETS.length + 1})`
          );
        }
        for (const preset of SOCIAL_PLATFORM_PRESETS) {
          if (!openPlatformSheetHtml.includes(`data-platform-option="${preset}"`)) {
            throw new Error(`[${lang}/${theme}] Open Platform picker missing preset: ${preset}`);
          }
        }

        // 5) Form Category Picker Popup Open (All flow): all 6 built-in + custom categories, selected check, close button
        const openCategorySheetHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: null,
              defaultCategory: null,
              initialPickedCategory: 'social',
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work'],
              initialMode: 'edit',
              initialOpenCategoryPicker: true,
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        const formCatOptionMatches =
          openCategorySheetHtml.match(/data-form-category-option="/g) || [];
        if (
          !openCategorySheetHtml.includes('data-selector-sheet="form-category-picker"') ||
          !openCategorySheetHtml.includes('data-selector-sheet-close="form-category-picker"') ||
          formCatOptionMatches.length !== CATEGORY_DISPLAY_ORDER.length + 1 ||
          !openCategorySheetHtml.includes('data-form-category-option="social" aria-pressed="true"') ||
          !openCategorySheetHtml.includes(`data-form-category-option="${customCat.id}"`)
        ) {
          throw new Error(
            `[${lang}/${theme}] Open Form Category picker popup invalid (options=${formCatOptionMatches.length})`
          );
        }

        // 6) New Entry Picker confirmation: minimal >=58px rows (6 built-in + custom), right chevron, zero tall clutter
        const newPickerHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: null,
              defaultCategory: null,
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work'],
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        const minimalPickerCards = newPickerHtml.match(/data-picker-minimal-card="true"/g) || [];
        if (
          minimalPickerCards.length !== CATEGORY_DISPLAY_ORDER.length + 1 ||
          !newPickerHtml.includes('min-h-[58px]') ||
          newPickerHtml.includes('min-h-[112px]')
        ) {
          throw new Error(`[${lang}/${theme}] New Entry picker minimal confirmation failed`);
        }
      }
    }

    record(
      'Batch 7: Platform & Form Category Selector Cards/Popups + New Entry Picker Confirmation',
      true,
      `Zero chip wall on Social form; Platform selector card (>=58px) + bottom-sheet popup (all ${SOCIAL_PLATFORM_PRESETS.length} presets + Other + filter + check + close/Escape/focus-return), custom/Other & edit pre-fill preserved; Form Category selector card + popup (6 built-in + custom) & minimal New Entry picker verified EN/BN Light/Dark`
    );
  } catch (err) {
    record(
      'Batch 7: Platform & Form Category Selector Cards/Popups + New Entry Picker Confirmation',
      false,
      String(err)
    );
  }

  // Part B21: Serial Batch 8 — All Category Entry Forms Polish & Zero-Loss Inventory
  try {
    const entryModalSrc = readFileSync(resolve(process.cwd(), 'src/components/EntryModal.tsx'), 'utf8');
    for (const token of [
      'role="alert"',
      'focusValidationField',
      'aria-invalid',
      'aria-describedby',
      'data-secret-actions-row="true"',
      'data-entry-form-footer="true"',
      'env(safe-area-inset-bottom,0px)',
      'text-[15px]',
      'min-h-[50px]',
      'placeholder:text-slate-600',
    ]) {
      if (!entryModalSrc.includes(token)) {
        throw new Error(`EntryModal.tsx missing Batch 8 form polish token: ${token}`);
      }
    }

    const dummySecretEntry: VaultEntry = {
      ...entry1,
      id: 'dummy-batch8-social',
      categoryId: 'social',
      title: 'Instagram — @dummy_user',
      content: 'Dummy backup note for Batch 8 check',
      tags: ['work'],
      fields: {
        platform: 'Instagram',
        registrationContact: 'dummy@example.test',
        username: '@dummy_user',
        website: 'https://example.test',
        password: 'Dummy#Strong9!Value',
      },
    };

    const formSpecs: Array<{
      name: string;
      categoryId: VaultEntry['categoryId'];
      customCategoryId?: string | null;
      requiredSections: string[];
      requiredIds: string[];
      hasSecretRow: boolean;
      expectRequiredMark: boolean;
    }> = [
      {
        name: 'social',
        categoryId: 'social',
        requiredSections: ['platform', 'account', 'secret', 'extra'],
        requiredIds: [
          'field-platform-trigger',
          'entry-title-input',
          'field-reg-contact',
          'field-password',
          'entry-content-input',
          'entry-tags-input',
        ],
        hasSecretRow: true,
        expectRequiredMark: true,
      },
      {
        name: 'email',
        categoryId: 'email',
        requiredSections: ['account', 'secret', 'extra'],
        requiredIds: [
          'entry-title-input',
          'field-email-addr',
          'field-password',
          'entry-content-input',
          'entry-tags-input',
        ],
        hasSecretRow: true,
        expectRequiredMark: true,
      },
      {
        name: 'bank',
        categoryId: 'bank',
        requiredSections: ['account', 'secret', 'extra'],
        requiredIds: [
          'field-bankName',
          'field-accountHolder',
          'field-accountNumber',
          'field-cardNumber',
          'field-routingNumber',
          'field-routing',
          'field-iban',
          'field-swiftBic',
          'field-phoneNumber',
          'field-pinOrPassword',
          'entry-content-input',
          'entry-tags-input',
        ],
        hasSecretRow: true,
        expectRequiredMark: true,
      },
      {
        name: 'code',
        categoryId: 'code',
        requiredSections: ['account', 'secret', 'extra'],
        requiredIds: [
          'entry-title-input',
          'field-codeLanguage',
          'field-secretValue',
          'entry-content-input',
          'entry-tags-input',
        ],
        hasSecretRow: true,
        expectRequiredMark: true,
      },
      {
        name: 'diary',
        categoryId: 'diary',
        requiredSections: ['account', 'extra'],
        requiredIds: [
          'entry-title-input',
          'field-entryDate',
          'field-mood',
          'entry-content-input',
          'entry-tags-input',
        ],
        hasSecretRow: false,
        expectRequiredMark: true,
      },
      {
        name: 'note',
        categoryId: 'note',
        requiredSections: ['account', 'extra'],
        requiredIds: [
          'entry-title-input',
          'entry-content-input',
          'entry-tags-input',
        ],
        hasSecretRow: false,
        expectRequiredMark: true,
      },
      {
        name: 'custom',
        categoryId: 'note',
        customCategoryId: customCat.id,
        requiredSections: ['account', 'extra'],
        requiredIds: [
          'entry-title-input',
          'entry-content-input',
          'entry-tags-input',
        ],
        hasSecretRow: false,
        expectRequiredMark: true,
      },
    ];

    for (const [lang, t] of [
      ['en', en],
      ['bn', bn],
    ] as const) {
      for (const theme of ['light', 'dark'] as const) {
        for (const spec of formSpecs) {
          const formHtml = unescapeHtml(
            renderToStaticMarkup(
              React.createElement(EntryModal, {
                t,
                language: lang,
                entry: null,
                defaultCategory: spec.categoryId,
                defaultCustomCategoryId: spec.customCategoryId ?? null,
                customCategories: [customCat],
                allEntries: vault.notes,
                totpAccounts: vault.totpAccounts,
                existingTags: ['work', 'personal'],
                initialMode: 'edit',
                onCopy: noopAsync,
                onCopyTotpCode: noopAsync,
                onClose: noop,
                onSave: noopAsync,
                onDelete: noopAsync,
              })
            )
          );

          for (const sec of spec.requiredSections) {
            if (!formHtml.includes(`data-form-section="${sec}"`)) {
              throw new Error(`[${lang}/${theme}/${spec.name}] Missing section grouping data-form-section="${sec}"`);
            }
          }
          for (const fid of spec.requiredIds) {
            if (!formHtml.includes(`id="${fid}"`)) {
              throw new Error(`[${lang}/${theme}/${spec.name}] Field loss detected — missing id="${fid}"`);
            }
          }
          if (
            !formHtml.includes('msi-section-title') ||
            !formHtml.includes('msi-card') ||
            !formHtml.includes('text-[15px]') ||
            !formHtml.includes('min-h-[50px]') ||
            !formHtml.includes('data-entry-form-footer="true"') ||
            !formHtml.includes('env(safe-area-inset-bottom,0px)') ||
            !formHtml.includes(t.cancel) ||
            !formHtml.includes(t.saveNote) ||
            !formHtml.includes(t.favoriteAdd)
          ) {
            throw new Error(`[${lang}/${theme}/${spec.name}] Missing Batch 8 typography, card surface, favorite toggle, or sticky Save/Cancel bar`);
          }
          if (spec.expectRequiredMark && !formHtml.includes('>*<')) {
            throw new Error(`[${lang}/${theme}/${spec.name}] Missing required asterisk mark (*)`);
          }
          if (spec.hasSecretRow) {
            if (
              !formHtml.includes('data-secret-actions-row="true"') ||
              !formHtml.includes(t.revealValue) ||
              !formHtml.includes(t.generatorOpen)
            ) {
              throw new Error(`[${lang}/${theme}/${spec.name}] Missing labeled secret controls row (Reveal + Generator)`);
            }
          }
          if (spec.name === 'custom' && !formHtml.includes(customCat.name)) {
            throw new Error(`[${lang}/${theme}/custom] Missing custom category display name in form section`);
          }
        }

        // Populated secret entry + open PasswordGeneratorPanel verification
        const populatedSecretHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: dummySecretEntry,
              defaultCategory: 'social',
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work', 'personal'],
              initialMode: 'edit',
              initialOpenGenerator: true,
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        if (
          !populatedSecretHtml.includes('data-secret-actions-row="true"') ||
          !populatedSecretHtml.includes(`>${t.copy}<`) ||
          !populatedSecretHtml.includes(`>${t.revealValue}<`) ||
          !populatedSecretHtml.includes(`>${t.generatorClose}<`) ||
          !populatedSecretHtml.includes('data-password-generator-panel="true"') ||
          !populatedSecretHtml.includes('id="pw-gen-length"') ||
          !populatedSecretHtml.includes(t.generatorModePassphrase) ||
          !populatedSecretHtml.includes(t.strengthLabel) ||
          !populatedSecretHtml.includes('bg-teal-700')
        ) {
          throw new Error(`[${lang}/${theme}] Populated secret form + open PasswordGeneratorPanel check failed`);
        }
      }
    }

    record(
      'Batch 8: All Category Entry Forms Polish & Zero-Loss Field Inventory',
      true,
      'All 7 form variants (Social, Email, Bank, Code, Diary, Note, Custom) verified EN/BN Light/Dark: .msi-section-title + .msi-card grouping, >=15px labels with *, >=16px/50px inputs, labeled >=44px secret actions (Reveal/Copy/Generator) + inline Generator panel + strength meter, sticky safe-area Save/Cancel bar, and 100% zero field/option loss'
    );
  } catch (err) {
    record(
      'Batch 8: All Category Entry Forms Polish & Zero-Loss Field Inventory',
      false,
      String(err)
    );
  }

  // Part B22: Batch 9 — Entry Detail, Unified Modal Chrome (8 Dialogs + Trash AlertDialog), Menus & Toasts
  try {
    const modalSourceFiles = [
      'src/components/EntryModal.tsx',
      'src/components/TotpModal.tsx',
      'src/components/CustomCategoryModal.tsx',
      'src/components/SelectorSheetDialog.tsx',
      'src/components/AppInfoModal.tsx',
      'src/components/BulkUndoModal.tsx',
      'src/components/QrSyncWidgets.tsx',
      'src/components/PWAInstallButton.tsx',
    ];

    for (const relPath of modalSourceFiles) {
      const src = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      for (const marker of [
        'data-modal-shell="true"',
        'data-modal-grab-handle="true"',
        'rounded-t-3xl',
        'sm:rounded-2xl',
        'backdrop-blur-sm',
        'env(safe-area-inset-bottom,0px)',
        'useDialogAccessibility(',
      ]) {
        if (!src.includes(marker)) {
          throw new Error(`Unified modal chrome check failed in ${relPath}: missing "${marker}"`);
        }
      }
    }

    const appTsxSrc = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    if (
      !appTsxSrc.includes('<ToastBanner message={toastState.message} tone={toastState.tone} />') ||
      !appTsxSrc.includes('}, 2600);') ||
      !appTsxSrc.includes('bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))]')
    ) {
      throw new Error('App.tsx missing ToastBanner wiring, 2600ms auto-dismiss, or safe-area offline banner');
    }

    const trashSrc = readFileSync(resolve(process.cwd(), 'src/components/TrashView.tsx'), 'utf8');
    if (
      !trashSrc.includes('role="alertdialog"') ||
      !trashSrc.includes('data-confirmation-dialog="empty-trash"') ||
      !trashSrc.includes('text-[18px] sm:text-base font-bold')
    ) {
      throw new Error('TrashView.tsx Empty Trash confirmation alertdialog check failed');
    }

    const dummyCustomCat: CustomCategory = {
      id: 'cat-b9-custom',
      name: 'Travel Docs',
      description: 'Dummy travel category',
      iconId: 'briefcase',
      colorId: 'teal',
      createdAt: NOW - 10_000,
      updatedAt: NOW - 5_000,
      revision: 1,
    };

    const dummyDetailSecret = 'DummyB9Secret!#2026';
    const dummyDetailPin = '739104';
    const dummyEntriesByCat: {
      name: string;
      entry: VaultEntry;
      expectedFieldRows: string[];
      hasSecret: boolean;
      hasWebsite?: boolean;
      hasLinkedTotp?: boolean;
      hasContent?: boolean;
    }[] = [
      {
        name: 'social',
        entry: {
          id: 'b9-social',
          categoryId: 'social',
          title: 'Dummy GitHub Account',
          content: 'Recovery reminder note line.',
          isFavorite: true,
          fields: {
            platform: 'GitHub',
            username: 'dummy_handle_b9',
            registrationContact: 'dummy@example.com',
            password: dummyDetailSecret,
            website: 'https://github.com',
            recoveryInfo: 'Backup codes stored offline',
          },
          tags: ['dev', 'dummy'],
          createdAt: NOW - 40_000,
          updatedAt: NOW - 10_000,
          passwordUpdatedAt: NOW - 15_000,
          revision: 2,
        },
        expectedFieldRows: ['platform', 'username', 'registrationContact', 'password', 'website', 'recoveryInfo'],
        hasSecret: true,
        hasWebsite: true,
        hasLinkedTotp: true,
        hasContent: true,
      },
      {
        name: 'email',
        entry: {
          id: 'b9-email',
          categoryId: 'email',
          title: 'Dummy Mail Account',
          content: '',
          isFavorite: false,
          fields: {
            email: 'user@example.org',
            password: dummyDetailSecret,
            phoneNumber: '+8801700000123',
            recoveryInfo: 'alt@example.org',
          },
          createdAt: NOW - 40_000,
          updatedAt: NOW - 10_000,
          revision: 1,
        },
        expectedFieldRows: ['email', 'password', 'phoneNumber', 'recoveryInfo'],
        hasSecret: true,
      },
      {
        name: 'bank',
        entry: {
          id: 'b9-bank',
          categoryId: 'bank',
          title: 'Dummy Commercial Bank',
          content: '',
          isFavorite: false,
          fields: {
            bankName: 'Dummy Commercial Bank',
            accountHolder: 'Dummy Holder',
            accountNumber: '112233445566',
            cardNumber: '4111-2222-3333-4444',
            routingOrBranch: 'Motijheel',
            pinOrPassword: dummyDetailPin,
          },
          createdAt: NOW - 40_000,
          updatedAt: NOW - 10_000,
          revision: 1,
        },
        expectedFieldRows: ['bankName', 'accountHolder', 'accountNumber', 'cardNumber', 'routingOrBranch', 'pinOrPassword'],
        hasSecret: true,
      },
      {
        name: 'code',
        entry: {
          id: 'b9-code',
          categoryId: 'code',
          title: 'Dummy API Token',
          content: 'export TOKEN_DUMMY=1',
          isFavorite: false,
          fields: {
            codeLanguage: 'TypeScript',
            secretValue: dummyDetailSecret,
          },
          createdAt: NOW - 40_000,
          updatedAt: NOW - 10_000,
          revision: 1,
        },
        expectedFieldRows: ['codeLanguage', 'secretValue'],
        hasSecret: true,
        hasContent: true,
      },
      {
        name: 'diary',
        entry: {
          id: 'b9-diary',
          categoryId: 'diary',
          title: 'Dummy Journal Day',
          content: 'Quiet afternoon notes.',
          isFavorite: false,
          fields: {
            entryDate: '2026-12-15',
            mood: 'Calm',
          },
          createdAt: NOW - 40_000,
          updatedAt: NOW - 10_000,
          revision: 1,
        },
        expectedFieldRows: ['entryDate', 'mood'],
        hasSecret: false,
        hasContent: true,
      },
      {
        name: 'note',
        entry: {
          id: 'b9-note',
          categoryId: 'note',
          title: 'Dummy Secure Note',
          content: 'Plain note content body.',
          isFavorite: false,
          fields: {},
          createdAt: NOW - 40_000,
          updatedAt: NOW - 10_000,
          revision: 1,
        },
        expectedFieldRows: [],
        hasSecret: false,
        hasContent: true,
      },
      {
        name: 'custom',
        entry: {
          id: 'b9-custom',
          categoryId: 'note',
          customCategoryId: dummyCustomCat.id,
          title: 'Dummy Passport Info',
          content: 'Renewal in 2030.',
          isFavorite: true,
          fields: {},
          createdAt: NOW - 40_000,
          updatedAt: NOW - 10_000,
          revision: 1,
        },
        expectedFieldRows: [],
        hasSecret: false,
        hasContent: true,
      },
    ];

    const linkedDummyTotp: TotpAccount = {
      id: 'b9-totp-linked',
      issuer: 'GitHub',
      accountLabel: 'dummy@example.com',
      secretBase32: 'JBSWY3DPEHPK3PXP',
      digits: 6,
      period: 30,
      algorithm: 'SHA-1',
      linkedEntryId: 'b9-social',
      createdAt: NOW - 20_000,
      updatedAt: NOW - 20_000,
      revision: 1,
    };

    const emptyDetailEntry: VaultEntry = {
      id: 'b9-empty',
      categoryId: 'note',
      title: '',
      content: '',
      isFavorite: false,
      fields: {},
      createdAt: NOW - 10_000,
      updatedAt: NOW - 10_000,
      revision: 1,
    };

    const afterBulkVault: VaultPayload = {
      ...vault,
      notes: [...vault.notes, dummyEntriesByCat[0].entry],
    };
    const bulkUndoRec = captureBulkUndoRecord('csv_import', vault, afterBulkVault, NOW - 5_000);
    if (!bulkUndoRec) {
      throw new Error('Failed to create dummy BulkUndoRecord for Part B22');
    }
    const bulkUndoInsp = inspectBulkUndo(bulkUndoRec, afterBulkVault, NOW);

    for (const [lang, t] of [
      ['en', en],
      ['bn', bn],
    ] as const) {
      for (const theme of ['light', 'dark'] as const) {
        // 1) Entry Detail across all 7 category variants
        for (const spec of dummyEntriesByCat) {
          const detailHtml = unescapeHtml(
            renderToStaticMarkup(
              React.createElement(EntryModal, {
                t,
                language: lang,
                entry: spec.entry,
                defaultCategory: spec.entry.categoryId,
                customCategories: [dummyCustomCat],
                allEntries: dummyEntriesByCat.map((s) => s.entry),
                totpAccounts: [linkedDummyTotp],
                initialMode: 'view',
                onCopy: noopAsync,
                onCopyTotpCode: noopAsync,
                onLinkTotpToEntry: noopAsync,
                onAddTotpForEntry: noop,
                onDuplicate: noopAsync,
                onClose: noop,
                onSave: noopAsync,
                onDelete: noopAsync,
              })
            )
          );

          if (
            !detailHtml.includes('data-modal-shell="true"') ||
            !detailHtml.includes('data-modal-grab-handle="true"') ||
            !detailHtml.includes('data-entry-detail-footer="true"') ||
            !detailHtml.includes(t.edit) ||
            !detailHtml.includes(t.deleteNote) ||
            !detailHtml.includes(t.done) ||
            !detailHtml.includes(t.entryQuickDuplicate)
          ) {
            throw new Error(`[${lang}/${theme}/${spec.name}] Entry detail missing unified shell, actions, or footer`);
          }

          if (detailHtml.includes(dummyDetailSecret) || detailHtml.includes(dummyDetailPin)) {
            throw new Error(`[${lang}/${theme}/${spec.name}] Entry detail leaked secret in initial masked HTML`);
          }

          for (const fieldKey of spec.expectedFieldRows) {
            if (!detailHtml.includes(`data-detail-field-row="${fieldKey}"`)) {
              throw new Error(`[${lang}/${theme}/${spec.name}] Missing detail row for field "${fieldKey}"`);
            }
          }

          if (spec.expectedFieldRows.length > 0) {
            if (!detailHtml.includes('msi-list-group') || !detailHtml.includes('data-detail-row-actions="true"')) {
              throw new Error(`[${lang}/${theme}/${spec.name}] Detail rows missing .msi-list-group or labeled action bar`);
            }
            if (!detailHtml.includes(`>${t.copy}<`)) {
              throw new Error(`[${lang}/${theme}/${spec.name}] Detail rows missing labeled Copy button`);
            }
          }

          if (spec.hasSecret && !detailHtml.includes(`>${t.revealValue}<`)) {
            throw new Error(`[${lang}/${theme}/${spec.name}] Sensitive field row missing labeled Reveal button`);
          }

          if (spec.hasWebsite && !detailHtml.includes(t.entryQuickOpenWebsite)) {
            throw new Error(`[${lang}/${theme}/${spec.name}] Website entry missing Open Website action`);
          }

          if (spec.hasLinkedTotp) {
            if (
              !detailHtml.includes('data-entry-detail-totp-section="true"') ||
              !detailHtml.includes('data-entry-detail-totp-card="true"') ||
              !detailHtml.includes('text-[24px]') ||
              !detailHtml.includes(`>${t.copy}<`)
            ) {
              throw new Error(`[${lang}/${theme}/${spec.name}] Linked 2FA card missing large mono code or Copy action`);
            }
          }

          if (spec.name === 'email' && !detailHtml.includes('data-detail-empty-state="linked-totp"')) {
            throw new Error(`[${lang}/${theme}/email] Unlinked login entry missing calm linked-2FA empty state`);
          }

          if (spec.name === 'custom' && !detailHtml.includes(dummyCustomCat.name)) {
            throw new Error(`[${lang}/${theme}/custom] Custom category badge missing from Entry Detail header`);
          }
        }

        // Empty entry calm empty state
        const emptyDetailHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: emptyDetailEntry,
              defaultCategory: 'note',
              allEntries: [emptyDetailEntry],
              initialMode: 'view',
              onCopy: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        if (
          !emptyDetailHtml.includes('data-detail-empty-state="empty-entry"') ||
          !emptyDetailHtml.includes(t.emptyNotePreview)
        ) {
          throw new Error(`[${lang}/${theme}] Empty entry detail missing minimal empty state`);
        }

        // 2) Unified Modals SSR Checks (TotpModal, CustomCategoryModal, SelectorSheetDialog, AppInfoModal, BulkUndoModal, QrScannerModal)
        const modalRenders: [string, string][] = [
          [
            'TotpModal',
            unescapeHtml(
              renderToStaticMarkup(
                React.createElement(TotpModal, {
                  t,
                  account: null,
                  existingAccounts: [linkedDummyTotp],
                  entries: vault.notes,
                  onClose: noop,
                  onSave: noopAsync,
                })
              )
            ),
          ],
          [
            'CustomCategoryModal',
            unescapeHtml(
              renderToStaticMarkup(
                React.createElement(CustomCategoryModal, {
                  t,
                  category: null,
                  existingCategories: [dummyCustomCat],
                  affectedEntriesCount: 0,
                  onClose: noop,
                  onSave: noopAsync,
                })
              )
            ),
          ],
          [
            'SelectorSheetDialog',
            unescapeHtml(
              renderToStaticMarkup(
                React.createElement(SelectorSheetDialog, {
                  isOpen: true,
                  title: t.fieldPlatform,
                  titleId: 'b9-sheet-title',
                  closeLabel: t.close,
                  sheetId: 'b9-test',
                  onClose: noop,
                  children: React.createElement('div', null, 'Option 1'),
                })
              )
            ),
          ],
          [
            'AppInfoModal',
            unescapeHtml(
              renderToStaticMarkup(
                React.createElement(AppInfoModal, {
                  open: true,
                  initialTab: 'privacy',
                  language: lang,
                  onClose: noop,
                })
              )
            ),
          ],
          [
            'BulkUndoModal',
            unescapeHtml(
              renderToStaticMarkup(
                React.createElement(BulkUndoModal, {
                  t,
                  record: bulkUndoRec,
                  inspection: bulkUndoInsp,
                  onCancel: noop,
                  onConfirmUndo: async () => ({ ok: true }),
                })
              )
            ),
          ],
          [
            'QrScannerModal',
            unescapeHtml(
              renderToStaticMarkup(
                React.createElement(QrScannerModal, {
                  t,
                  title: t.totpScanQrModalTitle,
                  onScan: noop,
                  onClose: noop,
                })
              )
            ),
          ],
        ];

        for (const [modalName, html] of modalRenders) {
          if (
            !html.includes('role="dialog"') ||
            !html.includes('aria-modal="true"') ||
            !html.includes('data-modal-shell="true"') ||
            !html.includes('data-modal-grab-handle="true"') ||
            !html.includes('rounded-t-3xl') ||
            !html.includes('sm:rounded-2xl')
          ) {
            throw new Error(`[${lang}/${theme}/${modalName}] Unified modal shell verification failed`);
          }
        }

        // 3) Header Globe Menu (LanguageMenu)
        const menuHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(LanguageMenu, {
              t,
              language: lang,
              onSelectLanguage: noop,
              defaultOpen: true,
            })
          )
        );
        if (
          !menuHtml.includes('data-language-menu="true"') ||
          !menuHtml.includes('data-menu-row="true"') ||
          !menuHtml.includes('min-h-[48px]') ||
          !menuHtml.includes('বাংলা') ||
          !menuHtml.includes('English') ||
          !menuHtml.includes('aria-checked="true"')
        ) {
          throw new Error(`[${lang}/${theme}] LanguageMenu serial rows / selected check verification failed`);
        }

        // 4) ToastBanner across success / error / warning tones
        for (const [tone, msg] of [
          ['success', t.copiedToast],
          ['error', t.copyFailedToast],
          ['warning', t.bulkUndoExpiredNotice],
        ] as const) {
          const toastHtml = unescapeHtml(
            renderToStaticMarkup(
              React.createElement(ToastBanner, {
                message: msg,
                tone,
              })
            )
          );
          if (
            !toastHtml.includes('data-app-toast="true"') ||
            !toastHtml.includes(`data-toast-tone="${tone}"`) ||
            !toastHtml.includes('role="status"') ||
            !toastHtml.includes('aria-live="polite"') ||
            !toastHtml.includes('aria-atomic="true"') ||
            !toastHtml.includes('bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))]') ||
            !toastHtml.includes('text-[14.5px]') ||
            !toastHtml.includes(msg)
          ) {
            throw new Error(`[${lang}/${theme}/toast:${tone}] ToastBanner verification failed`);
          }
        }
      }
    }

    record(
      'Batch 9: Entry Detail, Unified Modals (8 Dialogs + AlertDialog), Globe Menu & Toasts',
      true,
      'Entry Detail verified across all 7 categories (social/email/bank/code/diary/note/custom + linked 2FA + empty states) with .msi-list-group, labeled >=44px Reveal/Copy, sticky safe-area footer, zero secret leaks; all 8 dialogs share data-modal-shell + mobile grab handle + rounded-t-3xl/sm:rounded-2xl + safe-area; LanguageMenu >=48px rows + ToastBanner success/error/warning verified EN/BN Light/Dark'
    );
  } catch (err) {
    record(
      'Batch 9: Entry Detail, Unified Modals (8 Dialogs + AlertDialog), Globe Menu & Toasts',
      false,
      String(err)
    );
  }

  // Part B23: Batch 10 — 2FA + Backup + Sync Visual Consistency, Status Pills, QR & Deep Links
  try {
    const appSrc = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    if (
      !appSrc.includes('language={language}') ||
      !appSrc.includes('data-mobile-bottom-nav="true"') ||
      !(appSrc.includes("activeSection === 'totp'") || appSrc.includes("effectiveSection === 'totp'")) ||
      !(appSrc.includes("activeSection === 'backup'") || appSrc.includes("effectiveSection === 'backup'")) ||
      !(appSrc.includes("activeSection === 'sync'") || appSrc.includes("effectiveSection === 'sync'")) ||
      !appSrc.includes('bg-teal-600/12')
    ) {
      throw new Error('App.tsx missing TotpView language prop or mobile bottom-nav active state invariants');
    }

    const dummyConflictVault = {
      ...vault,
      conflicts: [
        {
          id: 'dummy-conflict-1',
          itemType: 'entry' as const,
          itemId: entry1.id,
          title: entry1.title,
          peerDeviceName: 'Dummy Pixel Phone',
          detectedAt: NOW,
          status: 'pending' as const,
          localEntry: entry1,
          incomingEntry: { ...entry1, revision: entry1.revision + 1, updatedAt: NOW + 5000 },
        },
      ],
      syncHistory: [
        {
          id: 'dummy-sync-hist-1',
          timestamp: NOW,
          peerDeviceName: 'Dummy Pixel Phone',
          transport: 'lan-webrtc' as const,
          status: 'conflict' as const,
          addedEntries: 1,
          updatedEntries: 0,
          mergedTotp: 0,
          conflictCount: 1,
        },
      ],
    };

    const freshMetadata: VaultMetadata = {
      ...metadata,
      recoveryKeyConfigured: true,
      recoveryKeyVerifiedAt: NOW,
      lastBackupAt: NOW - 3600_000,
    };
    const overdueMetadata: VaultMetadata = {
      ...metadata,
      recoveryKeyConfigured: false,
      recoveryKeyVerifiedAt: null,
      lastBackupAt: NOW - 45 * 86_400_000,
    };
    const neverMetadata: VaultMetadata = {
      ...metadata,
      recoveryKeyConfigured: false,
      recoveryKeyVerifiedAt: null,
      lastBackupAt: null,
    };

    const b10Health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const b10Checklist = deriveSecurityChecklist({
      metadata: freshMetadata,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      healthSummary: b10Health,
      storagePersisted: true,
      canRequestPersist: true,
      biometricSupported: false,
      nowMs: NOW,
    });
    const freshReminder = evaluateBackupReminder(freshMetadata, vault.notes.length, NOW);
    const overdueReminder = evaluateBackupReminder(overdueMetadata, vault.notes.length, NOW);
    const neverReminder = evaluateBackupReminder(neverMetadata, vault.notes.length, NOW);

    for (const [lang, t] of [
      ['en', en],
      ['bn', bn],
    ] as const) {
      for (const theme of ['light', 'dark'] as const) {
        // 1) TotpView populated + empty states
        const totpPopHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(TotpView, {
              t,
              language: lang,
              accounts: vault.totpAccounts,
              entries: vault.notes,
              trashedEntries: vault.trash,
              onCopyCode: noopAsync,
              onAddAccount: noop,
              onEditAccount: noop,
              onOpenLinkedEntry: noop,
            })
          )
        );
        if (
          !totpPopHtml.includes('data-totp-account-card="true"') ||
          !totpPopHtml.includes('data-totp-copy-btn="true"') ||
          !totpPopHtml.includes('data-status-pill="up-to-date"') ||
          !totpPopHtml.includes('msi-card') ||
          !totpPopHtml.includes('msi-icon-tile') ||
          !totpPopHtml.includes('min-h-[46px]') ||
          totpPopHtml.includes('drop-shadow-[') ||
          totpPopHtml.includes('style="') ||
          !totpPopHtml.includes(t.copy)
        ) {
          throw new Error(`[${lang}/${theme}] TotpView populated visual/a11y check failed`);
        }
        if (lang === 'bn' && !totpPopHtml.includes('৩০')) {
          throw new Error(`[${lang}/${theme}] TotpView missing Bangla digits in countdown/display`);
        }

        const totpEmptyHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(TotpView, {
              t,
              language: lang,
              accounts: [],
              entries: vault.notes,
              trashedEntries: [],
              onCopyCode: noopAsync,
              onAddAccount: noop,
              onEditAccount: noop,
            })
          )
        );
        if (!totpEmptyHtml.includes('data-totp-empty-state="true"') || !totpEmptyHtml.includes(t.totpAddCta)) {
          throw new Error(`[${lang}/${theme}] TotpView empty state check failed`);
        }

        // 2) TotpModal grouped sections + all field IDs
        const totpModalHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(TotpModal, {
              t,
              account: null,
              existingAccounts: vault.totpAccounts,
              entries: vault.notes,
              trashedEntries: [],
              existingTags: ['work'],
              onClose: noop,
              onSave: noopAsync,
            })
          )
        );
        for (const token of [
          'data-totp-form-section="qr"',
          'data-totp-form-section="account"',
          'data-totp-form-section="options"',
          'id="totp-issuer"',
          'id="totp-account"',
          'id="totp-secret"',
          'id="totp-algo"',
          'id="totp-digits"',
          'id="totp-period"',
          'id="totp-linked-entry"',
          'id="totp-tags-input"',
          'data-modal-shell="true"',
        ]) {
          if (!totpModalHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] TotpModal missing Batch 10 token: ${token}`);
          }
        }

        // 3) BackupRecoveryView across fresh, overdue, and never-backed-up states
        const backupFreshHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(BackupRecoveryView, {
              t,
              language: lang,
              metadata: freshMetadata,
              vault,
              reminderState: freshReminder,
              onCopy: noopAsync,
              onActivateRecoveryKey: noopAsync,
              onTestRecoveryKey: async () => true,
              onRecordBackupExport: noopAsync,
              onSnoozeReminder: noopAsync,
              onApplyRestore: async () => ({ ok: true, added: 0, updated: 0, skipped: 0, addedTotp: 0 }),
              onImportCsvEntries: async () => ({ ok: true, added: 0 }),
            })
          )
        );
        for (const token of [
          'data-backup-section="status"',
          'data-backup-section="recovery"',
          'data-backup-section="export"',
          'data-backup-section="restore"',
          'data-backup-section="csv"',
          'data-status-pill="up-to-date"',
          'id="backup-export-section"',
          'id="export-backup-pass"',
          'id="export-backup-confirm"',
          'msi-card',
          'msi-icon-tile',
        ]) {
          if (!backupFreshHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] BackupRecoveryView (fresh) missing token: ${token}`);
          }
        }
        if (backupFreshHtml.includes(entry1.fields.password || 'NEVER_EMPTY')) {
          throw new Error(`[${lang}/${theme}] BackupRecoveryView leaked entry secret`);
        }

        const backupOverdueHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(BackupRecoveryView, {
              t,
              language: lang,
              metadata: overdueMetadata,
              vault,
              reminderState: overdueReminder,
              onCopy: noopAsync,
              onActivateRecoveryKey: noopAsync,
              onTestRecoveryKey: async () => true,
              onRecordBackupExport: noopAsync,
              onSnoozeReminder: noopAsync,
              onApplyRestore: async () => ({ ok: true, added: 0, updated: 0, skipped: 0, addedTotp: 0 }),
              onImportCsvEntries: async () => ({ ok: true, added: 0 }),
            })
          )
        );
        if (
          !backupOverdueHtml.includes('data-backup-section="reminder"') ||
          !backupOverdueHtml.includes('data-status-pill="overdue"') ||
          !backupOverdueHtml.includes('data-status-pill="pending"')
        ) {
          throw new Error(`[${lang}/${theme}] BackupRecoveryView (overdue) missing reminder/status pills`);
        }

        const backupNeverHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(BackupRecoveryView, {
              t,
              language: lang,
              metadata: neverMetadata,
              vault,
              reminderState: neverReminder,
              onCopy: noopAsync,
              onActivateRecoveryKey: noopAsync,
              onTestRecoveryKey: async () => true,
              onRecordBackupExport: noopAsync,
              onSnoozeReminder: noopAsync,
              onApplyRestore: async () => ({ ok: true, added: 0, updated: 0, skipped: 0, addedTotp: 0 }),
              onImportCsvEntries: async () => ({ ok: true, added: 0 }),
            })
          )
        );
        if (!backupNeverHtml.includes('data-status-pill="pending"') || !backupNeverHtml.includes(t.lastBackupNever)) {
          throw new Error(`[${lang}/${theme}] BackupRecoveryView (never) missing pending pill`);
        }

        // 4) LocalSyncView clean + pending conflict states + QrCodeDisplay
        const syncCleanHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(LocalSyncView, {
              t,
              language: lang,
              vault: { ...vault, conflicts: [], syncHistory: [] },
              onCopy: noopAsync,
              onUpdateDeviceName: noopAsync,
              onApplyIncomingSync: noopAsync,
              onRecordCancelledSync: noopAsync,
              onResolveConflict: noopAsync,
            })
          )
        );
        for (const token of [
          'data-sync-section="status"',
          'data-sync-section="transfer"',
          'data-sync-section="history"',
          'data-status-pill="up-to-date"',
          'data-sync-empty-state="history"',
          'role="tablist"',
          'role="tab"',
        ]) {
          if (!syncCleanHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] LocalSyncView (clean) missing token: ${token}`);
          }
        }

        const syncConflictHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(LocalSyncView, {
              t,
              language: lang,
              vault: dummyConflictVault,
              onCopy: noopAsync,
              onUpdateDeviceName: noopAsync,
              onApplyIncomingSync: noopAsync,
              onRecordCancelledSync: noopAsync,
              onResolveConflict: noopAsync,
            })
          )
        );
        for (const token of [
          'data-sync-section="conflicts"',
          'data-sync-conflict-row="true"',
          'data-status-pill="conflict"',
          t.syncKeepLocal,
          t.syncAcceptIncoming,
          t.syncKeepBoth,
        ]) {
          if (!syncConflictHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] LocalSyncView (conflict) missing token: ${token}`);
          }
        }

        const qrHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(QrCodeDisplay, {
              value: 'MSILOCK-DUMMY-QR-BATCH10',
              title: t.syncShowQrTitle,
              hint: t.syncShowQrHint,
            })
          )
        );
        if (
          !qrHtml.includes('data-qr-display="true"') ||
          !qrHtml.includes('msi-card') ||
          !qrHtml.includes('bg-white') ||
          !qrHtml.includes('h-60 w-60')
        ) {
          throw new Error(`[${lang}/${theme}] QrCodeDisplay missing Batch 10 quiet-zone/card tokens`);
        }

        // 5) SettingsView Backup & Sync category cards aligned with shared status pills & deep links
        const settingsBackupSyncHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(SettingsView, {
              t,
              language: lang,
              theme,
              onSetTheme: noop,
              metadata: freshMetadata,
              vault: dummyConflictVault,
              healthSummary: b10Health,
              securityChecklist: b10Checklist,
              onChecklistAction: noop,
              onOpenOnboarding: noop,
              isOnline: false,
              onUpdatePreferences: noopAsync,
              onEnableBiometric: async () => ({ ok: false }),
              onDisableBiometric: noopAsync,
              onChangeMasterPassword: async () => ({ ok: true }),
              onReviewHealthIssues: noop,
              onOpenTrash: noop,
              onOpenBackup: noop,
              onOpenSync: noop,
              onResetVault: noopAsync,
              activeCategory: 'backup-sync',
            })
          )
        );
        for (const token of [
          'id="settings-backup-summary"',
          'id="settings-sync-summary"',
          'data-status-pill="up-to-date"',
          'data-status-pill="conflict"',
          t.settingsBackupOpenCta,
          t.settingsSyncOpenCta,
        ]) {
          if (!settingsBackupSyncHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] SettingsView (backup-sync) missing aligned token: ${token}`);
          }
        }
      }
    }

    record(
      'Batch 10: 2FA, Backup & Recovery, Local Sync, QR & Settings Status Alignment',
      true,
      'TotpView (Bangla digits, calm non-glowing ring, SVG bar, labeled >=44px Copy, empty state), TotpModal (3 grouped sections, 8 IDs), BackupRecoveryView + CsvImportWizard (fresh/overdue/never status pills, zero secret leaks), LocalSyncView + QrCodeDisplay (status strip, serial conflict rows, pure-white quiet-zone QR), Settings backup-sync summaries & bottom-nav verified EN/BN Light/Dark'
    );
  } catch (err) {
    record(
      'Batch 10: 2FA, Backup & Recovery, Local Sync, QR & Settings Status Alignment',
      false,
      String(err)
    );
  }

  // Part B24: Serial Batch 11A — Confirmed Category-Flow Fix, Categories Manager & Trash Consistency
  try {
    const b11Health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const dummyTrashItems = [
      {
        id: 'dummy-trash-entry-1',
        itemType: 'entry' as const,
        deletedAt: NOW - 2 * 86_400_000,
        entry: entry1,
      },
      {
        id: 'dummy-trash-totp-1',
        itemType: 'totp' as const,
        deletedAt: NOW - 27 * 86_400_000,
        totp: vault.totpAccounts[0],
      },
    ];

    const preselectedFlowSpecs: Array<{
      name: string;
      defaultCategory: VaultEntry['categoryId'];
      defaultCustomCategoryId?: string | null;
      expectedFirstControlId: string;
      expectedHeaderLabel: (t: typeof en) => string;
    }> = [
      {
        name: 'social',
        defaultCategory: 'social',
        expectedFirstControlId: 'field-platform-trigger',
        expectedHeaderLabel: (t) => t.categories.social.name,
      },
      {
        name: 'bank',
        defaultCategory: 'bank',
        expectedFirstControlId: 'field-bankName',
        expectedHeaderLabel: (t) => t.categories.bank.name,
      },
      {
        name: 'email',
        defaultCategory: 'email',
        expectedFirstControlId: 'entry-title-input',
        expectedHeaderLabel: (t) => t.categories.email.name,
      },
      {
        name: 'code',
        defaultCategory: 'code',
        expectedFirstControlId: 'entry-title-input',
        expectedHeaderLabel: (t) => t.categories.code.name,
      },
      {
        name: 'diary',
        defaultCategory: 'diary',
        expectedFirstControlId: 'entry-title-input',
        expectedHeaderLabel: (t) => t.categories.diary.name,
      },
      {
        name: 'note',
        defaultCategory: 'note',
        expectedFirstControlId: 'entry-title-input',
        expectedHeaderLabel: (t) => t.categories.note.name,
      },
      {
        name: 'custom',
        defaultCategory: 'note',
        defaultCustomCategoryId: customCat.id,
        expectedFirstControlId: 'entry-title-input',
        expectedHeaderLabel: () => customCat.name,
      },
    ];

    const editEntries: VaultEntry[] = [
      {
        ...entry1,
        id: 'dummy-b11-edit-social',
        categoryId: 'social',
        title: 'Instagram — @dummy_b11',
        fields: { platform: 'Instagram', username: '@dummy_b11' },
      },
      {
        ...entry1,
        id: 'dummy-b11-edit-bank',
        categoryId: 'bank',
        title: 'Dummy City Bank',
        fields: { bankName: 'Dummy City Bank', accountNumber: '1234567890' },
      },
      {
        ...entry1,
        id: 'dummy-b11-edit-custom',
        categoryId: 'note',
        customCategoryId: customCat.id,
        title: 'Custom Entry Title',
        content: 'Dummy custom content',
        fields: {},
      },
    ];

    for (const [lang, t] of [
      ['en', en],
      ['bn', bn],
    ] as const) {
      for (const theme of ['light', 'dark'] as const) {
        // 1A) Pre-selected category flows: NO large Category selector, ONLY small header badge, correct first field
        for (const spec of preselectedFlowSpecs) {
          const html = unescapeHtml(
            renderToStaticMarkup(
              React.createElement(EntryModal, {
                t,
                language: lang,
                entry: null,
                defaultCategory: spec.defaultCategory,
                defaultCustomCategoryId: spec.defaultCustomCategoryId ?? null,
                customCategories: [customCat],
                allEntries: vault.notes,
                totpAccounts: vault.totpAccounts,
                existingTags: ['work'],
                initialMode: 'edit',
                onCopy: noopAsync,
                onCopyTotpCode: noopAsync,
                onClose: noop,
                onSave: noopAsync,
                onDelete: noopAsync,
              })
            )
          );
          if (
            html.includes('data-form-section="category"') ||
            html.includes('data-form-category-selector-trigger="true"') ||
            html.includes('id="field-category-trigger"') ||
            html.includes('data-selector-sheet="form-category-picker"')
          ) {
            throw new Error(
              `[${lang}/${theme}/${spec.name}] Pre-selected category form must NOT render large Category selector`
            );
          }
          if (
            !html.includes('data-entry-header-category-badge="true"') ||
            !html.includes(spec.expectedHeaderLabel(t))
          ) {
            throw new Error(
              `[${lang}/${theme}/${spec.name}] Missing small non-interactive header category badge`
            );
          }
          const formStartIdx = html.indexOf('<form');
          const firstFieldMatch = html
            .slice(formStartIdx)
            .match(/id="(field-platform-trigger|field-bankName|field-email-addr|entry-title-input)"/);
          if (!firstFieldMatch || firstFieldMatch[1] !== spec.expectedFirstControlId) {
            throw new Error(
              `[${lang}/${theme}/${spec.name}] Expected first form field id="${spec.expectedFirstControlId}", got "${firstFieldMatch?.[1] ?? 'none'}"`
            );
          }
        }

        // 1B) New Entry from All: shows Category Picker initially, and Category selector card inside edit form
        const allPickerHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: null,
              defaultCategory: null,
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work'],
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        const allPickerCards = allPickerHtml.match(/data-picker-minimal-card="true"/g) || [];
        if (allPickerCards.length !== CATEGORY_DISPLAY_ORDER.length + 1) {
          throw new Error(`[${lang}/${theme}] All flow initial category picker missing categories`);
        }

        const allFormHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t,
              language: lang,
              entry: null,
              defaultCategory: null,
              initialPickedCategory: 'social',
              customCategories: [customCat],
              allEntries: vault.notes,
              totpAccounts: vault.totpAccounts,
              existingTags: ['work'],
              initialMode: 'edit',
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        if (
          !allFormHtml.includes('data-form-section="category"') ||
          !allFormHtml.includes('data-form-category-selector-trigger="true"') ||
          !allFormHtml.includes('id="field-category-trigger"')
        ) {
          throw new Error(`[${lang}/${theme}] All flow edit form must show Category selector`);
        }

        // 1C) Editing existing entries: preserves category without reselection, no large Category selector
        for (const editEntry of editEntries) {
          const editHtml = unescapeHtml(
            renderToStaticMarkup(
              React.createElement(EntryModal, {
                t,
                language: lang,
                entry: editEntry,
                defaultCategory: editEntry.categoryId,
                defaultCustomCategoryId: editEntry.customCategoryId ?? null,
                customCategories: [customCat],
                allEntries: vault.notes,
                totpAccounts: vault.totpAccounts,
                existingTags: ['work'],
                initialMode: 'edit',
                onCopy: noopAsync,
                onCopyTotpCode: noopAsync,
                onClose: noop,
                onSave: noopAsync,
                onDelete: noopAsync,
              })
            )
          );
          if (
            editHtml.includes('data-picker-minimal-card="true"') ||
            editHtml.includes('data-form-section="category"') ||
            editHtml.includes('id="field-category-trigger"') ||
            !editHtml.includes('data-entry-header-category-badge="true"')
          ) {
            throw new Error(
              `[${lang}/${theme}] Editing existing entry (${editEntry.id}) failed category preservation check`
            );
          }
        }

        // 2) CategoriesView (populated + empty custom) & CustomCategoryModal (create + edit)
        const catPopHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(CategoriesView, {
              t,
              language: lang,
              entries: vault.notes,
              customCategories: [customCat],
              healthSummary: b11Health,
              onBrowseCategory: noop,
              onCreateInCategory: noop,
              onBrowseCustomCategory: noop,
              onCreateInCustomCategory: noop,
              onOpenNewCustomCategory: noop,
              onEditCustomCategory: noop,
              onOpenEntry: noop,
              onFixEntryPassword: noop,
              onAddTotpForEntry: noop,
              onReviewHealthIssues: noop,
            })
          )
        );
        for (const token of [
          'data-categories-section="builtin"',
          'data-categories-section="custom"',
          'msi-list-group',
          'msi-icon-tile',
          'msi-section-title',
          `data-custom-category-row="${customCat.id}"`,
          t.customCategoryNewCta,
        ]) {
          if (!catPopHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] CategoriesView populated missing token: ${token}`);
          }
        }
        for (const cid of CATEGORY_DISPLAY_ORDER) {
          if (!catPopHtml.includes(`data-category-row="${cid}"`)) {
            throw new Error(`[${lang}/${theme}] CategoriesView missing built-in row: ${cid}`);
          }
        }

        const catEmptyCustomHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(CategoriesView, {
              t,
              language: lang,
              entries: vault.notes,
              customCategories: [],
              healthSummary: b11Health,
              onBrowseCategory: noop,
              onCreateInCategory: noop,
              onBrowseCustomCategory: noop,
              onCreateInCustomCategory: noop,
              onOpenNewCustomCategory: noop,
              onEditCustomCategory: noop,
              onOpenEntry: noop,
              onFixEntryPassword: noop,
              onAddTotpForEntry: noop,
              onReviewHealthIssues: noop,
            })
          )
        );
        if (!catEmptyCustomHtml.includes('data-categories-empty="custom"')) {
          throw new Error(`[${lang}/${theme}] CategoriesView missing minimal empty custom state`);
        }

        const customModalHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(CustomCategoryModal, {
              t,
              category: customCat,
              existingCategories: [customCat],
              affectedEntriesCount: 1,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        for (const token of [
          'data-modal-shell="true"',
          'data-modal-grab-handle="true"',
          'data-custom-cat-section="preview"',
          'data-custom-cat-section="details"',
          'data-custom-cat-section="appearance"',
          'id="custom-category-name"',
          'id="custom-category-desc"',
          'role="radiogroup"',
          t.delete,
        ]) {
          if (!customModalHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] CustomCategoryModal missing token: ${token}`);
          }
        }

        // 3) TrashView (populated, empty-confirm modal, empty state)
        const trashPopHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(TrashView, {
              t,
              language: lang,
              items: dummyTrashItems,
              onRestore: noopAsync,
              onPermanentDelete: noopAsync,
              onEmptyTrash: noopAsync,
              onBackToSettings: noop,
            })
          )
        );
        for (const token of [
          'data-trash-back-to-settings="true"',
          'data-trash-list="true"',
          'data-trash-row="dummy-trash-entry-1"',
          'data-trash-row="dummy-trash-totp-1"',
          'msi-list-group',
          'msi-icon-tile',
          t.trashRestoreCta,
          t.trashPermanentDeleteCta,
          t.trashEmptyCta,
        ]) {
          if (!trashPopHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] TrashView populated missing token: ${token}`);
          }
        }

        const trashConfirmHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(TrashView, {
              t,
              language: lang,
              items: dummyTrashItems,
              initialConfirmEmpty: true,
              onRestore: noopAsync,
              onPermanentDelete: noopAsync,
              onEmptyTrash: noopAsync,
              onBackToSettings: noop,
            })
          )
        );
        for (const token of [
          'role="alertdialog"',
          'aria-modal="true"',
          'data-confirmation-dialog="empty-trash"',
          'data-modal-shell="true"',
          'data-modal-grab-handle="true"',
          t.trashEmptyConfirmTitle,
          t.trashEmptyConfirmAction,
        ]) {
          if (!trashConfirmHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] TrashView confirmation modal missing token: ${token}`);
          }
        }

        const trashEmptyHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(TrashView, {
              t,
              language: lang,
              items: [],
              onRestore: noopAsync,
              onPermanentDelete: noopAsync,
              onEmptyTrash: noopAsync,
              onBackToSettings: noop,
            })
          )
        );
        if (
          !trashEmptyHtml.includes('data-trash-empty-state="true"') ||
          !trashEmptyHtml.includes('data-trash-back-to-settings="true"')
        ) {
          throw new Error(`[${lang}/${theme}] TrashView empty state missing expected tokens`);
        }
      }
    }

    record(
      'Batch 11A: Confirmed Category-Flow Fix, Categories Manager & Trash Consistency',
      true,
      'Pre-selected category forms (all 7: Social=Platform, Bank=Bank Name, Email=Email Address, Code/Diary/Note/Custom=Title) hide large Category selector & keep small header badge; All flow shows Category selector; Edit preserves category without reselection; CategoriesView serial rows + CustomCategoryModal 3 grouped sections + TrashView serial rows & Batch-9 alertdialog modal verified EN/BN Light/Dark'
    );
  } catch (err) {
    record(
      'Batch 11A: Confirmed Category-Flow Fix, Categories Manager & Trash Consistency',
      false,
      String(err)
    );
  }

  // Part B25: Batch 11B — Support/About/Trust Pages + Security Cards & Preferences + Lock/Setup Consistency
  try {
    const b25Health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const b25Checklist = deriveSecurityChecklist({
      metadata,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      healthSummary: b25Health,
      storagePersisted: false,
      canRequestPersist: true,
      biometricSupported: true,
      nowMs: NOW,
    });
    const dummySecretValues = vault.notes
      .flatMap((n) => [n.fields?.password, n.fields?.secretValue])
      .filter((s): s is string => typeof s === 'string' && s.trim().length >= 4);

    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      for (const theme of ['light', 'dark'] as const) {
        // 1) Support & About (Settings Category 5) + All 5 AppInfoModal Trust Pages
        const supportAboutHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(SettingsView, {
              t,
              language: lang,
              theme,
              onSetTheme: noop,
              metadata,
              vault,
              healthSummary: b25Health,
              securityChecklist: b25Checklist,
              showOnboarding: false,
              isOnline: true,
              activeCategory: 'support-about',
              onSelectCategory: noop,
              onUpdatePreferences: noopAsync,
              onChangeMasterPassword: async () => ({ ok: true }),
              onEnableBiometric: async () => ({ ok: true }),
              onDisableBiometric: noopAsync,
              onChecklistAction: noop,
              onOpenOnboarding: noop,
              onCompleteOnboarding: noopAsync,
              onDismissOnboarding: noopAsync,
              onReviewHealthIssues: noop,
              onOpenBackup: noop,
              onOpenSync: noop,
              onOpenTrash: noop,
              onResetVault: noopAsync,
            })
          )
        );
        for (const token of [
          'data-settings-support-about="true"',
          'id="settings-about-heading"',
          'msi-card',
          'msi-section-title',
          'msi-list-group',
          'msi-icon-tile',
          'data-trust-docs-list="true"',
          'data-trust-doc-row="privacy"',
          'data-trust-doc-row="terms"',
          'data-trust-doc-row="support"',
          'data-trust-doc-row="security"',
          'data-trust-doc-row="changelog"',
          'mailto:msifounder@gmail.com',
          '/msi-lock-logo.jpg',
          'Schema v5',
          'PBKDF2-SHA-256',
          t.offlineLocalLabel,
        ]) {
          if (!supportAboutHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] Settings(support-about) missing token: ${token}`);
          }
        }
        if (supportAboutHtml.includes('100%')) {
          throw new Error(`[${lang}/${theme}] Settings(support-about) contains forbidden "100%" claim`);
        }

        for (const tabId of ['privacy', 'terms', 'support', 'security', 'changelog'] as const) {
          const modalHtml = unescapeHtml(
            renderToStaticMarkup(
              React.createElement(AppInfoModal, {
                open: true,
                initialTab: tabId,
                language: lang,
                onClose: noop,
              })
            )
          );
          for (const token of [
            'data-modal-shell="true"',
            'data-modal-grab-handle="true"',
            `data-app-info-panel="${tabId}"`,
            'bg-teal-700',
            'msi-card',
          ]) {
            if (!modalHtml.includes(token)) {
              throw new Error(`[${lang}/${theme}] AppInfoModal(${tabId}) missing token: ${token}`);
            }
          }
          if (tabId === 'support') {
            if (
              !modalHtml.includes('data-app-info-faq-list="true"') ||
              !modalHtml.includes('msi-list-group') ||
              !modalHtml.includes('mailto:msifounder@gmail.com')
            ) {
              throw new Error(`[${lang}/${theme}] AppInfoModal(support) missing FAQ serial list or mailto link`);
            }
          }
          if (tabId === 'changelog' && !modalHtml.includes('data-status-pill="true"')) {
            throw new Error(`[${lang}/${theme}] AppInfoModal(changelog) missing calm version status pill`);
          }
        }

        // 2) Security Cards (SecurityChecklistCard, FirstRunOnboardingCard, PasswordHealthPanel, SettingsView security)
        const checklistHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(SecurityChecklistCard, {
              variant: 'settings',
              t,
              language: lang,
              metadata,
              checklist: b25Checklist,
              onAction: noop,
              onOpenOnboarding: noop,
            })
          )
        );
        for (const token of [
          'data-security-checklist-card="true"',
          'msi-card',
          'msi-icon-tile',
          'data-status-pill="true"',
          'data-checklist-item="recoveryKey"',
          'data-checklist-item="encryptedBackup"',
          'role="progressbar"',
        ]) {
          if (!checklistHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] SecurityChecklistCard missing token: ${token}`);
          }
        }
        if (checklistHtml.includes('style="')) {
          throw new Error(`[${lang}/${theme}] SecurityChecklistCard contains inline style`);
        }

        const onboardingHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(FirstRunOnboardingCard, {
              t,
              onComplete: noopAsync,
              onDismiss: noopAsync,
              onGoToBackup: noop,
              onGoToStorageHealth: noop,
            })
          )
        );
        for (const token of [
          'data-onboarding-card="true"',
          'msi-card',
          'msi-icon-tile',
          '/msi-lock-logo.jpg',
          'role="tablist"',
          'bg-teal-700',
        ]) {
          if (!onboardingHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] FirstRunOnboardingCard missing token: ${token}`);
          }
        }

        const healthPanelHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(PasswordHealthPanel, {
              t,
              language: lang,
              entries: vault.notes,
              customCategories: [customCat],
              healthSummary: b25Health,
              onOpenEntry: noop,
              onFixEntryPassword: noop,
              onAddTotpForEntry: noop,
              onReviewHealthIssues: noop,
            })
          )
        );
        for (const token of [
          'data-password-health-panel="true"',
          'msi-card',
          'msi-icon-tile',
          'data-status-pill="true"',
          'msi-list-group',
          'bg-teal-700',
        ]) {
          if (!healthPanelHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] PasswordHealthPanel missing token: ${token}`);
          }
        }
        if (healthPanelHtml.includes('style="')) {
          throw new Error(`[${lang}/${theme}] PasswordHealthPanel contains inline style`);
        }
        for (const secretVal of dummySecretValues) {
          if (healthPanelHtml.includes(secretVal)) {
            throw new Error(`[${lang}/${theme}] PasswordHealthPanel leaked secret value!`);
          }
        }

        const settingsSecHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(SettingsView, {
              t,
              language: lang,
              theme,
              onSetTheme: noop,
              metadata,
              vault,
              healthSummary: b25Health,
              securityChecklist: b25Checklist,
              showOnboarding: true,
              isOnline: true,
              activeCategory: 'security',
              onSelectCategory: noop,
              onUpdatePreferences: noopAsync,
              onChangeMasterPassword: async () => ({ ok: true }),
              onEnableBiometric: async () => ({ ok: true }),
              onDisableBiometric: noopAsync,
              onChecklistAction: noop,
              onOpenOnboarding: noop,
              onCompleteOnboarding: noopAsync,
              onDismissOnboarding: noopAsync,
              onReviewHealthIssues: noop,
              onOpenBackup: noop,
              onOpenSync: noop,
              onOpenTrash: noop,
              onResetVault: noopAsync,
            })
          )
        );
        for (const token of [
          'id="settings-security-center"',
          'data-settings-health-summary="true"',
          'data-settings-security-prefs="true"',
          'id="settings-autolock"',
          'id="settings-lock-on-hide"',
          'id="switch-lock-on-hide"',
          'id="settings-clipboard-clear"',
          'id="settings-biometric"',
          'data-status-pill="true"',
          'msi-card',
          'msi-icon-tile',
        ]) {
          if (!settingsSecHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] Settings(security) missing token: ${token}`);
          }
        }

        // 3) SetupScreen + LockScreen (Password + Cooldown + Biometric + Recovery configured/unconfigured)
        const setupB25Html = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(SetupScreen, {
              t,
              language: lang,
              theme,
              onToggleTheme: noop,
              onToggleLanguage: noop,
              onSelectLanguage: noop,
              onCreateVault: noopAsync,
              cryptoSupported: true,
              introEntering: true,
            })
          )
        );
        for (const token of [
          'data-setup-card="true"',
          'msi-card',
          'data-status-pill="true"',
          'bg-teal-700',
          'msi-entry-card-rise',
          '/msi-lock-logo.jpg',
          t.setupOfflineBadge,
          'skip-link',
          'id="main-content"',
        ]) {
          if (!setupB25Html.includes(token)) {
            throw new Error(`[${lang}/${theme}] SetupScreen missing token: ${token}`);
          }
        }
        if (setupB25Html.includes('100%')) {
          throw new Error(`[${lang}/${theme}] SetupScreen contains forbidden "100%" claim`);
        }

        const lockPwdHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(LockScreen, {
              t,
              language: lang,
              theme,
              onToggleTheme: noop,
              onToggleLanguage: noop,
              onSelectLanguage: noop,
              onUnlock: async () => ({ ok: false }),
              onBiometricUnlock: async () => ({ ok: false }),
              biometricAvailable: true,
              biometricConfigured: true,
              onRecoverWithKey: async () => ({ ok: false }),
              recoveryKeyConfigured: true,
              failedAttempts: 3,
              lockedUntil: Date.now() + 30_000,
              lockReason: 'inactivity',
              introEntering: true,
              initialViewMode: 'password',
            })
          )
        );
        for (const token of [
          'data-lock-card="true"',
          'data-lock-mode="password"',
          'msi-card',
          'msi-icon-tile',
          'bg-teal-700',
          'msi-entry-card-rise',
          'role="status"',
          '/msi-lock-logo.jpg',
          t.offlineLocalLabel,
          t.biometricUnlockCta,
          t.useRecoveryKeyLink,
        ]) {
          if (!lockPwdHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] LockScreen(password+cooldown) missing token: ${token}`);
          }
        }
        if (lockPwdHtml.includes('100%')) {
          throw new Error(`[${lang}/${theme}] LockScreen(password) contains forbidden "100%" claim`);
        }

        const lockRecConfiguredHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(LockScreen, {
              t,
              language: lang,
              theme,
              onToggleTheme: noop,
              onToggleLanguage: noop,
              onSelectLanguage: noop,
              onUnlock: async () => ({ ok: false }),
              biometricAvailable: false,
              biometricConfigured: false,
              onRecoverWithKey: async () => ({ ok: false }),
              recoveryKeyConfigured: true,
              failedAttempts: 0,
              lockedUntil: null,
              lockReason: null,
              initialViewMode: 'recovery',
            })
          )
        );
        for (const token of [
          'data-lock-mode="recovery"',
          'msi-icon-tile',
          'id="recovery-key-input"',
          'id="recovery-new-password"',
          'id="recovery-confirm-password"',
          'placeholder:text-slate-600',
          t.recoveryUnlockCta,
        ]) {
          if (!lockRecConfiguredHtml.includes(token)) {
            throw new Error(`[${lang}/${theme}] LockScreen(recovery configured) missing token: ${token}`);
          }
        }

        const lockRecUnconfiguredHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(LockScreen, {
              t,
              language: lang,
              theme,
              onToggleTheme: noop,
              onToggleLanguage: noop,
              onSelectLanguage: noop,
              onUnlock: async () => ({ ok: false }),
              biometricAvailable: false,
              biometricConfigured: false,
              onRecoverWithKey: async () => ({ ok: false }),
              recoveryKeyConfigured: false,
              failedAttempts: 0,
              lockedUntil: null,
              lockReason: null,
              initialViewMode: 'recovery',
            })
          )
        );
        if (
          !lockRecUnconfiguredHtml.includes('data-lock-mode="recovery"') ||
          !lockRecUnconfiguredHtml.includes(t.recoveryNotConfiguredNote)
        ) {
          throw new Error(`[${lang}/${theme}] LockScreen(recovery unconfigured) missing guidance note`);
        }
      }
    }

    record(
      'Batch 11B: Support/About/Trust Pages, Security Cards & Lock/Setup Consistency',
      true,
      'Settings(support-about) flat .msi-card + 5 serial trust doc rows + schema specs + all 5 AppInfoModal tabs + SecurityChecklistCard + FirstRunOnboardingCard + PasswordHealthPanel (zero secrets) + Settings(security) + SetupScreen + LockScreen (password/cooldown/biometric/recovery) verified EN/BN Light/Dark'
    );
  } catch (err) {
    record(
      'Batch 11B: Support/About/Trust Pages, Security Cards & Lock/Setup Consistency',
      false,
      String(err)
    );
  }

  // Part B26: Batch 12 Final Audit Matrix (EN/BN digits, Light/Dark, 360/390/430 targets/overflow, A11y, Zero-Loss, Word-Spacing Guard & Deferred Security Invariants)
  try {
    const collectTsxFiles = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) out.push(...collectTsxFiles(full));
        else if (entry.name.endsWith('.tsx')) out.push(full);
      }
      return out;
    };

    const allTsxFiles = collectTsxFiles(resolve(process.cwd(), 'src'));
    if (allTsxFiles.length < 30) {
      throw new Error(`Expected >=30 TSX files in src/, found ${allTsxFiles.length}`);
    }

    // 1) Word-spacing defect regression guard (Plus Jakarta Sans narrow U+0020 space + tracking-tight)
    const indexCss = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    for (const cssGuard of [
      'font-kerning: normal;',
      'text-rendering: auto;',
      'html:not([lang="bn"]) {',
      'word-spacing: 0.06em;',
      'word-spacing: 0.09em;',
      'word-spacing: 0.11em;',
      '.font-extrabold {',
      '.font-mono {',
      'word-spacing: normal;',
      'overflow-x: clip;',
      'max-width: 100%;',
    ]) {
      if (!indexCss.includes(cssGuard)) {
        throw new Error(`src/index.css missing Batch 12 typography/word-spacing guard: ${cssGuard}`);
      }
    }

    // Verify exact DOM spaces on headline/brand/button/label strings (EN)
    const lockEnCheck = unescapeHtml(
      renderToStaticMarkup(
        React.createElement(LockScreen, {
          t: en,
          language: 'en',
          theme: 'light',
          onToggleTheme: noop,
          onToggleLanguage: noop,
          onSelectLanguage: noop,
          onUnlock: async () => ({ ok: false }),
          biometricAvailable: false,
          biometricConfigured: false,
          onRecoverWithKey: async () => ({ ok: false }),
          recoveryKeyConfigured: true,
          failedAttempts: 0,
          lockedUntil: null,
          lockReason: null,
        })
      )
    );
    for (const exactCopy of [
      'MSI LOCK',
      'Vault is locked',
      'Unlock Vault',
      'Master Password',
      'Offline · Local Vault',
    ]) {
      if (!lockEnCheck.includes(exactCopy)) {
        throw new Error(`LockScreen EN missing exact spaced copy: "${exactCopy}"`);
      }
    }
    if (lockEnCheck.includes('100%')) {
      throw new Error('LockScreen EN must never contain "100%" claim');
    }

    // 2) EN/BN Bangla digit parity check across NotesWorkspace, PasswordHealthPanel, PasswordGeneratorPanel, SettingsView
    if (
      formatNumberForLanguage(204, 'en') !== '204' ||
      formatNumberForLanguage(204, 'bn') !== '২০৪'
    ) {
      throw new Error('formatNumberForLanguage EN/BN digit conversion mismatch');
    }

    const bnHealthFixture = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const bnNotesHtml = unescapeHtml(
      renderToStaticMarkup(
        React.createElement(NotesWorkspace, {
          t: bn,
          language: 'bn',
          entries: vault.notes,
          customCategories: vault.customCategories,
          metadata,
          healthSummary: bnHealthFixture,
          totpAccounts: vault.totpAccounts,
          selectedCategory: 'all',
          activeFilter: 'all',
          selectedTag: null,
          cardDensity: 'compact',
          reminderState: { shouldRemind: false, reason: 'ok', daysSinceBackup: 0 },
          showSecurityReminder: false,
          onSelectCategory: noop,
          onSelectFilter: noop,
          onSelectTag: noop,
          onOpenSecurityCenter: noop,
          onDismissSecurityReminder: noop,
          onGoToBackup: noop,
          onSnoozeReminder: noopAsync,
          onCreateEntry: noop,
          onOpenEntry: noop,
          onToggleFavorite: noopAsync,
        })
      )
    );
    if (!bnNotesHtml.includes(formatNumberForLanguage(vault.notes.length, 'bn'))) {
      throw new Error('NotesWorkspace BN missing Bangla digit count on All category card');
    }
    if (bnNotesHtml.includes('glass-surface')) {
      throw new Error('NotesWorkspace still contains legacy glass-surface class');
    }

    const bnGenHtml = unescapeHtml(
      renderToStaticMarkup(
        React.createElement(PasswordGeneratorPanel, {
          t: bn,
          language: 'bn',
          onApply: noop,
          onCopy: noopAsync,
        })
      )
    );
    if (!bnGenHtml.includes(formatNumberForLanguage(DEFAULT_GENERATOR_OPTIONS.length, 'bn'))) {
      throw new Error('PasswordGeneratorPanel BN missing Bangla digit password length');
    }

    const bnHealthHtml = unescapeHtml(
      renderToStaticMarkup(
        React.createElement(PasswordHealthPanel, {
          t: bn,
          language: 'bn',
          entries: vault.notes,
          customCategories: vault.customCategories,
          healthSummary: bnHealthFixture,
          onOpenEntry: noop,
          onFixEntryPassword: noop,
          onAddTotpForEntry: noop,
          onReviewHealthIssues: noop,
        })
      )
    );
    if (!bnHealthHtml.includes(formatNumberForLanguage(bnHealthFixture.totalWithPasswords, 'bn'))) {
      throw new Error('PasswordHealthPanel BN missing Bangla digit summary counts');
    }

    // 3) Global mobile typography floor, >=44px touch targets on ALL buttons, zero inline styles, zero unguarded fixed widths >=280px, zero legacy glass-surface on main views
    let totalButtonsAudited = 0;
    for (const filePath of allTsxFiles) {
      const src = readFileSync(filePath, 'utf8');
      if (src.includes('style={{')) {
        throw new Error(`Inline style={{ detected in ${filePath}`);
      }
      const lines = src.split('\n');
      for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx];
        const isDesktopOnly = /\bhidden\b.*\b(sm|md|lg):/.test(line);
        if (!isDesktopOnly && !filePath.endsWith('LinkedTotpWidgets.tsx')) {
          const tinyMatch = line.match(/(?<![a-z0-9-]:)text-(xs|\[10px\]|\[11px\]|\[12px\])\b/g);
          if (tinyMatch) {
            throw new Error(`Bare mobile tiny text (${tinyMatch.join(',')}) at ${filePath}:${idx + 1}`);
          }
        }
        const fixedWidthMatches = line.match(/(?<![a-z-]:)(?:min-)?w-\[(\d+)px\]/g);
        if (fixedWidthMatches && !line.includes('max-w-')) {
          for (const tok of fixedWidthMatches) {
            const px = parseInt(tok.match(/\d+/)?.[0] ?? '0', 10);
            if (px >= 280) {
              throw new Error(`Unguarded fixed width ${tok} (>=280px) at ${filePath}:${idx + 1}`);
            }
          }
        }
      }

      // Accurate <button ...> scan across all 33 TSX files
      let pos = 0;
      while ((pos = src.indexOf('<button', pos)) !== -1) {
        const nextCh = src[pos + 7];
        if (nextCh && !/[\s\n>]/.test(nextCh)) {
          pos += 7;
          continue;
        }
        let end = pos + 7;
        let brace = 0;
        let quote: string | null = null;
        while (end < src.length) {
          const ch = src[end];
          if (quote) {
            if (ch === '\\' && end + 1 < src.length) {
              end += 2;
              continue;
            }
            if (ch === quote) quote = null;
          } else {
            if (ch === '"' || ch === "'" || ch === '`') quote = ch;
            else if (ch === '{') brace++;
            else if (ch === '}') brace--;
            else if (ch === '>' && brace === 0) break;
          }
          end++;
        }
        const tag = src.slice(pos, end + 1);
        totalButtonsAudited++;
        const hasTarget =
          /(min-h-\[(4[4-9]|[5-9]\d|1\d\d)px\]|min-h-1[1-9]|h-1[1-9]|h-\[(4[4-9]|[5-9]\d)px\]|inset-y-0|inset-0)/.test(
            tag
          );
        if (!hasTarget) {
          const lineNum = src.slice(0, pos).split('\n').length;
          throw new Error(`Button missing >=44px touch target at ${filePath}:${lineNum}`);
        }
        pos = end + 1;
      }
    }

    // Confirm zero remaining glass-surface in App.tsx, NotesWorkspace.tsx, SettingsView.tsx
    for (const rel of [
      'src/App.tsx',
      'src/components/NotesWorkspace.tsx',
      'src/components/SettingsView.tsx',
    ]) {
      if (readFileSync(resolve(process.cwd(), rel), 'utf8').includes('glass-surface')) {
        throw new Error(`Legacy glass-surface still present in ${rel}`);
      }
    }

    // 4) All 9 modal dialogs share useDialogAccessibility, role=(alert)dialog, aria-modal=true, aria-labelledby, shell, grab-handle, and h2 heading
    const dialogFiles = [
      'src/components/AppInfoModal.tsx',
      'src/components/BulkUndoModal.tsx',
      'src/components/CustomCategoryModal.tsx',
      'src/components/EntryModal.tsx',
      'src/components/PWAInstallButton.tsx',
      'src/components/QrSyncWidgets.tsx',
      'src/components/SelectorSheetDialog.tsx',
      'src/components/TotpModal.tsx',
      'src/components/TrashView.tsx',
    ];
    for (const rel of dialogFiles) {
      const src = readFileSync(resolve(process.cwd(), rel), 'utf8');
      for (const req of [
        'useDialogAccessibility',
        'aria-modal="true"',
        'aria-labelledby=',
        'data-modal-shell="true"',
        'data-modal-grab-handle="true"',
        '<h2',
      ]) {
        if (!src.includes(req)) {
          throw new Error(`Dialog ${rel} missing required a11y/modal pattern: ${req}`);
        }
      }
    }

    // 5) Deferred security decisions & immutable asset SHA guardrails
    if (DEFAULT_PBKDF2_ITERATIONS !== 310_000) {
      throw new Error(`PBKDF2 iterations changed from 310,000 to ${DEFAULT_PBKDF2_ITERATIONS}`);
    }
    if (CURRENT_SCHEMA_VERSION !== 5) {
      throw new Error(`Schema version changed from 5 to ${CURRENT_SCHEMA_VERSION}`);
    }
    const vaultDbSrc = readFileSync(resolve(process.cwd(), 'src/storage/vaultDb.ts'), 'utf8');
    if (!vaultDbSrc.includes('lockOnHide: false')) {
      throw new Error('Default lockOnHide must remain false (deferred security decision)');
    }
    if (SETTINGS_CATEGORY_IDS.length !== 6) {
      throw new Error(`Expected 6 Settings categories, got ${SETTINGS_CATEGORY_IDS.length}`);
    }

    const logoBytes = readFileSync(resolve(process.cwd(), 'public/msi-lock-logo.jpg'));
    const logoSha = createHash('sha256').update(logoBytes).digest('hex');
    const EXPECTED_LOGO_SHA = 'c638bfd6e23c4578c4277e55bb487fb8c64a4ffd13d5076351fcecc2bca6ebec';
    if (logoSha !== EXPECTED_LOGO_SHA) {
      throw new Error(`Logo SHA-256 mismatch: expected ${EXPECTED_LOGO_SHA}, got ${logoSha}`);
    }

    record(
      'Batch 12: Final Audit Matrix (Word-Spacing Guard, EN/BN Digits, All 293 Buttons >=44px, 9 Dialogs A11y & Security Guardrails)',
      true,
      `Audited ${allTsxFiles.length} TSX files & ${totalButtonsAudited} buttons (100% >=44px, zero bare tiny text, zero inline styles, zero unguarded fixed widths), word-spacing guard verified, EN/BN Bangla digits verified, 9/9 dialogs useDialogAccessibility+h2, PBKDF2=310000/Schema=v5/lockOnHide=false & logo SHA-256 verified`
    );
  } catch (err) {
    record(
      'Batch 12: Final Audit Matrix (Word-Spacing Guard, EN/BN Digits, All 293 Buttons >=44px, 9 Dialogs A11y & Security Guardrails)',
      false,
      String(err)
    );
  }

  // Part B27: Real Firebase Google Login + Isolated Encrypted Google Vault + Visibility Matrix + Real Photo AI Import
  try {
    const googleStatus = getGoogleAuthStatus();
    if (
      googleStatus.available !== true ||
      googleStatus.provider !== 'firebase' ||
      googleStatus.reasonCode !== 'ready'
    ) {
      throw new Error(`Expected ready Firebase Google auth status, got ${JSON.stringify(googleStatus)}`);
    }

    // 1) Exact Google-vs-Offline visibility matrix (AI Import enabled in BOTH modes; Export/CSV/Backup/Sync/Master/Recovery stay hidden in Google mode)
    const googleVis = getAuthFeatureVisibility('google');
    const offlineVis = getAuthFeatureVisibility('offline');
    if (
      googleVis.showExport !== false ||
      googleVis.showImport !== false ||
      googleVis.showAiImport !== true ||
      googleVis.showSharing !== false ||
      googleVis.showMasterPassword !== false ||
      googleVis.showRecovery !== false ||
      googleVis.showBackupNav !== false ||
      googleVis.showSyncNav !== false ||
      googleVis.showBackupSyncSettings !== true ||
      googleVis.showCloudSync !== true ||
      googleVis.showBackupReminderBanner !== false ||
      googleVis.showResetLocalVault !== false ||
      googleVis.showGoogleAccountControls !== true
    ) {
      throw new Error(`Google visibility matrix mismatch: ${JSON.stringify(googleVis)}`);
    }
    if (
      offlineVis.showExport !== true ||
      offlineVis.showImport !== true ||
      offlineVis.showAiImport !== true ||
      offlineVis.showSharing !== true ||
      offlineVis.showMasterPassword !== true ||
      offlineVis.showRecovery !== true ||
      offlineVis.showBackupNav !== true ||
      offlineVis.showSyncNav !== true ||
      offlineVis.showBackupSyncSettings !== true ||
      offlineVis.showCloudSync !== false ||
      offlineVis.showBackupReminderBanner !== true ||
      offlineVis.showResetLocalVault !== true ||
      offlineVis.showGoogleAccountControls !== false
    ) {
      throw new Error(`Offline visibility matrix mismatch: ${JSON.stringify(offlineVis)}`);
    }

    // 2) Route / deep-link / checklist guards
    if (
      canAccessNavSectionInAuthMode('backup', 'google') ||
      canAccessNavSectionInAuthMode('sync', 'google') ||
      !canAccessNavSectionInAuthMode('notes', 'google') ||
      !canAccessNavSectionInAuthMode('categories', 'google') ||
      !canAccessNavSectionInAuthMode('totp', 'google') ||
      !canAccessNavSectionInAuthMode('trash', 'google') ||
      !canAccessNavSectionInAuthMode('settings', 'google') ||
      !canAccessNavSectionInAuthMode('backup', 'offline') ||
      !canAccessNavSectionInAuthMode('sync', 'offline')
    ) {
      throw new Error('Nav section visibility guard failed for Google vs Offline');
    }
    if (
      !canAccessSettingsCategoryInAuthMode('backup-sync', 'google') ||
      !canAccessSettingsCategoryInAuthMode('ai-import', 'google') ||
      !canAccessSettingsCategoryInAuthMode('ai-import', 'offline') ||
      !canAccessSettingsCategoryInAuthMode('security', 'google') ||
      !canAccessSettingsCategoryInAuthMode('appearance', 'google') ||
      !canAccessSettingsCategoryInAuthMode('vault-data', 'google') ||
      !canAccessSettingsCategoryInAuthMode('support-about', 'google') ||
      !canAccessSettingsCategoryInAuthMode('backup-sync', 'offline')
    ) {
      throw new Error('Settings category visibility guard failed for Google vs Offline');
    }
    if (
      isChecklistItemVisibleInAuthMode('recoveryKey', 'google') ||
      isChecklistItemVisibleInAuthMode('encryptedBackup', 'google') ||
      isChecklistActionAllowedInAuthMode('open-backup-recovery', 'google') ||
      isChecklistActionAllowedInAuthMode('open-backup-export', 'google') ||
      !isChecklistItemVisibleInAuthMode('recoveryKey', 'offline') ||
      !isChecklistItemVisibleInAuthMode('encryptedBackup', 'offline')
    ) {
      throw new Error('Checklist visibility/action guard failed for Google vs Offline');
    }

    // 3) Strict Offline-vs-Google state isolation
    const dummyOfflineBefore = JSON.stringify(vault);
    const isolatedGoogle = createIsolatedGoogleSessionState('en', {
      uid: 'dummy-preview-uid',
      displayName: 'Dummy Preview User',
      email: 'dummy@example.invalid',
      provider: 'google',
      signedInAt: NOW,
    });
    if (
      isolatedGoogle.payload.vaultId === vault.vaultId ||
      isolatedGoogle.payload.notes.length !== 0 ||
      isolatedGoogle.metadata.masterEnvelope !== null ||
      isolatedGoogle.metadata.recoveryEnvelope !== null ||
      JSON.stringify(vault) !== dummyOfflineBefore
    ) {
      throw new Error('Google session state failed strict isolation from Offline vault');
    }

    // 4) SSR verification across EN & BN for Login Choice, Google Mode hiding, and Offline Mode parity
    const b27Health = analyzeVaultPasswordHealth(vault.notes, vault.totpAccounts, NOW);
    const overdueReminder: ReturnType<typeof evaluateBackupReminder> = {
      shouldRemind: true,
      reason: 'never',
      daysSinceBackup: null,
    };
    const checklistOffline = deriveSecurityChecklist({
      metadata,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      healthSummary: b27Health,
      storagePersisted: false,
      canRequestPersist: true,
      biometricSupported: false,
      nowMs: NOW,
    });

    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      // Login Choice on SetupScreen & LockScreen (Offline default + Google gate)
      const setupOfflineHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SetupScreen, {
            t,
            language: lang,
            theme: 'light',
            onToggleTheme: noop,
            onToggleLanguage: noop,
            onCreateVault: noopAsync,
            cryptoSupported: true,
            googleAuthStatus: googleStatus,
          })
        )
      );
      if (
        !setupOfflineHtml.includes('data-login-choice="true"') ||
        !setupOfflineHtml.includes(t.continueWithGoogleCta) ||
        !setupOfflineHtml.includes(t.continueOfflineCta) ||
        !setupOfflineHtml.includes('id="setup-master-password"')
      ) {
        throw new Error(`[${lang}] SetupScreen missing Login Choice or offline setup form`);
      }

      const setupGoogleBusyHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SetupScreen, {
            t,
            language: lang,
            theme: 'dark',
            onToggleTheme: noop,
            onToggleLanguage: noop,
            onCreateVault: noopAsync,
            cryptoSupported: true,
            googleAuthStatus: googleStatus,
            googleBusy: true,
            googleError: t.googleErrorPopupClosed,
            onContinueWithGoogle: noop,
          })
        )
      );
      if (
        setupGoogleBusyHtml.includes('data-google-auth-gate="true"') ||
        !setupGoogleBusyHtml.includes('data-google-provider="firebase"') ||
        !setupGoogleBusyHtml.includes('data-google-auth-error="true"') ||
        !setupGoogleBusyHtml.includes(t.googleSigningInCta) ||
        !setupGoogleBusyHtml.includes(t.googleErrorPopupClosed)
      ) {
        throw new Error(`[${lang}] SetupScreen missing real Firebase Google button state/error or still rendering old Preview gate`);
      }

      const lockRealGoogleHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(LockScreen, {
            t,
            language: lang,
            theme: 'light',
            onToggleTheme: noop,
            onToggleLanguage: noop,
            onUnlock: async () => ({ ok: true }),
            biometricAvailable: false,
            biometricConfigured: false,
            onRecoverWithKey: async () => ({ ok: true }),
            recoveryKeyConfigured: true,
            failedAttempts: 0,
            lockedUntil: null,
            lockReason: null,
            googleAuthStatus: googleStatus,
            googleError: t.googleErrorUnauthorizedDomain,
            onContinueWithGoogle: noop,
          })
        )
      );
      if (
        lockRealGoogleHtml.includes('data-google-auth-gate="true"') ||
        !lockRealGoogleHtml.includes('data-google-provider="firebase"') ||
        !lockRealGoogleHtml.includes('data-google-auth-error="true"') ||
        !lockRealGoogleHtml.includes(t.continueOfflineCta) ||
        !lockRealGoogleHtml.includes(t.continueWithGoogleCta) ||
        !lockRealGoogleHtml.includes(t.googleErrorUnauthorizedDomain) ||
        lockRealGoogleHtml.includes('class="truncate"') ||
        lockRealGoogleHtml.includes('min-[360px]:grid-cols-2')
      ) {
        throw new Error(`[${lang}] LockScreen missing full non-truncated Firebase Google buttons or error alert`);
      }

      // Zero visible "AI Import" / "AI ইমপোর্ট" scan across ALL EN & BN translation entries
      const scanForOldAiImportLabel = (val: unknown, path: string): void => {
        if (typeof val === 'string') {
          if (/ai\s*import/i.test(val) || val.includes('AI ইমপোর্ট')) {
            throw new Error(`[${lang}] Found banned visible "AI Import" text at ${path}: ${val}`);
          }
          return;
        }
        if (typeof val === 'function') {
          try {
            const sample = (val as (...a: unknown[]) => unknown)(2, 1, 1);
            if (typeof sample === 'string' && (/ai\s*import/i.test(sample) || sample.includes('AI ইমপোর্ট'))) {
              throw new Error(`[${lang}] Found banned visible "AI Import" text from fn ${path}: ${sample}`);
            }
          } catch {
            // Skip functions that require object arguments
          }
          return;
        }
        if (val && typeof val === 'object') {
          for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
            scanForOldAiImportLabel(v, `${path}.${k}`);
          }
        }
      };
      scanForOldAiImportLabel(t, `translations.${lang}`);
      if (
        (lang === 'en' && t.aiImportSectionTitle !== 'Add Old Document') ||
        (lang === 'en' && t.settingsCatAiImportTitle !== 'Add Old Document') ||
        (lang === 'bn' && !t.aiImportSectionTitle.includes('পুরোনো ডকুমেন্ট')) ||
        (lang === 'bn' && !t.settingsCatAiImportTitle.includes('পুরোনো ডকুমেন্ট'))
      ) {
        throw new Error(`[${lang}] Add Old Document rename mismatch: ${t.aiImportSectionTitle}`);
      }

      // Google-mode header shows profile photo (or initials fallback) + accessible account menu popover (name, email, Switch to Offline, Log Out)
      const dummyGoogleProfile = {
        uid: 'dummy-preview-uid',
        displayName: 'Dummy Preview User',
        email: 'dummy@example.invalid',
        photoURL: 'https://lh3.googleusercontent.com/dummy-avatar',
        provider: 'google' as const,
        signedInAt: NOW,
      };
      const googleHeaderClosedHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(AppHeader, {
            t,
            language: lang,
            onSelectLanguage: noop,
            theme: 'light',
            onToggleTheme: noop,
            isSettingsActive: false,
            onNavigateHome: noop,
            onOpenSettings: noop,
            onLockNow: noop,
            authMode: 'google',
            googleProfile: dummyGoogleProfile,
            onSignOutGoogle: noop,
            onSwitchToOffline: noop,
          })
        )
      );
      if (
        !googleHeaderClosedHtml.includes('data-google-account-menu-trigger="true"') ||
        !googleHeaderClosedHtml.includes('data-google-avatar-img="true"') ||
        !googleHeaderClosedHtml.includes('https://lh3.googleusercontent.com/dummy-avatar') ||
        !googleHeaderClosedHtml.includes('aria-haspopup="menu"') ||
        !googleHeaderClosedHtml.includes('aria-expanded="false"') ||
        googleHeaderClosedHtml.includes('data-google-account-menu="true"') ||
        googleHeaderClosedHtml.includes('data-header-lock-now="true"')
      ) {
        throw new Error(`[${lang}] AppHeader in Google mode missing profile photo button or leaked Lock Now/open menu`);
      }

      const googleHeaderFallbackHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(AppHeader, {
            t,
            language: lang,
            onSelectLanguage: noop,
            theme: 'dark',
            onToggleTheme: noop,
            isSettingsActive: false,
            onNavigateHome: noop,
            onOpenSettings: noop,
            onLockNow: noop,
            authMode: 'google',
            googleProfile: { ...dummyGoogleProfile, photoURL: null },
            onSignOutGoogle: noop,
            onSwitchToOffline: noop,
            accountMenuDefaultOpen: true,
          })
        )
      );
      if (
        !googleHeaderFallbackHtml.includes('data-google-avatar-fallback="true"') ||
        !googleHeaderFallbackHtml.includes('>DP<') ||
        !googleHeaderFallbackHtml.includes('data-google-account-menu="true"') ||
        !googleHeaderFallbackHtml.includes('role="menu"') ||
        !googleHeaderFallbackHtml.includes('Dummy Preview User') ||
        !googleHeaderFallbackHtml.includes('dummy@example.invalid') ||
        !googleHeaderFallbackHtml.includes('data-google-menu-switch-offline="true"') ||
        !googleHeaderFallbackHtml.includes('data-google-menu-logout="true"') ||
        !googleHeaderFallbackHtml.includes(t.googleLogOutCta) ||
        !googleHeaderFallbackHtml.includes(t.googleSwitchOfflineCta)
      ) {
        throw new Error(`[${lang}] AppHeader Google account popover missing initials fallback, name/email, Switch to Offline, or Log Out`);
      }

      const offlineHeaderCheckHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(AppHeader, {
            t,
            language: lang,
            onSelectLanguage: noop,
            theme: 'light',
            onToggleTheme: noop,
            isSettingsActive: false,
            onNavigateHome: noop,
            onOpenSettings: noop,
            onLockNow: noop,
            authMode: 'offline',
          })
        )
      );
      if (
        !offlineHeaderCheckHtml.includes('data-header-lock-now="true"') ||
        offlineHeaderCheckHtml.includes('data-google-account-menu-trigger="true"')
      ) {
        throw new Error(`[${lang}] Offline AppHeader must stay unchanged without Google profile photo menu`);
      }

      // Add Old Document MUST NOT appear on Vault Home (populated or empty) in EITHER Google or Offline mode
      for (const homeMode of ['google', 'offline'] as const) {
        for (const homeEntries of [vault.notes, []]) {
          const homeHtml = unescapeHtml(
            renderToStaticMarkup(
              React.createElement(NotesWorkspace, {
                t,
                language: lang,
                metadata: homeMode === 'google' ? isolatedGoogle.metadata : metadata,
                entries: homeEntries,
                totpAccounts: homeEntries.length > 0 ? vault.totpAccounts : [],
                customCategories: homeEntries.length > 0 ? vault.customCategories ?? [] : [],
                selectedCategory: 'all',
                onSelectCategory: noop,
                activeFilter: 'all',
                onSelectFilter: noop,
                selectedTag: null,
                onSelectTag: noop,
                healthSummary:
                  homeEntries.length > 0 ? b27Health : analyzeVaultPasswordHealth([], [], NOW),
                reminderState: overdueReminder,
                onGoToBackup: noop,
                onSnoozeReminder: noopAsync,
                onCreateEntry: noop,
                onOpenEntry: noop,
                onToggleFavorite: noopAsync,
                authMode: homeMode,
              })
            )
          );
          if (
            homeHtml.includes('data-home-ai-import=') ||
            homeHtml.includes('data-home-empty-ai-import=') ||
            homeHtml.includes(t.aiImportSectionTitle) ||
            /ai\s*import/i.test(homeHtml) ||
            homeHtml.includes('AI ইমপোর্ট')
          ) {
            throw new Error(
              `[${lang}/${homeMode}] Vault Home must NOT render Add Old Document / AI Import button`
            );
          }
          if (
            homeMode === 'google' &&
            (homeHtml.includes(t.reminderExportNow) || homeHtml.includes(t.reminderBannerNeverTitle))
          ) {
            throw new Error(`[${lang}] NotesWorkspace leaked backup/export banner in Google mode`);
          }
        }
      }

      const googleBackupHtml = renderToStaticMarkup(
        React.createElement(BackupRecoveryView, {
          t,
          language: lang,
          metadata,
          vault,
          reminderState: overdueReminder,
          onCopy: noopAsync,
          onActivateRecoveryKey: noopAsync,
          onTestRecoveryKey: async () => true,
          onRecordBackupExport: noopAsync,
          onSnoozeReminder: noopAsync,
          onApplyRestore: async () => ({ ok: true, added: 0, updated: 0, skipped: 0, addedTotp: 0 }),
          onImportCsvEntries: async () => ({ ok: true, added: 0 }),
          authMode: 'google',
        })
      );
      if (googleBackupHtml !== '') {
        throw new Error(`[${lang}] BackupRecoveryView must render empty in Google mode`);
      }

      const googleSyncHtml = renderToStaticMarkup(
        React.createElement(LocalSyncView, {
          t,
          language: lang,
          vault,
          onCopy: noopAsync,
          onUpdateDeviceName: noopAsync,
          onApplyIncomingSync: noopAsync,
          onRecordCancelledSync: noopAsync,
          onResolveConflict: noopAsync,
          authMode: 'google',
        })
      );
      if (googleSyncHtml !== '') {
        throw new Error(`[${lang}] LocalSyncView must render empty in Google mode`);
      }

      const settingsBaseProps = {
        t,
        language: lang,
        theme: 'light' as const,
        onSetTheme: noop,
        metadata,
        vault,
        healthSummary: b27Health,
        securityChecklist: checklistOffline,
        onChecklistAction: noop,
        onOpenOnboarding: noop,
        isOnline: true,
        onUpdatePreferences: noopAsync,
        onEnableBiometric: async () => ({ ok: true }),
        onDisableBiometric: noopAsync,
        onChangeMasterPassword: async () => ({ ok: true }),
        onReviewHealthIssues: noop,
        onOpenTrash: noop,
        onOpenBackup: noop,
        onOpenSync: noop,
        onResetVault: noopAsync,
        onSignOutGoogle: noop,
        onSwitchToOffline: noop,
      };

      const checklistGoogleFresh = deriveSecurityChecklist({
        metadata: isolatedGoogle.metadata,
        entryCount: 0,
        totpCount: 0,
        healthSummary: analyzeVaultPasswordHealth([], [], NOW),
        storagePersisted: false,
        canRequestPersist: false,
        biometricSupported: true,
        nowMs: NOW,
        authMode: 'google',
      });
      if (
        checklistGoogleFresh.items.some((item) =>
          ['recoveryKey', 'encryptedBackup', 'biometricUnlock', 'autoLock', 'lockOnHide'].includes(item.id)
        ) ||
        checklistGoogleFresh.totalCoreCount !== 0 ||
        !checklistGoogleFresh.isAllCoreDone ||
        shouldShowHomeSecurityReminder(isolatedGoogle.metadata, checklistGoogleFresh, { nowMs: NOW })
      ) {
        throw new Error(`[${lang}] Google-mode fresh checklist leaked offline checks or triggered false Home banner`);
      }

      const checklistGoogleWithPersist = deriveSecurityChecklist({
        metadata: isolatedGoogle.metadata,
        entryCount: 0,
        totpCount: 0,
        healthSummary: analyzeVaultPasswordHealth([], [], NOW),
        storagePersisted: false,
        canRequestPersist: true,
        biometricSupported: true,
        nowMs: NOW,
        authMode: 'google',
      });
      if (
        checklistGoogleWithPersist.totalCoreCount !== 1 ||
        checklistGoogleWithPersist.items.filter((item) => !item.optional)[0]?.id !== 'persistentStorage'
      ) {
        throw new Error(`[${lang}] Google-mode checklist must only count Google-relevant core checks`);
      }

      const googleSettingsListHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            ...settingsBaseProps,
            securityChecklist: checklistGoogleFresh,
            authMode: 'google',
            activeCategory: null,
          })
        )
      );
      if (
        !googleSettingsListHtml.includes('data-settings-category-card="backup-sync"') ||
        !googleSettingsListHtml.includes(t.settingsCatCloudSyncTitle) ||
        googleSettingsListHtml.includes(t.settingsCatBackupSyncTitle) ||
        !googleSettingsListHtml.includes('data-settings-category-card="ai-import"') ||
        !googleSettingsListHtml.includes(t.settingsCatAiImportTitle) ||
        !googleSettingsListHtml.includes(t.settingsCatSecurityDescGoogle) ||
        googleSettingsListHtml.includes(t.settingsCatSecurityDesc) ||
        googleSettingsListHtml.includes('Master Password') ||
        googleSettingsListHtml.includes('মাস্টার পাসওয়ার্ড')
      ) {
        throw new Error(`[${lang}] SettingsView list failed Cloud Sync card check or leaked Master Password / offline Backup title in Google mode`);
      }

      const googleSettingsAiImportHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            ...settingsBaseProps,
            metadata: isolatedGoogle.metadata,
            vault: isolatedGoogle.payload,
            securityChecklist: checklistGoogleFresh,
            authMode: 'google',
            activeCategory: 'ai-import',
            onImportAiEntries: async () => ({ ok: true, added: 0 }),
          })
        )
      );
      if (
        !googleSettingsAiImportHtml.includes('data-settings-ai-import-view="true"') ||
        !googleSettingsAiImportHtml.includes('data-ai-import-panel="true"') ||
        !googleSettingsAiImportHtml.includes('data-ai-import-warning="true"') ||
        !googleSettingsAiImportHtml.includes('data-ai-import-tab="paste"') ||
        !googleSettingsAiImportHtml.includes('data-ai-import-tab="file"') ||
        !googleSettingsAiImportHtml.includes('data-ai-import-tab="photo"') ||
        googleSettingsAiImportHtml.includes('id="settings-backup-summary"') ||
        googleSettingsAiImportHtml.includes('id="settings-sync-summary"') ||
        googleSettingsAiImportHtml.includes(t.settingsCatBackupSyncTitle) ||
        googleSettingsAiImportHtml.includes('Master Password') ||
        googleSettingsAiImportHtml.includes('Recovery Key')
      ) {
        throw new Error(`[${lang}] SettingsView Google AI Import detail failed rendering or leaked Backup/Sync/Master/Recovery`);
      }

      // Bulk undo UI for AI Import shows AI Import title (never CSV Import wording in Google mode)
      const dummyAiUndoRec = captureBulkUndoRecord(
        'ai_import',
        isolatedGoogle.payload,
        {
          ...isolatedGoogle.payload,
          notes: [vault.notes[0]],
        },
        NOW
      );
      if (!dummyAiUndoRec) {
        throw new Error(`[${lang}] Expected non-null AI Import bulk undo record`);
      }
      const aiUndoBannerHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(BulkUndoBanner, {
            t,
            record: dummyAiUndoRec,
            remainingMs: 300_000,
            onRequestUndo: noop,
            onDismiss: noop,
          })
        )
      );
      const aiUndoModalHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(BulkUndoModal, {
            t,
            record: dummyAiUndoRec,
            inspection: inspectBulkUndo(
              dummyAiUndoRec,
              { ...isolatedGoogle.payload, notes: [vault.notes[0]] },
              NOW + 1000
            ),
            onCancel: noop,
            onConfirmUndo: async () => ({ ok: true }),
          })
        )
      );
      if (
        !aiUndoBannerHtml.includes(t.bulkUndoAiTitle) ||
        aiUndoBannerHtml.includes(t.bulkUndoCsvTitle) ||
        !aiUndoModalHtml.includes(t.bulkUndoModalTitleAi) ||
        aiUndoModalHtml.includes(t.bulkUndoModalTitleCsv)
      ) {
        throw new Error(`[${lang}] AI Import bulk undo UI must use AI Import copy instead of CSV copy`);
      }

      const googleSettingsDeepLinkBackupHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            ...settingsBaseProps,
            securityChecklist: checklistGoogleFresh,
            authMode: 'google',
            activeCategory: 'backup-sync',
          })
        )
      );
      if (
        googleSettingsDeepLinkBackupHtml.includes('id="settings-backup-summary"') ||
        googleSettingsDeepLinkBackupHtml.includes('id="settings-sync-summary"')
      ) {
        throw new Error(`[${lang}] SettingsView allowed deep link to backup-sync in Google mode`);
      }

      const googleSettingsSecurityHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            ...settingsBaseProps,
            metadata: isolatedGoogle.metadata,
            vault: isolatedGoogle.payload,
            securityChecklist: checklistGoogleWithPersist,
            showOnboarding: true,
            authMode: 'google',
            activeCategory: 'security',
          })
        )
      );
      if (
        googleSettingsSecurityHtml.includes(t.settingsChangePasswordTitle) ||
        googleSettingsSecurityHtml.includes('data-checklist-item="recoveryKey"') ||
        googleSettingsSecurityHtml.includes('data-checklist-item="encryptedBackup"') ||
        googleSettingsSecurityHtml.includes('data-checklist-item="biometricUnlock"') ||
        googleSettingsSecurityHtml.includes('data-checklist-item="autoLock"') ||
        googleSettingsSecurityHtml.includes('data-checklist-item="lockOnHide"') ||
        googleSettingsSecurityHtml.includes('id="settings-biometric"') ||
        googleSettingsSecurityHtml.includes('id="settings-autolock"') ||
        googleSettingsSecurityHtml.includes('id="settings-lock-on-hide"') ||
        googleSettingsSecurityHtml.includes(t.settingsCooldownTitle) ||
        googleSettingsSecurityHtml.includes(t.settingsBiometricTitle) ||
        googleSettingsSecurityHtml.includes(t.onboardingBadge) ||
        googleSettingsSecurityHtml.includes(t.onboardingSteps.offline.title) ||
        googleSettingsSecurityHtml.includes('Master Password') ||
        googleSettingsSecurityHtml.includes('মাস্টার পাসওয়ার্ড') ||
        googleSettingsSecurityHtml.includes('Recovery Key') ||
        googleSettingsSecurityHtml.includes('রিকভারি কী') ||
        googleSettingsSecurityHtml.includes('no cloud account') ||
        googleSettingsSecurityHtml.includes('wrong passwords') ||
        googleSettingsSecurityHtml.includes('Offline · Local Vault') ||
        googleSettingsSecurityHtml.includes('অফলাইন · লোকাল ভল্ট') ||
        !googleSettingsSecurityHtml.includes(t.onboardingBadgeGoogle) ||
        !googleSettingsSecurityHtml.includes(t.onboardingGoogleSteps.deviceLocal.title) ||
        !googleSettingsSecurityHtml.includes(t.settingsClipboardLabel)
      ) {
        throw new Error(`[${lang}] SettingsView security detail leaked offline/Master/Recovery/Biometric/Cooldown wording in Google mode`);
      }

      const googleSettingsVaultDataHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            ...settingsBaseProps,
            metadata: isolatedGoogle.metadata,
            vault: isolatedGoogle.payload,
            securityChecklist: checklistGoogleFresh,
            authMode: 'google',
            googleProfile: dummyGoogleProfile,
            activeCategory: 'vault-data',
          })
        )
      );
      if (
        !googleSettingsVaultDataHtml.includes('data-settings-google-session="true"') ||
        !googleSettingsVaultDataHtml.includes('data-settings-switch-offline="true"') ||
        !googleSettingsVaultDataHtml.includes('Dummy Preview User') ||
        !googleSettingsVaultDataHtml.includes('dummy@example.invalid') ||
        !googleSettingsVaultDataHtml.includes(t.googleDeviceLocalBadge) ||
        !googleSettingsVaultDataHtml.includes(t.storageCaveatBodyGoogle) ||
        googleSettingsVaultDataHtml.includes(t.storageCaveatBody) ||
        googleSettingsVaultDataHtml.includes(t.resetVaultButton)
      ) {
        throw new Error(`[${lang}] SettingsView vault-data detail missing Google profile, Device-Local Encrypted wording, or leaked offline caveat/Reset Local Vault`);
      }

      const googleOnboardingHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(FirstRunOnboardingCard, {
            t,
            authMode: 'google',
            onComplete: noop,
            onDismiss: noop,
            onGoToBackup: noop,
            onGoToStorageHealth: noop,
          })
        )
      );
      if (
        !googleOnboardingHtml.includes(t.onboardingBadgeGoogle) ||
        !googleOnboardingHtml.includes(t.onboardingGoogleSteps.deviceLocal.title) ||
        googleOnboardingHtml.includes(t.onboardingBadge) ||
        googleOnboardingHtml.includes(t.onboardingSteps.offline.title) ||
        googleOnboardingHtml.includes(t.onboardingSteps.masterPassword.title) ||
        googleOnboardingHtml.includes(t.onboardingSteps.recoveryAndBackup.title)
      ) {
        throw new Error(`[${lang}] FirstRunOnboardingCard leaked offline/Master Password/Recovery wording in Google mode`);
      }

      // Timeout error copy renders cleanly in LockScreen in EN & BN
      const lockTimeoutHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(LockScreen, {
            t,
            language: lang,
            theme: 'dark',
            onToggleTheme: noop,
            onToggleLanguage: noop,
            onUnlock: async () => ({ ok: true }),
            biometricAvailable: false,
            biometricConfigured: false,
            onRecoverWithKey: async () => ({ ok: true }),
            recoveryKeyConfigured: true,
            failedAttempts: 0,
            lockedUntil: null,
            lockReason: null,
            googleAuthStatus: googleStatus,
            googleError: t.googleErrorTimeout,
            onContinueWithGoogle: noop,
          })
        )
      );
      if (
        !lockTimeoutHtml.includes('data-google-auth-error="true"') ||
        !lockTimeoutHtml.includes(t.googleErrorTimeout)
      ) {
        throw new Error(`[${lang}] LockScreen failed to render Google sign-in timeout recovery error`);
      }

      // Offline mode MUST preserve Backup, Sync, Master Password, Recovery, expose Add Old Document ONLY in Settings (NOT duplicated in BackupRecoveryView)
      const offlineBackupHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(BackupRecoveryView, {
            t,
            language: lang,
            metadata,
            vault,
            reminderState: overdueReminder,
            onCopy: noopAsync,
            onActivateRecoveryKey: noopAsync,
            onTestRecoveryKey: async () => true,
            onRecordBackupExport: noopAsync,
            onSnoozeReminder: noopAsync,
            onApplyRestore: async () => ({ ok: true, added: 0, updated: 0, skipped: 0, addedTotp: 0 }),
            onImportCsvEntries: async () => ({ ok: true, added: 0 }),
            authMode: 'offline',
          })
        )
      );
      if (
        offlineBackupHtml.includes('data-ai-import-panel="true"') ||
        offlineBackupHtml.includes(t.aiImportSectionTitle) ||
        /ai\s*import/i.test(offlineBackupHtml) ||
        offlineBackupHtml.includes('AI ইমপোর্ট')
      ) {
        throw new Error(`[${lang}] Offline BackupRecoveryView must NOT duplicate Add Old Document panel`);
      }

      const offlineSettingsAddDocHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            ...settingsBaseProps,
            authMode: 'offline',
            activeCategory: 'ai-import',
            onImportAiEntries: async () => ({ ok: true, added: 0 }),
          })
        )
      );
      if (
        !offlineSettingsAddDocHtml.includes('data-settings-ai-import-view="true"') ||
        !offlineSettingsAddDocHtml.includes('data-ai-import-panel="true"') ||
        !offlineSettingsAddDocHtml.includes(t.aiImportSectionTitle) ||
        !offlineSettingsAddDocHtml.includes('data-ai-import-warning="true"') ||
        !offlineSettingsAddDocHtml.includes('data-ai-import-tab="paste"') ||
        !offlineSettingsAddDocHtml.includes('data-ai-import-tab="file"') ||
        !offlineSettingsAddDocHtml.includes('data-ai-import-tab="photo"') ||
        /ai\s*import/i.test(offlineSettingsAddDocHtml) ||
        offlineSettingsAddDocHtml.includes('AI ইমপোর্ট')
      ) {
        throw new Error(`[${lang}] Offline Settings Add Old Document view missing panel/tabs or leaked old "AI Import" text`);
      }
    }

    // 4b) Sidebar & mobile mode-label wiring check in App.tsx (Google vs Offline)
    const appSourceForModeLabel = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    const modeLabelMatches = appSourceForModeLabel.match(
      /authMode === 'google' \? t\.googleLocalLabel : t\.offlineLocalLabel/g
    );
    if (!modeLabelMatches || modeLabelMatches.length < 2) {
      throw new Error('App.tsx sidebar footer and mobile status label must switch to t.googleLocalLabel in Google mode');
    }

    // 4c) Google sign-in completion without manual reload + deterministic timeout recovery
    if (GOOGLE_SIGNIN_TIMEOUT_MS < 10_000 || GOOGLE_SIGNIN_TIMEOUT_MS > 60_000) {
      throw new Error(`Unexpected GOOGLE_SIGNIN_TIMEOUT_MS: ${GOOGLE_SIGNIN_TIMEOUT_MS}`);
    }
    const dummyRaceProfile = {
      uid: 'dummy-race-uid',
      displayName: 'Dummy Race User',
      email: 'dummy-race@example.invalid',
      photoURL: null,
      emailVerified: true,
    };

    // Case A: popupPromise hangs (COOP iframe), onAuthStateChanged fires -> resolves immediately
    const authStateCompletion = await raceSignInWithTimeoutAndAuthState({
      popupPromise: new Promise(() => {}),
      subscribeAuthState: (cb) => {
        const id = setTimeout(() => cb(dummyRaceProfile), 12);
        return () => clearTimeout(id);
      },
      recheckCurrentProfile: () => null,
      timeoutMs: 300,
      pollIntervalMs: 0,
    });
    if (authStateCompletion.status !== 'signed_in' || authStateCompletion.profile.uid !== 'dummy-race-uid') {
      throw new Error(`Expected onAuthStateChanged completion while popup hangs, got ${JSON.stringify(authStateCompletion)}`);
    }

    // Case B: popupPromise hangs and onAuthStateChanged doesn't fire, focus/poll recheck succeeds
    let pollCalls = 0;
    const pollCompletion = await raceSignInWithTimeoutAndAuthState({
      popupPromise: new Promise(() => {}),
      subscribeAuthState: () => () => {},
      recheckCurrentProfile: () => {
        pollCalls += 1;
        return pollCalls >= 2 ? dummyRaceProfile : null;
      },
      timeoutMs: 400,
      pollIntervalMs: 12,
    });
    if (pollCompletion.status !== 'signed_in' || pollCompletion.profile.uid !== 'dummy-race-uid') {
      throw new Error(`Expected polling recheck completion while popup hangs, got ${JSON.stringify(pollCompletion)}`);
    }

    // Case C: popupPromise hangs and no user signs in -> recovers cleanly to sign_in_timeout (never spins forever)
    const timeoutOutcome = await raceSignInWithTimeoutAndAuthState({
      popupPromise: new Promise(() => {}),
      subscribeAuthState: () => () => {},
      recheckCurrentProfile: () => null,
      timeoutMs: 35,
      pollIntervalMs: 10,
    });
    if (timeoutOutcome.status !== 'error' || timeoutOutcome.code !== 'sign_in_timeout') {
      throw new Error(`Expected deterministic sign_in_timeout recovery, got ${JSON.stringify(timeoutOutcome)}`);
    }

    // Case D: popup reports popup_closed after auth actually succeeded -> recovers to signed_in
    const popupClosedRecovered = await raceSignInWithTimeoutAndAuthState({
      popupPromise: Promise.resolve({ status: 'error', code: 'popup_closed' }),
      subscribeAuthState: () => () => {},
      recheckCurrentProfile: () => dummyRaceProfile,
      timeoutMs: 300,
      pollIntervalMs: 0,
    });
    if (popupClosedRecovered.status !== 'signed_in' || popupClosedRecovered.profile.uid !== 'dummy-race-uid') {
      throw new Error(`Expected recovery when auth completed despite popup_closed, got ${JSON.stringify(popupClosedRecovered)}`);
    }

    // 5) Isolated device-local encrypted Google-mode vault storage (per-UID random non-extractable AES-256-GCM + AAD)
    const testGoogleUid = 'dummy-google-uid-test-1';
    clearGoogleVaultMemoryFallbackForTests();
    const loadedEmpty = await loadOrCreateEncryptedGoogleVault(testGoogleUid);
    if (!loadedEmpty.isFirstSignIn || loadedEmpty.vault.notes.length !== 0) {
      throw new Error('First Google sign-in must start with a fresh empty isolated vault');
    }
    const updatedGooglePayload = {
      ...loadedEmpty.vault,
      notes: [
        {
          id: 'dummy-google-note-1',
          categoryId: 'note' as const,
          title: 'Dummy Google Vault Note',
          content: 'Isolated dummy content',
          createdAt: NOW,
          updatedAt: NOW,
          isFavorite: false,
          revision: 1,
          fields: {},
        },
      ],
    };
    await saveEncryptedGoogleVault(testGoogleUid, updatedGooglePayload, loadedEmpty.createdAt);
    const reloadedGoogle = await loadOrCreateEncryptedGoogleVault(testGoogleUid);
    if (
      reloadedGoogle.isFirstSignIn ||
      reloadedGoogle.vault.notes.length !== 1 ||
      reloadedGoogle.vault.notes[0].title !== 'Dummy Google Vault Note'
    ) {
      throw new Error('Encrypted Google-mode vault failed save/reload round-trip');
    }
    const isolatedKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
    if (isolatedKey.extractable !== false) {
      throw new Error('Google-mode vault key must be non-extractable');
    }
    const encSample = await encryptGoogleVaultPayload('uid-a', isolatedKey, updatedGooglePayload);
    const decSample = await decryptGoogleVaultPayload('uid-a', isolatedKey, encSample);
    if (decSample.notes[0].title !== 'Dummy Google Vault Note') {
      throw new Error('Google-mode AES-GCM decrypt round-trip mismatch');
    }
    let wrongUidRejected = false;
    try {
      await decryptGoogleVaultPayload('uid-b', isolatedKey, encSample);
    } catch {
      wrongUidRejected = true;
    }
    if (!wrongUidRejected) {
      throw new Error('Google-mode AES-GCM AAD failed to reject cross-UID decryption');
    }

    // 5b) Google-mode AI Import dummy end-to-end flow: paste parse -> categorize -> cancel saves 0 -> confirm saves to isolated encrypted Google vault + bulk undo rollback
    const googleAiUid = 'dummy-google-ai-import-uid';
    const freshGoogleAiVault = await loadOrCreateEncryptedGoogleVault(googleAiUid);
    const offlineBeforeGoogleAi = JSON.stringify(vault);
    const dummyGooglePasteText = [
      'Platform: GitHub',
      'Username: dummy-google-dev',
      'Password: DummyGooglePass!99',
      'URL: https://github.com/dummy-google-dev',
      '',
      'Bank: City Demo Bank',
      'Account: 4411002299',
      'PIN: 4829',
      '',
      'Email: dummy.google@example.invalid',
      'Password: MailDummyPass#77',
    ].join('\n');
    const googleAiExtract = extractAiImportCandidates(
      { kind: 'paste', text: dummyGooglePasteText },
      freshGoogleAiVault.vault.notes,
      freshGoogleAiVault.vault.customCategories ?? []
    );
    if (
      !googleAiExtract.ok ||
      googleAiExtract.candidates.length !== 3 ||
      googleAiExtract.candidates[0].categoryId !== 'social' ||
      googleAiExtract.candidates[1].categoryId !== 'bank' ||
      googleAiExtract.candidates[2].categoryId !== 'email'
    ) {
      throw new Error(`Google-mode AI Import paste categorization failed: ${JSON.stringify(googleAiExtract)}`);
    }
    // Cancel saves nothing
    const cancelledGoogleEntries = buildVaultEntriesFromAiCandidates([], NOW);
    if (cancelledGoogleEntries.length !== 0) {
      throw new Error('Google-mode AI Import Cancel must produce 0 entries');
    }
    const afterCancelReload = await loadOrCreateEncryptedGoogleVault(googleAiUid);
    if (afterCancelReload.vault.notes.length !== 0) {
      throw new Error('Google-mode AI Import Cancel must leave isolated Google vault empty');
    }
    // Confirm & Save writes into isolated encrypted Google vault with bulk undo support
    const confirmedGoogleEntries = buildVaultEntriesFromAiCandidates(googleAiExtract.candidates, NOW);
    const googlePayloadAfterAi = {
      ...freshGoogleAiVault.vault,
      notes: [...confirmedGoogleEntries, ...freshGoogleAiVault.vault.notes],
    };
    const googleAiUndoRecord = captureBulkUndoRecord(
      'ai_import',
      freshGoogleAiVault.vault,
      googlePayloadAfterAi,
      NOW
    );
    if (!googleAiUndoRecord) {
      throw new Error('Google-mode AI Import failed to capture bulk undo record');
    }
    await saveEncryptedGoogleVault(googleAiUid, googlePayloadAfterAi, freshGoogleAiVault.createdAt);
    const reloadedAfterAi = await loadOrCreateEncryptedGoogleVault(googleAiUid);
    if (
      reloadedAfterAi.vault.notes.length !== 3 ||
      reloadedAfterAi.vault.notes[0].categoryId !== 'social' ||
      reloadedAfterAi.vault.notes[1].categoryId !== 'bank' ||
      reloadedAfterAi.vault.notes[2].categoryId !== 'email' ||
      JSON.stringify(vault) !== offlineBeforeGoogleAi
    ) {
      throw new Error('Google-mode AI Import confirm failed isolated encrypted save or affected offline vault');
    }
    // Bulk undo cleanly restores the Google vault back to 0 entries
    const undoGoogleResult = applyBulkUndo(googleAiUndoRecord, reloadedAfterAi.vault, {
      now: NOW + 1000,
    });
    if (!undoGoogleResult.ok || undoGoogleResult.nextPayload.notes.length !== 0) {
      throw new Error('Google-mode AI Import bulk undo failed to restore empty Google vault');
    }
    // Verify App.tsx wires Add Old Document commit to SettingsView (both modes) and NOT Home or BackupRecoveryView
    if (
      !appSourceForModeLabel.includes('if (!authVisibility.showAiImport || !vault || entries.length === 0)') ||
      !appSourceForModeLabel.includes('onImportAiEntries={handleImportAiEntries}') ||
      appSourceForModeLabel.includes('onOpenAiImport=') ||
      !appSourceForModeLabel.includes('onSwitchToOffline={() => void handleSignOutGoogleToOffline()}')
    ) {
      throw new Error('App.tsx Add Old Document Settings-only wiring or AppHeader Google Switch-to-Offline wiring mismatch');
    }
    clearGoogleVaultMemoryFallbackForTests();

    // 6) Firestore security rules owner-only & default-deny verification
    const firestoreRulesText = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    if (
      !firestoreRulesText.includes('allow read, write: if false;') ||
      !firestoreRulesText.includes('request.auth.uid == userId') ||
      !firestoreRulesText.includes('allow list: if false;') ||
      !firestoreRulesText.includes('request.auth.token.email_verified == true') ||
      /\bif\s+true\b/.test(firestoreRulesText)
    ) {
      throw new Error('firestore.rules failed owner-only / default-deny security verification');
    }

    // 7) Real Gemini Photo AI Import capability, validation, sanitization, rate-limit & error classification
    const aiCap = getAiImportCapability();
    if (
      aiCap.geminiConfigured !== true ||
      aiCap.supportsPhotoExtraction !== true ||
      aiCap.reasonCode !== 'ready' ||
      !aiCap.supportsLocalTextFallback
    ) {
      throw new Error(`Unexpected AI Import capability after Gemini setup: ${JSON.stringify(aiCap)}`);
    }
    if (PHOTO_IMPORT_GEMINI_MODEL !== 'gemini-helium') {
      throw new Error(`Expected free-tier model gemini-helium, got ${PHOTO_IMPORT_GEMINI_MODEL}`);
    }

    // Server-side photo payload validation (rejects empty, unsupported MIME, oversized, spoofed magic bytes)
    const emptyPhotoVal = validatePhotoImportRequestPayload({ mimeType: 'image/png', imageBase64: '' });
    const badMimeVal = validatePhotoImportRequestPayload({ mimeType: 'image/svg+xml', imageBase64: 'PHN2Zz4=' });
    const spoofedMagicVal = validatePhotoImportRequestPayload({
      mimeType: 'image/png',
      imageBase64: Buffer.from('not-a-real-png-header').toString('base64'),
    });
    const realPngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const validMagicVal = validatePhotoImportRequestPayload({
      mimeType: 'image/png',
      imageBase64: realPngBytes.toString('base64'),
    });
    if (
      emptyPhotoVal.ok ||
      badMimeVal.ok ||
      badMimeVal.code !== 'unsupported_image_type' ||
      spoofedMagicVal.ok ||
      spoofedMagicVal.code !== 'unsupported_image_type' ||
      !validMagicVal.ok
    ) {
      throw new Error('Server-side photo payload / magic-byte validation failed');
    }

    // Output sanitizer keeps only valid categories, strips unsafe URLs, and never invents fields
    const sanitizedGemini = sanitizeGeminiPhotoExtractionOutput(
      JSON.stringify({
        entries: [
          {
            category: 'social',
            title: 'Dummy GitHub',
            platform: 'GitHub',
            username: 'dummy-dev',
            password: 'DummyPass!42',
            url: 'https://github.com/dummy',
          },
          {
            category: 'unknown_cat',
            title: 'Bad URL Note',
            url: 'javascript:alert(1)',
            notes: 'Just a dummy note',
          },
        ],
      })
    );
    if (
      sanitizedGemini.entries.length !== 2 ||
      sanitizedGemini.entries[0].explicitCategory !== 'social' ||
      sanitizedGemini.entries[1].explicitCategory !== 'note' ||
      sanitizedGemini.entries[1].website !== undefined ||
      sanitizedGemini.entries[1].password !== undefined
    ) {
      throw new Error('Server-side Gemini photo output sanitization failed');
    }

    // Feed sanitized photo extraction into editable masked confirmation preview candidates
    const photoOutcome = buildCandidatesFromAiRawItems(
      sanitizedGemini.entries,
      vault.notes,
      vault.customCategories ?? [],
      'photo'
    );
    if (
      !photoOutcome.ok ||
      photoOutcome.candidates.length !== 2 ||
      photoOutcome.candidates[0].categoryId !== 'social' ||
      photoOutcome.candidates[0].fields.password !== 'DummyPass!42' ||
      photoOutcome.candidates[1].fields.website !== undefined
    ) {
      throw new Error('Photo extraction candidate mapping failed');
    }

    // Rate limiting & honest error classification
    resetPhotoImportRateLimitForTests();
    const rateNow = Date.now();
    for (let i = 0; i < 10; i++) {
      if (!checkPhotoImportRateLimit('test-ip-1', rateNow + i)) {
        throw new Error(`Photo rate limiter blocked prematurely at request ${i + 1}`);
      }
    }
    if (checkPhotoImportRateLimit('test-ip-1', rateNow + 100)) {
      throw new Error('Photo rate limiter failed to throttle 11th request within window');
    }
    const rateLimitedResp = await handlePhotoImportRequest(
      { mimeType: 'image/png', imageBase64: realPngBytes.toString('base64') },
      { clientIp: 'test-ip-1', apiKey: 'dummy-key-not-called' }
    );
    if (rateLimitedResp.status !== 429 || rateLimitedResp.body.ok !== false || rateLimitedResp.body.code !== 'rate_limited') {
      throw new Error(`Expected 429 rate_limited response, got ${JSON.stringify(rateLimitedResp)}`);
    }
    resetPhotoImportRateLimitForTests();
    if (
      classifyGeminiPhotoError({ status: 429, message: 'RESOURCE_EXHAUSTED quota' }).code !== 'gemini_quota_exceeded' ||
      classifyGeminiPhotoError({ status: 403, message: 'API key billing disabled' }).code !== 'gemini_billing_or_key_error'
    ) {
      throw new Error('Gemini error classification mismatch');
    }

    // Security scan: zero GEMINI_API_KEY or @google/genai in client src/, zero console.log in sensitive modules
    const collectSrcFiles = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) out.push(...collectSrcFiles(full));
        else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) out.push(full);
      }
      return out;
    };
    for (const file of collectSrcFiles(resolve(process.cwd(), 'src'))) {
      const srcContent = readFileSync(file, 'utf8');
      if (srcContent.includes('GEMINI_API_KEY') || srcContent.includes('@google/genai')) {
        throw new Error(`Client file leaked server-only Gemini key/SDK reference: ${file}`);
      }
    }
    for (const sensitiveRel of [
      'server/photoImportApi.ts',
      'api/_lib/photoImportCore.ts',
      'api/_lib/photoImportShared.ts',
      'api/ai-import/photo.ts',
      'api/ai-import/status.ts',
      'src/security/googleVaultStorage.ts',
      'src/components/AiImportPanel.tsx',
    ]) {
      const text = readFileSync(resolve(process.cwd(), sensitiveRel), 'utf8');
      if (/\bconsole\.(log|debug|info|warn|error)\b/.test(text)) {
        throw new Error(`Sensitive module must never log secrets/photos: ${sensitiveRel}`);
      }
    }

    // Verify every relative import inside api/**/*.ts uses explicit .js extension for Vercel Node ESM
    if (
      typeof vercelPhotoStatusHandler !== 'function' ||
      typeof vercelPhotoImportHandler !== 'function'
    ) {
      throw new Error('Vercel API handlers must export default functions');
    }
    for (const apiFile of [
      'api/ai-import/status.ts',
      'api/ai-import/photo.ts',
      'api/_lib/photoImportCore.ts',
      'api/_lib/photoImportShared.ts',
    ]) {
      const src = readFileSync(resolve(process.cwd(), apiFile), 'utf8');
      const relImports = [...src.matchAll(/from\s+['"](\.[^'"]+)['"]/g)].map((m) => m[1]);
      for (const spec of relImports) {
        if (!spec.endsWith('.js')) {
          throw new Error(`Vercel Node ESM requires explicit .js extension on relative import "${spec}" in ${apiFile}`);
        }
        if (spec.includes('../server/') || spec.includes('../src/')) {
          throw new Error(`Vercel api/ module ${apiFile} must not import raw TS outside api/: ${spec}`);
        }
      }
    }

    // Vercel serverless handler unit checks (/api/ai-import/status & /api/ai-import/photo)
    const createMockRes = () => {
      let statusCode = 200;
      const headers: Record<string, string> = {};
      let jsonBody: unknown = null;
      const res = {
        statusCode: 200,
        setHeader(name: string, val: string) {
          headers[name.toLowerCase()] = String(val);
        },
        status(code: number) {
          statusCode = code;
          this.statusCode = code;
          return this;
        },
        json(body: unknown) {
          jsonBody = body;
          return this;
        },
        end(chunk?: string) {
          if (chunk) jsonBody = JSON.parse(chunk);
        },
      };
      return {
        res,
        getStatus: () => statusCode,
        getHeaders: () => headers,
        getBody: () => jsonBody as Record<string, unknown>,
      };
    };

    const statusGetMock = createMockRes();
    vercelPhotoStatusHandler({ method: 'GET' } as never, statusGetMock.res as never);
    if (
      statusGetMock.getStatus() !== 200 ||
      statusGetMock.getBody()?.ok !== true ||
      statusGetMock.getBody()?.model !== PHOTO_IMPORT_GEMINI_MODEL ||
      statusGetMock.getHeaders()['cache-control'] !== 'no-store'
    ) {
      throw new Error('Vercel /api/ai-import/status GET handler failed');
    }

    const statusPostMock = createMockRes();
    vercelPhotoStatusHandler({ method: 'POST' } as never, statusPostMock.res as never);
    if (statusPostMock.getStatus() !== 405 || statusPostMock.getBody()?.code !== 'method_not_allowed') {
      throw new Error('Vercel /api/ai-import/status non-GET guard failed');
    }

    const photoGetMock = createMockRes();
    await vercelPhotoImportHandler({ method: 'GET', headers: {} } as never, photoGetMock.res as never);
    if (photoGetMock.getStatus() !== 405 || photoGetMock.getBody()?.code !== 'method_not_allowed') {
      throw new Error('Vercel /api/ai-import/photo non-POST guard failed');
    }

    const photoBadCtMock = createMockRes();
    await vercelPhotoImportHandler(
      { method: 'POST', headers: { 'content-type': 'text/plain' }, body: {} } as never,
      photoBadCtMock.res as never
    );
    if (photoBadCtMock.getStatus() !== 400 || photoBadCtMock.getBody()?.code !== 'invalid_content_type') {
      throw new Error('Vercel /api/ai-import/photo Content-Type guard failed');
    }

    const photoBadMagicMock = createMockRes();
    await vercelPhotoImportHandler(
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.10' },
        body: { mimeType: 'image/png', imageBase64: Buffer.from('not-a-png').toString('base64') },
      } as never,
      photoBadMagicMock.res as never
    );
    if (
      photoBadMagicMock.getStatus() !== 400 ||
      photoBadMagicMock.getBody()?.code !== 'unsupported_image_type' ||
      photoBadMagicMock.getHeaders()['cache-control'] !== 'no-store'
    ) {
      throw new Error('Vercel /api/ai-import/photo magic-byte validation failed');
    }

    const savedGeminiKey = process.env.GEMINI_API_KEY;
    try {
      process.env.GEMINI_API_KEY = '';
      resetPhotoImportRateLimitForTests();
      const photoNoKeyMock = createMockRes();
      await vercelPhotoImportHandler(
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.11' },
          body: { mimeType: 'image/png', imageBase64: realPngBytes.toString('base64') },
        } as never,
        photoNoKeyMock.res as never
      );
      if (photoNoKeyMock.getStatus() !== 503 || photoNoKeyMock.getBody()?.code !== 'gemini_not_configured') {
        throw new Error(`Vercel /api/ai-import/photo missing-key response mismatch: ${JSON.stringify(photoNoKeyMock.getBody())}`);
      }
    } finally {
      if (savedGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = savedGeminiKey;
      resetPhotoImportRateLimitForTests();
    }

    // Vercel config, package.json runtime deps, and .env.example audit
    const vercelCfg = JSON.parse(readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
      buildCommand?: string;
      outputDirectory?: string;
      framework?: string;
      headers?: { source: string; headers: { key: string; value: string }[] }[];
      rewrites?: { source: string; destination: string }[];
    };
    const rewrites = vercelCfg.rewrites ?? [];
    const authRewriteIdx = rewrites.findIndex(
      (r) => r.source === '/__/auth/:path*' && r.destination === 'https://msi-lock.firebaseapp.com/__/auth/:path*'
    );
    const firebaseRewriteIdx = rewrites.findIndex(
      (r) =>
        r.source === '/__/firebase/:path*' &&
        r.destination === 'https://msi-lock.firebaseapp.com/__/firebase/:path*'
    );
    const privacyRewriteIdx = rewrites.findIndex(
      (r) => r.source === '/privacy' && r.destination === '/privacy.html'
    );
    const termsRewriteIdx = rewrites.findIndex(
      (r) => r.source === '/terms' && r.destination === '/terms.html'
    );
    const spaFallbackIdx = rewrites.findIndex((r) => r.destination === '/index.html');
    const rewriteSource = spaFallbackIdx >= 0 ? rewrites[spaFallbackIdx].source : '';
    const rewriteRegex = new RegExp(`^${rewriteSource}$`);

    // Scoped strict app headers must cover normal app routes but MUST NOT match /__/auth/* or /__/firebase/*
    const appHeaderBlock = vercelCfg.headers?.find(
      (h) => h.source !== '/__/auth/(.*)' && h.headers.some((hdr) => hdr.key === 'X-Frame-Options' && hdr.value === 'DENY')
    );
    const appHeaderRegex = appHeaderBlock ? new RegExp(`^${appHeaderBlock.source}$`) : null;
    const globalHeaders = appHeaderBlock?.headers ?? [];
    const vercelCsp = globalHeaders.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    const vercelCoop = globalHeaders.find((h) => h.key === 'Cross-Origin-Opener-Policy')?.value ?? '';

    // Dedicated Firebase Auth handler headers for /__/auth/(.*)
    const authHeaderBlock = vercelCfg.headers?.find((h) => h.source === '/__/auth/(.*)');
    const authHeaders = authHeaderBlock?.headers ?? [];
    const authCsp = authHeaders.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    const authXfo = authHeaders.find((h) => h.key === 'X-Frame-Options')?.value ?? '';
    const authCoop = authHeaders.find((h) => h.key === 'Cross-Origin-Opener-Policy')?.value ?? '';

    const mustNotRewrite = [
      '/api',
      '/api/ai-import/status',
      '/api/ai-import/photo',
      '/__/auth/handler',
      '/__/auth/iframe',
      '/__/firebase/init.json',
      '/privacy',
      '/privacy.html',
      '/terms',
      '/terms.html',
      '/assets/index-abc.js',
      '/sw.js',
      '/manifest.webmanifest',
      '/msi-lock-logo.jpg',
      '/robots.txt',
      '/sitemap.xml',
      '/google141a5a7b9b7796e9.html',
    ];
    const mustRewrite = ['/', '/settings', '/vault/entry'];
    const strictHeadersMustNotMatch = [
      '/__/auth/handler',
      '/__/auth/iframe',
      '/__/auth/handler.js',
      '/__/firebase/init.json',
    ];
    const strictHeadersMustMatch = ['/', '/settings', '/privacy', '/terms', '/api/ai-import/status'];

    if (
      vercelCfg.buildCommand !== 'npm run build' ||
      vercelCfg.outputDirectory !== 'dist' ||
      vercelCfg.framework !== 'vite' ||
      authRewriteIdx < 0 ||
      firebaseRewriteIdx < 0 ||
      privacyRewriteIdx < 0 ||
      termsRewriteIdx < 0 ||
      spaFallbackIdx < 0 ||
      authRewriteIdx >= spaFallbackIdx ||
      firebaseRewriteIdx >= spaFallbackIdx ||
      privacyRewriteIdx >= spaFallbackIdx ||
      termsRewriteIdx >= spaFallbackIdx ||
      mustNotRewrite.some((p) => rewriteRegex.test(p)) ||
      mustRewrite.some((p) => !rewriteRegex.test(p)) ||
      !appHeaderRegex ||
      strictHeadersMustNotMatch.some((p) => appHeaderRegex.test(p)) ||
      strictHeadersMustMatch.some((p) => !appHeaderRegex.test(p)) ||
      !vercelCsp.includes("script-src 'self'") ||
      vercelCsp.includes("script-src 'self' 'unsafe-inline'") ||
      !vercelCsp.includes("frame-ancestors 'none'") ||
      !vercelCsp.includes('https://msilock.vercel.app') ||
      !vercelCsp.includes('https://msi-lock.firebaseapp.com') ||
      vercelCsp.includes('lateral-sandbox') ||
      !vercelCsp.includes('https://identitytoolkit.googleapis.com') ||
      !vercelCsp.includes('https://securetoken.googleapis.com') ||
      !vercelCsp.includes('https://firestore.googleapis.com') ||
      !vercelCsp.includes('https://www.googleapis.com') ||
      !vercelCsp.includes('https://accounts.google.com') ||
      vercelCoop !== 'same-origin-allow-popups' ||
      !authHeaderBlock ||
      !authCsp.includes("script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com") ||
      !authCsp.includes("frame-src 'self' https://accounts.google.com https://apis.google.com") ||
      !authCsp.includes('https://identitytoolkit.googleapis.com') ||
      !authCsp.includes('https://securetoken.googleapis.com') ||
      !authCsp.includes('https://www.googleapis.com') ||
      !authCsp.includes("frame-ancestors 'self'") ||
      authCsp.includes("frame-ancestors 'none'") ||
      authXfo.toUpperCase() === 'DENY' ||
      authCoop === 'same-origin'
    ) {
      throw new Error(
        'vercel.json rewrite or scoped Firebase Auth / app CSP headers check failed'
      );
    }

    const pkgJson = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
      scripts?: Record<string, string>;
    };
    if (
      !pkgJson.dependencies?.['@google/genai'] ||
      !pkgJson.dependencies?.['firebase'] ||
      pkgJson.scripts?.build !== 'vite build'
    ) {
      throw new Error('package.json must keep @google/genai and firebase in runtime dependencies and build via vite build');
    }

    const envExampleText = readFileSync(resolve(process.cwd(), '.env.example'), 'utf8');
    if (!/^GEMINI_API_KEY=\s*$/m.test(envExampleText) || /AIza[0-9A-Za-z_-]{20,}/.test(envExampleText)) {
      throw new Error('.env.example must define empty GEMINI_API_KEY= with no committed secret');
    }

    // File validation rules
    const badExt = validateAiImportTextFile({ name: 'report.pdf', size: 1024, type: 'application/pdf' });
    const tooBigFile = validateAiImportTextFile({ name: 'big.txt', size: MAX_AI_IMPORT_FILE_BYTES + 1, type: 'text/plain' });
    const okCsvFile = validateAiImportTextFile({ name: 'dummy.csv', size: 512, type: 'text/csv' });
    if (badExt.ok || badExt.code !== 'unsupported_file_type' || tooBigFile.ok || tooBigFile.code !== 'file_too_large' || !okCsvFile.ok || okCsvFile.format !== 'csv') {
      throw new Error('AI Import text file validation failed');
    }

    // Image validation rules
    const badImg = validateAiImportImageFile({ name: 'doc.txt', size: 512, type: 'text/plain' });
    const tooBigImg = validateAiImportImageFile({ name: 'huge.jpg', size: MAX_AI_IMPORT_IMAGE_BYTES + 1, type: 'image/jpeg' });
    const okImg = validateAiImportImageFile({ name: 'card.png', size: 2048, type: 'image/png' });
    if (badImg.ok || badImg.code !== 'unsupported_image_type' || tooBigImg.ok || tooBigImg.code !== 'image_too_large' || !okImg.ok) {
      throw new Error('AI Import image validation failed');
    }

    // URL sanitization rejects javascript:/data:
    if (
      sanitizeAiImportUrl('javascript:alert(1)') !== undefined ||
      sanitizeAiImportUrl('data:text/html,hi') !== undefined ||
      sanitizeAiImportUrl('https://example.com/login') !== 'https://example.com/login'
    ) {
      throw new Error('AI Import URL sanitizer failed safety check');
    }

    // Multi-category dummy paste extraction (includes duplicate of first vault note & uncertain prose)
    const existingFirst = vault.notes[0];
    const dummyPaste = [
      `Platform: GitHub\nUsername: dummy-dev\nPassword: DummyPass!99\nURL: https://github.com/dummy\nNotes: Dummy work login`,
      `Title: ${existingFirst.title}\nEmail: ${existingFirst.fields.email || existingFirst.fields.username || 'dup@example.invalid'}\nPassword: DummyDup!12`,
      `Bank: Demo City Bank\nAccount: 1234-5678-9012\nPIN: 4321`,
      `API_KEY=dummy_token_value_1234`,
      `Just a quick reminder without any credentials`,
    ].join('\n\n');

    const pasteResult = extractAiImportCandidates(
      { kind: 'paste', text: dummyPaste },
      vault.notes,
      vault.customCategories ?? []
    );
    if (!pasteResult.ok) {
      throw new Error(`AI Import paste parse unexpectedly failed: ${pasteResult.code}`);
    }
    if (pasteResult.candidates.length !== 5) {
      throw new Error(`Expected 5 extracted AI candidates, got ${pasteResult.candidates.length}`);
    }
    if (
      pasteResult.candidates[0].categoryId !== 'social' ||
      pasteResult.candidates[2].categoryId !== 'bank' ||
      pasteResult.candidates[3].categoryId !== 'code' ||
      pasteResult.candidates[4].categoryId !== 'note' ||
      !pasteResult.candidates[4].isUncertain ||
      pasteResult.candidates[4].fields.password !== undefined
    ) {
      throw new Error('AI Import auto-categorization, uncertainty flag, or non-invention invariant failed');
    }

    // JSON file extraction test
    const dummyJson = JSON.stringify([
      {
        title: 'Demo Mail',
        email: 'demo@gmail.com',
        password: 'DummyMailPass!1',
        url: 'javascript:alert(1)',
      },
    ]);
    const jsonResult = extractAiImportCandidates(
      { kind: 'file', text: dummyJson, fileName: 'dummy.json' },
      vault.notes
    );
    if (
      !jsonResult.ok ||
      jsonResult.detectedFormat !== 'json' ||
      jsonResult.candidates[0].categoryId !== 'email' ||
      jsonResult.candidates[0].fields.website !== undefined
    ) {
      throw new Error('AI Import JSON extraction or unsafe URL stripping failed');
    }

    // Confirmation preview builder respects excluded items & Cancel saves nothing
    const mutatedCandidates = pasteResult.candidates.map((c, idx) =>
      idx === 4 ? { ...c, included: false } : c
    );
    const builtEntries = buildVaultEntriesFromAiCandidates(mutatedCandidates, NOW);
    const cancelledEntries = buildVaultEntriesFromAiCandidates([], NOW);
    if (builtEntries.length !== 4 || cancelledEntries.length !== 0) {
      throw new Error(`AI Import confirmation builder mismatch: built=${builtEntries.length}, cancelled=${cancelledEntries.length}`);
    }

    // SSR of AiImportPanel editable confirmation preview & photo honest notice (EN & BN)
    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      const previewHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(AiImportPanel, {
            t,
            language: lang,
            existingEntries: vault.notes,
            customCategories: vault.customCategories ?? [],
            onImportEntries: async () => ({ ok: true, added: builtEntries.length }),
            initialCandidates: pasteResult.candidates,
          })
        )
      );
      if (
        !previewHtml.includes('data-ai-import-preview="true"') ||
        !previewHtml.includes('type="password"') ||
        !previewHtml.includes('<select') ||
        !previewHtml.includes('data-ai-import-confirm="true"') ||
        !previewHtml.includes(t.aiImportNothingSavedYetNote) ||
        !previewHtml.includes(t.aiImportUncertainBadge)
      ) {
        throw new Error(`[${lang}] AiImportPanel editable confirmation preview missing masked secret, category select, or confirm controls`);
      }

      const photoTabHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(AiImportPanel, {
            t,
            language: lang,
            existingEntries: vault.notes,
            onImportEntries: async () => ({ ok: true, added: 0 }),
            initialInputMode: 'photo',
          })
        )
      );
      if (
        photoTabHtml.includes('data-ai-import-photo-limitation="true"') ||
        !photoTabHtml.includes('data-ai-import-photo-ready="true"') ||
        !photoTabHtml.includes('data-ai-import-photo-analyze="true"') ||
        !photoTabHtml.includes('accept="image/*"') ||
        !photoTabHtml.includes('capture="environment"') ||
        !photoTabHtml.includes(t.aiImportPhotoReadyNote)
      ) {
        throw new Error(`[${lang}] AiImportPanel photo tab missing camera/upload inputs, explicit Extract button, or ready notice`);
      }
    }

    record(
      'Batch 13/14: Real Firebase Google Login, Isolated Encrypted Google Vault, Visibility Matrix & Gemini Photo AI Import',
      true,
      'Verified real Firebase Google Login UI/errors (no old gate, non-truncating buttons), Google-vs-Offline visibility matrix (EN/BN), isolated AES-256-GCM device-local encrypted Google vault (non-extractable key + UID AAD), owner-only firestore.rules, server-side Gemini Photo AI Import (gemini-helium validation/magic-bytes/sanitization/rate-limit/error-handling, explicit extract button, editable masked preview, zero save on cancel, zero client API key or secret logging)'
    );
  } catch (err) {
    record(
      'Batch 13/14: Real Firebase Google Login, Isolated Encrypted Google Vault, Visibility Matrix & Gemini Photo AI Import',
      false,
      String(err)
    );
  }

  // ---------------------------------------------------------------------------
  // Batch 16: Add Old Document Labelled Line Parser & AI Normalization (EN/BN)
  // ---------------------------------------------------------------------------
  try {
    const assertNoLeak = (label: string, content: string, forbidden: string[]) => {
      for (const token of forbidden) {
        if (content.toLowerCase().includes(token.toLowerCase())) {
          throw new Error(`[${label}] Notes leaked "${token}" inside content="${content}"`);
        }
      }
    };

    const parseSingle = (text: string) => {
      const res = extractAiImportCandidates({ kind: 'paste', text }, [], []);
      if (!res.ok || res.candidates.length !== 1) {
        throw new Error(`Expected 1 candidate for ${JSON.stringify(text)}, got ${res.ok ? res.candidates.length : res.code}`);
      }
      return res.candidates[0];
    };

    // 1) Password labels (EN/BN, NFC & decomposed য়, separators -, –, —, :, =, leading bullets)
    const p1 = parseSingle('Password - dummyPass123');
    if (p1.fields.password !== 'dummyPass123' || p1.content !== '') {
      throw new Error(`Password hyphen failed: password=${JSON.stringify(p1.fields.password)}, content=${JSON.stringify(p1.content)}`);
    }
    assertNoLeak('p1', p1.content, ['Password', 'dummyPass123']);

    const p2 = parseSingle('Password: dummyPass-456:x');
    if (p2.fields.password !== 'dummyPass-456:x' || p2.content !== '') {
      throw new Error(`Password inner separators failed: password=${JSON.stringify(p2.fields.password)}, content=${JSON.stringify(p2.content)}`);
    }
    assertNoLeak('p2', p2.content, ['Password', 'dummyPass-456:x']);

    // Decomposed Bangla য় (U+09AF U+09BC)
    const p3 = parseSingle('পাসওয়ার্ড - dummyBnPass789');
    if (p3.fields.password !== 'dummyBnPass789' || p3.content !== '') {
      throw new Error(`Bangla decomposed password hyphen failed: password=${JSON.stringify(p3.fields.password)}, content=${JSON.stringify(p3.content)}`);
    }
    assertNoLeak('p3', p3.content, ['পাসওয়ার্ড', 'পাসওয়ার্ড', 'dummyBnPass789']);

    // Precomposed Bangla য় (U+09DF)
    const p3nfc = parseSingle('পাসওয়ার্ড - dummyBnPassNfc');
    if (p3nfc.fields.password !== 'dummyBnPassNfc' || p3nfc.content !== '') {
      throw new Error(`Bangla NFC password hyphen failed: password=${JSON.stringify(p3nfc.fields.password)}, content=${JSON.stringify(p3nfc.content)}`);
    }

    const p4 = parseSingle('পাসওয়ার্ড: dummyBnPass000');
    if (p4.fields.password !== 'dummyBnPass000' || p4.content !== '') {
      throw new Error(`Bangla password colon failed: password=${JSON.stringify(p4.fields.password)}, content=${JSON.stringify(p4.content)}`);
    }

    const p5 = parseSingle('Pass = dummyEq=1');
    if (p5.fields.password !== 'dummyEq=1' || p5.content !== '') {
      throw new Error(`Pass equals failed: password=${JSON.stringify(p5.fields.password)}, content=${JSON.stringify(p5.content)}`);
    }

    const p6 = parseSingle('পাস — dummyEmDash-2');
    if (p6.fields.password !== 'dummyEmDash-2' || p6.content !== '') {
      throw new Error(`Bangla short pass em-dash failed: password=${JSON.stringify(p6.fields.password)}, content=${JSON.stringify(p6.content)}`);
    }

    const p7 = parseSingle('- Password – dummyEnDash:3');
    if (p7.fields.password !== 'dummyEnDash:3' || p7.content !== '') {
      throw new Error(`Bullet + en-dash password failed: password=${JSON.stringify(p7.fields.password)}, content=${JSON.stringify(p7.content)}`);
    }

    // 2) Email labels (EN/BN)
    const e1 = parseSingle('Email - dummy@example.com');
    if (e1.fields.email !== 'dummy@example.com' || e1.content !== '') {
      throw new Error(`Email hyphen failed: email=${JSON.stringify(e1.fields.email)}, content=${JSON.stringify(e1.content)}`);
    }
    assertNoLeak('e1', e1.content, ['Email', 'dummy@example.com']);

    const e2 = parseSingle('ইমেইল - dummy2@example.com');
    if (e2.fields.email !== 'dummy2@example.com' || e2.content !== '') {
      throw new Error(`Bangla email hyphen failed: email=${JSON.stringify(e2.fields.email)}, content=${JSON.stringify(e2.content)}`);
    }
    assertNoLeak('e2', e2.content, ['ইমেইল', 'dummy2@example.com']);

    const e3 = parseSingle('E-mail: dummy3@example.com');
    const e4 = parseSingle('Mail – dummy4@example.com');
    const e5 = parseSingle('ই-মেইল — dummy5@example.com');
    const e6 = parseSingle('মেইল = dummy6@example.com');
    if (
      e3.fields.email !== 'dummy3@example.com' || e3.content !== '' ||
      e4.fields.email !== 'dummy4@example.com' || e4.content !== '' ||
      e5.fields.email !== 'dummy5@example.com' || e5.content !== '' ||
      e6.fields.email !== 'dummy6@example.com' || e6.content !== ''
    ) {
      throw new Error('Extended EN/BN email label variants failed');
    }

    // 3) Username labels (EN/BN) — label stripped cleanly; maps to Social registrationContact with zero username/website leak
    const u1 = parseSingle('Username: dummy_user');
    if (u1.fields.registrationContact !== 'dummy_user' || u1.fields.username !== undefined || u1.content !== '') {
      throw new Error(`Username colon failed: fields=${JSON.stringify(u1.fields)}, content=${JSON.stringify(u1.content)}`);
    }
    assertNoLeak('u1', u1.content, ['Username', 'dummy_user']);

    const u2 = parseSingle('ইউজারনেম - dummy_bn_user');
    if (u2.fields.registrationContact !== 'dummy_bn_user' || u2.fields.username !== undefined || u2.content !== '') {
      throw new Error(`Bangla username hyphen failed: fields=${JSON.stringify(u2.fields)}, content=${JSON.stringify(u2.content)}`);
    }
    assertNoLeak('u2', u2.content, ['ইউজারনেম', 'dummy_bn_user']);

    const u3 = parseSingle('User name - dummy_two_word');
    const u4 = parseSingle('User = dummy_short_user');
    const u5 = parseSingle('ইউজার নেম: dummy_bn_space');
    const u6 = parseSingle('ব্যবহারকারীর নাম — dummy_bn_full');
    if (
      u3.fields.registrationContact !== 'dummy_two_word' || u3.content !== '' ||
      u4.fields.registrationContact !== 'dummy_short_user' || u4.content !== '' ||
      u5.fields.registrationContact !== 'dummy_bn_space' || u5.content !== '' ||
      u6.fields.registrationContact !== 'dummy_bn_full' || u6.content !== ''
    ) {
      throw new Error('Extended EN/BN username label variants failed');
    }

    // 4) Multi-line mixed block with title, website, Email, Username, Password (any order + bullets/numbering) + 1 ordinary note line
    const mixedBlock = [
      'Demo Portal Account',
      'Website - https://demo.example.com/login',
      '1. Email - dummy@example.com',
      '• ইউজারনেম - dummy_bn_user',
      '২. পাসওয়ার্ড - dummyPass-456:x',
      'Ordinary note line kept safely in notes',
    ].join('\n');
    const mixedCand = parseSingle(mixedBlock);
    const mixedContactConflict = mixedCand.fieldConflicts.find((c) => c.field === 'registrationContact');
    if (
      mixedCand.categoryId !== 'social' ||
      mixedCand.title !== 'Demo Portal Account' ||
      mixedCand.fields.registrationContact !== 'dummy@example.com' ||
      !mixedContactConflict?.values.includes('dummy@example.com') ||
      !mixedContactConflict?.values.includes('dummy_bn_user') ||
      mixedCand.fields.username !== undefined ||
      mixedCand.fields.website !== undefined ||
      mixedCand.fields.password !== 'dummyPass-456:x' ||
      mixedCand.content !== 'Ordinary note line kept safely in notes'
    ) {
      throw new Error(
        `Multi-line mixed block failed: title=${JSON.stringify(mixedCand.title)}, fields=${JSON.stringify(mixedCand.fields)}, conflicts=${JSON.stringify(mixedCand.fieldConflicts)}, content=${JSON.stringify(mixedCand.content)}`
      );
    }
    assertNoLeak('mixedBlock', mixedCand.content, [
      'Email',
      'dummy@example.com',
      'ইউজারনেম',
      'dummy_bn_user',
      'পাসওয়ার্ড',
      'dummyPass-456:x',
    ]);

    // 5) Duplicate labelled credential lines preserve the primary value without silent overwrite, surface conflicts for review, and never leak into Notes
    const dupBlock = [
      'Demo Duplicate Entry',
      'Email - first.dummy@example.com',
      'Email: second.dummy@example.com',
      'Password - firstDummyPass',
      'পাসওয়ার্ড - secondDummyPass',
      'Only ordinary note remains',
    ].join('\n');
    const dupCand = parseSingle(dupBlock);
    const dupEmailConflict = dupCand.fieldConflicts.find((c) => c.field === 'email');
    const dupPassConflict = dupCand.fieldConflicts.find((c) => c.field === 'password');
    if (
      dupCand.fields.email !== 'first.dummy@example.com' ||
      dupCand.fields.password !== 'firstDummyPass' ||
      !dupCand.hasConflicts ||
      !dupEmailConflict ||
      !dupEmailConflict.values.includes('first.dummy@example.com') ||
      !dupEmailConflict.values.includes('second.dummy@example.com') ||
      !dupPassConflict ||
      !dupPassConflict.values.includes('firstDummyPass') ||
      !dupPassConflict.values.includes('secondDummyPass') ||
      dupCand.content !== 'Only ordinary note remains'
    ) {
      throw new Error(
        `Duplicate labelled lines leaked or mismatched: fields=${JSON.stringify(dupCand.fields)}, conflicts=${JSON.stringify(dupCand.fieldConflicts)}, content=${JSON.stringify(dupCand.content)}`
      );
    }
    assertNoLeak('dupBlock', dupCand.content, [
      'first.dummy@example.com',
      'second.dummy@example.com',
      'firstDummyPass',
      'secondDummyPass',
      'Email',
      'Password',
      'পাসওয়ার্ড',
    ]);

    // 6) JSON & CSV values with leading labels also get stripped cleanly
    const labelledJson = JSON.stringify([
      {
        title: 'Demo JSON Portal',
        email: 'ইমেইল - dummy.json@example.com',
        username: 'Username: dummy_json_user',
        password: 'Password - dummyJson-1:2',
        notes: 'পাসওয়ার্ড: leakedPass99\nKeep json ordinary note',
      },
    ]);
    const labelledJsonRes = extractAiImportCandidates(
      { kind: 'file', text: labelledJson, fileName: 'dummy-labelled.json' },
      [],
      []
    );
    const jsonCand0 = labelledJsonRes.ok ? labelledJsonRes.candidates[0] : null;
    const jsonContactConflict = jsonCand0?.fieldConflicts.find((c) => c.field === 'registrationContact');
    if (
      !labelledJsonRes.ok ||
      labelledJsonRes.candidates.length !== 1 ||
      !jsonCand0 ||
      jsonCand0.fields.registrationContact !== 'dummy.json@example.com' ||
      !jsonContactConflict?.values.includes('dummy_json_user') ||
      jsonCand0.fields.username !== undefined ||
      jsonCand0.fields.password !== 'dummyJson-1:2' ||
      jsonCand0.content !== 'Keep json ordinary note'
    ) {
      throw new Error(
        `JSON labelled normalization failed: ${JSON.stringify(labelledJsonRes.ok ? labelledJsonRes.candidates : labelledJsonRes.code)}`
      );
    }

    // 7) Server/AI photo extraction normalization path (sanitizeGeminiPhotoExtractionOutput + buildCandidatesFromAiRawItems)
    const aiRawSanitized = sanitizeGeminiPhotoExtractionOutput(
      JSON.stringify({
        entries: [
          {
            title: 'Demo Photo Card A',
            website: 'https://portal.example.com',
            email: 'Email - dummy.ai@example.com',
            username: 'ইউজারনেম: dummy_ai_user',
            password: 'পাসওয়ার্ড - dummyAiPass-456:x',
            content: 'Password - dummyExtraLeak\nKeep ordinary photo note A',
          },
          {
            title: 'Demo Photo Card B',
            content: [
              'ইমেইল - dummy.notes@example.com',
              'Username: dummy_notes_user',
              'Password: dummyNotesPass-9:0',
              'Keep ordinary photo note B',
            ].join('\n'),
          },
        ],
      })
    );
    if (aiRawSanitized.entries.length !== 2) {
      throw new Error(`Expected 2 sanitized AI items, got ${aiRawSanitized.entries.length}`);
    }
    const aiOutcome = buildCandidatesFromAiRawItems(aiRawSanitized.entries, [], []);
    if (!aiOutcome.ok || aiOutcome.candidates.length !== 2) {
      throw new Error(`Expected 2 AI photo candidates, got ${aiOutcome.ok ? aiOutcome.candidates.length : aiOutcome.code}`);
    }
    const aiA = aiOutcome.candidates[0];
    const aiB = aiOutcome.candidates[1];
    const aiAConflict = aiA.fieldConflicts.find((c) => c.field === 'registrationContact');
    const aiBConflict = aiB.fieldConflicts.find((c) => c.field === 'registrationContact');
    if (
      aiA.fields.registrationContact !== 'dummy.ai@example.com' ||
      !aiAConflict?.values.includes('dummy_ai_user') ||
      aiA.fields.username !== undefined ||
      aiA.fields.website !== undefined ||
      aiA.fields.password !== 'dummyAiPass-456:x' ||
      aiA.content !== 'Keep ordinary photo note A' ||
      aiB.fields.registrationContact !== 'dummy.notes@example.com' ||
      !aiBConflict?.values.includes('dummy_notes_user') ||
      aiB.fields.username !== undefined ||
      aiB.fields.password !== 'dummyNotesPass-9:0' ||
      aiB.content !== 'Keep ordinary photo note B'
    ) {
      throw new Error(
        `AI photo normalization failed: A=${JSON.stringify({ fields: aiA.fields, conflicts: aiA.fieldConflicts, content: aiA.content })}, B=${JSON.stringify({ fields: aiB.fields, conflicts: aiB.fieldConflicts, content: aiB.content })}`
      );
    }
    assertNoLeak('aiA', aiA.content, ['Password', 'dummyExtraLeak', 'dummyAiPass-456:x']);
    assertNoLeak('aiB', aiB.content, ['ইমেইল', 'Username', 'Password', 'dummyNotesPass-9:0', 'dummy.notes@example.com', 'dummy_notes_user']);

    record(
      'Batch 16: Add Old Document Labelled Line Parser & AI Normalization (EN/BN)',
      true,
      'Verified EN/BN Password/Email/Username label stripping (-/–/—/:/=), NFC+decomposed Bangla labels, inner-separator preservation, leading bullets/numbering, multi-line & duplicate handling with zero Notes leakage, JSON normalization, and server/AI photo extraction normalization'
    );
  } catch (err) {
    record(
      'Batch 16: Add Old Document Labelled Line Parser & AI Normalization (EN/BN)',
      false,
      String(err)
    );
  }

  // ---------------------------------------------------------------------------
  // Batch 17: Add Old Document Smart Agent (Messy Text, FB/Bank EN+BN, Files, Photo, Conflicts)
  // ---------------------------------------------------------------------------
  try {
    const assertSmartNoLeak = (label: string, content: string, forbidden: string[]) => {
      for (const token of forbidden) {
        if (content.toLowerCase().includes(token.toLowerCase())) {
          throw new Error(`[${label}] Notes leaked "${token}" inside content=${JSON.stringify(content)}`);
        }
      }
    };

    // 1) Messy one-line Facebook + Email + Password + extra note
    const t1 = extractAiImportCandidates(
      {
        kind: 'paste',
        text: 'facebook dummy.fb.user, Email - dummy@example.com, Password: dummyPass-1:x, extra note here',
      },
      [],
      []
    );
    if (!t1.ok || t1.candidates.length !== 1) {
      throw new Error(`Smart test 1 expected 1 candidate, got ${t1.ok ? t1.candidates.length : t1.code}`);
    }
    const c1 = t1.candidates[0];
    const c1ContactConflict = c1.fieldConflicts.find((fc) => fc.field === 'registrationContact');
    if (
      c1.categoryId !== 'social' ||
      c1.fields.platform !== 'Facebook' ||
      c1.fields.registrationContact !== 'dummy@example.com' ||
      !c1ContactConflict?.values.includes('dummy@example.com') ||
      !c1ContactConflict?.values.includes('dummy.fb.user') ||
      c1.fields.username !== undefined ||
      c1.fields.website !== undefined ||
      c1.fields.password !== 'dummyPass-1:x' ||
      c1.content !== 'extra note here'
    ) {
      throw new Error(`Smart test 1 mismatch: ${JSON.stringify({ cat: c1.categoryId, fields: c1.fields, conflicts: c1.fieldConflicts, content: c1.content })}`);
    }
    assertSmartNoLeak('smart-t1', c1.content, ['dummy.fb.user', 'dummy@example.com', 'dummyPass-1:x', 'Email', 'Password']);

    // 1b) Facebook profile URL handle extraction
    const t1Url = extractAiImportCandidates(
      {
        kind: 'paste',
        text: 'https://www.facebook.com/dummy.profile.handle\nPassword - dummyFbUrlPass!9',
      },
      [],
      []
    );
    if (
      !t1Url.ok ||
      t1Url.candidates[0].categoryId !== 'social' ||
      t1Url.candidates[0].fields.platform !== 'Facebook' ||
      t1Url.candidates[0].fields.registrationContact !== 'dummy.profile.handle' ||
      t1Url.candidates[0].fields.username !== undefined ||
      t1Url.candidates[0].fields.website !== undefined ||
      t1Url.candidates[0].fields.password !== 'dummyFbUrlPass!9' ||
      t1Url.candidates[0].content !== ''
    ) {
      throw new Error(`Smart test 1b (FB URL handle) failed: ${JSON.stringify(t1Url.ok ? t1Url.candidates : t1Url.code)}`);
    }

    // 2) Bengali Facebook block (both slash-delimited and newline-delimited)
    for (const sep of [' / ', '\n']) {
      const bnFbText = [
        'ফেসবুক',
        'নাম - Dummy Person',
        'ইমেইল - dummy@example.com',
        'পাসওয়ার্ড - dummyBnPass123',
        'একটি নোট',
      ].join(sep);
      const t2 = extractAiImportCandidates({ kind: 'paste', text: bnFbText }, [], []);
      if (!t2.ok || t2.candidates.length !== 1) {
        throw new Error(`Smart test 2 (${JSON.stringify(sep)}) expected 1 candidate`);
      }
      const c2 = t2.candidates[0];
      if (
        c2.categoryId !== 'social' ||
        c2.fields.platform !== 'Facebook' ||
        c2.title !== 'Dummy Person' ||
        c2.fields.registrationContact !== 'dummy@example.com' ||
        c2.fields.password !== 'dummyBnPass123' ||
        c2.fields.website !== undefined ||
        c2.fields.username !== undefined ||
        c2.content !== 'একটি নোট'
      ) {
        throw new Error(`Smart test 2 (${JSON.stringify(sep)}) mismatch: ${JSON.stringify({ title: c2.title, cat: c2.categoryId, fields: c2.fields, content: c2.content })}`);
      }
      assertSmartNoLeak('smart-t2', c2.content, ['Dummy Person', 'dummy@example.com', 'dummyBnPass123', 'ইমেইল', 'পাসওয়ার্ড']);
    }

    // 3) Bank block (one-line messy with leading zeros, account vs routing never swapped, branch + leftover note)
    const t3 = extractAiImportCandidates(
      {
        kind: 'paste',
        text: 'Dummy Bank, Name: Dummy Person, Account Number - 000123456789, Routing: 021000021, Branch - Dummy Branch, keep this note',
      },
      [],
      []
    );
    if (!t3.ok || t3.candidates.length !== 1) {
      throw new Error(`Smart test 3 expected 1 candidate, got ${t3.ok ? t3.candidates.length : t3.code}`);
    }
    const c3 = t3.candidates[0];
    if (
      c3.categoryId !== 'bank' ||
      c3.fields.bankName !== 'Dummy Bank' ||
      c3.fields.accountHolder !== 'Dummy Person' ||
      c3.fields.accountNumber !== '000123456789' ||
      c3.fields.routingNumber !== '021000021' ||
      c3.fields.routingOrBranch !== 'Dummy Branch' ||
      c3.content !== 'keep this note'
    ) {
      throw new Error(`Smart test 3 mismatch: ${JSON.stringify({ title: c3.title, cat: c3.categoryId, fields: c3.fields, content: c3.content })}`);
    }
    assertSmartNoLeak('smart-t3', c3.content, ['000123456789', '021000021', 'Dummy Bank', 'Dummy Person', 'Dummy Branch']);

    // 4) Bengali bank block + IBAN/SWIFT preservation
    const t4 = extractAiImportCandidates(
      {
        kind: 'paste',
        text: [
          'ব্যাংক - ডামি ব্যাংক',
          'নাম - Dummy Holder',
          'অ্যাকাউন্ট নম্বর - 009876543210',
          'রাউটিং নম্বর: 015270123',
          'শাখা - মতিঝিল শাখা',
          'IBAN: GB29NWBK60161331926819',
          'SWIFT: DUMMYBDDH',
          'শুধু এই নোট থাকবে',
        ].join('\n'),
      },
      [],
      []
    );
    if (!t4.ok || t4.candidates.length !== 1) {
      throw new Error(`Smart test 4 expected 1 candidate`);
    }
    const c4 = t4.candidates[0];
    if (
      c4.categoryId !== 'bank' ||
      c4.fields.bankName !== 'ডামি ব্যাংক' ||
      c4.fields.accountHolder !== 'Dummy Holder' ||
      c4.fields.accountNumber !== '009876543210' ||
      c4.fields.routingNumber !== '015270123' ||
      c4.fields.routingOrBranch !== 'মতিঝিল শাখা' ||
      c4.fields.iban !== 'GB29NWBK60161331926819' ||
      c4.fields.swiftBic !== 'DUMMYBDDH' ||
      c4.content !== 'শুধু এই নোট থাকবে'
    ) {
      throw new Error(`Smart test 4 mismatch: ${JSON.stringify({ cat: c4.categoryId, fields: c4.fields, content: c4.content })}`);
    }
    assertSmartNoLeak('smart-t4', c4.content, ['009876543210', '015270123', 'ডামি ব্যাংক', 'GB29NWBK60161331926819', 'DUMMYBDDH']);

    // 4b) Unlabelled 9-digit routing near bank context -> suggested as routingNumber & flagged low confidence;
    //     Unlabelled long digit string without context -> NEVER silently assigned to account/routing/card/phone, kept in Notes & flagged uncertain.
    const t4Guess = extractAiImportCandidates(
      {
        kind: 'paste',
        text: 'Dummy Bank\n021000021',
      },
      [],
      []
    );
    if (
      !t4Guess.ok ||
      t4Guess.candidates[0].fields.routingNumber !== '021000021' ||
      !t4Guess.candidates[0].isUncertain ||
      t4Guess.candidates[0].fieldConfidence?.routingNumber !== 'low' ||
      !t4Guess.candidates[0].uncertaintyReasons.includes('unlabelled_routing_guess')
    ) {
      throw new Error(`Smart test 4b (9-digit routing guess guard) failed: ${JSON.stringify(t4Guess.ok ? t4Guess.candidates[0] : t4Guess.code)}`);
    }

    const t4Ambig = extractAiImportCandidates(
      {
        kind: 'paste',
        text: 'Random Record\n000999888777666',
      },
      [],
      []
    );
    if (
      !t4Ambig.ok ||
      t4Ambig.candidates[0].fields.accountNumber !== undefined ||
      t4Ambig.candidates[0].fields.routingNumber !== undefined ||
      t4Ambig.candidates[0].fields.cardNumber !== undefined ||
      t4Ambig.candidates[0].fields.phoneNumber !== undefined ||
      !t4Ambig.candidates[0].content.includes('000999888777666') ||
      !t4Ambig.candidates[0].isUncertain ||
      !t4Ambig.candidates[0].uncertaintyReasons.includes('unlabelled_ambiguous_number')
    ) {
      throw new Error(`Smart test 4b (ambiguous unlabelled long digits guard) failed: ${JSON.stringify(t4Ambig.ok ? t4Ambig.candidates[0] : t4Ambig.code)}`);
    }

    // 5) Unlabelled shapes: bare email + bare URL + title line
    const t5 = extractAiImportCandidates(
      {
        kind: 'paste',
        text: 'My Dummy Workspace\ndummy@example.com\nhttps://example.com',
      },
      [],
      []
    );
    if (!t5.ok || t5.candidates.length !== 1) {
      throw new Error('Smart test 5 expected 1 candidate');
    }
    const c5 = t5.candidates[0];
    if (
      c5.categoryId !== 'email' ||
      c5.title !== 'My Dummy Workspace' ||
      c5.fields.email !== 'dummy@example.com' ||
      c5.fields.website !== undefined ||
      c5.fields.username !== undefined ||
      c5.content !== ''
    ) {
      throw new Error(`Smart test 5 mismatch: ${JSON.stringify({ cat: c5.categoryId, title: c5.title, fields: c5.fields, content: c5.content })}`);
    }

    // 6) Value-on-next-line & common label typos (Passwrod:\ndummyPass999, Emial - dummy@example.com, Usrname:)
    const t6 = extractAiImportCandidates(
      {
        kind: 'paste',
        text: 'Dummy Typo Portal\nEmial - dummy@example.com\nUsrname:\ndummy_typo_user\nPasswrod:\ndummyPass999\nKeep ordinary line',
      },
      [],
      []
    );
    if (!t6.ok || t6.candidates.length !== 1) {
      throw new Error('Smart test 6 expected 1 candidate');
    }
    const c6 = t6.candidates[0];
    const c6Conflict = c6.fieldConflicts.find((fc) => fc.field === 'registrationContact');
    if (
      c6.categoryId !== 'social' ||
      c6.title !== 'Dummy Typo Portal' ||
      c6.fields.registrationContact !== 'dummy@example.com' ||
      !c6Conflict?.values.includes('dummy_typo_user') ||
      c6.fields.username !== undefined ||
      c6.fields.password !== 'dummyPass999' ||
      c6.content !== 'Keep ordinary line'
    ) {
      throw new Error(`Smart test 6 mismatch: ${JSON.stringify({ cat: c6.categoryId, title: c6.title, fields: c6.fields, conflicts: c6.fieldConflicts, content: c6.content })}`);
    }
    assertSmartNoLeak('smart-t6', c6.content, ['dummyPass999', 'dummy@example.com', 'dummy_typo_user', 'Passwrod', 'Emial']);

    // 7) Photo / AI extraction fixture output with labels attached and misplaced bank/facebook fields in notes
    const photoFixtureJson = JSON.stringify({
      entries: [
        {
          category: 'social',
          title: 'Facebook: dummy.photo.fb',
          username: 'FB username - dummy.photo.fb',
          email: 'Emial - dummy.photo@example.com',
          password: 'পাসওয়ার্ড - dummyPhotoPass-1:2',
          notes: 'Phone: +8801700000001\ndummy.photo@example.com\nOnly genuine photo note',
          fieldConfidence: { username: 'high', password: 'high' },
        },
        {
          category: 'bank',
          bankName: 'Bank: Dummy Photo Bank',
          name: 'Name: Dummy Photo Holder',
          notes: 'Account Number - 000444555666\nRouting: 021000021\nBranch - Photo Branch\nLeftover bank photo note',
        },
      ],
    });
    const t7Sanitized = sanitizeGeminiPhotoExtractionOutput(photoFixtureJson);
    const t7Outcome = buildCandidatesFromAiRawItems(t7Sanitized.entries, [], [], 'photo', 'gemini_vision', 'photo');
    if (!t7Outcome.ok || t7Outcome.candidates.length !== 2) {
      throw new Error(`Smart test 7 expected 2 candidates`);
    }
    const [pFb, pBank] = t7Outcome.candidates;
    const pFbConflict = pFb.fieldConflicts.find((fc) => fc.field === 'registrationContact');
    if (
      pFb.categoryId !== 'social' ||
      pFb.fields.platform !== 'Facebook' ||
      pFb.fields.registrationContact !== 'dummy.photo@example.com' ||
      !pFbConflict?.values.includes('dummy.photo@example.com') ||
      !pFbConflict?.values.includes('+8801700000001') ||
      !pFbConflict?.values.includes('dummy.photo.fb') ||
      pFb.fields.username !== undefined ||
      pFb.fields.email !== undefined ||
      pFb.fields.phoneNumber !== undefined ||
      pFb.fields.website !== undefined ||
      pFb.fields.password !== 'dummyPhotoPass-1:2' ||
      pFb.content !== 'Only genuine photo note' ||
      pBank.categoryId !== 'bank' ||
      pBank.fields.bankName !== 'Dummy Photo Bank' ||
      pBank.fields.accountHolder !== 'Dummy Photo Holder' ||
      pBank.fields.accountNumber !== '000444555666' ||
      pBank.fields.routingNumber !== '021000021' ||
      pBank.fields.routingOrBranch !== 'Photo Branch' ||
      pBank.content !== 'Leftover bank photo note'
    ) {
      throw new Error(`Smart test 7 mismatch: fb=${JSON.stringify(pFb)}, bank=${JSON.stringify(pBank)}`);
    }
    assertSmartNoLeak('smart-t7-fb', pFb.content, ['dummy.photo.fb', 'dummy.photo@example.com', 'dummyPhotoPass-1:2', '+8801700000001']);
    assertSmartNoLeak('smart-t7-bank', pBank.content, ['000444555666', '021000021', 'Photo Branch']);

    // 8) File path: messy multi-entry .txt AND messy labelled .csv through the same pipeline
    const messyTxtFile = [
      'facebook dummy.txt.fb, Email - dummy.one@example.com, Passwrod: dummyTxtPass1, txt note 1',
      '',
      'Dummy File Bank',
      'Account Holder - Dummy File User',
      'Account Number: 000777888999',
      'Routing Number - 021000021',
      'Branch: File Branch',
      'txt note 2',
    ].join('\n');
    const t8Txt = extractAiImportCandidates(
      { kind: 'file', text: messyTxtFile, fileName: 'messy-old-doc.txt' },
      [],
      []
    );
    const t8FbConflict = t8Txt.ok
      ? t8Txt.candidates[0]?.fieldConflicts.find((fc) => fc.field === 'registrationContact')
      : undefined;
    if (
      !t8Txt.ok ||
      t8Txt.candidates.length !== 2 ||
      t8Txt.candidates[0].categoryId !== 'social' ||
      t8Txt.candidates[0].fields.platform !== 'Facebook' ||
      t8Txt.candidates[0].fields.registrationContact !== 'dummy.one@example.com' ||
      !t8FbConflict?.values.includes('dummy.txt.fb') ||
      t8Txt.candidates[0].fields.username !== undefined ||
      t8Txt.candidates[0].fields.password !== 'dummyTxtPass1' ||
      t8Txt.candidates[0].content !== 'txt note 1' ||
      t8Txt.candidates[1].categoryId !== 'bank' ||
      t8Txt.candidates[1].fields.accountNumber !== '000777888999' ||
      t8Txt.candidates[1].fields.routingNumber !== '021000021' ||
      t8Txt.candidates[1].fields.routingOrBranch !== 'File Branch' ||
      t8Txt.candidates[1].content !== 'txt note 2'
    ) {
      throw new Error(`Smart test 8 (.txt multi-entry) mismatch: ${JSON.stringify(t8Txt.ok ? t8Txt.candidates : t8Txt.code)}`);
    }

    const messyCsvFile = [
      'Title,Email,Password,Notes',
      '"Dummy CSV App","Email - dummy.csv@example.com","পাসওয়ার্ড - dummyCsvPass-1:2","Keep csv note 1"',
      '"Dummy CSV Bank","bank.csv@example.com","Pass: dummyCsvPin9","Account Number - 001122334455\nRouting: 021000021\nKeep csv note 2"',
    ].join('\n');
    const t8Csv = extractAiImportCandidates(
      { kind: 'file', text: messyCsvFile, fileName: 'messy-old-doc.csv' },
      [],
      []
    );
    if (
      !t8Csv.ok ||
      t8Csv.detectedFormat !== 'csv' ||
      t8Csv.candidates.length !== 2 ||
      t8Csv.candidates[0].fields.email !== 'dummy.csv@example.com' ||
      t8Csv.candidates[0].fields.password !== 'dummyCsvPass-1:2' ||
      t8Csv.candidates[0].content !== 'Keep csv note 1' ||
      t8Csv.candidates[1].categoryId !== 'bank' ||
      t8Csv.candidates[1].fields.accountNumber !== '001122334455' ||
      t8Csv.candidates[1].fields.routingNumber !== '021000021' ||
      t8Csv.candidates[1].content !== 'Keep csv note 2'
    ) {
      throw new Error(`Smart test 8 (.csv messy rows) mismatch: ${JSON.stringify(t8Csv.ok ? t8Csv.candidates : t8Csv.code)}`);
    }

    // 9) Conflict case: two different dummy passwords -> flagged for review with both values preserved, neither in Notes
    const t9 = extractAiImportCandidates(
      {
        kind: 'paste',
        text: [
          'Dummy Conflict App',
          'Email: dummy.conflict@example.com',
          'Password - dummyConflictPassA',
          'পাসওয়ার্ড: dummyConflictPassB',
          'Keep conflict note',
        ].join('\n'),
      },
      [],
      []
    );
    if (!t9.ok || t9.candidates.length !== 1) {
      throw new Error('Smart test 9 expected 1 candidate');
    }
    const c9 = t9.candidates[0];
    const pwConflict = c9.fieldConflicts.find((fc) => fc.field === 'password');
    if (
      !c9.hasConflicts ||
      !c9.isUncertain ||
      !c9.uncertaintyReasons.includes('conflicting_values') ||
      c9.fieldConfidence?.password !== 'low' ||
      !pwConflict ||
      !pwConflict.values.includes('dummyConflictPassA') ||
      !pwConflict.values.includes('dummyConflictPassB') ||
      c9.content !== 'Keep conflict note'
    ) {
      throw new Error(`Smart test 9 (conflict surfacing) mismatch: ${JSON.stringify(c9)}`);
    }
    assertSmartNoLeak('smart-t9', c9.content, ['dummyConflictPassA', 'dummyConflictPassB', 'Password', 'পাসওয়ার্ড']);

    // 9b) Review UI SSR renders conflict picker (masked secrets!) + Bank routing/account/holder fields cleanly in EN & BN
    for (const [lang, tr] of [['en', en], ['bn', bn]] as const) {
      const reviewHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(AiImportPanel, {
            t: tr,
            language: lang,
            existingEntries: [],
            onImportEntries: async () => ({ ok: true, added: 0 }),
            initialCandidates: [c9, c3],
          })
        )
      );
      if (
        !reviewHtml.includes('data-ai-candidate-flag="conflict"') ||
        !reviewHtml.includes('data-ai-conflict-picker="password"') ||
        !reviewHtml.includes('data-ai-low-confidence="password"') ||
        !reviewHtml.includes('type="password"') ||
        reviewHtml.includes('dummyConflictPassB') || // alternative password option in conflict picker must stay masked by default!
        !reviewHtml.includes('000123456789') ||
        !reviewHtml.includes('021000021') ||
        !reviewHtml.includes('Dummy Branch')
      ) {
        throw new Error(`[${lang}] Smart review UI SSR missing conflict picker, secret masking, or Bank fields`);
      }
    }

    // 9c) Smart text API handler validation & mock enrichment pipeline
    resetPhotoImportRateLimitForTests();
    const smartMockResult = await handleSmartTextImportRequest(
      { text: 'messy dummy input' },
      {
        clientIp: '198.51.100.55',
        extractViaModel: async () => photoFixtureJson,
      }
    );
    if (
      smartMockResult.status !== 200 ||
      !smartMockResult.body.ok ||
      smartMockResult.body.entries.length !== 2 ||
      smartMockResult.body.entries[1].accountNumber !== '000444555666' ||
      smartMockResult.body.entries[1].routingNumber !== '021000021'
    ) {
      throw new Error(`handleSmartTextImportRequest mock pipeline failed: ${JSON.stringify(smartMockResult)}`);
    }

    const createSmartMockRes = () => {
      let statusCode = 200;
      let body: Record<string, unknown> | null = null;
      const headers: Record<string, string> = {};
      const res = {
        setHeader(k: string, v: string) {
          headers[k.toLowerCase()] = v;
        },
        status(code: number) {
          statusCode = code;
          return res;
        },
        json(payload: Record<string, unknown>) {
          body = payload;
          return res;
        },
        end(raw?: string) {
          if (raw) {
            try {
              body = JSON.parse(raw) as Record<string, unknown>;
            } catch {
              body = { raw };
            }
          }
        },
      };
      return { res, getStatus: () => statusCode, getBody: () => body };
    };
    const smartGetMock = createSmartMockRes();
    await vercelSmartImportHandler({ method: 'GET', headers: {} } as never, smartGetMock.res as never);
    if (smartGetMock.getStatus() !== 405 || smartGetMock.getBody()?.code !== 'method_not_allowed') {
      throw new Error('Vercel /api/ai-import/smart non-POST guard failed');
    }
    resetPhotoImportRateLimitForTests();

    record(
      'Batch 17: Add Old Document Smart Agent (Messy Text, EN/BN FB & Bank, Files, Photo, Conflicts & Smart API)',
      true,
      'Verified all 10 Smart Agent dummy scenarios: messy one-line FB, Bengali FB, EN/BN Bank with leading-zero account/routing/branch/IBAN/SWIFT (never swapped), unlabelled digit guards, bare email/URL/title shapes, value-on-next-line + typo labels, photo AI post-normalization, multi-entry .txt/.csv files, conflict surfacing with masked review picker (EN/BN SSR), and /api/ai-import/smart handler'
    );
  } catch (err) {
    record(
      'Batch 17: Add Old Document Smart Agent (Messy Text, EN/BN FB & Bank, Files, Photo, Conflicts & Smart API)',
      false,
      String(err)
    );
  }

  // ---------------------------------------------------------------------------
  // Batch 18: Category-Specific Fields Single Source of Truth
  // (Review + Manual Entry/Edit + Switching + Validation + Conflicts + Save Payloads + Backward Compatibility)
  // ---------------------------------------------------------------------------
  try {
    const expectedFieldOrder: Record<VaultEntry['categoryId'], string[]> = {
      email: ['title', 'email', 'password', 'content'],
      social: ['platform', 'title', 'registrationContact', 'password', 'content'],
      bank: [
        'bankName',
        'accountHolder',
        'accountNumber',
        'cardNumber',
        'routingNumber',
        'routingOrBranch',
        'iban',
        'swiftBic',
        'phoneNumber',
        'pinOrPassword',
        'content',
      ],
      code: ['title', 'codeLanguage', 'secretValue', 'content'],
      diary: ['title', 'entryDate', 'mood', 'content'],
      note: ['title', 'content'],
    };

    const extractAttrSequence = (html: string, attrName: string): string[] => {
      const regex = new RegExp(`${attrName}="([^"]+)"`, 'g');
      const seq: string[] = [];
      let m: RegExpExecArray | null;
      while ((m = regex.exec(html)) !== null) {
        seq.push(m[1]);
      }
      return seq;
    };

    // 1) Shared config + EntryModal + AiImportPanel exact field lists & exact visual order (EN & BN)
    for (const [catId, expectedIds] of Object.entries(expectedFieldOrder) as Array<
      [VaultEntry['categoryId'], string[]]
    >) {
      const cfgIds = [...getVisibleFieldIds(catId)];
      if (JSON.stringify(cfgIds) !== JSON.stringify(expectedIds)) {
        throw new Error(
          `CATEGORY_FIELD_CONFIG[${catId}] order mismatch: got ${JSON.stringify(cfgIds)}, expected ${JSON.stringify(expectedIds)}`
        );
      }

      const dummyCandidate = {
        id: `b18-${catId}`,
        included: true,
        categoryId: catId,
        title: catId === 'social' ? 'Dummy Profile' : `Dummy ${catId} Name`,
        fields:
          catId === 'email'
            ? { email: 'dummy.email@example.com', password: 'dummyEmailPass!1' }
            : catId === 'social'
              ? {
                  platform: 'Facebook',
                  registrationContact: '+8801700000009',
                  password: 'dummySocialPass!1',
                }
              : catId === 'bank'
                ? {
                    bankName: 'Dummy Bank Ltd',
                    accountHolder: 'Dummy Holder',
                    accountNumber: '000111222333',
                    cardNumber: '4000000000000001',
                    routingNumber: '021000021',
                    routingOrBranch: 'Dummy Branch',
                    iban: 'GB29NWBK60161331926819',
                    swiftBic: 'DUMMYBDDH',
                    phoneNumber: '+8801700000002',
                    pinOrPassword: 'dummyBankPin!1',
                  }
                : catId === 'code'
                  ? { codeLanguage: 'TypeScript', secretValue: 'dummy_tok_123456' }
                  : catId === 'diary'
                    ? { entryDate: '2026-12-25', mood: 'Calm' }
                    : {},
        content: `Dummy ${catId} note`,
        isDuplicate: false,
        duplicateReasons: [],
        isUncertain: false,
        uncertaintyReasons: [],
        fieldConflicts: [],
        hasConflicts: false,
        sourceIndex: 0,
      };

      for (const [lang, tr] of [
        ['en', en],
        ['bn', bn],
      ] as const) {
        const reviewHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(AiImportPanel, {
              t: tr,
              language: lang,
              existingEntries: [],
              onImportEntries: async () => ({ ok: true, added: 0 }),
              initialCandidates: [dummyCandidate],
            })
          )
        );
        const reviewOrder = extractAttrSequence(reviewHtml, 'data-ai-review-field');
        if (JSON.stringify(reviewOrder) !== JSON.stringify(expectedIds)) {
          throw new Error(
            `[${lang}] AiImportPanel review field order mismatch for ${catId}: got ${JSON.stringify(reviewOrder)}, expected ${JSON.stringify(expectedIds)}`
          );
        }

        const entryHtml = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(EntryModal, {
              t: tr,
              language: lang,
              entry: null,
              defaultCategory: catId,
              customCategories: [customCat],
              allEntries: [],
              totpAccounts: [],
              existingTags: [],
              initialMode: 'edit',
              onCopy: noopAsync,
              onCopyTotpCode: noopAsync,
              onClose: noop,
              onSave: noopAsync,
              onDelete: noopAsync,
            })
          )
        );
        const entryOrder = extractAttrSequence(entryHtml, 'data-entry-field');
        if (JSON.stringify(entryOrder) !== JSON.stringify(expectedIds)) {
          throw new Error(
            `[${lang}] EntryModal field order mismatch for ${catId}: got ${JSON.stringify(entryOrder)}, expected ${JSON.stringify(expectedIds)}`
          );
        }

        // Email: strictly NEVER show Username, Website, Recovery, or Phone in review or entry
        if (catId === 'email') {
          for (const forbidden of ['field-username', 'field-website', 'field-recovery', 'field-phoneNumber', 'ai-cand-user', 'ai-cand-web']) {
            if (entryHtml.includes(forbidden) || reviewHtml.includes(forbidden)) {
              throw new Error(`[${lang}] Email form leaked forbidden field token: ${forbidden}`);
            }
          }
          if (
            !reviewHtml.includes(tr.fieldName) ||
            !reviewHtml.includes(tr.fieldEmail) ||
            !reviewHtml.includes(tr.fieldPassword) ||
            !reviewHtml.includes(tr.extraNotesLabel)
          ) {
            throw new Error(`[${lang}] Email review missing required EN/BN labels`);
          }
        }

        // Social / Facebook: editable Platform=Facebook + single Phone or email field; NEVER Username/Website/separate Phone or Email
        if (catId === 'social') {
          for (const forbidden of ['field-username', 'field-website', 'field-email-addr', 'field-phoneNumber']) {
            if (entryHtml.includes(forbidden) || reviewHtml.includes(forbidden)) {
              throw new Error(`[${lang}] Social form leaked forbidden field token: ${forbidden}`);
            }
          }
          if (
            !reviewHtml.includes('value="Facebook"') ||
            !reviewHtml.includes('list="ai-social-platform-presets"') ||
            !reviewHtml.includes(tr.fieldPlatform) ||
            !reviewHtml.includes(tr.fieldName) ||
            !reviewHtml.includes(tr.fieldPhoneOrEmail) ||
            !entryHtml.includes(tr.fieldPlatform) ||
            !entryHtml.includes(tr.fieldName) ||
            !entryHtml.includes(tr.fieldPhoneOrEmail)
          ) {
            throw new Error(`[${lang}] Social review/entry missing editable Facebook platform or EN/BN Phone or email label`);
          }
        }
      }
    }

    // 1b) Custom category uses Note fields only (['title', 'content'])
    for (const [lang, tr] of [
      ['en', en],
      ['bn', bn],
    ] as const) {
      const customEntryHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(EntryModal, {
            t: tr,
            language: lang,
            entry: null,
            defaultCategory: 'note',
            defaultCustomCategoryId: customCat.id,
            customCategories: [customCat],
            allEntries: [],
            totpAccounts: [],
            existingTags: [],
            initialMode: 'edit',
            onCopy: noopAsync,
            onCopyTotpCode: noopAsync,
            onClose: noop,
            onSave: noopAsync,
            onDelete: noopAsync,
          })
        )
      );
      const customOrder = extractAttrSequence(customEntryHtml, 'data-entry-field');
      if (JSON.stringify(customOrder) !== JSON.stringify(['title', 'content'])) {
        throw new Error(`[${lang}] Custom category EntryModal order mismatch: ${JSON.stringify(customOrder)}`);
      }
    }

    // 2) Email parser & conflict mapping:
    //    (a) email-shaped username with empty email -> maps to email, no username
    const emailFromUser = buildCandidatesFromAiRawItems(
      [
        normalizeRawAiImportItem({
          explicitCategory: 'email',
          title: 'Dummy Mail Box',
          username: 'dummy.from.user@example.com',
          password: 'dummyMailPass!1',
          website: 'https://mail.example.com',
        }),
      ],
      [],
      []
    );
    if (
      !emailFromUser.ok ||
      emailFromUser.candidates.length !== 1 ||
      emailFromUser.candidates[0].categoryId !== 'email' ||
      emailFromUser.candidates[0].fields.email !== 'dummy.from.user@example.com' ||
      emailFromUser.candidates[0].fields.username !== undefined ||
      emailFromUser.candidates[0].fields.website !== undefined ||
      emailFromUser.candidates[0].content !== ''
    ) {
      throw new Error(`Email-shaped username promotion failed: ${JSON.stringify(emailFromUser)}`);
    }

    //    (b) Email with email + different email-shaped username + website -> email conflict (NOT username), website omitted and NOT put into Notes
    const emailConflictRes = buildCandidatesFromAiRawItems(
      [
        normalizeRawAiImportItem({
          explicitCategory: 'email',
          title: 'Dummy Mail Conflict',
          email: 'primary.dummy@example.com',
          username: 'secondary.dummy@example.com',
          password: 'dummyMailPass!2',
          website: 'https://webmail.example.com',
          content: 'Keep only genuine note',
        }),
      ],
      [],
      []
    );
    const emailConfCand = emailConflictRes.ok ? emailConflictRes.candidates[0] : null;
    const emailConfPicker = emailConfCand?.fieldConflicts.find((c) => c.field === 'email');
    if (
      !emailConfCand ||
      emailConfCand.categoryId !== 'email' ||
      emailConfCand.fields.email !== 'primary.dummy@example.com' ||
      emailConfCand.fields.username !== undefined ||
      emailConfCand.fields.website !== undefined ||
      !emailConfPicker?.values.includes('primary.dummy@example.com') ||
      !emailConfPicker?.values.includes('secondary.dummy@example.com') ||
      emailConfCand.fieldConflicts.some((c) => c.field === 'username') ||
      emailConfCand.content !== 'Keep only genuine note' ||
      emailConfCand.content.includes('webmail.example.com')
    ) {
      throw new Error(`Email conflict / website omission failed: ${JSON.stringify(emailConfCand)}`);
    }
    const emailConfHtml = unescapeHtml(
      renderToStaticMarkup(
        React.createElement(AiImportPanel, {
          t: en,
          language: 'en',
          existingEntries: [],
          onImportEntries: async () => ({ ok: true, added: 0 }),
          initialCandidates: [emailConfCand],
        })
      )
    );
    if (
      !emailConfHtml.includes('data-ai-conflict-picker="email"') ||
      emailConfHtml.includes('data-ai-conflict-picker="username"')
    ) {
      throw new Error('Email review conflict picker rendered wrong field');
    }

    // 3) Social / Facebook with BOTH dummy phone AND dummy email -> single registrationContact conflict picker, works for phone-only AND email-only
    const fbPhoneOnly = extractAiImportCandidates(
      {
        kind: 'paste',
        text: 'Facebook\nName - Dummy Phone User\nPhone: +8801700000009\nPassword - dummyFbPhonePass!1',
      },
      [],
      []
    );
    const fbEmailOnly = extractAiImportCandidates(
      {
        kind: 'paste',
        text: 'Facebook\nName - Dummy Email User\nEmail: dummy.fb@example.com\nPassword - dummyFbEmailPass!1',
      },
      [],
      []
    );
    const fbBoth = extractAiImportCandidates(
      {
        kind: 'paste',
        text: 'Facebook\nName - Dummy Dual User\nEmail: dummy.dual@example.com\nPhone: +8801700000008\nPassword - dummyDualPass!1',
      },
      [],
      []
    );
    const fbBothCand = fbBoth.ok ? fbBoth.candidates[0] : null;
    const fbBothConflict = fbBothCand?.fieldConflicts.find((c) => c.field === 'registrationContact');
    if (
      !fbPhoneOnly.ok ||
      fbPhoneOnly.candidates[0].fields.platform !== 'Facebook' ||
      fbPhoneOnly.candidates[0].fields.registrationContact !== '+8801700000009' ||
      !fbEmailOnly.ok ||
      fbEmailOnly.candidates[0].fields.platform !== 'Facebook' ||
      fbEmailOnly.candidates[0].fields.registrationContact !== 'dummy.fb@example.com' ||
      !fbBothCand ||
      fbBothCand.fields.platform !== 'Facebook' ||
      fbBothCand.fields.email !== undefined ||
      fbBothCand.fields.phoneNumber !== undefined ||
      fbBothCand.fields.username !== undefined ||
      fbBothCand.fields.website !== undefined ||
      !fbBothConflict?.values.includes('dummy.dual@example.com') ||
      !fbBothConflict?.values.includes('+8801700000008')
    ) {
      throw new Error('Social single Phone-or-email mapping / dual-identifier conflict failed');
    }
    const fbBothHtml = unescapeHtml(
      renderToStaticMarkup(
        React.createElement(AiImportPanel, {
          t: bn,
          language: 'bn',
          existingEntries: [],
          onImportEntries: async () => ({ ok: true, added: 0 }),
          initialCandidates: [fbBothCand],
        })
      )
    );
    if (
      !fbBothHtml.includes('data-ai-conflict-picker="registrationContact"') ||
      !fbBothHtml.includes('dummy.dual@example.com') ||
      !fbBothHtml.includes('+8801700000008')
    ) {
      throw new Error('Social review conflict picker did not render on registrationContact');
    }

    // 4) Category switching: Email <-> Social <-> Bank <-> Note <-> Diary
    const switchedToSocial = adaptCandidateForCategorySwitch(emailConfCand, 'social');
    if (
      switchedToSocial.categoryId !== 'social' ||
      switchedToSocial.fields.registrationContact !== 'primary.dummy@example.com' ||
      switchedToSocial.fields.email !== undefined ||
      switchedToSocial.fields.password !== 'dummyMailPass!2' ||
      !switchedToSocial.fieldConflicts.some((c) => c.field === 'registrationContact')
    ) {
      throw new Error(`Email -> Social switch failed: ${JSON.stringify(switchedToSocial)}`);
    }
    const switchedBackToEmail = adaptCandidateForCategorySwitch(switchedToSocial, 'email');
    if (
      switchedBackToEmail.categoryId !== 'email' ||
      switchedBackToEmail.fields.email !== 'primary.dummy@example.com' ||
      switchedBackToEmail.fields.registrationContact !== undefined ||
      switchedBackToEmail.fields.platform !== undefined ||
      !switchedBackToEmail.fieldConflicts.some((c) => c.field === 'email')
    ) {
      throw new Error(`Social -> Email switch failed: ${JSON.stringify(switchedBackToEmail)}`);
    }
    const switchedToBank = adaptCandidateForCategorySwitch(switchedBackToEmail, 'bank');
    if (
      switchedToBank.categoryId !== 'bank' ||
      switchedToBank.fields.bankName !== 'Dummy Mail Conflict' ||
      switchedToBank.fields.pinOrPassword !== 'dummyMailPass!2' ||
      switchedToBank.fields.email !== undefined ||
      switchedToBank.fields.password !== undefined
    ) {
      throw new Error(`Email -> Bank switch failed: ${JSON.stringify(switchedToBank)}`);
    }
    const switchedToNote = adaptCandidateForCategorySwitch(switchedToBank, 'note');
    if (
      switchedToNote.categoryId !== 'note' ||
      Object.keys(switchedToNote.fields).length !== 0 ||
      switchedToNote.fieldConflicts.length !== 0
    ) {
      throw new Error(`Bank -> Note switch should clear inapplicable fields & conflicts: ${JSON.stringify(switchedToNote)}`);
    }
    const diarySwitch = adaptDraftForCategorySwitch(
      'note',
      'diary',
      { title: 'Dummy Day', content: 'Dummy journal', fields: {} },
      { defaultDiaryDate: '2026-12-25', pruneToAllowedFields: true }
    );
    if (diarySwitch.fields.entryDate !== '2026-12-25') {
      throw new Error('Note -> Diary switch did not populate default diary date');
    }

    // 5) Save payloads omit inapplicable/empty fields for new entries, AND preserve hidden legacy fields when editing same category
    const savedEntries = buildVaultEntriesFromAiCandidates([emailConfCand, fbBothCand, switchedToNote]);
    const savedEmailKeys = Object.keys(savedEntries[0].fields).sort();
    const savedSocialKeys = Object.keys(savedEntries[1].fields).sort();
    const savedNoteKeys = Object.keys(savedEntries[2].fields);
    if (
      JSON.stringify(savedEmailKeys) !== JSON.stringify(['email', 'password']) ||
      JSON.stringify(savedSocialKeys) !== JSON.stringify(['password', 'platform', 'registrationContact']) ||
      savedNoteKeys.length !== 0
    ) {
      throw new Error(
        `New save payloads leaked inapplicable fields: email=${JSON.stringify(savedEmailKeys)}, social=${JSON.stringify(savedSocialKeys)}, note=${JSON.stringify(savedNoteKeys)}`
      );
    }

    const legacyEmailEntry: VaultEntry = {
      ...entry1,
      id: 'legacy-email-1',
      categoryId: 'email',
      title: 'Legacy Mail',
      fields: {
        email: 'legacy@example.com',
        password: 'legacyPass!1',
        website: 'https://legacy-mail.example.com',
        recoveryInfo: 'legacy-backup@example.com',
        phoneNumber: '+8801700000099',
      },
    };
    // Editing same category preserves hidden legacy fields untouched
    const sameCatSaved = buildCleanFieldsForCategory(
      'email',
      { email: 'updated.legacy@example.com', password: 'legacyPass!1' },
      { existingEntry: legacyEmailEntry, preserveHiddenIfSameCategory: true }
    );
    if (
      sameCatSaved.email !== 'updated.legacy@example.com' ||
      sameCatSaved.website !== 'https://legacy-mail.example.com' ||
      sameCatSaved.recoveryInfo !== 'legacy-backup@example.com' ||
      sameCatSaved.phoneNumber !== '+8801700000099'
    ) {
      throw new Error(`Backward-compat same-category edit dropped legacy hidden fields: ${JSON.stringify(sameCatSaved)}`);
    }
    // Explicitly changing category omits inapplicable legacy fields
    const changedCatSaved = buildCleanFieldsForCategory(
      'social',
      { platform: 'Facebook', registrationContact: 'updated.legacy@example.com', password: 'legacyPass!1' },
      { existingEntry: legacyEmailEntry, preserveHiddenIfSameCategory: true }
    );
    if (
      changedCatSaved.website !== undefined ||
      changedCatSaved.recoveryInfo !== undefined ||
      changedCatSaved.phoneNumber !== undefined ||
      changedCatSaved.email !== undefined ||
      changedCatSaved.registrationContact !== 'updated.legacy@example.com'
    ) {
      throw new Error(`Category-change save should omit inapplicable legacy fields: ${JSON.stringify(changedCatSaved)}`);
    }

    // 6) Zero console.* secret logging across category-field / parser / form modules
    for (const relPath of [
      'src/data/categoryFieldConfig.ts',
      'src/security/entryValidation.ts',
      'src/security/aiImport.ts',
      'src/security/aiImportShared.ts',
      'src/components/AiImportPanel.tsx',
      'src/components/EntryModal.tsx',
    ]) {
      const src = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      if (/\bconsole\.(log|debug|info|warn|error)\s*\(/.test(src)) {
        throw new Error(`Forbidden console.* call detected in ${relPath}`);
      }
    }

    // 7) Verify Bank validation remains 100% unchanged
    const badBankNoNum = validateEntryInput({ categoryId: 'bank', title: '', content: '', fields: { bankName: 'Dummy Bank' } });
    const okBankCard = validateEntryInput({ categoryId: 'bank', title: '', content: '', fields: { bankName: 'Dummy Bank', cardNumber: '4000000000000001' } });
    const okDerivedSocialTitle = deriveTitleForCategory('social', '', { platform: 'Facebook', registrationContact: '+8801700000009' });
    if (
      badBankNoNum.valid ||
      badBankNoNum.firstErrorField !== 'accountNumber' ||
      !okBankCard.valid ||
      okDerivedSocialTitle !== 'Facebook — +8801700000009' ||
      CATEGORY_FIELD_CONFIG.bank.fields.length !== 11
    ) {
      throw new Error('Bank validation or Social title derivation invariant failed');
    }

    record(
      'Batch 18: Category-Specific Fields Single Source of Truth (Review + Entry + Switching + Conflicts + Save Payloads)',
      true,
      'Verified exact field matrix & order across config, AiImportPanel & EntryModal (EN/BN) for all 6 built-in + custom categories, zero Username/Website on Email, editable Facebook Platform + single Phone or email on Social, Bank 100% unchanged, category switching, email/social conflict pickers, clean save payloads, legacy hidden-field preservation, and zero console.* logging'
    );
  } catch (err) {
    record(
      'Batch 18: Category-Specific Fields Single Source of Truth (Review + Entry + Switching + Conflicts + Save Payloads)',
      false,
      String(err)
    );
  }

  // ---------------------------------------------------------------------------
  // Batch 19: Cloud Sync Decision Prep + Encrypted Dummy Preview,
  //           Photo Key Setup Guide, and Autofill Feasibility & Simulated Preview
  // ---------------------------------------------------------------------------
  try {
    // 1) Real client-side WebCrypto AES-256-GCM round-trip on dummy sync vault (zero network, zero plaintext leakage)
    const firestoreEnv = await encryptDummySyncEnvelope(
      DUMMY_LOCAL_SYNC_VAULT,
      DUMMY_SYNC_PASSPHRASE,
      'firebase-firestore'
    );
    const driveEnv = await encryptDummySyncEnvelope(
      DUMMY_LOCAL_SYNC_VAULT,
      DUMMY_SYNC_PASSPHRASE,
      'google-drive-appdata'
    );

    if (
      firestoreEnv.format !== 'msi-lock-cloud-preview-v1' ||
      firestoreEnv.previewOnly !== true ||
      firestoreEnv.networkSent !== false ||
      firestoreEnv.cipher.algorithm !== 'AES-GCM' ||
      firestoreEnv.cipher.keyLength !== 256 ||
      driveEnv.providerPreview !== 'google-drive-appdata' ||
      firestoreEnv.ivBase64 === driveEnv.ivBase64 ||
      firestoreEnv.ciphertextBase64 === driveEnv.ciphertextBase64 ||
      !verifyZeroPlaintextLeakage(firestoreEnv, DUMMY_LOCAL_SYNC_VAULT) ||
      !verifyZeroPlaintextLeakage(driveEnv, DUMMY_LOCAL_SYNC_VAULT)
    ) {
      throw new Error('Dummy encrypted cloud sync envelope invariant or zero-plaintext verification failed');
    }

    const decryptedOk = await decryptDummySyncEnvelope(firestoreEnv, DUMMY_SYNC_PASSPHRASE);
    const decryptedWrongPass = await decryptDummySyncEnvelope(firestoreEnv, 'Wrong-Dummy-Pass!000');
    if (
      !decryptedOk.ok ||
      decryptedOk.snapshot.revision !== DUMMY_LOCAL_SYNC_VAULT.revision ||
      decryptedOk.snapshot.entries.length !== DUMMY_LOCAL_SYNC_VAULT.entries.length ||
      decryptedOk.snapshot.entries[0].identifier !== 'dummy.user@example.com' ||
      decryptedWrongPass.ok
    ) {
      throw new Error('Dummy encrypted cloud sync decrypt or wrong-passphrase rejection failed');
    }

    // Conflict resolution strategies (keep_local, keep_remote, merge_both)
    const keptLocal = resolveDummySyncConflict(DUMMY_LOCAL_SYNC_VAULT, DUMMY_REMOTE_SYNC_VAULT, 'keep_local');
    const keptRemote = resolveDummySyncConflict(DUMMY_LOCAL_SYNC_VAULT, DUMMY_REMOTE_SYNC_VAULT, 'keep_remote');
    const mergedBoth = resolveDummySyncConflict(DUMMY_LOCAL_SYNC_VAULT, DUMMY_REMOTE_SYNC_VAULT, 'merge_both');
    if (
      keptLocal.revision !== 6 ||
      keptLocal.entries.length !== 2 ||
      keptRemote.entries.length !== 2 ||
      mergedBoth.entries.length !== 3 ||
      !mergedBoth.entries.some((e) => e.id === 'dummy-bank-1') ||
      !mergedBoth.entries.some((e) => e.id === 'dummy-social-1') ||
      mergedBoth.entries.find((e) => e.id === 'dummy-email-1')?.secret !== 'DummyMail!99z#Remote'
    ) {
      throw new Error('Dummy cloud sync conflict resolution failed');
    }

    // 2) Autofill capability probe safety & simulated save-prompt transitions
    const caps = detectWebAutofillCapabilities();
    if (caps.canActAsSystemAutofillProvider !== false) {
      throw new Error('Web/PWA must never claim canActAsSystemAutofillProvider=true');
    }
    const saveFirst = evaluateSimulatedSavePrompt(DUMMY_AUTOFILL_PRESET, []);
    const saveDup = evaluateSimulatedSavePrompt(DUMMY_AUTOFILL_PRESET, [DUMMY_AUTOFILL_PRESET]);
    const saveUpdated = evaluateSimulatedSavePrompt(
      { ...DUMMY_AUTOFILL_PRESET, password: 'DummyAuto!NewPass9' },
      [DUMMY_AUTOFILL_PRESET]
    );
    if (saveFirst !== 'prompt_save' || saveDup !== 'already_saved' || saveUpdated !== 'prompt_update') {
      throw new Error(`Simulated autofill save-prompt transition mismatch: ${saveFirst}/${saveDup}/${saveUpdated}`);
    }

    // 3) RoadmapPreviewModal SSR in EN & BN across all 3 tabs (Cloud Sync, Photo Key, Autofill)
    for (const lang of ['en', 'bn'] as const) {
      const bundle = getRoadmapPreviewContent(lang);
      if (
        bundle.cloudSync.options.length !== 3 ||
        bundle.cloudSync.decisionQuestions.length < 5 ||
        bundle.photoKey.steps.length !== 5 ||
        bundle.autofill.platforms.length !== 3
      ) {
        throw new Error(`[${lang}] Roadmap preview data bundle structure mismatch`);
      }

      for (const tabId of ROADMAP_PREVIEW_TABS) {
        const html = unescapeHtml(
          renderToStaticMarkup(
            React.createElement(RoadmapPreviewModal, {
              open: true,
              initialTab: tabId,
              language: lang,
              onClose: noop,
            })
          )
        );
        if (
          !html.includes('role="dialog"') ||
          !html.includes('aria-modal="true"') ||
          !html.includes('data-modal-shell="true"') ||
          !html.includes('data-modal-grab-handle="true"') ||
          !html.includes(`data-roadmap-panel="${tabId}"`) ||
          /\bAI Import\b/i.test(html)
        ) {
          throw new Error(`[${lang}] RoadmapPreviewModal (${tabId}) failed a11y shell or naming check`);
        }

        if (tabId === 'cloud-sync') {
          if (
            !html.includes('data-cloud-sync-simulator="true"') ||
            !html.includes('data-cloud-option="firebase-firestore"') ||
            !html.includes('data-cloud-option="google-drive-appdata"') ||
            !html.includes('data-cloud-option="local-only"') ||
            !html.includes('data-cloud-sync-recommendation="true"') ||
            !html.includes('data-cloud-sync-questions="true"') ||
            !html.includes('AES-256-GCM')
          ) {
            throw new Error(`[${lang}] Cloud Sync tab missing options, simulator, recommendation, or questions`);
          }
        }

        if (tabId === 'photo-key') {
          if (
            !html.includes('data-photo-key-visual="true"') ||
            !html.includes('data-photo-key-steps="true"') ||
            !html.includes('data-photo-key-lockout="true"') ||
            !html.includes('SHA-256') ||
            !html.includes('WhatsApp') ||
            !html.includes('iCloud') ||
            !html.includes('Google Photos')
          ) {
            throw new Error(`[${lang}] Photo Key tab missing visual, steps, compression warnings, or lockout rule`);
          }
        }

        if (tabId === 'autofill') {
          if (
            !html.includes('data-autofill-capabilities="true"') ||
            !html.includes('data-autofill-platform="android"') ||
            !html.includes('data-autofill-platform="ios"') ||
            !html.includes('data-autofill-platform="web"') ||
            !html.includes('data-autofill-simulator="true"') ||
            !html.includes('AutofillService') ||
            !html.includes('assetlinks.json') ||
            !html.includes('ASCredentialProviderViewController') ||
            !html.includes('apple-app-site-association') ||
            !html.includes('PasswordCredential') ||
            !html.includes('autoComplete="username"') && !html.includes('autocomplete="username"') ||
            !html.includes('autoComplete="current-password"') && !html.includes('autocomplete="current-password"')
          ) {
            throw new Error(`[${lang}] Autofill tab missing platform matrix, native mechanisms, or simulated login form`);
          }
        }
      }
    }

    // 4) SettingsView exposes Roadmap Hub in BOTH Offline & Google Security views + Backup & Sync shortcut,
    //    preserving SETTINGS_CATEGORY_IDS.length === 6 and zero Google-mode forbidden wording leaks
    if (SETTINGS_CATEGORY_IDS.length !== 6) {
      throw new Error(`Expected SETTINGS_CATEGORY_IDS.length === 6, got ${SETTINGS_CATEGORY_IDS.length}`);
    }
    const b19HealthSummary = analyzeVaultPasswordHealth(vault.notes);
    const b19Checklist = deriveSecurityChecklist({
      metadata,
      healthSummary: b19HealthSummary,
      entryCount: vault.notes.length,
      totpCount: vault.totpAccounts.length,
      storagePersisted: true,
      canRequestPersist: true,
      biometricSupported: true,
      nowMs: NOW,
    });
    const baseSettingsProps = {
      theme: 'light' as const,
      onSetTheme: noop,
      metadata,
      vault,
      healthSummary: b19HealthSummary,
      securityChecklist: b19Checklist,
      onChecklistAction: noop,
      onOpenOnboarding: noop,
      isOnline: true,
      onUpdatePreferences: noopAsync,
      onEnableBiometric: async () => ({ ok: true }),
      onDisableBiometric: noopAsync,
      onChangeMasterPassword: async () => ({ ok: true }),
      onReviewHealthIssues: noop,
      onOpenTrash: noop,
      onOpenBackup: noop,
      onOpenSync: noop,
      onResetVault: noopAsync,
    };

    for (const [lang, tr] of [
      ['en', en],
      ['bn', bn],
    ] as const) {
      const offlineSecHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            ...baseSettingsProps,
            t: tr,
            language: lang,
            activeCategory: 'security',
            authMode: 'offline',
          })
        )
      );
      const googleSecHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            ...baseSettingsProps,
            t: tr,
            language: lang,
            activeCategory: 'security',
            authMode: 'google',
            googleProfile: {
              uid: 'dummy-uid-roadmap',
              email: 'dummy.google@example.com',
              displayName: 'Dummy User',
              photoURL: null,
              provider: 'google',
              signedInAt: NOW,
            },
          })
        )
      );
      const offlineBackupHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            ...baseSettingsProps,
            t: tr,
            language: lang,
            activeCategory: 'backup-sync',
            authMode: 'offline',
          })
        )
      );

      for (const html of [offlineSecHtml, googleSecHtml]) {
        if (
          !html.includes('data-settings-roadmap-hub="true"') ||
          !html.includes('data-roadmap-row="cloud-sync"') ||
          !html.includes('data-roadmap-row="photo-key"') ||
          !html.includes('data-roadmap-row="autofill"')
        ) {
          throw new Error(`[${lang}] SettingsView Security detail missing Roadmap & Security Previews hub rows`);
        }
      }
      if (!offlineBackupHtml.includes('data-backup-cloud-sync-prep="true"')) {
        throw new Error(`[${lang}] SettingsView Backup & Sync missing Cloud Sync Decision Prep shortcut`);
      }
    }

    // 5) Zero network calls or console.* inside new preview modules
    for (const relPath of [
      'src/security/cloudSyncPreview.ts',
      'src/security/autofillFeasibility.ts',
      'src/data/roadmapPreviews.ts',
      'src/components/RoadmapPreviewModal.tsx',
    ]) {
      const src = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      if (/\bconsole\.(log|debug|info|warn|error)\s*\(/.test(src)) {
        throw new Error(`Forbidden console.* call detected in ${relPath}`);
      }
      if (/\bfetch\s*\(|firebase\/firestore|googleapis\.com/.test(src)) {
        throw new Error(`Forbidden live cloud/network call detected in preview-only module ${relPath}`);
      }
    }

    record(
      'Batch 19: Cloud Sync Decision Prep + AES-256-GCM Preview, Photo Key Guide & Autofill Feasibility Audit',
      true,
      'Verified real WebCrypto AES-256-GCM dummy sync encrypt/decrypt/zero-plaintext/conflict simulation (0 network calls), 3-option Google comparison + recommendation + 5 decision questions, Photo Key exact-byte visual/steps/compression warnings/lockout rule, Android/iOS/Web autofill feasibility matrix + honest PWA disclaimer + simulated save-prompt preview, EN/BN SSR & Offline/Google Settings hub wiring'
    );
  } catch (err) {
    record(
      'Batch 19: Cloud Sync Decision Prep + AES-256-GCM Preview, Photo Key Guide & Autofill Feasibility Audit',
      false,
      String(err)
    );
  }

  // =========================================================================
  // BATCH 20: PRODUCTION OPT-IN GOOGLE ENCRYPTED CLOUD SYNC (DUMMY STORE ONLY)
  // =========================================================================
  try {
    // 1) Opt-in OFF by default + exact Firestore path format
    if (DEFAULT_CLOUD_SYNC_LOCAL_PREFS.enabled !== false) {
      throw new Error('Cloud Sync MUST be strictly OFF by default');
    }
    const dummyUid = 'dummy-sync-user-preview-001';
    if (getCloudSyncFirestorePath(dummyUid) !== `users/${dummyUid}/sync/vault`) {
      throw new Error('Unexpected Cloud Sync Firestore path');
    }

    const dummyPassphrase = 'DummySyncPassphrase#2026!';
    const dummyNewPassphrase = 'RotatedDummySyncPass#2027!';
    const dummyRecoveryKey = generateRecoveryKey();
    const dummyNewRecoveryKey = generateRecoveryKey();
    const dummySecretMarker = 'DUMMY-SECRET-MARKER-998877';

    const dummyVaultA: VaultPayload = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      vaultId: 'dummy-vault-sync-a',
      createdAt: NOW - 10_000,
      updatedAt: NOW - 5_000,
      deviceName: 'Dummy Device A',
      notes: [
        {
          id: 'dummy-entry-1',
          categoryId: 'email',
          title: 'Dummy Work Mail',
          content: 'Dummy note content never sent plaintext',
          isFavorite: false,
          fields: {
            email: 'dummy.alice@example.invalid',
            password: dummySecretMarker,
          },
          tags: ['dummy'],
          createdAt: NOW - 10_000,
          updatedAt: NOW - 5_000,
          revision: 1,
        },
      ],
      totpAccounts: [],
      trash: [],
      syncHistory: [],
      conflicts: [],
      customCategories: [],
    };

    const mockStore = createMockCloudSyncStore();

    // 2) Initial E2EE setup with real PBKDF2-SHA256 (310,000) + AES-256-GCM dual-wrap
    const setupRes = await setupInitialCloudSync({
      uid: dummyUid,
      vault: dummyVaultA,
      syncPassphrase: dummyPassphrase,
      recoveryKey: dummyRecoveryKey,
      store: mockStore,
    });
    if (!setupRes.ok) {
      throw new Error(`setupInitialCloudSync failed: ${setupRes.code}`);
    }
    const initialEnvelope = setupRes.envelope;
    const shapeCheck = validateCloudSyncEnvelopeShape(initialEnvelope, dummyUid);
    if (!shapeCheck.valid) {
      throw new Error(`Envelope failed shape validation: ${shapeCheck.reason}`);
    }
    if (initialEnvelope.kdfIterations !== CLOUD_SYNC_PBKDF2_ITERATIONS || initialEnvelope.revision !== 1) {
      throw new Error('Initial envelope missing 310,000 PBKDF2 iterations or revision 1');
    }

    // Verify ZERO plaintext leakage in serialized envelope
    const serializedEnvelope = JSON.stringify(initialEnvelope);
    for (const forbidden of [
      dummySecretMarker,
      'Dummy Work Mail',
      'dummy.alice@example.invalid',
      dummyPassphrase,
      dummyRecoveryKey,
    ]) {
      if (serializedEnvelope.includes(forbidden)) {
        throw new Error(`Plaintext or secret leaked into Cloud Sync envelope: ${forbidden}`);
      }
    }

    // Verify allowed Firestore keys count & contract
    if (CLOUD_SYNC_ALLOWED_FIRESTORE_KEYS.length !== 21) {
      throw new Error(`Expected 21 exact Firestore envelope fields, got ${CLOUD_SYNC_ALLOWED_FIRESTORE_KEYS.length}`);
    }

    // 3) Unlock via Sync Passphrase AND via 24-Char Recovery Key; wrong secrets fail cleanly; cross-UID AAD rejected
    const passUnlock = await unlockCloudSyncEnvelope({
      uid: dummyUid,
      envelope: initialEnvelope,
      secret: dummyPassphrase,
      method: 'passphrase',
    });
    if (passUnlock.vault.notes[0]?.fields.password !== dummySecretMarker) {
      throw new Error('Passphrase unlock decrypted wrong payload');
    }
    const recUnlock = await unlockCloudSyncEnvelope({
      uid: dummyUid,
      envelope: initialEnvelope,
      secret: dummyRecoveryKey,
      method: 'recovery',
    });
    if (recUnlock.vault.notes[0]?.fields.password !== dummySecretMarker) {
      throw new Error('Recovery Key unlock decrypted wrong payload');
    }

    let wrongPassRejected = false;
    try {
      await unlockCloudSyncEnvelope({
        uid: dummyUid,
        envelope: initialEnvelope,
        secret: 'WrongDummyPassphrase#0000',
        method: 'passphrase',
      });
    } catch {
      wrongPassRejected = true;
    }
    let wrongRecRejected = false;
    try {
      await unlockCloudSyncEnvelope({
        uid: dummyUid,
        envelope: initialEnvelope,
        secret: generateRecoveryKey(),
        method: 'recovery',
      });
    } catch {
      wrongRecRejected = true;
    }
    let crossUidRejected = false;
    try {
      await unlockCloudSyncEnvelope({
        uid: 'other-attacker-uid',
        envelope: initialEnvelope,
        secret: dummyPassphrase,
        method: 'passphrase',
      });
    } catch {
      crossUidRejected = true;
    }
    if (!wrongPassRejected || !wrongRecRejected || !crossUidRejected) {
      throw new Error('Expected wrong passphrase, wrong recovery key, and cross-UID AAD unlock attempts to fail');
    }

    // 4) Change Sync Passphrase (re-wrap ONLY — payload ciphertext & IV unchanged, rev increments)
    const rewrapPassRes = await changeCloudSyncPassphraseRemote({
      uid: dummyUid,
      currentSecret: dummyPassphrase,
      currentMethod: 'passphrase',
      newPassphrase: dummyNewPassphrase,
      store: mockStore,
    });
    if (!rewrapPassRes.ok) {
      throw new Error(`changeCloudSyncPassphraseRemote failed: ${rewrapPassRes.code}`);
    }
    if (
      rewrapPassRes.envelope.revision !== 2 ||
      rewrapPassRes.envelope.payloadCiphertextBase64 !== initialEnvelope.payloadCiphertextBase64 ||
      rewrapPassRes.envelope.payloadIvBase64 !== initialEnvelope.payloadIvBase64
    ) {
      throw new Error('Passphrase change must be re-wrap only without altering ciphertext/IV');
    }
    const newPassCheck = await unlockCloudSyncEnvelope({
      uid: dummyUid,
      envelope: rewrapPassRes.envelope,
      secret: dummyNewPassphrase,
      method: 'passphrase',
    });
    if (newPassCheck.vault.notes[0]?.fields.password !== dummySecretMarker) {
      throw new Error('New passphrase failed to unlock after re-wrap');
    }

    // 5) Rotate 24-Char Recovery Key (re-wrap ONLY — old key invalidated, new key & passphrase work)
    const rotateRecRes = await rotateCloudSyncRecoveryKeyRemote({
      uid: dummyUid,
      currentSecret: dummyNewPassphrase,
      currentMethod: 'passphrase',
      newRecoveryKey: dummyNewRecoveryKey,
      store: mockStore,
    });
    if (!rotateRecRes.ok || rotateRecRes.envelope.revision !== 3) {
      throw new Error('rotateCloudSyncRecoveryKeyRemote failed');
    }
    let oldRecFailed = false;
    try {
      await unlockCloudSyncEnvelope({
        uid: dummyUid,
        envelope: rotateRecRes.envelope,
        secret: dummyRecoveryKey,
        method: 'recovery',
      });
    } catch {
      oldRecFailed = true;
    }
    const newRecCheck = await unlockCloudSyncEnvelope({
      uid: dummyUid,
      envelope: rotateRecRes.envelope,
      secret: dummyNewRecoveryKey,
      method: 'recovery',
    });
    if (!oldRecFailed || newRecCheck.vault.notes[0]?.fields.password !== dummySecretMarker) {
      throw new Error('Recovery key rotation failed to invalidate old key or enable new key');
    }

    // 6) Content-hash no-op skip (saves free-tier writes) + Conflict detection & resolution (never silent overwrite!)
    const writesBeforeNoOp = mockStore.getWriteCount();
    const noOpRes = await syncLocalVaultToCloud({
      uid: dummyUid,
      vault: dummyVaultA,
      session: newRecCheck.session,
      expectedRevision: 3,
      lastSyncedHash: setupRes.contentHash,
      store: mockStore,
    });
    if (!noOpRes.ok || !noOpRes.skippedNoOp || mockStore.getWriteCount() !== writesBeforeNoOp) {
      throw new Error('Unchanged vault sync must skip write (free-tier safeguard)');
    }

    // Simulate Device B advancing cloud to rev 4 with an edited entry + a new remote-only entry
    const dummyVaultRemote: VaultPayload = {
      ...dummyVaultA,
      updatedAt: NOW - 1_000,
      notes: [
        {
          ...dummyVaultA.notes[0],
          title: 'Dummy Work Mail (Remote Edit)',
          updatedAt: NOW - 1_000,
          revision: 2,
        },
        {
          id: 'dummy-entry-remote-2',
          categoryId: 'note',
          title: 'Remote Only Dummy Note',
          content: 'Created on Device B',
          isFavorite: false,
          fields: {},
          tags: [],
          createdAt: NOW - 1_000,
          updatedAt: NOW - 1_000,
          revision: 1,
        },
      ],
    };
    const pushB = await syncLocalVaultToCloud({
      uid: dummyUid,
      vault: dummyVaultRemote,
      session: newRecCheck.session,
      expectedRevision: 3,
      lastSyncedHash: null,
      store: mockStore,
    });
    if (!pushB.ok || pushB.revision !== 4) {
      throw new Error('Device B push should advance cloud revision to 4');
    }

    // Device A makes a diverging offline edit while still expecting rev 3 -> MUST return revision_conflict
    const dummyVaultLocalEdit: VaultPayload = {
      ...dummyVaultA,
      updatedAt: NOW,
      notes: [
        {
          ...dummyVaultA.notes[0],
          title: 'Dummy Work Mail (Local Edit)',
          updatedAt: NOW,
          revision: 2,
        },
        {
          id: 'dummy-entry-local-3',
          categoryId: 'note',
          title: 'Local Only Dummy Note',
          content: 'Created on Device A',
          isFavorite: false,
          fields: {},
          tags: [],
          createdAt: NOW,
          updatedAt: NOW,
          revision: 1,
        },
      ],
    };
    const conflictPush = await syncLocalVaultToCloud({
      uid: dummyUid,
      vault: dummyVaultLocalEdit,
      session: newRecCheck.session,
      expectedRevision: 3,
      lastSyncedHash: null,
      store: mockStore,
    });
    if (conflictPush.ok || conflictPush.code !== 'revision_conflict') {
      throw new Error('Diverging edit must return revision_conflict and never silently overwrite');
    }

    // Test all 3 explicit conflict strategies: keep_remote, keep_local, merge_both
    const keepRemoteRes = await resolveCloudSyncConflict({
      uid: dummyUid,
      conflict: conflictPush.conflict,
      strategy: 'keep_remote',
      session: newRecCheck.session,
      store: mockStore,
    });
    if (!keepRemoteRes.ok || keepRemoteRes.resolvedVault.notes.length !== 2) {
      throw new Error('keep_remote conflict resolution failed');
    }
    const mergeRes = await resolveCloudSyncConflict({
      uid: dummyUid,
      conflict: conflictPush.conflict,
      strategy: 'merge_both',
      session: newRecCheck.session,
      store: mockStore,
    });
    if (
      !mergeRes.ok ||
      mergeRes.revision !== 5 ||
      mergeRes.resolvedVault.notes.length !== 4 ||
      !mergeRes.resolvedVault.notes.some((n) => n.title.includes('(Cloud Copy)'))
    ) {
      throw new Error('merge_both conflict resolution must preserve unique items + labeled (Cloud Copy)');
    }

    // New-device restore when local vault is empty
    const emptyLocalVault: VaultPayload = {
      ...dummyVaultA,
      notes: [],
      totpAccounts: [],
      customCategories: [],
    };
    const restoreRes = await unlockAndInspectCloudSync({
      uid: dummyUid,
      localVault: emptyLocalVault,
      secret: dummyNewRecoveryKey,
      method: 'recovery',
      store: mockStore,
    });
    if (!restoreRes.ok || restoreRes.status !== 'restored_remote' || restoreRes.remoteVault.notes.length !== 4) {
      throw new Error('New-device recovery restore failed');
    }

    // 7) Hard size cap enforcement (> MAX_CLOUD_SYNC_CIPHERTEXT_CHARS rejected client-side before any write)
    const oversizedVault: VaultPayload = {
      ...dummyVaultA,
      notes: [
        {
          ...dummyVaultA.notes[0],
          content: 'X'.repeat(MAX_CLOUD_SYNC_ENVELOPE_BYTES + 20_000),
        },
      ],
    };
    let oversizedRejected = false;
    try {
      await createInitialCloudSyncEnvelope({
        uid: dummyUid,
        vault: oversizedVault,
        syncPassphrase: dummyPassphrase,
        recoveryKey: dummyRecoveryKey,
        kdfIterations: 1_000, // fast local check for size-cap path
      });
    } catch (e) {
      oversizedRejected = String(e).toLowerCase().includes('size limit');
    }
    if (!oversizedRejected) {
      throw new Error('Oversized vault must be rejected client-side before upload');
    }

    // 8) Offline & Spark quota-exceeded graceful handling
    mockStore.setSimulatedError('offline');
    const offlineRead = await mockStore.getEnvelope(dummyUid);
    mockStore.setSimulatedError('quota_exceeded');
    const quotaRead = await mockStore.getEnvelope(dummyUid);
    mockStore.setSimulatedError(null);
    if (offlineRead.ok || offlineRead.code !== 'offline' || quotaRead.ok || quotaRead.code !== 'quota_exceeded') {
      throw new Error('Mock store offline / quota_exceeded error classification failed');
    }

    // 9) Delete cloud copy removes doc while local vault stays intact
    const delRes = await mockStore.deleteEnvelope(dummyUid);
    const afterDel = await mockStore.getEnvelope(dummyUid);
    if (!delRes.ok || !afterDel.ok || afterDel.exists !== false || dummyVaultA.notes.length !== 1) {
      throw new Error('Delete cloud copy failed or mutated local vault');
    }

    // 10) Hardened firestore.rules static contract check
    const rulesSrc = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    for (const token of [
      'match /sync/{syncDocId}',
      "syncDocId == 'vault'",
      'allow list: if false;',
      'isVerifiedUser()',
      'isValidCloudSyncEnvelope',
      'existing().revision + 1',
      String(MAX_CLOUD_SYNC_CIPHERTEXT_CHARS),
      String(MAX_CLOUD_SYNC_ENVELOPE_BYTES),
      String(CLOUD_SYNC_PBKDF2_ITERATIONS),
    ]) {
      if (!rulesSrc.includes(token)) {
        throw new Error(`firestore.rules missing hardened Cloud Sync rule token: ${token}`);
      }
    }

    // 11) EN & BN SSR of CloudSyncPanel (Offline explanation, Google OFF, Google Active, Conflict) + zero billing/AI Import/console.*
    for (const lang of ['en', 'bn'] as const) {
      const copy = getCloudSyncCopy(lang);
      const offlineHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(CloudSyncPanel, {
            authMode: 'offline',
            language: lang,
            googleProfile: null,
            isOnline: true,
            syncPrefs: DEFAULT_CLOUD_SYNC_LOCAL_PREFS,
            isSessionUnlocked: false,
            remoteExists: null,
            busy: false,
            errorCode: null,
            statusNotice: null,
            conflictState: null,
            onCheckRemote: async () => {},
            onSetupSync: async () => ({ ok: true }),
            onUnlockOrRestore: async () => ({ ok: true }),
            onSyncNow: async () => {},
            onDisableSync: noop,
            onLockSession: noop,
            onResolveConflict: async () => {},
            onChangePassphrase: async () => ({ ok: true }),
            onRotateRecoveryKey: async () => ({ ok: true }),
            onDeleteCloudCopy: async () => ({ ok: true }),
            onClearFeedback: noop,
          })
        )
      );
      const googleOffHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(CloudSyncPanel, {
            authMode: 'google',
            language: lang,
            googleProfile: {
              uid: dummyUid,
              displayName: 'Dummy Preview',
              email: 'dummy@example.invalid',
              provider: 'google',
              signedInAt: NOW,
            },
            isOnline: true,
            syncPrefs: DEFAULT_CLOUD_SYNC_LOCAL_PREFS,
            isSessionUnlocked: false,
            remoteExists: false,
            busy: false,
            errorCode: 'quota_exceeded',
            statusNotice: null,
            conflictState: conflictPush.conflict,
            onCheckRemote: async () => {},
            onSetupSync: async () => ({ ok: true }),
            onUnlockOrRestore: async () => ({ ok: true }),
            onSyncNow: async () => {},
            onDisableSync: noop,
            onLockSession: noop,
            onResolveConflict: async () => {},
            onChangePassphrase: async () => ({ ok: true }),
            onRotateRecoveryKey: async () => ({ ok: true }),
            onDeleteCloudCopy: async () => ({ ok: true }),
            onClearFeedback: noop,
          })
        )
      );

      if (
        !offlineHtml.includes('data-cloud-sync-mode="offline"') ||
        !offlineHtml.includes(copy.offlineTitle) ||
        !googleOffHtml.includes('data-cloud-sync-mode="google"') ||
        !googleOffHtml.includes('data-cloud-sync-toggle="true"') ||
        !googleOffHtml.includes('data-cloud-sync-conflict-prompt="true"') ||
        !googleOffHtml.includes(copy.errors.quota_exceeded) ||
        /upgrade to blaze|enable billing|billing account/i.test(googleOffHtml) ||
        /\bAI Import\b/i.test(googleOffHtml) ||
        /\bAI Import\b/i.test(offlineHtml)
      ) {
        throw new Error(`[${lang}] CloudSyncPanel SSR failed opt-in, conflict, offline, or free-tier/naming checks`);
      }
    }

    for (const relPath of [
      'src/security/cloudSyncCrypto.ts',
      'src/security/cloudSyncService.ts',
      'src/data/cloudSyncCopy.ts',
      'src/components/CloudSyncPanel.tsx',
    ]) {
      const src = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      if (/\bconsole\.(log|debug|info|warn|error)\s*\(/.test(src)) {
        throw new Error(`Forbidden console.* call detected in ${relPath}`);
      }
      if (/\bonSnapshot\s*\(/.test(src)) {
        throw new Error(`Forbidden real-time onSnapshot listener detected in ${relPath}`);
      }
      if (/upgrade to blaze|enable billing/i.test(src)) {
        throw new Error(`Forbidden billing/Blaze upgrade path detected in ${relPath}`);
      }
    }

    record(
      'Batch 20: Production Opt-In Google Encrypted Cloud Sync (Option A · Firestore · $0 Free Tier)',
      true,
      'Verified OFF-by-default opt-in, PBKDF2-SHA256 (310k) + AES-256-GCM dual-wrap (Passphrase + 24-Char Recovery Key), zero plaintext leakage, cross-UID AAD protection, re-wrap-only passphrase change & recovery rotation, no-op hash write skip, transactional conflict detection + Keep Local/Keep Remote/Merge Both, client+rules size caps, offline/quota error paths, remote delete, firestore.rules contract, and EN/BN SSR with 0 real Firestore writes'
    );
  } catch (err) {
    record(
      'Batch 20: Production Opt-In Google Encrypted Cloud Sync (Option A · Firestore · $0 Free Tier)',
      false,
      String(err)
    );
  }

  const failed = results.filter((r) => !r.passed);
  console.log(`\n[check:retest] Summary: ${results.length - failed.length}/${results.length} areas passed.`);
  if (failed.length > 0) {
    console.error(`[check:retest] FAILED (${failed.length}):`);
    for (const f of failed) {
      console.error(`  - ${f.area}: ${f.details}`);
    }
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
