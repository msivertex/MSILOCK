import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EntryModal } from '../src/components/EntryModal';
import { getTranslations, formatTimestamp } from '../src/i18n/translations';
import {
  buildGroupedDetailSections,
  extractQuickCopyTargets,
  formatAgeDuration,
} from '../src/security/entryDetailHelpers';
import { resolveEffectivePasswordAge } from '../src/security/passwordChangeTracking';
import type { CustomCategory, TotpAccount, VaultEntry } from '../src/types/vault';

const ROOT = process.cwd();
const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);

const en = getTranslations('en');
const bn = getTranslations('bn');

function readSource(relPath: string): string {
  return readFileSync(resolve(ROOT, relPath), 'utf8');
}

const dummyCustomCategory: CustomCategory = {
  id: 'custom-cat-1',
  name: 'ব্যক্তিগত গুরুত্বপূর্ণ ব্যাংকিং ও সরকারি অ্যাকাউন্ট তালিকা',
  description: 'দীর্ঘ বাংলা বিবরণ যা ছোট স্ক্রিনেও কাটবে না',
  iconId: 'shield',
  colorId: 'teal',
  createdAt: NOW - 400 * DAY_MS,
  updatedAt: NOW - 10 * DAY_MS,
  revision: 2,
};

const DUMMY_PASSWORD = 'DummySecret#Pass!2026_NotReal';
const DUMMY_ACCOUNT_NUM = '99887766554433221100';
const DUMMY_CARD_NUM = '4111-1111-1111-9999';
const DUMMY_PIN = '847291';
const DUMMY_PHONE = '+8801700000099';
const DUMMY_LONG_EMAIL =
  'very.long.unbroken.corporate.username+selfkeep.testing.2026@subdomain.organization-example.co.uk';
const DUMMY_LONG_URL =
  'https://accounts.example-portal.org/auth/v2/login?redirect_uri=https%3A%2F%2Fapp.example.org%2Fdashboard%2Fsettings%2Fsecurity&state=abcdef0123456789';

const longSocialEntry: VaultEntry = {
  id: 'entry-social-long',
  categoryId: 'social',
  customCategoryId: dummyCustomCategory.id,
  title: 'বাংলাদেশের দীর্ঘতম যুক্তবর্ণ শিরোনাম — আন্তর্জাতিক_প্রতিষ্ঠান_অ্যাকাউন্ট_২০২৬',
  content:
    'প্রথম লাইন: যুক্তবর্ণ যেমন ক্ষ, জ্ঞ, ত্ত্ব, শ্র, ন্ত্র, স্থ্য পরিষ্কারভাবে দেখা যাচ্ছে।\n' +
    'https://very-long-unbroken-reference-link.example.org/documentation/security/offline-vault/verification/2026\n' +
    'Line 3\nLine 4\nLine 5\nLine 6\nLine 7\nLine 8\nLine 9 extra note line to trigger expand toggle.',
  isFavorite: true,
  fields: {
    platform: 'GitHub',
    username: 'extremely_long_unbroken_handle_for_mobile_360px_wrapping_check_2026',
    registrationContact: DUMMY_LONG_EMAIL,
    password: DUMMY_PASSWORD,
    website: DUMMY_LONG_URL,
    recoveryInfo: 'রহিম সাহেবের ব্যাকআপ কোড এবং জরুরি যোগাযোগের ঠিকানা ঢাকা বাংলাদেশ ১২১২',
    phoneNumber: DUMMY_PHONE,
  },
  tags: ['অফলাইন-নিরাপত্তা-ট্যাগ-দীর্ঘ', 'very-long-unbroken-tag-name-for-mobile'],
  createdAt: NOW - 240 * DAY_MS,
  updatedAt: NOW - 2 * DAY_MS,
  passwordUpdatedAt: NOW - 200 * DAY_MS,
  revision: 12,
};

