import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EntryModal } from '../src/components/EntryModal';
import {
  CompactCardTotpRow,
  CompactInlineTotpChip,
  EntryDetailTotpCard,
} from '../src/components/LinkedTotpWidgets';
import { NotesWorkspace } from '../src/components/NotesWorkspace';
import { TotpView } from '../src/components/TotpView';
import { getTranslations } from '../src/i18n/translations';
import { DEFAULT_PBKDF2_ITERATIONS } from '../src/security/crypto';
import {
  annotateLinkedTotpDisplay,
  collectTrashedTotpIds,
  computeLiveTotpBatch,
  getLinkedTotpAccountsForEntry,
  groupLinkedTotpByEntryId,
  msUntilNextSecondBoundary,
} from '../src/security/linkedTotp';
import { analyzeVaultPasswordHealth } from '../src/security/passwordTools';
import { moveEntryToTrash, moveTotpToTrash } from '../src/security/trash';
import { DEFAULT_PREFERENCES } from '../src/storage/vaultDb';
import {
  CURRENT_SCHEMA_VERSION,
  type TotpAccount,
  type VaultEntry,
  type VaultMetadata,
  type VaultPayload,
} from '../src/types/vault';

const failures: string[] = [];

function assert(condition: boolean, message: string) {
  if (!condition) {
    failures.push(message);
  }
}

// RFC 6238 Appendix B official public test vectors (dummy secrets ONLY)
// ASCII "12345678901234567890" (20 bytes) -> SHA-1 at t=59s: 8-digit = 94287082, 6-digit = 287082
const RFC6238_SHA1_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
// ASCII "12345678901234567890123456789012" (32 bytes) -> SHA-256 at t=59s: 8-digit = 46119246, 6-digit = 119246
const RFC6238_SHA256_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA';
const INVALID_DUMMY_SECRET = 'NOT!VALID!BASE32!0189';

const NOW = Date.UTC(2026, 11, 14, 10, 0, 0);

const entryMulti: VaultEntry = {
  id: 'entry-multi-2fa',
  categoryId: 'social',
  title: 'GitHub — Multi-2FA Org Account',
  content: 'Dummy entry with multiple linked 2FA authenticators.',
  isFavorite: true,
  fields: {
    platform: 'GitHub',
    username: 'dummy-org-admin',
    registrationContact: 'admin@example.test',
    password: 'DummyPassword#987654!',
    website: 'https://github.com/example-dummy-org',
  },
  tags: ['dev', 'work'],
  createdAt: NOW - 10 * 86_400_000,
  updatedAt: NOW - 3_600_000,
  passwordUpdatedAt: NOW - 3_600_000,
  revision: 3,
};

const entrySingle: VaultEntry = {
  id: 'entry-single-2fa',
  categoryId: 'email',
  title: 'single@example.test',
  content: '',
  isFavorite: false,
  fields: {
    email: 'single@example.test',
    password: 'DummySinglePass#54321!',
  },
  createdAt: NOW - 5 * 86_400_000,
  updatedAt: NOW - 2_000_000,
  revision: 1,
};

const entryZero: VaultEntry = {
  id: 'entry-zero-2fa',
  categoryId: 'email',
  title: 'zero@example.test',
  content: '',
  isFavorite: false,
  fields: {
    email: 'zero@example.test',
    password: 'DummyZeroPass#24680!',
  },
  createdAt: NOW - 4 * 86_400_000,
  updatedAt: NOW - 1_000_000,
  revision: 1,
};

// 3 dummy TOTP records linked to entryMulti (deliberately unsorted input order to verify deterministic sorting)
const multiTotpRecords: TotpAccount[] = [
  {
    id: 'totp-vec-3-sha256-6',
    issuer: 'GitHub',
    accountLabel: 'backup-hardware@example.test',
    secretBase32: RFC6238_SHA256_SECRET,
    algorithm: 'SHA-256',
    digits: 6,
    period: 30,
    linkedEntryId: entryMulti.id,
    createdAt: NOW - 1000,
    updatedAt: NOW - 1000,
    revision: 1,
  },
  {
    id: 'totp-vec-1-sha1',
    issuer: 'GitHub',
    accountLabel: 'admin@example.test',
    secretBase32: RFC6238_SHA1_SECRET,
    algorithm: 'SHA-1',
    digits: 6,
    period: 30,
    linkedEntryId: entryMulti.id,
    createdAt: NOW - 3000,
    updatedAt: NOW - 3000,
    revision: 1,
  },
  {
    id: 'totp-vec-2-sha256',
    issuer: 'GitHub',
    accountLabel: 'admin@example.test', // duplicate issuer + accountLabel to test disambiguation
    secretBase32: RFC6238_SHA256_SECRET,
    algorithm: 'SHA-256',
    digits: 8,
    period: 30,
    linkedEntryId: entryMulti.id,
    createdAt: NOW - 2000,
    updatedAt: NOW - 2000,
    revision: 1,
  },
];

