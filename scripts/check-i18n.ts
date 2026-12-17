import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getTranslations, toBanglaDigits, type Translations } from '../src/i18n/translations';
import {
  APP_INFO_TABS,
  APP_VERSION,
  getAppInfoContent,
  type InfoSectionBlock,
} from '../src/data/appInfo';
import { CURRENT_SCHEMA_VERSION } from '../src/types/vault';
import { DEFAULT_PREFERENCES } from '../src/storage/vaultDb';
import { DEFAULT_PBKDF2_ITERATIONS } from '../src/security/crypto';

const errors: string[] = [];

function fail(message: string) {
  errors.push(message);
}

/**
 * Sample argument table for dynamic translation functions whose parameters
 * include strings or non-numeric types. Functions not listed here receive
 * numeric test values matching their parameter arity.
 */
const SAMPLE_ARGS: Record<string, unknown[]> = {
  cardQuickCopyUserAria: ['Example Login'],
  cardQuickCopyPasswordAria: ['Example Login'],
  healthFindingMissingInfoDesc: ['username, website'],
  healthFindingOldTrackedDesc: [210, '14 Dec 2026'],
  lastBackupTimestampLine: ['14 Dec 2026', '2 days ago'],
  'checklistItems.encryptedBackup.overdueDesc': ['35 days ago'],
  'checklistItems.encryptedBackup.freshDesc': ['14 Dec 2026', '2 days ago'],
  restoreFileMeta: [5, '১৪ ডিসে ২০২৬'],
  restoreErrorUnsupportedSchema: [9],
  totpQrErrorUnsupportedType: ['hotp'],
  totpQrErrorUnsupportedAlgorithm: ['MD5'],
  totpQrErrorUnsupportedDigits: ['7'],
  totpQrErrorUnsupportedPeriod: ['10'],
  totpDuplicateWarningSecret: ['GitHub'],
  totpDuplicateWarningIdentity: ['GitHub'],
  totpDuplicateWarningBoth: ['GitHub'],
  totpOpenLinkedEntryAria: ['Example Login'],
  entryLinkedTotpInUseNote: ['Example Login'],
  entryLinkedTotpCopyAria: ['GitHub (ops@example.com)'],
  entryLinkedTotpManageAria: ['GitHub (ops@example.com)'],
  entryLinkedTotpUnlinkAria: ['GitHub (ops@example.com)'],
  totpAccountMeta: ['SHA-1', 6, 30],
  totpLinkedEntryBadge: ['Example Login'],
  totpSelectEntryToLink: ['Example Login'],
  syncConnectedPeer: ['Pixel Phone'],
  syncConflictPeerLabel: ['Pixel Phone'],
  importMetaNewTags: ['#work, #bank'],
  importMetaNewCategories: ['Travel'],
  tagsRemoveAria: ['work'],
  tagsClickToFilterAria: ['work'],
  tagsActiveFilterBadge: ['work'],
  'passwordHealth.reusedGroupHeading': [2, 3],
  settingsCategoryOpenAria: ['Security Center', 'Checks clear'],
};

/**
 * Technical tokens allowed to retain ASCII digits inside Bangla strings.
 */
const ALLOWED_TECH_DIGIT_PATTERNS = [
  /AES-256-GCM/g,
  /PBKDF2(?:-SHA-?256)?/g,
  /SHA-?(?:1|256|512)/g,
  /Schema v\d+/g,
  /Base32/g,
  /v\d+\.\d+\.\d+/g,
  /0–9/g,
  /0,\s*O,\s*1,\s*l,\s*I/g,
  /RFC 6238/g,
  /14 Dec 2026/g,
  /2 days ago/g,
  /35 days ago/g,
];

function stripAllowedTechTokens(text: string): string {
  let cleaned = text;
  for (const pattern of ALLOWED_TECH_DIGIT_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }
  return cleaned;
}

function getSampleArgsForPath(path: string, arity: number): unknown[] {
  if (path in SAMPLE_ARGS) {
    return SAMPLE_ARGS[path];
  }
  const defaults = [12, 34, 5, 2, 1];
  return defaults.slice(0, arity);
}

let leafCount = 0;
let functionCount = 0;