const legacyEstimatedEntry: VaultEntry = {
  id: 'entry-legacy-est',
  categoryId: 'email',
  title: 'Legacy Mail Account',
  content: '',
  isFavorite: false,
  fields: {
    email: 'legacy@example.com',
    password: DUMMY_PASSWORD,
  },
  createdAt: NOW - 195 * DAY_MS,
  updatedAt: NOW - 1 * DAY_MS,
  revision: 4,
};

const bankEntry: VaultEntry = {
  id: 'entry-bank-long',
  categoryId: 'bank',
  title: 'স্ট্যান্ডার্ড কমার্শিয়াল ব্যাংক বাংলাদেশ লিমিটেড',
  content: '',
  isFavorite: false,
  fields: {
    bankName: 'স্ট্যান্ডার্ড কমার্শিয়াল ব্যাংক বাংলাদেশ লিমিটেড',
    accountHolder: 'আব্দুর রহমান চৌধুরী (যৌথ হিসাব)',
    accountNumber: DUMMY_ACCOUNT_NUM,
    cardNumber: DUMMY_CARD_NUM,
    routingOrBranch: '123456789 / মতিঝিল প্রধান শাখা, ঢাকা',
    pinOrPassword: DUMMY_PIN,
    phoneNumber: DUMMY_PHONE,
    website: 'javascript:alert(1)', // must be rejected as unsafe href
  },
  createdAt: NOW - 90 * DAY_MS,
  updatedAt: NOW - 5 * DAY_MS,
  passwordUpdatedAt: NOW - 30 * DAY_MS,
  revision: 3,
};

const emptyEntry: VaultEntry = {
  id: 'entry-empty',
  categoryId: 'note',
  title: '',
  content: '',
  isFavorite: false,
  fields: {
    username: '   ',
    website: '',
  },
  createdAt: NOW - DAY_MS,
  updatedAt: NOW - DAY_MS,
  revision: 1,
};

const dummyTotp: TotpAccount = {
  id: 'totp-1',
  issuer: 'আন্তর্জাতিক প্রমাণীকরণ সেবা (VeryLongIssuerNameWithoutSpaces)',
  accountLabel: DUMMY_LONG_EMAIL,
  secretBase32: 'JBSWY3DPEHPK3PXP',
  digits: 6,
  period: 30,
  algorithm: 'SHA-1',
  linkedEntryId: longSocialEntry.id,
  createdAt: NOW - 50 * DAY_MS,
  updatedAt: NOW - 50 * DAY_MS,
  revision: 1,
};

const noopAsync = async () => {};
const noop = () => {};

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('[check:entry-detail] Running Entry Detail Bangla/mobile/a11y dummy assertions...');

// 1. Helper data integrity: exact copy values, empty-field omission, safe URL validation
check('Helpers extract exact dummy copy targets, omit empty fields, and reject unsafe URLs', () => {
  const socialTargets = extractQuickCopyTargets(longSocialEntry, bn);
  assert.equal(
    socialTargets.username?.value,
    'extremely_long_unbroken_handle_for_mobile_360px_wrapping_check_2026'
  );
  assert.equal(socialTargets.secret?.value, DUMMY_PASSWORD);
  assert.equal(socialTargets.safeWebsiteUrl, DUMMY_LONG_URL);

  const bankGroups = buildGroupedDetailSections(bankEntry, bn);
  const allBankRows = bankGroups.flatMap((g) => g.rows);
  const websiteRow = allBankRows.find((r) => r.key === 'website');
  assert.ok(websiteRow, 'Bank website field should still render as text');
  assert.equal(websiteRow.safeHref, undefined, 'javascript: URL must not produce safeHref');
  assert.equal(allBankRows.find((r) => r.key === 'accountNumber')?.sensitive, true);
  assert.equal(allBankRows.find((r) => r.key === 'cardNumber')?.sensitive, true);
  assert.equal(allBankRows.find((r) => r.key === 'pinOrPassword')?.sensitive, true);

  const emptyGroups = buildGroupedDetailSections(emptyEntry, en);
  assert.equal(emptyGroups.length, 0, 'Whitespace/empty fields must be omitted');
});