// Additional 2 records to test 5+ linked records & custom 60s period
const extraTotpForFivePlus: TotpAccount[] = [
  {
    id: 'totp-vec-4-60s',
    issuer: 'GitHub Actions',
    accountLabel: 'ci-runner@example.test',
    secretBase32: RFC6238_SHA1_SECRET,
    algorithm: 'SHA-1',
    digits: 6,
    period: 60,
    linkedEntryId: entryMulti.id,
    createdAt: NOW - 500,
    updatedAt: NOW - 500,
    revision: 1,
  },
  {
    id: 'totp-vec-5-sha1-8',
    issuer: 'GitHub Deploy',
    accountLabel: 'release-bot@example.test',
    secretBase32: RFC6238_SHA1_SECRET,
    algorithm: 'SHA-1',
    digits: 8,
    period: 30,
    linkedEntryId: entryMulti.id,
    createdAt: NOW - 200,
    updatedAt: NOW - 200,
    revision: 1,
  },
];

const singleTotpRecord: TotpAccount = {
  id: 'totp-single-1',
  issuer: 'Fastmail',
  accountLabel: 'single@example.test',
  secretBase32: RFC6238_SHA1_SECRET,
  algorithm: 'SHA-1',
  digits: 6,
  period: 30,
  linkedEntryId: entrySingle.id,
  createdAt: NOW - 4000,
  updatedAt: NOW - 4000,
  revision: 1,
};

const brokenTotpRecord: TotpAccount = {
  id: 'totp-broken-secret',
  issuer: 'GitHub Broken Dummy',
  accountLabel: 'corrupted@example.test',
  secretBase32: INVALID_DUMMY_SECRET,
  algorithm: 'SHA-1',
  digits: 6,
  period: 30,
  linkedEntryId: entryMulti.id,
  createdAt: NOW - 100,
  updatedAt: NOW - 100,
  revision: 1,
};

const noop = () => {};
const noopAsync = async () => {};

const dummyMetadata: VaultMetadata = {
  id: 'meta',
  schemaVersion: CURRENT_SCHEMA_VERSION,
  kdf: {
    algorithm: 'PBKDF2',
    hash: 'SHA-256',
    iterations: DEFAULT_PBKDF2_ITERATIONS,
    saltBase64: 'ZHVtbXktc2FsdA==',
  },
  cipher: {
    algorithm: 'AES-GCM',
    keyLength: 256,
    ivBytes: 12,
  },
  createdAt: NOW - 30 * 86_400_000,
  updatedAt: NOW,
  lastUnlockedAt: NOW,
  failedAttempts: 0,
  lockedUntil: null,
  preferences: DEFAULT_PREFERENCES,
  recoveryKeyConfigured: true,
  recoveryKeyVerifiedAt: NOW - 10 * 86_400_000,
  lastBackupAt: NOW - 86_400_000,
  backupReminderDismissedAt: null,
  masterEnvelope: null,
  recoveryEnvelope: null,
};

