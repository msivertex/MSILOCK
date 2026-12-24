import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { BackupRecoveryView } from '../src/components/BackupRecoveryView';
import { EntryModal } from '../src/components/EntryModal';
import { LockScreen } from '../src/components/LockScreen';
import { SettingsView } from '../src/components/SettingsView';
import { SetupScreen } from '../src/components/SetupScreen';
import { TotpView } from '../src/components/TotpView';
import {
  APP_VERSION,
  OWNER_FOUNDER,
  OWNER_ORGANIZATION,
  SUPPORT_EMAIL,
} from '../src/data/appInfo';
import { getTranslations } from '../src/i18n/translations';
import { evaluateBackupReminder } from '../src/security/backup';
import {
  checkBiometricSupport,
  verifyWebAuthnAssertionResponse,
} from '../src/security/biometrics';
import { bytesToBase64, createDefaultKdfParams } from '../src/security/crypto';
import { analyzeVaultPasswordHealth } from '../src/security/passwordTools';
import { deriveSecurityChecklist } from '../src/security/securityChecklist';
import { parseOtpAuthUriStrict } from '../src/security/totp';
import { DEFAULT_PREFERENCES } from '../src/storage/vaultDb';
import {
  CURRENT_SCHEMA_VERSION,
  type TotpAccount,
  type VaultEntry,
  type VaultMetadata,
  type VaultPayload,
} from '../src/types/vault';

interface SimResult {
  area: string;
  passed: boolean;
  details: string;
}

const results: SimResult[] = [];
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
  const tag = passed ? 'PASS' : 'FAIL';
  console.log(`  [${tag}] [SIMULATED — NOT REAL DEVICE] ${area}: ${details}`);
}