// 2. Masked by default & zero secrets in rendered HTML (both EN & BN)
check('Sensitive fields (password, card, account, PIN, phone) are masked by default in EN & BN', () => {
  const htmlBn = renderToStaticMarkup(
    React.createElement(EntryModal, {
      t: bn,
      language: 'bn',
      entry: longSocialEntry,
      defaultCategory: 'social',
      customCategories: [dummyCustomCategory],
      allEntries: [longSocialEntry, bankEntry],
      totpAccounts: [dummyTotp],
      initialMode: 'view',
      onCopy: noopAsync,
      onDuplicate: noopAsync,
      onClose: noop,
      onSave: noopAsync,
      onDelete: noopAsync,
    })
  );

  assert.ok(!htmlBn.includes(DUMMY_PASSWORD), 'Dummy password must NOT appear in initial view HTML');
  assert.ok(!htmlBn.includes(DUMMY_PHONE), 'Dummy phone must NOT appear in initial view HTML');
  assert.ok(htmlBn.includes('••••••••••••'), 'Masked placeholder dots must be rendered');

  const htmlBank = renderToStaticMarkup(
    React.createElement(EntryModal, {
      t: bn,
      language: 'bn',
      entry: bankEntry,
      defaultCategory: 'bank',
      allEntries: [bankEntry],
      initialMode: 'view',
      onCopy: noopAsync,
      onClose: noop,
      onSave: noopAsync,
      onDelete: noopAsync,
    })
  );

  assert.ok(!htmlBank.includes(DUMMY_ACCOUNT_NUM), 'Dummy account number must be masked by default');
  assert.ok(!htmlBank.includes(DUMMY_CARD_NUM), 'Dummy card number must be masked by default');
  assert.ok(!htmlBank.includes(DUMMY_PIN), 'Dummy PIN must be masked by default');
  assert.ok(!htmlBank.includes(DUMMY_PHONE), 'Dummy bank phone must be masked by default');
});

// 3. Long-string wrapping & no clipping classes in Bangla & English
check('Long strings use safe wrapping classes with no line-clamp-1 title truncation', () => {
  const htmlBn = renderToStaticMarkup(
    React.createElement(EntryModal, {
      t: bn,
      language: 'bn',
      entry: longSocialEntry,
      defaultCategory: 'social',
      customCategories: [dummyCustomCategory],
      allEntries: [longSocialEntry],
      totpAccounts: [dummyTotp],
      initialMode: 'view',
      onCopy: noopAsync,
      onDuplicate: noopAsync,
      onClose: noop,
      onSave: noopAsync,
      onDelete: noopAsync,
    })
  );

  const h2Match = htmlBn.match(/<h2[^>]*id="entry-modal-title"[^>]*>/);
  assert.ok(h2Match, 'Entry detail modal must render #entry-modal-title');
  assert.ok(
    !h2Match[0].includes('line-clamp-1') && !h2Match[0].includes('truncate'),
    'Entry detail title must not clip long Bangla/English titles with line-clamp-1 or truncate'
  );
  assert.ok(
    h2Match[0].includes('break-words') && h2Match[0].includes('[overflow-wrap:anywhere]'),
    'Entry detail title must wrap unbroken strings cleanly'
  );

  assert.ok(htmlBn.includes('break-all'), 'URLs/emails/handles/mono values must include break-all');
  assert.ok(
    htmlBn.includes('[overflow-wrap:anywhere]'),
    'Long Bangla/notes/tag values must include [overflow-wrap:anywhere]'
  );
  assert.ok(
    htmlBn.includes('leading-relaxed') && htmlBn.includes('leading-snug'),
    'Comfortable Bangla line-heights must be present'
  );
  assert.ok(
    !htmlBn.includes('min-h-[32px]') &&
      !htmlBn.includes('min-h-[34px]') &&
      !htmlBn.includes('min-h-[36px]'),
    'No sub-44px tap targets allowed in Entry Detail view'
  );
});