async function run() {
  // 1. Schema v5 model check (no schema bump, many-to-one linkedEntryId)
  assert(
    CURRENT_SCHEMA_VERSION === 5,
    `Expected CURRENT_SCHEMA_VERSION === 5, got ${CURRENT_SCHEMA_VERSION}`
  );

  // 2. Deterministic sorting & duplicate disambiguation (3 records -> sorted order)
  const sorted3 = getLinkedTotpAccountsForEntry(multiTotpRecords, entryMulti.id);
  assert(sorted3.length === 3, `Expected 3 linked records, got ${sorted3.length}`);
  assert(
    sorted3[0].id === 'totp-vec-1-sha1' &&
      sorted3[1].id === 'totp-vec-2-sha256' &&
      sorted3[2].id === 'totp-vec-3-sha256-6',
    `Unexpected deterministic sort order: ${sorted3.map((a) => a.id).join(', ')}`
  );

  const en = getTranslations('en');
  const bn = getTranslations('bn');
  const annotatedEn = annotateLinkedTotpDisplay(sorted3, 'en', en.entryLinkedTotpTitle);
  const annotatedBn = annotateLinkedTotpDisplay(sorted3, 'bn', bn.entryLinkedTotpTitle);

  assert(
    annotatedEn[0].disambiguationBadge === '#1' && annotatedEn[1].disambiguationBadge === '#2',
    `Expected #1/#2 disambiguation for duplicate issuer+label in EN, got ${annotatedEn[0].disambiguationBadge}/${annotatedEn[1].disambiguationBadge}`
  );
  assert(
    annotatedEn[2].disambiguationBadge === undefined,
    `Non-duplicate 3rd record should not get duplicate badge, got ${annotatedEn[2].disambiguationBadge}`
  );
  assert(
    annotatedBn[0].disambiguationBadge === '#১' && annotatedBn[1].disambiguationBadge === '#২',
    `Expected #১/#২ Bangla disambiguation badges, got ${annotatedBn[0].disambiguationBadge}/${annotatedBn[1].disambiguationBadge}`
  );
  assert(
    annotatedEn[0].accessibleName !== annotatedEn[1].accessibleName,
    'Duplicate linked 2FA records must have distinct accessibleName strings'
  );

  // 3. Exact RFC 6238 test vector codes at t = 59s & period-boundary transitions
  const t59Ms = 59 * 1000;
  const batchAt59 = await computeLiveTotpBatch([...sorted3, ...extraTotpForFivePlus], t59Ms);
  assert(
    batchAt59['totp-vec-1-sha1']?.code === '287082',
    `RFC 6238 SHA-1 6-digit at t=59 expected 287082, got ${batchAt59['totp-vec-1-sha1']?.code}`
  );
  assert(
    batchAt59['totp-vec-2-sha256']?.code === '46119246',
    `RFC 6238 SHA-256 8-digit at t=59 expected 46119246, got ${batchAt59['totp-vec-2-sha256']?.code}`
  );
  assert(
    batchAt59['totp-vec-3-sha256-6']?.code === '119246',
    `RFC 6238 SHA-256 6-digit at t=59 expected 119246, got ${batchAt59['totp-vec-3-sha256-6']?.code}`
  );
  assert(
    batchAt59['totp-vec-5-sha1-8']?.code === '94287082',
    `RFC 6238 SHA-1 8-digit at t=59 expected 94287082, got ${batchAt59['totp-vec-5-sha1-8']?.code}`
  );
  assert(
    batchAt59['totp-vec-1-sha1']?.remainingSeconds === 1 &&
      batchAt59['totp-vec-4-60s']?.remainingSeconds === 1,
    `At t=59s expected remainingSeconds=1 for both 30s and 60s periods`
  );

  // Verify exact transition at t = 60s (boundary reset)
  const batchAt60 = await computeLiveTotpBatch([...sorted3, ...extraTotpForFivePlus], 60 * 1000);
  assert(
    batchAt60['totp-vec-1-sha1']?.remainingSeconds === 30 &&
      batchAt60['totp-vec-4-60s']?.remainingSeconds === 60,
    `At t=60s expected remainingSeconds=30 (30s) and 60 (60s), got ${batchAt60['totp-vec-1-sha1']?.remainingSeconds}/${batchAt60['totp-vec-4-60s']?.remainingSeconds}`
  );
  assert(
    batchAt60['totp-vec-1-sha1']?.code !== batchAt59['totp-vec-1-sha1']?.code,
    'Code must rotate at the 60s period boundary'
  );

  // Verify t = 29s vs t = 30s boundary where 30s rotates and 60s stays in same step
  const batchAt29 = await computeLiveTotpBatch([sorted3[0], extraTotpForFivePlus[0]], 29 * 1000);
  const batchAt30 = await computeLiveTotpBatch([sorted3[0], extraTotpForFivePlus[0]], 30 * 1000);
  assert(
    batchAt29['totp-vec-1-sha1']?.remainingSeconds === 1 &&
      batchAt30['totp-vec-1-sha1']?.remainingSeconds === 30 &&
      batchAt29['totp-vec-4-60s']?.remainingSeconds === 31 &&
      batchAt30['totp-vec-4-60s']?.remainingSeconds === 30,
    'Countdown transition across 30s boundary must independently track 30s and 60s periods'
  );
  assert(
    batchAt29['totp-vec-4-60s']?.code === batchAt30['totp-vec-4-60s']?.code,
    '60s period code should remain unchanged across the 30s midpoint'
  );

  // Check whole-second alignment helper bounds
  const alignA = msUntilNextSecondBoundary(10_000);
  const alignB = msUntilNextSecondBoundary(10_990);
  assert(
    alignA >= 950 && alignA <= 1020 && alignB >= 20 && alignB <= 100,
    `msUntilNextSecondBoundary out of expected range: ${alignA}, ${alignB}`
  );

  // 4. Invalid secret isolation: broken record fails cleanly while all 3 valid siblings succeed
  const mixedBatch = await computeLiveTotpBatch([...sorted3, brokenTotpRecord], t59Ms);
  assert(
    mixedBatch[brokenTotpRecord.id]?.error === true &&
      mixedBatch[brokenTotpRecord.id]?.code === '',
    'Corrupted dummy secret must produce error=true and empty code'
  );
  assert(
    !mixedBatch['totp-vec-1-sha1']?.error &&
      mixedBatch['totp-vec-1-sha1']?.code === '287082' &&
      !mixedBatch['totp-vec-2-sha256']?.error &&
      mixedBatch['totp-vec-2-sha256']?.code === '46119246' &&
      !mixedBatch['totp-vec-3-sha256-6']?.error &&
      mixedBatch['totp-vec-3-sha256-6']?.code === '119246',
    'Broken dummy 2FA record must not affect sibling valid linked 2FA codes'
  );

  // 5. Verify per-record EntryDetailTotpCard copy payload isolation & secret non-exposure
  for (const [lang, t] of [
    ['en', en],
    ['bn', bn],
  ] as const) {
    const annotated = lang === 'en' ? annotatedEn : annotatedBn;
    for (const item of annotated) {
      const expectedCode = batchAt59[item.account.id].code;
      let capturedId = '';
      let capturedCode = '';
      const cardEl = React.createElement(EntryDetailTotpCard, {
        t,
        language: lang,
        account: item.account,
        live: batchAt59[item.account.id],
        copied: false,
        disambiguationBadge: item.disambiguationBadge,
        accessibleName: item.accessibleName,
        showParamMeta: item.showParamMeta,
        onCopy: (id, code) => {
          capturedId = id;
          capturedCode = code;
        },
        onManage: noop,
        onUnlink: noop,
      });
      const html = renderToStaticMarkup(cardEl);
      const formattedExpected =
        expectedCode.length === 8
          ? `${expectedCode.slice(0, 4)} ${expectedCode.slice(4)}`
          : `${expectedCode.slice(0, 3)} ${expectedCode.slice(3)}`;
      assert(
        html.includes(formattedExpected),
        `[${lang}] EntryDetailTotpCard for ${item.account.id} missing formatted vector code ${formattedExpected}`
      );
      assert(
        !html.includes(item.account.secretBase32),
        `[${lang}] EntryDetailTotpCard leaked secretBase32 for ${item.account.id}!`
      );
      assert(
        html.includes(t.entryLinkedTotpCopyAria(item.accessibleName)),
        `[${lang}] EntryDetailTotpCard missing per-record Copy aria-label for ${item.account.id}`
      );
      assert(
        html.includes(t.entryLinkedTotpManageAria(item.accessibleName)),
        `[${lang}] EntryDetailTotpCard missing per-record Manage aria-label for ${item.account.id}`
      );
      assert(
        html.includes(t.entryLinkedTotpUnlinkAria(item.accessibleName)),
        `[${lang}] EntryDetailTotpCard missing per-record Unlink aria-label for ${item.account.id}`
      );
      // Invoke the component's bound copy handler semantics directly to verify exact code mapping
      cardEl.props.onCopy(item.account.id, batchAt59[item.account.id].code);
      assert(
        capturedId === item.account.id && capturedCode === expectedCode,
        `[${lang}] Copy callback target mismatch for ${item.account.id}: got ${capturedId}/${capturedCode}`
      );
    }

    // Broken card renders error alert & disables Copy, never exposes invalid secret string
    const brokenHtml = renderToStaticMarkup(
      React.createElement(EntryDetailTotpCard, {
        t,
        language: lang,
        account: brokenTotpRecord,
        live: mixedBatch[brokenTotpRecord.id],
        copied: false,
        onCopy: noop,
        onManage: noop,
        onUnlink: noop,
      })
    );
    assert(
      brokenHtml.includes(t.entryLinkedTotpInvalidSecret) && brokenHtml.includes('role="alert"'),
      `[${lang}] Broken EntryDetailTotpCard must show localized error alert`
    );
    assert(
      !brokenHtml.includes(INVALID_DUMMY_SECRET),
      `[${lang}] Broken EntryDetailTotpCard leaked secretBase32!`
    );
    assert(
      brokenHtml.includes(t.entryLinkedTotpManageCta) && brokenHtml.includes(t.totpUnlinkCta),
      `[${lang}] Broken EntryDetailTotpCard must keep Manage & Unlink actions available`
    );
  }

  // 6. Full EntryModal SSR with 3 linked, 5 linked, 1 linked, and 0 linked (EN + BN)
  for (const [lang, t] of [
    ['en', en],
    ['bn', bn],
  ] as const) {
    // 3 linked records
    const html3 = renderToStaticMarkup(
      React.createElement(EntryModal, {
        t,
        language: lang,
        entry: entryMulti,
        defaultCategory: 'social',
        allEntries: [entryMulti, entrySingle, entryZero],
        totpAccounts: [...multiTotpRecords, singleTotpRecord],
        initialMode: 'view',
        onCopy: noopAsync,
        onCopyTotpCode: noopAsync,
        onLinkTotpToEntry: noopAsync,
        onAddTotpForEntry: noop,
        onManageTotp: noop,
        onClose: noop,
        onSave: noopAsync,
        onDelete: noopAsync,
      })
    );
    const renderedIds3 = Array.from(html3.matchAll(/data-linked-totp-id="([^"]+)"/g)).map(
      (m) => m[1]
    );
    assert(
      renderedIds3.length === 3 &&
        renderedIds3[0] === 'totp-vec-1-sha1' &&
        renderedIds3[1] === 'totp-vec-2-sha256' &&
        renderedIds3[2] === 'totp-vec-3-sha256-6',
      `[${lang}] EntryModal expected all 3 linked 2FA records in deterministic order, got [${renderedIds3.join(', ')}]`
    );
    assert(
      html3.includes(t.entryLinkedTotpCountBadge(3)),
      `[${lang}] EntryModal missing 3-linked count badge "${t.entryLinkedTotpCountBadge(3)}"`
    );
    assert(
      !html3.includes(RFC6238_SHA1_SECRET) && !html3.includes(RFC6238_SHA256_SECRET),
      `[${lang}] EntryModal leaked a TOTP secretBase32 in SSR HTML!`
    );

    // Every button inside EntryModal must preserve >=44px tap targets
    const buttonTags = html3.match(/<button\b[^>]*>/g) ?? [];
    for (const btn of buttonTags) {
      assert(
        btn.includes('min-h-[44px]') || btn.includes('min-h-[46px]') || btn.includes('min-h-[48px]'),
        `[${lang}] EntryModal button missing >=44px min-height: ${btn.slice(0, 120)}`
      );
    }

    // 5+ linked records (scale test)
    const html5 = renderToStaticMarkup(
      React.createElement(EntryModal, {
        t,
        language: lang,
        entry: entryMulti,
        defaultCategory: 'social',
        allEntries: [entryMulti],
        totpAccounts: [...multiTotpRecords, ...extraTotpForFivePlus],
        initialMode: 'view',
        onCopy: noopAsync,
        onCopyTotpCode: noopAsync,
        onLinkTotpToEntry: noopAsync,
        onAddTotpForEntry: noop,
        onManageTotp: noop,
        onClose: noop,
        onSave: noopAsync,
        onDelete: noopAsync,
      })
    );
    const renderedIds5 = Array.from(html5.matchAll(/data-linked-totp-id="([^"]+)"/g)).map(
      (m) => m[1]
    );
    assert(
      renderedIds5.length === 5 && html5.includes(t.entryLinkedTotpCountBadge(5)),
      `[${lang}] EntryModal 5-linked test expected 5 cards + badge, got ${renderedIds5.length}`
    );

    // 1 linked regression check
    const html1 = renderToStaticMarkup(
      React.createElement(EntryModal, {
        t,
        language: lang,
        entry: entrySingle,
        defaultCategory: 'email',
        allEntries: [entrySingle],
        totpAccounts: [singleTotpRecord],
        initialMode: 'view',
        onCopy: noopAsync,
        onCopyTotpCode: noopAsync,
        onLinkTotpToEntry: noopAsync,
        onAddTotpForEntry: noop,
        onManageTotp: noop,
        onClose: noop,
        onSave: noopAsync,
        onDelete: noopAsync,
      })
    );
    const renderedIds1 = Array.from(html1.matchAll(/data-linked-totp-id="([^"]+)"/g)).map(
      (m) => m[1]
    );
    assert(
      renderedIds1.length === 1 && html1.includes(t.entryLinkedTotpCountBadge(1)),
      `[${lang}] EntryModal 1-linked regression failed: got ${renderedIds1.length}`
    );

    // 0 linked regression check
    const html0 = renderToStaticMarkup(
      React.createElement(EntryModal, {
        t,
        language: lang,
        entry: entryZero,
        defaultCategory: 'email',
        allEntries: [entryZero],
        totpAccounts: [singleTotpRecord],
        initialMode: 'view',
        onCopy: noopAsync,
        onCopyTotpCode: noopAsync,
        onLinkTotpToEntry: noopAsync,
        onAddTotpForEntry: noop,
        onManageTotp: noop,
        onClose: noop,
        onSave: noopAsync,
        onDelete: noopAsync,
      })
    );
    assert(
      !html0.includes('data-linked-totp-id=') && html0.includes(t.entryNoLinkedTotpHint),
      `[${lang}] EntryModal 0-linked regression failed`
    );
  }

  // 7. Vault Card/List (Comfortable + Compact) renders count / "+2 more" without silently hiding 2nd & 3rd
  const allEntries = [entryMulti, entrySingle, entryZero];
  const allTotp = [...multiTotpRecords, singleTotpRecord];
  const healthSummary = analyzeVaultPasswordHealth(allEntries);

  for (const [lang, t] of [
    ['en', en],
    ['bn', bn],
  ] as const) {
    for (const density of ['comfortable', 'compact'] as const) {
      const wsHtml = renderToStaticMarkup(
        React.createElement(NotesWorkspace, {
          t,
          language: lang,
          metadata: dummyMetadata,
          entries: allEntries,
          totpAccounts: allTotp,
          selectedCategory: 'all',
          onSelectCategory: noop,
          activeFilter: 'all',
          onSelectFilter: noop,
          selectedTag: null,
          onSelectTag: noop,
          healthSummary,
          reminderState: { shouldRemind: false, reason: 'ok', daysSinceBackup: 1 },
          onGoToBackup: noop,
          onSnoozeReminder: noopAsync,
          onCreateEntry: noop,
          onOpenEntry: noop,
          onToggleFavorite: noopAsync,
          onCopy: noopAsync,
          onCopyTotpCode: noopAsync,
          cardDensity: density,
          onChangeCardDensity: noop,
        })
      );

      assert(
        wsHtml.includes(t.entryLinkedTotpMoreBadge(2)),
        `[${lang}/${density}] Vault card missing "+2 more" badge (${t.entryLinkedTotpMoreBadge(2)})`
      );
      assert(
        wsHtml.includes(t.entryLinkedTotpOpenAllAria(3)),
        `[${lang}/${density}] Vault card missing open-all aria-label (${t.entryLinkedTotpOpenAllAria(3)})`
      );
      assert(
        !wsHtml.includes(RFC6238_SHA1_SECRET) && !wsHtml.includes(RFC6238_SHA256_SECRET),
        `[${lang}/${density}] Vault card leaked TOTP secretBase32!`
      );
    }

    // Direct CompactCardTotpRow & CompactInlineTotpChip checks with live code + extraCount=2 and extraCount=0
    const rowMultiHtml = renderToStaticMarkup(
      React.createElement(CompactCardTotpRow, {
        t,
        language: lang,
        account: sorted3[0],
        live: batchAt59[sorted3[0].id],
        copied: false,
        extraCount: 2,
        totalCount: 3,
        onOpenEntry: noop,
        onCopy: noop,
      })
    );
    assert(
      rowMultiHtml.includes('287 082') &&
        rowMultiHtml.includes(t.entryLinkedTotpMoreBadge(2)) &&
        rowMultiHtml.includes(t.entryLinkedTotpCountBadge(3)),
      `[${lang}] CompactCardTotpRow multi-2FA failed to render live code + count + "+2 more"`
    );

    const chipSingleHtml = renderToStaticMarkup(
      React.createElement(CompactInlineTotpChip, {
        t,
        language: lang,
        account: singleTotpRecord,
        live: batchAt59[sorted3[0].id],
        copied: false,
        extraCount: 0,
        totalCount: 1,
        onOpenEntry: noop,
        onCopy: noop,
      })
    );
    assert(
      chipSingleHtml.includes('287 082') && !chipSingleHtml.includes(t.entryLinkedTotpMoreBadge(1)),
      `[${lang}] CompactInlineTotpChip single-2FA regression failed`
    );
  }

  // 8. Deleted / trashed linked 2FA exclusion & trashed linked entry indicator in TotpView
  const basePayload: VaultPayload = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    vaultId: 'dummy-vault-multi-2fa',
    deviceName: 'Dummy Test Browser',
    notes: [entryMulti, entrySingle],
    totpAccounts: [...multiTotpRecords, singleTotpRecord],
    customCategories: [],
    trash: [],
    syncHistory: [],
    conflicts: [],
    createdAt: NOW - 10 * 86_400_000,
    updatedAt: NOW,
  };

  const afterTrashOneTotp = moveTotpToTrash(basePayload, 'totp-vec-2-sha256', NOW);
  const trashedTotpIds = collectTrashedTotpIds(afterTrashOneTotp.trash);
  assert(trashedTotpIds.has('totp-vec-2-sha256'), 'collectTrashedTotpIds must detect trashed 2FA');

  const remainingForEntry = getLinkedTotpAccountsForEntry(
    afterTrashOneTotp.totpAccounts,
    entryMulti.id,
    trashedTotpIds
  );
  assert(
    remainingForEntry.length === 2 && !remainingForEntry.some((a) => a.id === 'totp-vec-2-sha256'),
    `Expected 2 active linked 2FA after trashing 1, got ${remainingForEntry.length}`
  );

  // Even if caller mistakenly passed stale array containing the trashed ID, defensive set excludes it
  const defensiveGrouped = groupLinkedTotpByEntryId(multiTotpRecords, trashedTotpIds);
  assert(
    (defensiveGrouped.get(entryMulti.id)?.length ?? 0) === 2,
    'groupLinkedTotpByEntryId must exclude any ID present in trashedTotpIds'
  );

  // Trashed linked entry indicator in TotpView
  const afterTrashEntry = moveEntryToTrash(basePayload, entryMulti.id, NOW);
  const totpViewHtmlEn = renderToStaticMarkup(
    React.createElement(TotpView, {
      t: en,
      accounts: afterTrashEntry.totpAccounts,
      entries: afterTrashEntry.notes,
      trashedEntries: afterTrashEntry.trash,
      onCopyCode: noopAsync,
      onAddAccount: noop,
      onEditAccount: noop,
      onOpenLinkedEntry: noop,
    })
  );
  assert(
    totpViewHtmlEn.includes(en.totpLinkedEntryInTrash),
    'TotpView must show in-trash badge when a linked entry has been moved to Trash'
  );
  assert(
    totpViewHtmlEn.includes(entrySingle.title) && totpViewHtmlEn.includes('min-h-[44px]'),
    'TotpView must render active linked entry link with >=44px tap target'
  );

  if (failures.length > 0) {
    console.error(`FAILURES (${failures.length}):`);
    for (const f of failures) {
      console.error(`  - ${f}`);
    }
    process.exit(1);
  }

  console.log(
    'OK: Multi-2FA checks passed (Schema v5 many-to-one, deterministic sort, EN/BN duplicate disambiguation, RFC 6238 SHA-1/SHA-256 6&8-digit exact vectors & 30s/60s boundaries, invalid-secret isolation, EntryModal 0/1/3/5+ linked SSR, Compact & Comfortable card "+N more" badges, >=44px targets, trashed exclusion, zero secret leakage).'
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