function compareNodes(enNode: unknown, bnNode: unknown, path: string) {
  if (typeof enNode !== typeof bnNode) {
    fail(`Type mismatch at "${path}": en=${typeof enNode}, bn=${typeof bnNode}`);
    return;
  }

  if (typeof enNode === 'string' && typeof bnNode === 'string') {
    leafCount += 1;
    if (enNode.trim().length === 0) {
      fail(`Empty English string at "${path}"`);
    }
    if (bnNode.trim().length === 0) {
      fail(`Empty Bangla string at "${path}"`);
    }
    if (/\b2FA\b/.test(bnNode)) {
      fail(`Inconsistent "2FA" in Bangla string at "${path}" (use "২এফএ")`);
    }
    return;
  }

  if (typeof enNode === 'function' && typeof bnNode === 'function') {
    leafCount += 1;
    functionCount += 1;
    if (enNode.length !== bnNode.length) {
      fail(`Function arity mismatch at "${path}": en=${enNode.length}, bn=${bnNode.length}`);
      return;
    }

    const args = getSampleArgsForPath(path, enNode.length);
    const enOut = (enNode as (...a: unknown[]) => unknown)(...args);
    const bnOut = (bnNode as (...a: unknown[]) => unknown)(...args);

    if (typeof enOut !== 'string' || enOut.trim().length === 0) {
      fail(`English function at "${path}" returned invalid/empty value`);
    }
    if (typeof bnOut !== 'string' || bnOut.trim().length === 0) {
      fail(`Bangla function at "${path}" returned invalid/empty value`);
    }

    if (typeof enOut === 'string' && /(?:undefined|NaN|\[object Object\])/.test(enOut)) {
      fail(`English function at "${path}" produced suspicious interpolation: "${enOut}"`);
    }
    if (typeof bnOut === 'string' && /(?:undefined|NaN|\[object Object\])/.test(bnOut)) {
      fail(`Bangla function at "${path}" produced suspicious interpolation: "${bnOut}"`);
    }

    if (typeof bnOut === 'string') {
      if (/\b2FA\b/.test(bnOut)) {
        fail(`Inconsistent "2FA" in Bangla function output at "${path}": "${bnOut}"`);
      }

      const numericArgsPassed = args.some((arg) => typeof arg === 'number');
      if (numericArgsPassed) {
        const stripped = stripAllowedTechTokens(bnOut);
        if (/[0-9]/.test(stripped)) {
          fail(
            `Bangla function at "${path}" emitted ASCII digits instead of Bangla numerals: "${bnOut}"`
          );
        }
      }
    }
    return;
  }

  if (enNode && bnNode && typeof enNode === 'object' && typeof bnNode === 'object') {
    const enRecord = enNode as Record<string, unknown>;
    const bnRecord = bnNode as Record<string, unknown>;
    const enKeys = Object.keys(enRecord);
    const bnKeys = Object.keys(bnRecord);

    for (const key of enKeys) {
      const nextPath = path ? `${path}.${key}` : key;
      if (!(key in bnRecord)) {
        fail(`Missing Bangla key: "${nextPath}"`);
      } else {
        compareNodes(enRecord[key], bnRecord[key], nextPath);
      }
    }
    for (const key of bnKeys) {
      const nextPath = path ? `${path}.${key}` : key;
      if (!(key in enRecord)) {
        fail(`Extra Bangla key not present in English: "${nextPath}"`);
      }
    }
    return;
  }

  fail(`Unsupported value type at "${path}": ${typeof enNode}`);
}