// 4. Every rendered <button> and <a> in Entry Detail view & edit modes meets >=44px target class
check('All rendered buttons and links in Entry Detail view & edit modes carry >=44px touch targets', () => {
  for (const mode of ['view', 'edit'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(EntryModal, {
        t: bn,
        language: 'bn',
        entry: longSocialEntry,
        defaultCategory: 'social',
        customCategories: [dummyCustomCategory],
        allEntries: [longSocialEntry],
        totpAccounts: [dummyTotp],
        initialMode: mode,
        onCopy: noopAsync,
        onDuplicate: noopAsync,
        onClose: noop,
        onSave: noopAsync,
        onDelete: noopAsync,
      })
    );

    const interactiveTags = html.match(/<(button|a)\b[^>]*>/g) ?? [];
    assert.ok(interactiveTags.length > 5, `Expected interactive controls in ${mode} mode`);
    for (const tag of interactiveTags) {
      const hasMin44 =
        /min-h-\[(4[4-9]|[5-9]\d|\d{3,})px\]/.test(tag) ||
        (/inset-y-0/.test(tag) && /min-w-\[(4[4-9]|[5-9]\d)px\]/.test(tag));
      assert.ok(hasMin44, `Interactive control in ${mode} mode lacks >=44px target: ${tag}`);
    }
  }
});

// 5. Dates, passwordUpdatedAt (tracked & estimated), and Bangla digits
check('Dates, tracked passwordUpdatedAt, estimated age, and Bangla digits render cleanly', () => {
  const trackedAge = resolveEffectivePasswordAge(longSocialEntry, NOW);
  assert.ok(trackedAge && !trackedAge.isEstimated);
  const bnAgeText = formatAgeDuration(trackedAge.timestamp, 'bn', NOW);
  assert.match(bnAgeText, /[০-৯]/, 'Bangla age duration must use Bangla digits');
  const bnTs = formatTimestamp(longSocialEntry.passwordUpdatedAt!, 'bn');
  assert.match(bnTs, /[০-৯]/, 'Bangla timestamp must use Bangla digits');

  const htmlTracked = renderToStaticMarkup(
    React.createElement(EntryModal, {
      t: bn,
      language: 'bn',
      entry: longSocialEntry,
      defaultCategory: 'social',
      allEntries: [longSocialEntry],
      totpAccounts: [dummyTotp],
      initialMode: 'view',
      onCopy: noopAsync,
      onClose: noop,
      onSave: noopAsync,
    })
  );
  assert.ok(
    htmlTracked.includes(bn.entryPasswordChangedLabel),
    'Tracked passwordUpdatedAt must show localized password-changed label in Bangla'
  );
  assert.ok(
    htmlTracked.includes(bn.entryPasswordOldHint),
    'Old password (>180d) must display localized rotation hint'
  );
  // TOTP countdown ring uses Bangla digits (30 -> ৩০)
  assert.ok(htmlTracked.includes('>৩০<'), 'Linked 2FA countdown ring must render Bangla digits');

  const htmlEst = renderToStaticMarkup(
    React.createElement(EntryModal, {
      t: bn,
      language: 'bn',
      entry: legacyEstimatedEntry,
      defaultCategory: 'email',
      allEntries: [legacyEstimatedEntry],
      initialMode: 'view',
      onCopy: noopAsync,
      onClose: noop,
      onSave: noopAsync,
    })
  );
  assert.ok(
    htmlEst.includes(bn.entryPasswordAgeEstimatedTag),
    'Legacy entry without passwordUpdatedAt must display honest Bangla estimated tag'
  );
});

