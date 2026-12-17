import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppInfoModal } from '../src/components/AppInfoModal';
import {
  APP_INFO_TABS,
  APP_VERSION,
  OWNER_FOUNDER,
  OWNER_ORGANIZATION,
  SUPPORT_EMAIL,
  getAppInfoContent,
  type AppInfoTabId,
} from '../src/data/appInfo';
import { getTranslations } from '../src/i18n/translations';
import { CURRENT_SCHEMA_VERSION } from '../src/types/vault';

const failures: string[] = [];

function assert(condition: boolean, message: string) {
  if (!condition) {
    failures.push(message);
  }
}

const EXPECTED_EMAIL = 'msifounder@gmail.com';
const EXPECTED_ORG = 'MSI Vertex';
const EXPECTED_FOUNDER = 'MD Shariful Islam';
const noop = () => {};

function collectAllTrustText(lang: 'en' | 'bn'): string {
  const bundle = getAppInfoContent(lang);
  const parts: string[] = [
    bundle.modalTitle,
    bundle.versionBadge,
    bundle.offlineBundledNote,
    bundle.closeLabel,
    bundle.supportEmailLabel,
    bundle.supportEmailAriaLabel,
    bundle.ownerAttributionLine,
    ...Object.values(bundle.tabs),
    bundle.privacy.intro,
    bundle.terms.intro,
    bundle.support.intro,
    bundle.support.contactTitle,
    bundle.support.contactBody,
    bundle.support.contactEmail,
    bundle.security.intro,
    bundle.changelog.intro,
  ];

  for (const doc of [bundle.privacy, bundle.terms, bundle.security]) {
    for (const sec of doc.sections) {
      parts.push(sec.heading);
      if (sec.body) parts.push(sec.body);
      if (sec.bullets) parts.push(...sec.bullets);
      if (sec.note) parts.push(sec.note);
      if (sec.contactEmail) parts.push(sec.contactEmail);
    }
  }
  for (const faq of bundle.support.faqs) {
    parts.push(faq.question, faq.answer);
  }
  for (const rel of bundle.changelog.releases) {
    parts.push(rel.version, rel.title, rel.summary, ...rel.items);
  }
  return parts.join('\n');
}

// 1. Constants & version guardrails
assert(SUPPORT_EMAIL === EXPECTED_EMAIL, `Expected SUPPORT_EMAIL=${EXPECTED_EMAIL}, got ${SUPPORT_EMAIL}`);
assert(OWNER_ORGANIZATION === EXPECTED_ORG, `Expected OWNER_ORGANIZATION=${EXPECTED_ORG}, got ${OWNER_ORGANIZATION}`);
assert(OWNER_FOUNDER === EXPECTED_FOUNDER, `Expected OWNER_FOUNDER=${EXPECTED_FOUNDER}, got ${OWNER_FOUNDER}`);
assert(APP_VERSION === '1.1.0', `Expected APP_VERSION=1.1.0, got ${APP_VERSION}`);
assert(CURRENT_SCHEMA_VERSION === 5, `Expected Schema v5, got ${CURRENT_SCHEMA_VERSION}`);

// 2. Render Support, Privacy, and Terms in both EN and BN and verify owner attribution + mailto link
const contactTabs: AppInfoTabId[] = ['privacy', 'terms', 'support'];