function checkAppInfoParity() {
  const enInfo = getAppInfoContent('en');
  const bnInfo = getAppInfoContent('bn');

  const topFields: Array<
    | 'modalTitle'
    | 'versionBadge'
    | 'offlineBundledNote'
    | 'closeLabel'
    | 'supportEmailLabel'
    | 'supportEmailAriaLabel'
    | 'ownerAttributionLine'
  > = [
    'modalTitle',
    'versionBadge',
    'offlineBundledNote',
    'closeLabel',
    'supportEmailLabel',
    'supportEmailAriaLabel',
    'ownerAttributionLine',
  ];
  for (const field of topFields) {
    if (!enInfo[field].trim()) fail(`Empty English appInfo.${field}`);
    if (!bnInfo[field].trim()) fail(`Empty Bangla appInfo.${field}`);
  }

  for (const tab of APP_INFO_TABS) {
    if (!enInfo.tabs[tab]?.trim()) fail(`Missing English appInfo tab label: ${tab}`);
    if (!bnInfo.tabs[tab]?.trim()) fail(`Missing Bangla appInfo tab label: ${tab}`);
  }

  const checkDoc = (
    docKey: 'privacy' | 'terms' | 'security',
    enDoc: { intro: string; sections: InfoSectionBlock[] },
    bnDoc: { intro: string; sections: InfoSectionBlock[] }
  ) => {
    if (!enDoc.intro.trim() || !bnDoc.intro.trim()) fail(`Empty appInfo.${docKey}.intro`);
    if (enDoc.sections.length !== bnDoc.sections.length) {
      fail(
        `Section count mismatch in appInfo.${docKey}: en=${enDoc.sections.length}, bn=${bnDoc.sections.length}`
      );
      return;
    }
    enDoc.sections.forEach((sec, idx) => {
      const bnSec = bnDoc.sections[idx];
      if (!sec.heading.trim() || !bnSec.heading.trim()) {
        fail(`Empty heading in appInfo.${docKey}.sections[${idx}]`);
      }
      if (/\b2FA\b/.test(bnSec.heading)) {
        fail(`Inconsistent "2FA" in Bangla appInfo.${docKey}.sections[${idx}].heading`);
      }
      if (Boolean(sec.body) !== Boolean(bnSec.body)) {
        fail(`Body presence mismatch in appInfo.${docKey}.sections[${idx}]`);
      }
      if (bnSec.body && /\b2FA\b/.test(bnSec.body)) {
        fail(`Inconsistent "2FA" in Bangla appInfo.${docKey}.sections[${idx}].body`);
      }
      if (Boolean(sec.note) !== Boolean(bnSec.note)) {
        fail(`Note presence mismatch in appInfo.${docKey}.sections[${idx}]`);
      }
      if (bnSec.note && /\b2FA\b/.test(bnSec.note)) {
        fail(`Inconsistent "2FA" in Bangla appInfo.${docKey}.sections[${idx}].note`);
      }
      if ((sec.contactEmail ?? '') !== (bnSec.contactEmail ?? '')) {
        fail(`contactEmail mismatch in appInfo.${docKey}.sections[${idx}]`);
      }
      const enBullets = sec.bullets?.length ?? 0;
      const bnBullets = bnSec.bullets?.length ?? 0;
      if (enBullets !== bnBullets) {
        fail(
          `Bullet count mismatch in appInfo.${docKey}.sections[${idx}]: en=${enBullets}, bn=${bnBullets}`
        );
      }
      (bnSec.bullets ?? []).forEach((b, bIdx) => {
        if (!b.trim()) fail(`Empty Bangla bullet in appInfo.${docKey}.sections[${idx}][${bIdx}]`);
        if (/\b2FA\b/.test(b)) {
          fail(`Inconsistent "2FA" in Bangla appInfo.${docKey}.sections[${idx}].bullets[${bIdx}]`);
        }
      });
    });
  };

  checkDoc('privacy', enInfo.privacy, bnInfo.privacy);
  checkDoc('terms', enInfo.terms, bnInfo.terms);
  checkDoc('security', enInfo.security, bnInfo.security);

  if (!enInfo.support.contactTitle.trim() || !bnInfo.support.contactTitle.trim()) {
    fail('Empty appInfo.support.contactTitle');
  }
  if (!enInfo.support.contactBody.trim() || !bnInfo.support.contactBody.trim()) {
    fail('Empty appInfo.support.contactBody');
  }
  if (enInfo.support.contactEmail !== bnInfo.support.contactEmail || !enInfo.support.contactEmail) {
    fail('Missing or mismatched appInfo.support.contactEmail');
  }

  if (enInfo.support.faqs.length !== bnInfo.support.faqs.length) {
    fail(
      `FAQ count mismatch in appInfo.support: en=${enInfo.support.faqs.length}, bn=${bnInfo.support.faqs.length}`
    );
  } else {
    enInfo.support.faqs.forEach((faq, idx) => {
      const bnFaq = bnInfo.support.faqs[idx];
      if (faq.id !== bnFaq.id) {
        fail(`FAQ id mismatch at index ${idx}: en=${faq.id}, bn=${bnFaq.id}`);
      }
      if (
        !faq.question.trim() ||
        !bnFaq.question.trim() ||
        !faq.answer.trim() ||
        !bnFaq.answer.trim()
      ) {
        fail(`Empty FAQ question/answer for id "${faq.id}"`);
      }
      if (/\b2FA\b/.test(bnFaq.question) || /\b2FA\b/.test(bnFaq.answer)) {
        fail(`Inconsistent "2FA" in Bangla FAQ "${faq.id}"`);
      }
    });
  }

  if (enInfo.changelog.releases.length !== bnInfo.changelog.releases.length) {
    fail(
      `Release count mismatch in appInfo.changelog: en=${enInfo.changelog.releases.length}, bn=${bnInfo.changelog.releases.length}`
    );
  } else {
    enInfo.changelog.releases.forEach((rel, idx) => {
      const bnRel = bnInfo.changelog.releases[idx];
      const expectedBnVersion = toBanglaDigits(rel.version);
      if (bnRel.version !== expectedBnVersion) {
        fail(
          `Changelog version mismatch at index ${idx}: en=${rel.version}, expected bn=${expectedBnVersion}, got bn=${bnRel.version}`
        );
      }
      if (!rel.title.trim() || !bnRel.title.trim()) {
        fail(`Empty changelog title for v${rel.version}`);
      }
      if (rel.items.length !== bnRel.items.length) {
        fail(
          `Changelog items count mismatch for v${rel.version}: en=${rel.items.length}, bn=${bnRel.items.length}`
        );
      }
      if (/100%|১০০%/.test(rel.summary) || /100%|১০০%/.test(bnRel.summary)) {
        fail(`Disallowed "100%" phrasing in changelog summary for v${rel.version}`);
      }
      if (/\b2FA\b/.test(bnRel.summary) || bnRel.items.some((item) => /\b2FA\b/.test(item))) {
        fail(`Inconsistent "2FA" in Bangla changelog for v${rel.version}`);
      }
    });
  }
}