function renderQrToRgba(text: string, scale = 4, margin = 4): { data: Uint8ClampedArray; size: number } {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const modules = qr.modules;
  const count = modules.size;
  const size = (count + margin * 2) * scale;
  const data = new Uint8ClampedArray(size * size * 4);
  data.fill(255);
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

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function run() {
  console.log('[check:device-prep] Running cloud-simulated real-device preparation assertions...');
  console.log('  NOTE: All automated checks below are SIMULATED in Node/SSR, NOT executed on a physical iPhone.\n');

  const root = process.cwd();
  const en = getTranslations('en');
  const bn = getTranslations('bn');

  // 1. Checklist document presence & bilingual completeness
  try {
    const docPath = path.join(root, 'docs', 'real-device-checklist.md');
    if (!fs.existsSync(docPath)) {
      throw new Error('Missing docs/real-device-checklist.md');
    }
    const md = fs.readFileSync(docPath, 'utf8');

    const requiredMarkers = [
      // Safety header EN + BN
      'SAFETY WARNING',
      'নিরাপত্তা সতর্কতা',
      'DUMMY TEST DATA ONLY',
      'ডামি টেস্ট ডেটা',
      'Master Password',
      'Recovery Key',
      'মাস্টার পাসওয়ার্ড',
      'রিকভারি কী',
      // Brand/owner/guardrails
      'MSI LOCK',
      `v${APP_VERSION}`,
      `Schema v${CURRENT_SCHEMA_VERSION}`,
      '310,000',
      'AES-256-GCM',
      'Offline · Local Vault',
      'অফলাইন · লোকাল ভল্ট',
      OWNER_ORGANIZATION,
      OWNER_FOUNDER,
      SUPPORT_EMAIL,
      // All 7 required sections (EN + BN)
      'Section 1: Camera QR Scan for 2FA',
      'সেকশন ১: ক্যামেরা দিয়ে 2FA QR স্ক্যান',
      'Section 2: Face ID / Biometric Unlock',
      'সেকশন ২: Face ID / বায়োমেট্রিক আনলক',
      'PRF',
      'Section 3: PWA Install + Offline Reopen',
      'সেকশন ৩: PWA ইনস্টল ও অফলাইনে পুনরায় খোলা',
      'Add to Home Screen',
      'Airplane Mode',
      'Section 4: Clipboard Copy + Auto-Clear',
      'সেকশন ৪: ক্লিপবোর্ড কপি ও অটো-ক্লিয়ার',
      'Section 5: App-Switcher & Lock Behavior',
      'সেকশন ৫: অ্যাপ-সুইচার ও লক আচরণ',
      'lockOnHide',
      'Section 6: Bangla/English + Light/Dark + Large Dynamic Type',
      'সেকশন ৬: বাংলা/ইংরেজি + লাইট/ডার্ক + বড় ফন্ট যাচাই',
      'Section 7: Files Backup Export/Import, CSV Import + Undo & Multiple Linked 2FA',
      'সেকশন ৭: Files ব্যাকআপ, CSV ইমপোর্ট ও আনডু, এবং একাধিক যুক্ত 2FA',
      // Per-item checklist structure
      'Pass / সফল',
      'Fail / ব্যর্থ',
      'Notes / নোট:',
    ];

    const missing = requiredMarkers.filter((m) => !md.includes(m));
    if (missing.length > 0) {
      throw new Error(`Checklist missing required markers: ${missing.join(', ')}`);
    }
    if (/selfkeep|hifz|হিফজ/i.test(md)) {
      throw new Error('Checklist still contains old brand name ("Selfkeep" or "Hifz")');
    }
    const checkboxCount = (md.match(/\[ \] Pass \/ সফল/g) || []).length;
    if (checkboxCount < 18) {
      throw new Error(`Expected >= 18 pass/fail checklist items, found ${checkboxCount}`);
    }
    record(
      'Bilingual Checklist Document (docs/real-device-checklist.md)',
      true,
      `Verified EN+BN safety header, all 7 sections, ${checkboxCount} pass/fail items, owner/guardrail metadata`
    );
  } catch (err) {
    record('Bilingual Checklist Document (docs/real-device-checklist.md)', false, String(err));
  }

  // Build isolated dummy fixtures for SSR checks
  const dummyEntry: VaultEntry = {
    id: 'device-prep-entry-1',
    categoryId: 'social',
    title: 'Dummy Social Account — ডামি অ্যাকাউন্ট',
    content: 'Dummy note content for mobile/desktop SSR responsive verification.',
    isFavorite: true,
    fields: {
      platform: 'DummyPlatform',
      username: 'dummy.user.verylonghandle@example.test',
      password: 'Dummy-Secret-Value#2026!',
      website: 'https://dummy.example.test/very/long/mobile/responsive/path',
    },
    tags: ['work', 'জরুরি'],
    createdAt: NOW - 86_400_000,
    updatedAt: NOW - 3_600_000,
    passwordUpdatedAt: NOW - 3_600_000,
    revision: 1,
  };
  const dummyTotp: TotpAccount = {
    id: 'device-prep-totp-1',
    issuer: 'DummyOrg',
    accountLabel: 'test@example.test',
    secretBase32: DUMMY_RFC6238_SECRET,
    algorithm: 'SHA-1',
    digits: 6,
    period: 30,
    linkedEntryId: dummyEntry.id,
    tags: ['work'],
    createdAt: NOW - 5000,
    updatedAt: NOW - 5000,
    revision: 1,
  };
  const dummyVault: VaultPayload = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    vaultId: 'dummy-device-prep-vault',
    deviceName: 'Simulated Test Browser',
    notes: [dummyEntry],
    totpAccounts: [dummyTotp],
    customCategories: [],
    trash: [],
    syncHistory: [],
    conflicts: [],
    createdAt: NOW - 86_400_000,
    updatedAt: NOW,
  };
  const dummyMetadata: VaultMetadata = {
    id: 'meta',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    kdf: createDefaultKdfParams(),
    cipher: { algorithm: 'AES-GCM', keyLength: 256, ivBytes: 12 },
    createdAt: NOW - 86_400_000,
    updatedAt: NOW,
    lastUnlockedAt: NOW,
    failedAttempts: 0,
    lockedUntil: null,
    preferences: DEFAULT_PREFERENCES,
    recoveryKeyConfigured: true,
    recoveryKeyVerifiedAt: NOW - 3_600_000,
    lastBackupAt: NOW - 3_600_000,
    backupReminderDismissedAt: null,
    masterEnvelope: null,
    recoveryEnvelope: null,
  };

  // 2. Responsive layout assertions (mobile/desktop SSR + viewport meta)
  try {
    const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    if (!indexHtml.includes('viewport-fit=cover') || !indexHtml.includes('width=device-width')) {
      throw new Error('index.html missing mobile safe-area viewport meta');
    }
    if (!/<title>MSI LOCK(?:\s+[—–-]\s+[^<]+)?<\/title>/.test(indexHtml)) {
      throw new Error('index.html <title> must start with "MSI LOCK"');
    }

    const health = analyzeVaultPasswordHealth(dummyVault.notes, dummyVault.totpAccounts, NOW);
    const checklist = deriveSecurityChecklist({
      metadata: dummyMetadata,
      entryCount: dummyVault.notes.length,
      totpCount: dummyVault.totpAccounts.length,
      healthSummary: health,
      storagePersisted: true,
      canRequestPersist: true,
      biometricSupported: false,
      nowMs: NOW,
    });
    const reminder = evaluateBackupReminder(dummyMetadata, dummyVault.notes.length, NOW);

    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      const setupHtml = renderToStaticMarkup(
        React.createElement(SetupScreen, {
          t,
          language: lang,
          theme: 'light',
          onToggleTheme: noop,
          onToggleLanguage: noop,
          onCreateVault: noopAsync,
          cryptoSupported: true,
        })
      );
      const entryModalHtml = renderToStaticMarkup(
        React.createElement(EntryModal, {
          t,
          language: lang,
          entry: dummyEntry,
          defaultCategory: 'social',
          customCategories: [],
          allEntries: [dummyEntry],
          totpAccounts: [dummyTotp],
          existingTags: ['work', 'জরুরি'],
          initialMode: 'view',
          onCopy: noopAsync,
          onCopyTotpCode: noopAsync,
          onClose: noop,
          onSave: noopAsync,
          onDelete: noopAsync,
        })
      );
      const totpHtml = renderToStaticMarkup(
        React.createElement(TotpView, {
          t,
          accounts: [dummyTotp],
          entries: [dummyEntry],
          onAddAccount: noop,
          onEditAccount: noop,
          onCopyCode: noopAsync,
          onOpenLinkedEntry: noop,
        })
      );
      const backupHtml = renderToStaticMarkup(
        React.createElement(BackupRecoveryView, {
          t,
          language: lang,
          metadata: dummyMetadata,
          vault: dummyVault,
          reminderState: reminder,
          onCopy: noopAsync,
          onActivateRecoveryKey: noopAsync,
          onTestRecoveryKey: async () => true,
          onRecordBackupExport: noopAsync,
          onSnoozeReminder: noopAsync,
          onApplyRestore: async () => ({ ok: true, added: 0, updated: 0, skipped: 0, addedTotp: 0 }),
          onImportCsvEntries: async () => ({ ok: true, added: 0 }),
        })
      );
      const settingsMainHtml = renderToStaticMarkup(
        React.createElement(SettingsView, {
          t,
          language: lang,
          theme: 'dark',
          onSetTheme: noop,
          metadata: dummyMetadata,
          vault: dummyVault,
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
      );
      const settingsAboutHtml = renderToStaticMarkup(
        React.createElement(SettingsView, {
          t,
          language: lang,
          theme: 'dark',
          onSetTheme: noop,
          metadata: dummyMetadata,
          vault: dummyVault,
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
      );

      if (
        !settingsMainHtml.includes('data-settings-category-list="true"') ||
        !settingsMainHtml.includes('min-h-[82px]') ||
        !settingsMainHtml.includes('sm:')
      ) {
        throw new Error(`[${lang}] SettingsView main category list missing >=48px targets or sm: classes`);
      }

      for (const [name, html] of [
        ['SetupScreen', setupHtml],
        ['EntryModal', entryModalHtml],
        ['TotpView', totpHtml],
        ['BackupRecoveryView', backupHtml],
        ['SettingsView(support-about)', settingsAboutHtml],
      ]) {
        if (!html.includes('min-h-[44px]') && !html.includes('min-w-[44px]')) {
          throw new Error(`[${lang}] ${name} missing >=44px mobile touch targets`);
        }
        if (!html.includes('sm:')) {
          throw new Error(`[${lang}] ${name} missing responsive sm: breakpoint classes`);
        }
      }
      if (!setupHtml.includes('overflow-x-clip') || !entryModalHtml.includes('break-')) {
        throw new Error(`[${lang}] Missing overflow-x-clip or break-words wrapping guards`);
      }
      if (!setupHtml.includes('/msi-lock-logo.jpg') || !settingsAboutHtml.includes('/msi-lock-logo.jpg')) {
        throw new Error(`[${lang}] SetupScreen or SettingsView(support-about) missing exact /msi-lock-logo.jpg asset`);
      }
    }
    record(
      'Responsive Mobile/Desktop SSR Layout & Safe-Area Meta',
      true,
      'viewport-fit=cover, >=44px touch targets, sm: breakpoints, overflow-x-clip & wrapping verified across EN/BN SSR'
    );
  } catch (err) {
    record('Responsive Mobile/Desktop SSR Layout & Safe-Area Meta', false, String(err));
  }

  // 3. PWA manifest, Service Worker & precache config assertions
  try {
    const viteCfg = fs.readFileSync(path.join(root, 'vite.config.ts'), 'utf8');
    const mainTsx = fs.readFileSync(path.join(root, 'src', 'main.tsx'), 'utf8');
    const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

    const requiredConfigPatterns = [
      'VitePWA(',
      "registerType: 'autoUpdate'",
      "display: 'standalone'",
      'globPatterns:',
      "navigateFallback: '/index.html'",
      'cleanupOutdatedCaches: true',
      'clientsClaim: true',
      'skipWaiting: true',
    ];
    for (const pat of requiredConfigPatterns) {
      if (!viteCfg.includes(pat)) throw new Error(`vite.config.ts missing PWA config "${pat}"`);
    }
    if (!mainTsx.includes("import { registerSW } from 'virtual:pwa-register'") || !mainTsx.includes('registerSW({ immediate: true })')) {
      throw new Error('src/main.tsx missing immediate service-worker registration');
    }
    if (!indexHtml.includes('apple-mobile-web-app-capable') || !indexHtml.includes('apple-touch-icon')) {
      throw new Error('index.html missing iOS home-screen PWA meta tags');
    }

    // Required static MSI LOCK logo & derived PWA/favicon icons in public/
    const icons = [
      'msi-lock-logo.jpg',
      'favicon-32x32.png',
      'apple-touch-icon.png',
      'pwa-192x192.png',
      'pwa-512x512.png',
      'pwa-maskable-512x512.png',
    ];
    for (const icon of icons) {
      const iconPath = path.join(root, 'public', icon);
      if (!fs.existsSync(iconPath) || fs.statSync(iconPath).size === 0) {
        throw new Error(`Missing or empty public/${icon}`);
      }
    }
    if (fs.existsSync(path.join(root, 'public', 'msi-hifz-logo.jpg'))) {
      throw new Error('Old public/msi-hifz-logo.jpg must be removed');
    }

    // Verify built dist/ manifest & SW if dist/ exists
    const distManifestPath = path.join(root, 'dist', 'manifest.webmanifest');
    const distSwPath = path.join(root, 'dist', 'sw.js');
    let distNote = 'source config verified';
    if (fs.existsSync(distManifestPath) && fs.existsSync(distSwPath)) {
      const manifest = JSON.parse(fs.readFileSync(distManifestPath, 'utf8')) as {
        name?: string;
        short_name?: string;
        display?: string;
        start_url?: string;
        icons?: unknown[];
      };
      if (
        manifest.name !== 'MSI LOCK' ||
        manifest.short_name !== 'MSI LOCK' ||
        manifest.display !== 'standalone' ||
        manifest.start_url !== '/' ||
        !Array.isArray(manifest.icons) ||
        manifest.icons.length < 3
      ) {
        throw new Error(`Built dist/manifest.webmanifest invalid: ${JSON.stringify(manifest)}`);
      }
      const swText = fs.readFileSync(distSwPath, 'utf8');
      if (!swText.includes('precacheAndRoute') || !swText.includes('index.html')) {
        throw new Error('Built dist/sw.js missing Workbox precacheAndRoute / index.html');
      }
      distNote = 'source config + built dist/manifest.webmanifest + dist/sw.js precache verified';
    }
    record('PWA Manifest, Service Worker & Precache Config', true, distNote);
  } catch (err) {
    record('PWA Manifest, Service Worker & Precache Config', false, String(err));
  }

  // 4. Offline indicator & exact offline label assertions
  try {
    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      const expectedBadge = lang === 'en' ? 'Offline · Local Vault' : 'অফলাইন · লোকাল ভল্ট';
      const lockHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(LockScreen, {
            t,
            language: lang,
            theme: 'light',
            onToggleTheme: noop,
            onToggleLanguage: noop,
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
      if (!lockHtml.includes(expectedBadge)) {
        throw new Error(`[${lang}] Missing exact offline badge "${expectedBadge}"`);
      }
      if (!lockHtml.includes('/msi-lock-logo.jpg')) {
        throw new Error(`[${lang}] LockScreen missing exact /msi-lock-logo.jpg asset`);
      }
      if (/100%|১০০%/.test(lockHtml)) {
        throw new Error(`[${lang}] Found disallowed 100% phrasing in offline label`);
      }

      const health = analyzeVaultPasswordHealth(dummyVault.notes, dummyVault.totpAccounts, NOW);
      const checklist = deriveSecurityChecklist({
        metadata: dummyMetadata,
        entryCount: dummyVault.notes.length,
        totpCount: dummyVault.totpAccounts.length,
        healthSummary: health,
        storagePersisted: true,
        canRequestPersist: true,
        biometricSupported: false,
        nowMs: NOW,
      });
      const settingsOfflineListHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            t,
            language: lang,
            theme: 'light',
            onSetTheme: noop,
            metadata: dummyMetadata,
            vault: dummyVault,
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
      const settingsOfflineDetailHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(SettingsView, {
            t,
            language: lang,
            theme: 'light',
            onSetTheme: noop,
            metadata: dummyMetadata,
            vault: dummyVault,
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
      if (
        !settingsOfflineListHtml.includes(t.offlineShort) ||
        !settingsOfflineDetailHtml.includes(t.offlineShort)
      ) {
        throw new Error(`[${lang}] SettingsView missing offline indicator (${t.offlineShort}) when isOnline=false`);
      }
    }
    record(
      'Offline Indicator & Exact Offline Badge Label',
      true,
      'Exact EN/BN badge verified, zero "100%" wording, SettingsView offline state verified'
    );
  } catch (err) {
    record('Offline Indicator & Exact Offline Badge Label', false, String(err));
  }

  // 5. Clipboard API code-path + auto-clear + permission-denied fallback assertions
  try {
    const appTsx = fs.readFileSync(path.join(root, 'src', 'App.tsx'), 'utf8');
    const requiredClipboardPatterns = [
      'navigator.clipboard.writeText(value)',
      "document.execCommand('copy')",
      'scheduleClipboardClear(value)',
      'clearClipboardIfUnchanged',
      "await navigator.clipboard.writeText('')",
      't.copyFailedToast',
      't.clipboardClearedToast',
      't.clipboardAutoClearFailedToast',
    ];
    for (const pat of requiredClipboardPatterns) {
      if (!appTsx.includes(pat)) {
        throw new Error(`src/App.tsx missing clipboard path/fallback: ${pat}`);
      }
    }
    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      if (
        !t.copiedToast ||
        !t.copiedWithTimerToast(30) ||
        !t.copyFailedToast ||
        !t.clipboardClearedToast ||
        !t.clipboardAutoClearFailedToast
      ) {
        throw new Error(`[${lang}] Missing clipboard toast translation(s)`);
      }
    }
    record(
      'Clipboard Copy, Auto-Clear & Permission-Denied Fallback Paths',
      true,
      'Async Clipboard API, execCommand fallback, auto-clear timer & EN/BN failure toasts wired'
    );
  } catch (err) {
    record('Clipboard Copy, Auto-Clear & Permission-Denied Fallback Paths', false, String(err));
  }

  // 6. QR image-upload decode with dummy QR fixture + camera denied/fallback wiring
  try {
    const dummyUri = `otpauth://totp/DummyOrg:test@example.test?secret=${DUMMY_RFC6238_SECRET}&issuer=DummyOrg&algorithm=SHA1&digits=6&period=30`;
    const { data, size } = renderQrToRgba(dummyUri);
    const decoded = jsQR(data, size, size);
    if (!decoded || decoded.data !== dummyUri) {
      throw new Error('jsQR failed to decode dummy QR RGBA fixture');
    }
    const strict = parseOtpAuthUriStrict(decoded.data);
    if (!strict.ok || strict.data.issuer !== 'DummyOrg' || strict.data.accountLabel !== 'test@example.test') {
      throw new Error('parseOtpAuthUriStrict failed on dummy QR fixture');
    }
    const badHotp = parseOtpAuthUriStrict(`otpauth://hotp/DummyBad:test@example.test?secret=${DUMMY_RFC6238_SECRET}`);
    if (badHotp.ok || badHotp.code !== 'unsupported_type') {
      throw new Error('HOTP dummy QR was not rejected as unsupported_type');
    }

    const qrWidget = fs.readFileSync(path.join(root, 'src', 'components', 'QrSyncWidgets.tsx'), 'utf8');
    const requiredQrPatterns = [
      'MAX_QR_IMAGE_BYTES',
      'decodeQrFromImageFile',
      "setStatus('denied')",
      "setStatus('unavailable')",
      'createQrBarcodeDetector',
      'decodeCanvasWithJsQr',
      'navigator.mediaDevices.getUserMedia',
    ];
    for (const pat of requiredQrPatterns) {
      if (!qrWidget.includes(pat)) {
        throw new Error(`QrSyncWidgets.tsx missing camera/image-upload path: ${pat}`);
      }
    }
    record(
      'QR Image-Upload Decode (Dummy Fixture) & Camera Fallback Wiring',
      true,
      'qrcode->RGBA->jsQR->parseOtpAuthUriStrict + HOTP rejection + denied/unavailable/10MB cap verified'
    );
  } catch (err) {
    record('QR Image-Upload Decode (Dummy Fixture) & Camera Fallback Wiring', false, String(err));
  }

  // 7. Biometric / WebAuthn feature-detection + assertion validation + fallback UI assertions
  try {
    // 7a. Feature detection in headless Node gracefully returns unsupported (never throws)
    const support = await checkBiometricSupport();
    if (support.available !== false || support.reason !== 'unsupported') {
      throw new Error(`Unexpected headless biometric support result: ${JSON.stringify(support)}`);
    }

    // 7b. WebAuthn assertion verifier: valid vs origin/challenge/UV mismatch
    const credId = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
    const challenge = new Uint8Array(32).fill(7);
    const origin = 'https://msi-lock.local.test';
    const encoder = new TextEncoder();
    const makeClientData = (overrides: Record<string, unknown> = {}) =>
      encoder.encode(
        JSON.stringify({
          type: 'webauthn.get',
          challenge: bytesToBase64Url(challenge),
          origin,
          ...overrides,
        })
      );
    const makeAuthData = (flagsByte: number) => {
      const buf = new Uint8Array(37);
      buf[32] = flagsByte;
      return buf;
    };

    const validRes = verifyWebAuthnAssertionResponse(
      {
        rawId: credId,
        response: {
          clientDataJSON: makeClientData(),
          authenticatorData: makeAuthData(0x01 | 0x04), // UP + UV
        },
      },
      { expectedCredentialIdBytes: credId, expectedChallengeBytes: challenge, expectedOrigin: origin }
    );
    if (!validRes.ok) throw new Error(`Valid simulated WebAuthn assertion failed: ${validRes.error}`);

    const badOriginRes = verifyWebAuthnAssertionResponse(
      {
        rawId: credId,
        response: {
          clientDataJSON: makeClientData({ origin: 'https://evil.example.test' }),
          authenticatorData: makeAuthData(0x01 | 0x04),
        },
      },
      { expectedCredentialIdBytes: credId, expectedChallengeBytes: challenge, expectedOrigin: origin }
    );
    if (badOriginRes.ok || badOriginRes.errorCode !== 'origin_mismatch') {
      throw new Error('Origin mismatch WebAuthn assertion was not rejected');
    }

    const missingUvRes = verifyWebAuthnAssertionResponse(
      {
        rawId: credId,
        response: {
          clientDataJSON: makeClientData(),
          authenticatorData: makeAuthData(0x01), // UP only, UV missing
        },
      },
      { expectedCredentialIdBytes: credId, expectedChallengeBytes: challenge, expectedOrigin: origin }
    );
    if (missingUvRes.ok || missingUvRes.errorCode !== 'user_verification_failed') {
      throw new Error('Missing UV flag WebAuthn assertion was not rejected');
    }

    // 7c. LockScreen fallback UI SSR (biometric unavailable vs enabled — Master Password always present)
    for (const [lang, t] of [['en', en], ['bn', bn]] as const) {
      const noBioHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(LockScreen, {
            t,
            language: lang,
            theme: 'light',
            onToggleTheme: noop,
            onToggleLanguage: noop,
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
      const withBioHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(LockScreen, {
            t,
            language: lang,
            theme: 'dark',
            onToggleTheme: noop,
            onToggleLanguage: noop,
            onUnlock: async () => ({ ok: false }),
            biometricAvailable: true,
            biometricConfigured: true,
            onBiometricUnlock: async () => ({ ok: false }),
            onRecoverWithKey: async () => ({ ok: false }),
            recoveryKeyConfigured: true,
            failedAttempts: 0,
            lockedUntil: null,
            lockReason: 'manual',
          })
        )
      );
      const bioExpiredFallbackHtml = unescapeHtml(
        renderToStaticMarkup(
          React.createElement(LockScreen, {
            t,
            language: lang,
            theme: 'light',
            onToggleTheme: noop,
            onToggleLanguage: noop,
            onUnlock: async () => ({ ok: false }),
            biometricAvailable: false,
            biometricConfigured: true,
            onRecoverWithKey: async () => ({ ok: false }),
            recoveryKeyConfigured: true,
            failedAttempts: 0,
            lockedUntil: null,
            lockReason: 'manual',
          })
        )
      );
      if (noBioHtml.includes(t.biometricUnlockCta) || !noBioHtml.includes(t.unlockVault)) {
        throw new Error(`[${lang}] LockScreen fallback (biometricAvailable=false) incorrect`);
      }
      if (!bioExpiredFallbackHtml.includes(t.biometricSessionExpiredNote) || !bioExpiredFallbackHtml.includes(t.unlockVault)) {
        throw new Error(`[${lang}] LockScreen fallback (configured but unavailable) missing note or Master Password CTA`);
      }
      if (!withBioHtml.includes(t.biometricUnlockCta) || !withBioHtml.includes(t.unlockVault)) {
        throw new Error(`[${lang}] LockScreen with biometrics missing biometric or Master Password fallback button`);
      }
    }
    record(
      'Biometric / WebAuthn Feature-Detection, Verifier & Fallback UI',
      true,
      'Graceful unsupported detection, UP/UV/origin assertion checks, EN/BN LockScreen Master Password fallback verified'
    );
  } catch (err) {
    record('Biometric / WebAuthn Feature-Detection, Verifier & Fallback UI', false, String(err));
  }

  const failed = results.filter((r) => !r.passed);
  console.log(`\n[check:device-prep] Summary: ${results.length - failed.length}/${results.length} simulated checks passed.`);
  if (failed.length > 0) {
    console.error(`[check:device-prep] FAILED (${failed.length}):`);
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