for (const lang of ['en', 'bn'] as const) {
  const bundle = getAppInfoContent(lang);

  assert(
    bundle.ownerAttributionLine.includes(EXPECTED_ORG) &&
      bundle.ownerAttributionLine.includes(EXPECTED_FOUNDER),
    `[${lang}] ownerAttributionLine must include unchanged "${EXPECTED_ORG}" and "${EXPECTED_FOUNDER}"`
  );

  for (const tab of contactTabs) {
    const html = renderToStaticMarkup(
      React.createElement(AppInfoModal, {
        open: true,
        initialTab: tab,
        language: lang,
        onClose: noop,
      })
    );

    assert(
      html.includes(EXPECTED_ORG) && html.includes(EXPECTED_FOUNDER),
      `[${lang}/${tab}] Rendered contact area missing "${EXPECTED_ORG}" and/or "${EXPECTED_FOUNDER}"`
    );
    assert(
      html.includes(`href="mailto:${EXPECTED_EMAIL}"`),
      `[${lang}/${tab}] Missing mailto:${EXPECTED_EMAIL} link in rendered AppInfoModal`
    );
    assert(
      html.includes(EXPECTED_EMAIL),
      `[${lang}/${tab}] Missing unchanged email text ${EXPECTED_EMAIL}`
    );
    assert(
      html.includes(bundle.supportEmailLabel),
      `[${lang}/${tab}] Missing localized supportEmailLabel "${bundle.supportEmailLabel}"`
    );
    assert(
      html.includes(bundle.supportEmailAriaLabel),
      `[${lang}/${tab}] Missing localized supportEmailAriaLabel "${bundle.supportEmailAriaLabel}"`
    );
    assert(
      html.includes('min-h-[44px]') && html.includes('break-all'),
      `[${lang}/${tab}] Contact mailto link must have >=44px tap target and mobile break-all wrapping`
    );
  }

  // Render all 5 tabs to ensure clean SSR across Security & Changelog too
  for (const tab of APP_INFO_TABS) {
    const html = renderToStaticMarkup(
      React.createElement(AppInfoModal, {
        open: true,
        initialTab: tab,
        language: lang,
        onClose: noop,
      })
    );
    assert(html.length > 200, `[${lang}/${tab}] Rendered AppInfoModal output unexpectedly empty`);
  }

  // 3. No placeholders, old brand name, or invented legal-entity types/registration/postal addresses
  const fullText = collectAllTrustText(lang);
  const forbiddenPlaceholderPatterns: Array<[RegExp, string]> = [
    [/selfkeep|সেলফকিপ|hifz|হিফজ/i, 'old brand name Selfkeep or Hifz'],
    [/channel where you obtained/i, 'old channel fallback text (EN)'],
    [/যে মাধ্যম থেকে .* পেয়েছেন/, 'old channel fallback text (BN)'],
    [/\[placeholder\]/i, '[placeholder] marker'],
    [/to be announced|tbd\b|coming soon/i, 'unfinished placeholder wording'],
    [/support website|official website|website url/i, 'support website placeholder'],
    [/legal entity|registered company|company name|\bllc\b|\binc\.?\b|\bltd\.?\b|\bpte\b|registration number/i, 'invented legal entity/registration detail'],
    [/postal address|mailing address|street address|po box/i, 'postal address placeholder'],
    [/আইনি সত্তা|ডাক ঠিকানা|সাপোর্ট ওয়েবসাইট|নিবন্ধন নম্বর/, 'Bangla owner-detail placeholder'],
  ];
  for (const [pattern, label] of forbiddenPlaceholderPatterns) {
    assert(!pattern.test(fullText), `[${lang}] Found forbidden ${label} in trust pages`);
  }
  assert(fullText.includes('MSI LOCK'), `[${lang}] Trust pages must reference MSI LOCK`);

  // 4. Governing Law neutral international clause + not-legal-advice disclaimer (no named jurisdiction)
  const govSection = bundle.terms.sections.find(
    (s) =>
      /governing law/i.test(s.heading) || s.heading.includes('প্রযোজ্য আইন')
  );
  assert(Boolean(govSection), `[${lang}] Missing Governing Law section in Terms of Use`);

  if (govSection) {
    const govText = `${govSection.heading}\n${govSection.body ?? ''}\n${govSection.note ?? ''}`;
    const forbiddenJurisdictions = [
      /\bkuwait\b/i,
      /\bbangladesh\b/i,
      /\bkhulna\b/i,
      /\bpaikgacha\b/i,
      /\bunited states\b/i,
      /\bcalifornia\b/i,
      /\bdelaware\b/i,
      /\bengland\b/i,
      /\bindia\b/i,
      /কুয়েত|কুয়েত/,
      /বাংলাদেশ/,
      /খুলনা/,
      /পাইকগাছা/,
    ];
    for (const pattern of forbiddenJurisdictions) {
      assert(
        !pattern.test(govText),
        `[${lang}] Governing law clause must not name a specific jurisdiction (matched ${pattern})`
      );
    }

    if (lang === 'en') {
      assert(
        Boolean(
          govSection.body?.includes("service operator's principal place of operation") &&
            govSection.body?.includes('mandatory consumer or privacy rights') &&
            govSection.body?.includes('country of residence')
        ),
        '[en] Governing law body missing neutral international wording'
      );
      assert(
        Boolean(
          govSection.note?.toLowerCase().includes('general product') &&
            govSection.note?.toLowerCase().includes('do not constitute legal advice')
        ),
        '[en] Governing law missing "general product wording / not legal advice" disclaimer'
      );
    } else {
      assert(
        Boolean(
          govSection.body?.includes('প্রধান পরিচালন স্থানে প্রযোজ্য আইন') &&
            govSection.body?.includes('বাধ্যতামূলক ভোক্তা অধিকার বা গোপনীয়তা অধিকার') &&
            govSection.body?.includes('বসবাসের দেশের আইনের')
        ),
        '[bn] Governing law body missing neutral international Bangla wording'
      );
      assert(
        Boolean(
          govSection.note?.includes('সাধারণ পণ্য-সংক্রান্ত') &&
            govSection.note?.includes('আইনি পরামর্শ নয়')
        ),
        '[bn] Governing law missing Bangla "general product wording / not legal advice" disclaimer'
      );
    }
  }
}