function checkOfflineLabelAndGuardrails(en: Translations, bn: Translations) {
  if (en.offlineLocalLabel !== 'Offline · Local Vault') {
    fail(`en.offlineLocalLabel must be "Offline · Local Vault", got "${en.offlineLocalLabel}"`);
  }
  if (en.setupOfflineBadge !== 'Offline · Local Vault') {
    fail(`en.setupOfflineBadge must be "Offline · Local Vault", got "${en.setupOfflineBadge}"`);
  }
  if (bn.offlineLocalLabel !== 'অফলাইন · লোকাল ভল্ট') {
    fail(`bn.offlineLocalLabel must be "অফলাইন · লোকাল ভল্ট", got "${bn.offlineLocalLabel}"`);
  }
  if (bn.setupOfflineBadge !== 'অফলাইন · লোকাল ভল্ট') {
    fail(`bn.setupOfflineBadge must be "অফলাইন · লোকাল ভল্ট", got "${bn.setupOfflineBadge}"`);
  }

  const no100Keys = [
    'offlineLocalLabel',
    'setupOfflineBadge',
    'onboardingBadge',
    'healthOfflineOnlyBadge',
  ] as const;

  for (const key of no100Keys) {
    const enVal = en[key];
    const bnVal = bn[key];
    if (/100%|১০০%/.test(enVal)) fail(`Disallowed "100%" in en.${key}: "${enVal}"`);
    if (/100%|১০০%/.test(bnVal)) fail(`Disallowed "১০০%/100%" in bn.${key}: "${bnVal}"`);
  }

  const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
    version?: string;
  };
  if (APP_VERSION !== '1.1.0') {
    fail(`Expected APP_VERSION === "1.1.0", got "${APP_VERSION}"`);
  }
  if (pkg.version !== APP_VERSION) {
    fail(`package.json version ("${pkg.version}") does not match APP_VERSION ("${APP_VERSION}")`);
  }
  if (CURRENT_SCHEMA_VERSION !== 5) {
    fail(`Expected CURRENT_SCHEMA_VERSION === 5, got ${CURRENT_SCHEMA_VERSION}`);
  }
  if (DEFAULT_PBKDF2_ITERATIONS !== 310_000) {
    fail(`Expected DEFAULT_PBKDF2_ITERATIONS === 310000, got ${DEFAULT_PBKDF2_ITERATIONS}`);
  }
  if (DEFAULT_PREFERENCES.lockOnHide !== false) {
    fail(`Expected DEFAULT_PREFERENCES.lockOnHide === false, got ${DEFAULT_PREFERENCES.lockOnHide}`);
  }
}

const en = getTranslations('en');
const bn = getTranslations('bn');

compareNodes(en, bn, '');
checkAppInfoParity();
checkOfflineLabelAndGuardrails(en, bn);

if (errors.length > 0) {
  console.error(`\n[check:i18n] FAILED with ${errors.length} issue(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `[check:i18n] PASS — ${leafCount} translation entries (${functionCount} dynamic functions), ${APP_INFO_TABS.length} appInfo docs, offline label & guardrails verified.`
);