// 6. Empty entry graceful handling & reachable primary actions
check('Empty entry renders clean empty preview and all primary actions (favorite/edit/duplicate/delete/close) are reachable', () => {
  const htmlEmpty = renderToStaticMarkup(
    React.createElement(EntryModal, {
      t: en,
      language: 'en',
      entry: emptyEntry,
      defaultCategory: 'note',
      allEntries: [emptyEntry],
      initialMode: 'view',
      onCopy: noopAsync,
      onDuplicate: noopAsync,
      onClose: noop,
      onSave: noopAsync,
      onDelete: noopAsync,
    })
  );
  assert.ok(htmlEmpty.includes(en.untitledNote), 'Missing title falls back to localized untitled');
  assert.ok(htmlEmpty.includes(en.emptyNotePreview), 'Empty fields/content show empty-note preview');
  assert.ok(htmlEmpty.includes(`aria-label="${en.favoriteAdd}"`), 'Favorite action reachable');
  assert.ok(htmlEmpty.includes(`aria-label="${en.edit}"`), 'Edit action reachable');
  assert.ok(htmlEmpty.includes(en.entryQuickDuplicate), 'Duplicate action reachable');
  assert.ok(htmlEmpty.includes(en.deleteNote), 'Delete action reachable');
  assert.ok(htmlEmpty.includes(`aria-label="${en.close}"`), 'Close action reachable');
});

// 7. Scroll container, safe-area padding, focus trap, Escape, focus return, and background scroll lock
check('Dialog wires focus trap, Escape, focus return, background scroll lock, safe-area, and non-overlapping scroll', () => {
  const modalSrc = readSource('src/components/EntryModal.tsx');
  const hookSrc = readSource('src/hooks/useDialogAccessibility.ts');
  const cssSrc = readSource('src/index.css');
  const appSrc = readSource('src/App.tsx');

  assert.ok(modalSrc.includes('useDialogAccessibility({'), 'EntryModal uses useDialogAccessibility');
  assert.ok(
    modalSrc.includes('env(safe-area-inset-top,0px)') &&
      modalSrc.includes('env(safe-area-inset-bottom,0px)'),
    'EntryModal applies top and bottom safe-area inset padding'
  );
  assert.ok(
    modalSrc.includes('min-h-0 flex-1 overflow-y-auto overscroll-contain'),
    'EntryModal body scrolls independently with overscroll containment'
  );
  assert.ok(
    modalSrc.includes("document.addEventListener('visibilitychange'") &&
      modalSrc.includes("window.addEventListener('pagehide'"),
    'EntryModal auto re-masks secrets on visibilitychange and pagehide'
  );
  assert.ok(
    modalSrc.includes("handleCopyWithFeedback(`field-${row.key}`, row.value)") &&
      modalSrc.includes("handleCopyWithFeedback('quick-secret', quickTargets.secret!.value)") &&
      modalSrc.includes("handleCopyWithFeedback('content-body', entry.content)"),
    'Copy handlers forward exact field/secret/content values through handleCopyWithFeedback -> onCopy'
  );
  assert.ok(
    hookSrc.includes('lockBackgroundScroll') &&
      hookSrc.includes('unlockBackgroundScroll') &&
      hookSrc.includes("event.key === 'Escape'") &&
      hookSrc.includes('previouslyFocused.focus'),
    'useDialogAccessibility handles background scroll lock, Escape close, and focus return'
  );
  assert.ok(
    appSrc.includes('scheduleClipboardClear(value)') && appSrc.includes('aria-live="polite"'),
    'App preserves clipboard auto-clear and polite non-secret toast live region'
  );
  assert.ok(
    cssSrc.includes('html[lang="bn"] dt') && cssSrc.includes('html[lang="bn"] dd'),
    'index.css protects Bangla description list terms/values from conjunct clipping'
  );
});

console.log(`[check:entry-detail] PASS — ${passed}/${passed} Entry Detail assertions passed.`);