// 5. Settings -> About includes MSI LOCK branding, exact taglines, MSI & LOCK meaning, MSI Vertex + MD Shariful Islam
const enT = getTranslations('en');
const bnT = getTranslations('bn');
assert(
  enT.appName === 'MSI LOCK' &&
    enT.aboutTagline === 'MSI LOCK — Your information, protected in your custody.' &&
    enT.aboutByLine === 'by MSI Vertex' &&
    enT.aboutMsiMeaning.includes('Mohammed Shariful Islam') &&
    enT.aboutMsiMeaning.includes('MSI Vertex') &&
    enT.aboutLockMeaning.includes('LOCK') &&
    !/hifz|হিফজ/i.test(`${enT.aboutNameMeaningTitle} ${enT.aboutMsiMeaning} ${enT.aboutLockMeaning} ${enT.aboutDescription}`) &&
    enT.aboutDescription.includes('MSI LOCK') &&
    enT.aboutDescription.includes('MSI Vertex') &&
    enT.aboutOrganizationLine === 'MSI Vertex — Founder/Owner: MD Shariful Islam' &&
    enT.aboutSectionTitle === 'About' &&
    enT.aboutDeveloperLine === 'Developer: MD Shariful Islam' &&
    enT.aboutProfessionLine === 'Profession: Technologist' &&
    enT.aboutLocationLine === 'Paikgacha, Khulna',
  'English Settings -> About MSI LOCK copy/attribution mismatch'
);
assert(
  bnT.appName === 'MSI LOCK' &&
    bnT.aboutTagline === 'MSI LOCK — আপনার তথ্য, আপনার হেফাজতে সুরক্ষিত।' &&
    bnT.aboutByLine === 'by MSI Vertex' &&
    bnT.aboutMsiMeaning.includes('Mohammed Shariful Islam') &&
    bnT.aboutMsiMeaning.includes('MSI Vertex') &&
    bnT.aboutLockMeaning.includes('LOCK') &&
    !/hifz|হিফজ/i.test(`${bnT.aboutNameMeaningTitle} ${bnT.aboutMsiMeaning} ${bnT.aboutLockMeaning} ${bnT.aboutDescription}`) &&
    bnT.aboutDescription.includes('MSI LOCK') &&
    bnT.aboutDescription.includes('MSI Vertex') &&
    bnT.aboutOrganizationLine === 'MSI Vertex — প্রতিষ্ঠাতা/স্বত্বাধিকারী: MD Shariful Islam' &&
    bnT.aboutSectionTitle === 'সম্পর্কে' &&
    bnT.aboutDeveloperLine === 'ডেভেলপার: মোঃ শরিফুল ইসলাম' &&
    bnT.aboutProfessionLine === 'প্রফেশন: টেকনোলজিস্ট' &&
    bnT.aboutLocationLine === 'পাইকগাছা, খুলনা',
  'Bangla Settings -> About MSI LOCK copy/attribution mismatch'
);

const settingsSrc = readFileSync(resolve(process.cwd(), 'src/components/SettingsView.tsx'), 'utf8');
assert(
  settingsSrc.includes('t.aboutOrganizationLine') &&
    settingsSrc.includes('t.aboutByLine') &&
    settingsSrc.includes('t.aboutNameMeaningTitle') &&
    settingsSrc.includes('t.aboutLockMeaning') &&
    settingsSrc.includes('BrandMark') &&
    settingsSrc.includes('mailto:${SUPPORT_EMAIL}'),
  'SettingsView.tsx must render BrandMark, MSI LOCK meaning, by MSI Vertex, owner line, and support email in About'
);
assert(
  !/\bllc\b|\binc\.?\b|\bltd\.?\b|postal address|support website/i.test(settingsSrc),
  'SettingsView.tsx must not contain invented legal entity type or website/postal placeholders'
);

if (failures.length > 0) {
  console.error(`[check:trust-pages] FAILURES (${failures.length}):`);
  for (const f of failures) {
    console.error(`  - ${f}`);
  }
  process.exit(1);
}

console.log(
  '[check:trust-pages] PASS — MSI LOCK About meaning/taglines/logo, MSI Vertex + MD Shariful Islam (EN+BN in About & Support/Privacy/Terms), mailto:msifounder@gmail.com, zero old-brand/placeholders, neutral international governing law + not-legal-advice disclaimer (EN+BN).'
);
