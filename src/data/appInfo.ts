import { CURRENT_SCHEMA_VERSION, type AppLanguage } from '../types/vault';

/**
 * Single source of truth for the displayed MSI LOCK application version.
 * Kept aligned with package.json ("version": "1.1.0").
 */
export const APP_VERSION = '1.1.0';

/**
 * Direct support email address displayed across Support, Privacy, and Terms.
 * Kept unchanged across both English and Bangla interfaces.
 */
export const SUPPORT_EMAIL = 'msifounder@gmail.com';

/**
 * Owner attribution displayed across trust contact areas and About.
 * Organization and founder names remain unchanged across English and Bangla.
 */
export const OWNER_ORGANIZATION = 'MSI Vertex';
export const OWNER_FOUNDER = 'MD Shariful Islam';

export type AppInfoTabId = 'privacy' | 'terms' | 'support' | 'security' | 'changelog';

export const APP_INFO_TABS: readonly AppInfoTabId[] = [
  'privacy',
  'terms',
  'support',
  'security',
  'changelog',
] as const;

export interface InfoSectionBlock {
  heading: string;
  body?: string;
  bullets?: string[];
  note?: string;
  contactEmail?: string;
}

export interface SupportFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface ChangelogRelease {
  version: string;
  title: string;
  summary: string;
  items: string[];
}

export interface AppInfoContentBundle {
  modalTitle: string;
  versionBadge: string;
  offlineBundledNote: string;
  closeLabel: string;
  supportEmailLabel: string;
  supportEmailAriaLabel: string;
  ownerAttributionLine: string;
  tabs: Record<AppInfoTabId, string>;
  privacy: {
    intro: string;
    sections: InfoSectionBlock[];
  };
  terms: {
    intro: string;
    sections: InfoSectionBlock[];
  };
  support: {
    intro: string;
    faqs: SupportFaqItem[];
    contactTitle: string;
    contactBody: string;
    contactEmail: string;
  };
  security: {
    intro: string;
    sections: InfoSectionBlock[];
  };
  changelog: {
    intro: string;
    releases: ChangelogRelease[];
  };
}

const EN_BANGLA_DIGITS: Record<string, string> = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

function toBanglaDigits(input: string): string {
  return input.replace(/[0-9]/g, (d) => EN_BANGLA_DIGITS[d] ?? d);
}

export function formatAppVersionLabel(language: AppLanguage): string {
  if (language === 'bn') {
    return `সংস্করণ ${toBanglaDigits(APP_VERSION)} (Schema v${CURRENT_SCHEMA_VERSION})`;
  }
  return `Version ${APP_VERSION} (Schema v${CURRENT_SCHEMA_VERSION})`;
}

export function formatShortVersion(language: AppLanguage): string {
  return language === 'bn' ? `v${toBanglaDigits(APP_VERSION)}` : `v${APP_VERSION}`;
}

const APP_INFO_EN: AppInfoContentBundle = {
  modalTitle: 'MSI LOCK — Information & Help',
  versionBadge: `v${APP_VERSION} · Schema v${CURRENT_SCHEMA_VERSION}`,
  offlineBundledNote: 'Bundled offline inside MSI LOCK — works without internet access.',
  closeLabel: 'Close',
  supportEmailLabel: 'Support Email',
  supportEmailAriaLabel: `Email MSI LOCK support at ${SUPPORT_EMAIL}`,
  ownerAttributionLine: `${OWNER_ORGANIZATION} — Founder/Owner: ${OWNER_FOUNDER}`,
  tabs: {
    privacy: 'Privacy Policy',
    terms: 'Terms of Use',
    support: 'Support & FAQ',
    security: 'Security',
    changelog: "What's New",
  },
  privacy: {
    intro:
      'MSI LOCK is designed as an offline, local-only personal vault. Your vault data stays on your device and is encrypted locally before being stored—never sent to MSI Vertex and never stored on MSI Vertex servers.',
    sections: [
      {
        heading: 'No Accounts, Cloud Storage, Ads, or Trackers',
        bullets: [
          'MSI LOCK does not require an account, email address, or login with any remote service.',
          'MSI LOCK does not operate cloud sync servers, analytics, advertising SDKs, crash-reporting trackers, or background telemetry.',
          'Vault entries, passwords, banking details, diary, code, notes, 2FA secrets, tags, and custom categories never leave your device unless you explicitly export a backup file or run a local device-to-device sync.',
        ],
      },
      {
        heading: 'Local Browser Storage (IndexedDB)',
        body: 'Your encrypted vault ciphertext and non-secret preferences (such as language, theme, auto-lock timeout, card density, and last-backup timestamp) are stored locally in your browser via IndexedDB and local preferences.',
      },
      {
        heading: 'On-Device Processing & Optional Permissions',
        bullets: [
          'Encryption, decryption, password generation, password health checks, CSV/backup preview, and 2FA code generation all run locally in your browser.',
          'Camera access is requested only when you actively choose to scan a QR code and is never transmitted or recorded.',
          'Clipboard access is used only when you click Copy; when enabled, MSI LOCK attempts to auto-clear copied secrets after your chosen timer.',
          'Biometric unlock uses your device platform authenticator (WebAuthn) locally; MSI LOCK never receives raw fingerprint or face data.',
        ],
      },
      {
        heading: 'Local Backups, Local Sync & Optional Google Encrypted Cloud Sync',
        bullets: [
          'Offline Mode stays 100% local: encrypted backup files and local sync packages are created on your device with your chosen passphrase/passkey.',
          'When signed in with Google, Encrypted Cloud Sync is strictly opt-in and OFF by default. If you explicitly enable it and create a dedicated Sync Passphrase + 24-character Recovery Key, MSI LOCK encrypts your vault on-device with AES-256-GCM before storing one opaque blob and minimal non-secret sync metadata in Firebase Firestore (/users/{uid}/sync/vault).',
          'Your Sync Passphrase, 24-character Recovery Key, raw encryption key, and plaintext entries never leave your device. You can disable sync or permanently delete your encrypted cloud copy in Settings at any time.',
        ],
      },
      {
        heading: 'Questions & Contact',
        body: 'No personal data is collected by MSI LOCK. If you have privacy questions, email support directly. Never include your Master Password, 24-character Recovery Key, or unencrypted vault files.',
        contactEmail: SUPPORT_EMAIL,
      },
    ],
  },
  terms: {
    intro:
      'By using MSI LOCK, you acknowledge how an offline, zero-server encrypted vault operates and your responsibilities for keeping your vault accessible.',
    sections: [
      {
        heading: 'Local-Only Control & No Password Recovery',
        bullets: [
          'MSI LOCK cannot see, store, reset, or recover your Master Password, Recovery Key, or backup passphrases.',
          'If you forget your Master Password and do not have a saved 24-character Recovery Key or an encrypted backup with its passphrase, your encrypted vault cannot be decrypted.',
        ],
      },
      {
        heading: 'Backups & Browser Site-Data Responsibility',
        bullets: [
          'You are responsible for maintaining regular encrypted backups stored safely outside your browser.',
          'Clearing browser site data, resetting your browser, uninstalling the app without a backup, or losing your device permanently deletes the local vault stored in IndexedDB.',
        ],
      },
      {
        heading: 'Safe Imports & Local Sync',
        bullets: [
          'Import CSV files and backup/sync archives only from sources you trust.',
          'Plaintext CSV files contain unencrypted secrets; permanently delete them from your device and Downloads folder after importing.',
          'Export a fresh encrypted backup before major imports or restores.',
        ],
      },
      {
        heading: 'Optional Google Encrypted Cloud Sync (Zero-Knowledge & Free-Tier Limits)',
        bullets: [
          'Encrypted Cloud Sync is optional, OFF by default, and available only when signed in with Google.',
          'Cloud Sync is strictly zero-knowledge: if you lose both your Sync Passphrase and your 24-character Cloud Sync Recovery Key, neither MSI LOCK nor Firebase can decrypt your cloud copy.',
          'Cloud Sync enforces free-tier single-blob size limits and rate controls, prompts you to resolve sync conflicts (never silently overwriting), and lets you delete your remote blob in Settings while keeping your local vault intact.',
        ],
      },
      {
        heading: 'Provided As Is',
        body: 'MSI LOCK is provided on an "as is" and "as available" basis without warranties of any kind. Always keep verified offline backups of critical credentials and recovery codes.',
      },
      {
        heading: 'Governing Law & International Use',
        body: "These Terms are governed by the laws applicable to the service operator's principal place of operation, without limiting any mandatory consumer or privacy rights you may have under the laws of your country of residence.",
        note: 'General product wording: These Terms are provided as general product information for everyday use and do not constitute legal advice.',
      },
      {
        heading: 'Contact',
        body: 'For support or questions about these Terms, email support directly. Never share your Master Password, 24-character Recovery Key, or unencrypted vault files by email.',
        contactEmail: SUPPORT_EMAIL,
      },
    ],
  },
  support: {
    intro:
      'Answers to common questions about unlocking, recovery, backups, moving devices, and local browser storage.',
    faqs: [
      {
        id: 'forgot-password',
        question: 'What if I forget my Master Password?',
        answer:
          'MSI LOCK has no server and cannot reset your Master Password. If you set up your 24-character Recovery Key, choose "Use Recovery Key" on the Lock screen to unlock the vault and set a new Master Password. Without a Recovery Key, you can only restore from a previously exported encrypted backup file after resetting the local vault.',
      },
      {
        id: 'recovery-key',
        question: 'How does the 24-character Recovery Key work?',
        answer:
          'When you generate and verify a Recovery Key in Backup & Recovery, MSI LOCK wraps a copy of your vault encryption key locally using that Recovery Key. Write it down or print it and store it in a safe physical place—never store it inside the same browser.',
      },
      {
        id: 'backup-restore',
        question: 'How do encrypted Backup & Restore work?',
        answer:
          'In Backup & Recovery, choose a strong backup passphrase to export an AES-256-GCM encrypted .json file. To restore, pick the file, enter its backup passphrase, and review the masked summary. Safe Merge skips likely duplicates by default and applies newer updates; Overwrite replaces the current vault and requires typed confirmation.',
      },
      {
        id: 'moving-devices',
        question: 'How do I move my vault to a new phone or computer?',
        answer:
          'You have two offline options: (1) Export an encrypted backup file from Backup & Recovery, copy the file to your new device, and restore it there; or (2) use Local Sync to pair devices over local Wi-Fi/Hotspot or transfer an encrypted sync package file.',
      },
      {
        id: 'site-data',
        question: 'Will clearing browser history or site data delete my vault?',
        answer:
          'Clearing "Site data" or "Cookies and other site data" deletes IndexedDB storage and permanently erases your local vault on that browser. Use Settings → Storage Health to request Persistent Storage where supported, and keep up-to-date encrypted backups off-device.',
      },
      {
        id: 'biometric-limits',
        question: 'What are the limits of local Biometric Unlock?',
        answer:
          'Biometric unlock depends on your browser and operating system WebAuthn support. When WebAuthn PRF is supported, biometrics unwrap your vault key locally. On browsers without PRF, biometric verification acts only as a convenience lock for the current unlocked session after you unlock once with your Master Password—it never replaces your Master Password or Recovery Key.',
      },
    ],
    contactTitle: 'Need more help?',
    contactBody:
      'For questions, feedback, or troubleshooting, email support directly. Never share your Master Password, 24-character Recovery Key, or unencrypted vault files when asking for help.',
    contactEmail: SUPPORT_EMAIL,
  },
  security: {
    intro:
      'An honest summary of how MSI LOCK protects your local vault and the boundaries of browser-based security.',
    sections: [
      {
        heading: 'Encryption & Key Derivation',
        bullets: [
          'Vault payloads and encrypted backups are encrypted locally using AES-256-GCM via the browser Web Crypto API with random 96-bit IVs.',
          'Master Passwords, Recovery Keys, and backup passphrases derive encryption keys with PBKDF2-SHA-256 using 310,000 iterations and random salts.',
          'Raw secrets stay encrypted in IndexedDB; decrypted data lives only in active browser memory while unlocked.',
        ],
      },
      {
        heading: 'Auto-Lock, Session Hygiene & Clipboard Safety',
        bullets: [
          'Auto-lock tracks real wall-clock elapsed time so device sleep or background tab throttling does not silently extend an unlocked session.',
          'Closing or leaving the page triggers key/plaintext wipe handling, and optional Lock-on-Hide can lock immediately when switching apps/tabs.',
          'Repeated wrong Master Password attempts trigger progressive local cooldown delays.',
          'Secrets stay masked by default on Vault cards, entry details, and import previews, and clipboard auto-clear checks before clearing where browser permissions allow so unrelated copied text is not wiped.',
        ],
      },
      {
        heading: 'Backups & Local Sync',
        bullets: [
          'Encrypted backups are self-contained AES-256-GCM files validated against strict size and parameter checks before decryption.',
          'Local Sync transfers encrypted payloads directly between devices on local Wi-Fi/Hotspot or via encrypted sync files—never through a cloud account.',
          'Import flows preview changes with masked secrets, detect likely duplicates, and require typed confirmation before overwriting or resetting.',
        ],
      },
      {
        heading: 'What MSI LOCK Cannot Protect Against (Honest Limits)',
        bullets: [
          'Malware, spyware, keyloggers, screen-recording apps, or malicious browser extensions running on your device or browser.',
          'Weak, short, or reused Master Passwords, backup passphrases, or short sync passkeys.',
          'Physical access to an already-unlocked device or browser session.',
          'Browser storage eviction when site data is cleared, or unencrypted CSV files left on disk after importing.',
          'On browsers without WebAuthn PRF, biometric unlock is session-convenience only and cannot authenticate with a hardware signature server—your Master Password remains the primary boundary.',
        ],
      },
    ],
  },
  changelog: {
    intro:
      'Recent improvements made to MSI LOCK while keeping your Schema v5 offline vault fully compatible.',
    releases: [
      {
        version: `v${APP_VERSION}`,
        title: 'Vault Polish, Safety & Offline Help',
        summary: 'Major usability, 2FA, organization, health, and import safety upgrades—offline and local.',
        items: [
          '2FA QR camera scanning, QR image upload, and linking 2FA codes directly to login entries.',
          'Polished entry detail view with masked secrets, per-field copy, password age, and quick actions.',
          'Entry tags (including Bangla tags), clickable tag filters, and improved local non-secret search.',
          'Custom categories with selectable local icons and accessible color themes.',
          'Upgraded cryptographic password and passphrase generator with custom length and character rules.',
          'Actionable local Password Health view checking weak, reused, old, and missing-2FA logins offline.',
          'First-run onboarding guide, interactive Security Checklist, and clear last-backup freshness status.',
          'Safer CSV and backup-merge import with masked previews, duplicate detection, per-row controls, and plaintext warnings.',
          'Compact and Comfortable Vault-home card density toggle with quick username and password copy.',
          'Bundled offline Privacy Policy, Terms of Use, Support FAQ, Security Overview, and Changelog accessible from Settings, Lock, and Setup screens.',
        ],
      },
      {
        version: 'v1.0.1',
        title: 'Security Hardening Updates',
        summary: 'Focused local security and session-hygiene hardening with zero schema breakage.',
        items: [
          'Strict file-size caps and crypto parameter checks on backup, sync, CSV, and QR imports.',
          'Wall-clock auto-lock timer, page-hide key clearing, and safer clipboard auto-clear.',
          'Stricter local biometric assertion verification, masked CSV sample columns, and typed confirmation for overwrite/reset.',
        ],
      },
      {
        version: 'v1.0.0',
        title: 'Initial Offline Vault (Schema v5)',
        summary: 'Core zero-server encrypted vault built for everyday private storage.',
        items: [
          'Local AES-256-GCM encrypted vault in IndexedDB with PBKDF2-SHA-256 (310,000 iterations).',
          '24-character Recovery Key, encrypted backup/restore, built-in 2FA authenticator, Local Sync, and 30-day Trash.',
          'Full English & Bangla interface with Light and Dark themes and offline PWA support.',
        ],
      },
    ],
  },
};

const APP_INFO_BN: AppInfoContentBundle = {
  modalTitle: 'MSI LOCK — তথ্য ও সহায়তা',
  versionBadge: `সংস্করণ ${toBanglaDigits(APP_VERSION)} · Schema v${CURRENT_SCHEMA_VERSION}`,
  offlineBundledNote: 'MSI LOCK-এর ভেতরেই অফলাইনে সংরক্ষিত — ইন্টারনেট ছাড়াই পড়া যায়।',
  closeLabel: 'বন্ধ করুন',
  supportEmailLabel: 'সাপোর্ট ইমেইল',
  supportEmailAriaLabel: `MSI LOCK সাপোর্ট ইমেইল পাঠান: ${SUPPORT_EMAIL}`,
  ownerAttributionLine: `${OWNER_ORGANIZATION} — প্রতিষ্ঠাতা/স্বত্বাধিকারী: ${OWNER_FOUNDER}`,
  tabs: {
    privacy: 'গোপনীয়তা নীতি',
    terms: 'ব্যবহারের শর্তাবলী',
    support: 'সহায়তা ও FAQ',
    security: 'নিরাপত্তা',
    changelog: 'নতুন কী এসেছে',
  },
  privacy: {
    intro:
      'MSI LOCK একটি সম্পূর্ণ অফলাইন ও লোকাল ব্যক্তিগত ভল্ট হিসেবে তৈরি। আপনার ভল্টের সব তথ্য আপনার ডিভাইসেই এনক্রিপ্ট হয়ে সংরক্ষিত থাকে—এগুলো কখনো MSI Vertex-এ পাঠানো হয় না বা MSI Vertex-এর কোনো সার্ভারে রাখা হয় না।',
    sections: [
      {
        heading: 'কোনো অ্যাকাউন্ট, ক্লাউড স্টোরেজ, বিজ্ঞাপন বা ট্র্যাকার নেই',
        bullets: [
          'MSI LOCK ব্যবহার করতে কোনো অ্যাকাউন্ট, ইমেইল বা দূরবর্তী সার্ভারে সাইন-ইন করতে হয় না।',
          'এতে কোনো ক্লাউড সিঙ্ক সার্ভার, অ্যানালিটিক্স, বিজ্ঞাপন SDK বা গোপন ট্র্যাকিং নেই।',
          'আপনি নিজে ব্যাকআপ এক্সপোর্ট বা লোকাল ডিভাইস-টু-ডিভাইস সিঙ্ক না করা পর্যন্ত কোনো পাসওয়ার্ড, ব্যাংক তথ্য, ডায়েরি, কোড, নোট, ২এফএ সিক্রেট, ট্যাগ বা কাস্টম ক্যাটাগরি আপনার ডিভাইসের বাইরে যায় না।',
        ],
      },
      {
        heading: 'লোকাল ব্রাউজার স্টোরেজ (IndexedDB)',
        body: 'আপনার এনক্রিপ্টেড ভল্ট এবং সাধারণ পছন্দগুলো (যেমন ভাষা, থিম, অটো-লক সময়, কার্ড ঘনত্ব এবং সর্বশেষ ব্যাকআপের সময়) শুধুমাত্র আপনার ব্রাউজারের লোকাল IndexedDB ও লোকাল স্টোরেজে থাকে।',
      },
      {
        heading: 'অন-ডিভাইস প্রসেসিং ও ঐচ্ছিক অনুমতি',
        bullets: [
          'এনক্রিপশন, ডিক্রিপশন, পাসওয়ার্ড জেনারেটর, পাসওয়ার্ড হেলথ বিশ্লেষণ, CSV/ব্যাকআপ প্রিভিউ এবং ২এফএ কোড তৈরি—সবকিছু আপনার ব্রাউজারেই চলে।',
          'ক্যামেরা কেবল তখনই ব্যবহার হয় যখন আপনি নিজে QR স্ক্যান চালু করেন; কোনো ছবি বা ভিডিও কখনো আপলোড হয় না।',
          'আপনি কপি বাটনে ক্লিক করলেই ক্লিপবোর্ড ব্যবহৃত হয় এবং চালু থাকলে নির্ধারিত সময় পর গোপন তথ্য মুছে ফেলার চেষ্টা করা হয়।',
          'বায়োমেট্রিক আনলক আপনার ডিভাইসের নিজস্ব WebAuthn সিস্টেম ব্যবহার করে; MSI LOCK কখনো আঙুলের ছাপ বা মুখের ডেটা পায় না।',
        ],
      },
      {
        heading: 'লোকাল ব্যাকআপ, লোকাল সিঙ্ক ও ঐচ্ছিক গুগল এনক্রিপ্টেড ক্লাউড সিঙ্ক',
        bullets: [
          'অফলাইন মোড ১০০% লোকাল থাকে: এনক্রিপ্টেড ব্যাকআপ ফাইল ও লোকাল সিঙ্ক প্যাকেজ আপনার ডিভাইসেই তৈরি হয়।',
          'গুগল দিয়ে সাইন-ইন করলে এনক্রিপ্টেড ক্লাউড সিঙ্ক সম্পূর্ণ ঐচ্ছিক ও ডিফল্টভাবে বন্ধ থাকে। আপনি নিজে চালু করে আলাদা সিঙ্ক পাসফ্রেজ ও ২৪-অক্ষরের রিকভারি কী তৈরি করলে, আপলোডের আগেই ডিভাইসে AES-256-GCM এনক্রিপ্ট হয়ে একটি অপাঠ্য ব্লব ও ন্যূনতম নন-সিক্রেট মেটাডেটা Firebase Firestore (/users/{uid}/sync/vault)-এ সংরক্ষিত হয়।',
          'আপনার সিঙ্ক পাসফ্রেজ, ২৪-অক্ষরের রিকভারি কী, র ডেটা কী বা প্লেইনটেক্সট এন্ট্রি কখনো ডিভাইসের বাইরে যায় না। আপনি যেকোনো সময় সেটিংস থেকে সিঙ্ক বন্ধ করতে বা ক্লাউড কপি স্থায়ীভাবে মুছে ফেলতে পারেন।',
        ],
      },
      {
        heading: 'প্রশ্ন ও যোগাযোগ',
        body: 'MSI LOCK কোনো ব্যক্তিগত ডেটা সংগ্রহ করে না। গোপনীয়তা নিয়ে কোনো প্রশ্ন থাকলে সরাসরি সাপোর্ট ইমেইলে যোগাযোগ করুন। কখনোই আপনার মাস্টার পাসওয়ার্ড, ২৪-অক্ষরের রিকভারি কী বা আনএনক্রিপ্টেড ভল্ট ফাইল পাঠাবেন না।',
        contactEmail: SUPPORT_EMAIL,
      },
    ],
  },
  terms: {
    intro:
      'MSI LOCK ব্যবহারের মাধ্যমে আপনি জিরো-সার্ভার অফলাইন ভল্ট কীভাবে কাজ করে এবং নিজের ডেটা নিরাপদ রাখার দায়িত্ব সম্পর্কে সম্মত হচ্ছেন।',
    sections: [
      {
        heading: 'সম্পূর্ণ লোকাল নিয়ন্ত্রণ — পাসওয়ার্ড পুনরুদ্ধার সম্ভব নয়',
        bullets: [
          'MSI LOCK আপনার মাস্টার পাসওয়ার্ড, রিকভারি কী বা ব্যাকআপ পাসফ্রেজ জানে না, সংরক্ষণ করে না এবং রিসেট করতে পারে না।',
          'মাস্টার পাসওয়ার্ড ভুলে গেলে এবং ২৪-অক্ষরের রিকভারি কী বা এনক্রিপ্টেড ব্যাকআপ না থাকলে ভল্ট ডিক্রিপ্ট করা যাবে না।',
        ],
      },
      {
        heading: 'ব্যাকআপ ও ব্রাউজার সাইট-ডেটার দায়িত্ব',
        bullets: [
          'নিয়মিত এনক্রিপ্টেড ব্যাকআপ তৈরি করে ব্রাউজারের বাইরে নিরাপদে সংরক্ষণ করা আপনার দায়িত্ব।',
          'ব্রাউজারের সাইট ডেটা মুছে ফেললে, ব্যাকআপ ছাড়া ব্রাউজার/অ্যাপ আনইনস্টল করলে বা ডিভাইস হারালে লোকাল ভল্ট স্থায়ীভাবে মুছে যাবে।',
        ],
      },
      {
        heading: 'নিরাপদ ইম্পোর্ট ও লোকাল সিঙ্ক',
        bullets: [
          'শুধুমাত্র বিশ্বস্ত উৎস থেকে পাওয়া CSV বা ব্যাকআপ ফাইল ইম্পোর্ট করুন।',
          'প্লেইনটেক্সট CSV ফাইলে আনএনক্রিপ্টেড গোপন তথ্য থাকে; ইম্পোর্ট শেষে ডিভাইস ও ডাউনলোড ফোল্ডার থেকে ফাইলটি স্থায়ীভাবে মুছে ফেলুন।',
          'বড় কোনো ইম্পোর্ট বা রিস্টোরের আগে একটি নতুন এনক্রিপ্টেড ব্যাকআপ সংরক্ষণ করুন।',
        ],
      },
      {
        heading: 'ঐচ্ছিক গুগল এনক্রিপ্টেড ক্লাউড সিঙ্ক (জিরো-নলেজ ও ফ্রি-টিয়ার সীমা)',
        bullets: [
          'এনক্রিপ্টেড ক্লাউড সিঙ্ক সম্পূর্ণ ঐচ্ছিক, ডিফল্টভাবে বন্ধ এবং শুধুমাত্র গুগল সাইন-ইন মোডে উপলব্ধ।',
          'এটি সম্পূর্ণ জিরো-নলেজ: সিঙ্ক পাসফ্রেজ এবং ২৪-অক্ষরের ক্লাউড রিকভারি কী দুটোই হারিয়ে গেলে MSI LOCK বা Firebase কেউই ক্লাউড কপি ডিক্রিপ্ট করতে পারবে না।',
          'ক্লাউড সিঙ্ক ফ্রি-টিয়ার ব্লব সাইজ ও রেট লিমিট মেনে চলে, সংঘাতে কখনো নীরবে ওভাররাইট না করে আপনার পছন্দ জানতে চায় এবং লোকাল ভল্ট অক্ষত রেখে ক্লাউড কপি মুছে ফেলার সুবিধা দেয়।',
        ],
      },
      {
        heading: 'যেমন আছে তেমন ভিত্তিতে ব্যবহার',
        body: 'MSI LOCK কোনো ধরনের ওয়ারেন্টি ছাড়া "যেমন আছে তেমন" ভিত্তিতে প্রদান করা হচ্ছে। গুরুত্বপূর্ণ পাসওয়ার্ড ও রিকভারি কোডের যাচাইকৃত অফলাইন ব্যাকআপ সর্বদা সংরক্ষণ করুন।',
      },
      {
        heading: 'প্রযোজ্য আইন ও আন্তর্জাতিক ব্যবহার',
        body: 'এই শর্তাবলী সেবাদাতার প্রধান পরিচালন স্থানে প্রযোজ্য আইন দ্বারা পরিচালিত হবে; তবে এটি আপনার বসবাসের দেশের আইনের অধীনে প্রাপ্ত কোনো বাধ্যতামূলক ভোক্তা অধিকার বা গোপনীয়তা অধিকারকে সীমিত করে না।',
        note: 'সাধারণ পণ্য-সংক্রান্ত বিবরণ: এই শর্তাবলী দৈনন্দিন ব্যবহারের জন্য সাধারণ পণ্য-সংক্রান্ত তথ্য হিসেবে দেওয়া হয়েছে এবং এটি কোনো আইনি পরামর্শ নয়।',
      },
      {
        heading: 'যোগাযোগ',
        body: 'এই শর্তাবলী বা সহায়তা সম্পর্কে কোনো প্রশ্ন থাকলে সরাসরি সাপোর্ট ইমেইলে যোগাযোগ করুন। ইমেইলে কখনোই আপনার মাস্টার পাসওয়ার্ড, ২৪-অক্ষরের রিকভারি কী বা আনএনক্রিপ্টেড ভল্ট ফাইল পাঠাবেন না।',
        contactEmail: SUPPORT_EMAIL,
      },
    ],
  },
  support: {
    intro:
      'ভল্ট আনলক, রিকভারি কী, ব্যাকআপ, নতুন ডিভাইসে স্থানান্তর ও লোকাল স্টোরেজ সম্পর্কিত সাধারণ প্রশ্নের উত্তর।',
    faqs: [
      {
        id: 'forgot-password',
        question: 'মাস্টার পাসওয়ার্ড ভুলে গেলে কী করব?',
        answer:
          'MSI LOCK-এর কোনো সার্ভার নেই, তাই পাসওয়ার্ড রিসেট করা সম্ভব নয়। আগে ২৪-অক্ষরের রিকভারি কী সেট করা থাকলে লক স্ক্রিন থেকে "রিকভারি কী ব্যবহার করুন" বেছে নিয়ে ভল্ট খুলে নতুন মাস্টার পাসওয়ার্ড সেট করুন। রিকভারি কী না থাকলে ভল্ট রিসেট করে আগে সংরক্ষিত এনক্রিপ্টেড ব্যাকআপ ফাইল থেকে রিস্টোর করতে হবে।',
      },
      {
        id: 'recovery-key',
        question: '২৪-অক্ষরের রিকভারি কী কীভাবে কাজ করে?',
        answer:
          'ব্যাকআপ ও রিকভারি থেকে রিকভারি কী তৈরি ও যাচাই করলে MSI LOCK আপনার ভল্ট কী-এর একটি এনক্রিপ্টেড কপি লোকালি সংরক্ষণ করে। এটি কাগজে লিখে বা প্রিন্ট করে নিরাপদ জায়গায় রাখুন—একই ব্রাউজারে রাখবেন না।',
      },
      {
        id: 'backup-restore',
        question: 'এনক্রিপ্টেড ব্যাকআপ ও রিস্টোর কীভাবে কাজ করে?',
        answer:
          'ব্যাকআপ ও রিকভারি থেকে একটি শক্তিশালী পাসফ্রেজ দিয়ে AES-256-GCM এনক্রিপ্টেড .json ব্যাকআপ এক্সপোর্ট করুন। রিস্টোর করার সময় ফাইল ও পাসফ্রেজ দিয়ে মাস্ক করা প্রিভিউ দেখে নিন। নিরাপদ মার্জ ডিফল্টভাবে ডুপ্লিকেট বাদ দেয় এবং নতুন আপডেট যোগ করে; ওভাররাইট করতে হলে নিশ্চিতকরণ শব্দ টাইপ করতে হয়।',
      },
      {
        id: 'moving-devices',
        question: 'নতুন ফোন বা কম্পিউটারে ভল্ট কীভাবে নেব?',
        answer:
          'দুটি অফলাইন উপায় আছে: (১) ব্যাকআপ ও রিকভারি থেকে এনক্রিপ্টেড ব্যাকআপ ফাইল এক্সপোর্ট করে নতুন ডিভাইসে নিয়ে রিস্টোর করুন; অথবা (২) লোকাল সিঙ্ক ব্যবহার করে একই ওয়াই-ফাই/হটস্পটে সরাসরি পেয়ার করুন বা এনক্রিপ্টেড সিঙ্ক প্যাকেজ ফাইল আদান-প্রদান করুন।',
      },
      {
        id: 'site-data',
        question: 'ব্রাউজারের সাইট ডেটা মুছলে কি আমার ভল্ট মুছে যাবে?',
        answer:
          'হ্যাঁ। ব্রাউজারের "সাইট ডেটা" বা "কুকিজ ও সাইট ডেটা" মুছে ফেললে IndexedDB মুছে যায় এবং লোকাল ভল্ট স্থায়ীভাবে হারিয়ে যায়। সমর্থিত ব্রাউজারে সেটিংস → স্টোরেজ হেলথ থেকে পার্সিস্ট্যান্ট স্টোরেজ চালু করুন এবং ডিভাইসের বাইরে নিয়মিত ব্যাকআপ রাখুন।',
      },
      {
        id: 'biometric-limits',
        question: 'লোকাল বায়োমেট্রিক আনলকের সীমাবদ্ধতা কী?',
        answer:
          'বায়োমেট্রিক আনলক আপনার ব্রাউজার ও অপারেটিং সিস্টেমের WebAuthn সাপোর্টের ওপর নির্ভর করে। যে ব্রাউজারে WebAuthn PRF আছে, সেখানে বায়োমেট্রিক দিয়ে লোকালি ভল্ট কী আনলক করা যায়। PRF ছাড়া ব্রাউজারে একবার মাস্টার পাসওয়ার্ড দিয়ে আনলক করার পর বর্তমান সেশনের সুবিধার জন্য এটি কাজ করে—কখনোই মাস্টার পাসওয়ার্ড বা রিকভারি কী-এর বিকল্প নয়।',
      },
    ],
    contactTitle: 'আরও সহায়তা প্রয়োজন?',
    contactBody:
      'কোনো প্রশ্ন, মতামত বা সমস্যা সমাধানের জন্য সরাসরি সাপোর্ট ইমেইলে যোগাযোগ করুন। সহায়তা চাওয়ার সময় কখনোই আপনার মাস্টার পাসওয়ার্ড, ২৪-অক্ষরের রিকভারি কী বা আনএনক্রিপ্টেড ভল্ট ফাইল শেয়ার করবেন না।',
    contactEmail: SUPPORT_EMAIL,
  },
  security: {
    intro:
      'MSI LOCK কীভাবে আপনার লোকাল ভল্ট সুরক্ষিত রাখে এবং ব্রাউজার-ভিত্তিক নিরাপত্তার বাস্তব সীমাবদ্ধতাগুলোর স্পষ্ট বিবরণ।',
    sections: [
      {
        heading: 'এনক্রিপশন ও কী ডেরাইভেশন',
        bullets: [
          'ভল্টের ডেটা ও এনক্রিপ্টেড ব্যাকআপ ব্রাউজারের Web Crypto API দিয়ে AES-256-GCM এবং র‍্যান্ডম ৯৬-বিট IV ব্যবহার করে লোকালি এনক্রিপ্ট করা হয়।',
          'মাস্টার পাসওয়ার্ড, রিকভারি কী ও ব্যাকআপ পাসফ্রেজ থেকে PBKDF2-SHA-256 (৩,১০,০০০ ইটারেশন) ও র‍্যান্ডম সল্ট দিয়ে কী তৈরি করা হয়।',
          'IndexedDB-তে কেবল এনক্রিপ্টেড ডেটাই থাকে; ডিক্রিপ্ট করা তথ্য কেবল আনলক অবস্থায় সক্রিয় মেমোরিতে থাকে।',
        ],
      },
      {
        heading: 'অটো-লক, সেশন সুরক্ষা ও ক্লিপবোর্ড নিরাপত্তা',
        bullets: [
          'অটো-লক বাস্তব ঘড়ির সময় (wall-clock) হিসাব করে, ফলে ডিভাইস স্লিপ বা ব্যাকগ্রাউন্ড ট্যাবে সেশন অনাকাঙ্ক্ষিতভাবে দীর্ঘায়িত হয় না।',
          'পেইজ বন্ধ হলে মেমোরি থেকে কী/তথ্য পরিষ্কার করা হয় এবং চাইলে অ্যাপ/ট্যাব আড়াল হলে সাথে সাথে লক হওয়ার সেটিং চালু করা যায়।',
          'বারবার ভুল মাস্টার পাসওয়ার্ড দিলে স্থানীয় কুলডাউন বিলম্ব চালু হয়।',
          'ভল্ট কার্ড, এন্ট্রি বিস্তারিত ও ইম্পোর্ট প্রিভিউতে গোপন তথ্য ডিফল্টভাবে মাস্ক করা থাকে এবং ক্লিপবোর্ড অটো-ক্লিয়ার অন্য কোনো নতুন কপি করা লেখা না মুছেই পরিষ্কার করার চেষ্টা করে।',
        ],
      },
      {
        heading: 'ব্যাকআপ ও লোকাল সিঙ্ক',
        bullets: [
          'ডিক্রিপ্ট করার আগে ব্যাকআপ ও সিঙ্ক ফাইলের সাইজ ও ক্রিপ্টো প্যারামিটার কঠোরভাবে যাচাই করা হয়।',
          'লোকাল সিঙ্ক সরাসরি স্থানীয় ওয়াই-ফাই/হটস্পট বা এনক্রিপ্টেড সিঙ্ক ফাইলের মাধ্যমে কাজ করে—কোনো ক্লাউড অ্যাকাউন্ট ছাড়াই।',
          'ইম্পোর্টের আগে মাস্ক করা প্রিভিউ ও ডুপ্লিকেট শনাক্তকরণ দেখানো হয় এবং ওভাররাইট বা রিসেটের আগে নিশ্চিতকরণ শব্দ টাইপ করতে হয়।',
        ],
      },
      {
        heading: 'MSI LOCK যা থেকে সুরক্ষা দিতে পারে না (সততা ও সীমাবদ্ধতা)',
        bullets: [
          'আক্রান্ত ডিভাইস, ম্যালওয়্যার, কী-লগার, স্ক্রিন-রেকর্ডিং অ্যাপ বা ক্ষতিকর ব্রাউজার এক্সটেনশন।',
          'দুর্বল, ছোট বা পুনর্ব্যবহৃত মাস্টার পাসওয়ার্ড, ব্যাকআপ পাসফ্রেজ বা দুর্বল সিঙ্ক পাসকী।',
          'আগে থেকেই আনলক থাকা ডিভাইস বা সেশনে অন্য কারো সরাসরি প্রবেশ।',
          'ব্রাউজারের সাইট ডেটা মুছে ফেললে স্টোরেজ হারানো বা ইম্পোর্ট শেষে ডিভাইসে পড়ে থাকা প্লেইনটেক্সট CSV ফাইল।',
          'WebAuthn PRF ছাড়া ব্রাউজারে বায়োমেট্রিক আনলক কেবল সেশন-সুবিধা হিসেবে কাজ করে—মাস্টার পাসওয়ার্ডই মূল সুরক্ষা।',
        ],
      },
    ],
  },
  changelog: {
    intro:
      'Schema v5 অফলাইন ভল্টের সম্পূর্ণ সামঞ্জস্য বজায় রেখে MSI LOCK-এ যুক্ত হওয়া সাম্প্রতিক উন্নয়নসমূহ।',
    releases: [
      {
        version: `v${toBanglaDigits(APP_VERSION)}`,
        title: 'ভল্ট অভিজ্ঞতা, নিরাপত্তা ও অফলাইন সহায়তা আপডেট',
        summary: '২এফএ, ট্যাগ, পাসওয়ার্ড হেলথ, নিরাপদ ইম্পোর্ট ও কমপ্যাক্ট কার্ডসহ বড় অফলাইন উন্নয়ন।',
        items: [
          '২এফএ QR ক্যামেরা স্ক্যান ও ছবি আপলোড এবং লগইন এন্ট্রির সাথে সরাসরি ২এফএ কোড লিংক করার সুবিধা।',
          'উন্নত এন্ট্রি বিস্তারিত ভিউ: মাস্ক করা গোপন তথ্য, প্রতিটি ফিল্ডে কপি বাটন, পাসওয়ার্ডের বয়স ও দ্রুত অ্যাকশন।',
          'এন্ট্রি ট্যাগ (বাংলা ট্যাগসহ), ক্লিকেবল ট্যাগ ফিল্টার এবং উন্নত লোকাল সার্চ।',
          'কাস্টম ক্যাটাগরির জন্য লোকাল আইকন ও সহজপাঠ্য রঙের প্যালেট।',
          'শক্তিশালী ক্রিপ্টোগ্রাফিক পাসওয়ার্ড ও পাসফ্রেজ জেনারেটর।',
          'সম্পূর্ণ অফলাইন পাসওয়ার্ড হেলথ বিশ্লেষণ (দুর্বল, পুনর্ব্যবহৃত, পুরোনো ও ২এফএ-বিহীন লগইন)।',
          'নতুন ব্যবহারকারীর অনবোর্ডিং গাইড, নিরাপত্তা চেকলিস্ট এবং সর্বশেষ ব্যাকআপের স্পষ্ট অবস্থা।',
          'মাস্ক করা প্রিভিউ, ডুপ্লিকেট শনাক্তকরণ, সারিভিত্তিক নিয়ন্ত্রণ ও প্লেইনটেক্সট সতর্কতাসহ নিরাপদ CSV ও ব্যাকআপ-মার্জ ইম্পোর্ট।',
          'ভল্ট হোমে সংক্ষিপ্ত (Compact) ও বিস্তারিত (Comfortable) কার্ড ভিউ এবং দ্রুত ইউজারনেম/পাসওয়ার্ড কপি।',
          'সেটিংস, লক ও সেটআপ স্ক্রিন থেকে অফলাইনে পড়া যায় এমন গোপনীয়তা নীতি, শর্তাবলী, সহায়তা FAQ, নিরাপত্তা বিবরণ ও চেঞ্জলগ।',
        ],
      },
      {
        version: 'v১.০.১',
        title: 'নিরাপত্তা দৃঢ়করণ আপডেট',
        summary: 'স্কিমা পরিবর্তন ছাড়াই লোকাল নিরাপত্তা ও সেশন সুরক্ষা জোরদার।',
        items: [
          'ব্যাকআপ, সিঙ্ক, CSV এবং QR ফাইলের জন্য কঠোর ফাইল-সাইজ ও ক্রিপ্টো প্যারামিটার যাচাই।',
          'বাস্তব সময়ের (wall-clock) অটো-লক, পেইজ বন্ধে কী পরিষ্কার এবং নিরাপদ ক্লিপবোর্ড অটো-ক্লিয়ার।',
          'কঠোর বায়োমেট্রিক যাচাই, মাস্ক করা CSV নমুনা ও ওভাররাইট/রিসেটে টাইপ করা নিশ্চিতকরণ।',
        ],
      },
      {
        version: 'v১.০.০',
        title: 'প্রাথমিক অফলাইন ভল্ট (Schema v5)',
        summary: 'ব্যক্তিগত গোপন তথ্যের জন্য জিরো-সার্ভার এনক্রিপ্টেড ভল্ট।',
        items: [
          'PBKDF2-SHA-256 (৩,১০,০০০ ইটারেশন) ও AES-256-GCM এনক্রিপশনসহ লোকাল IndexedDB ভল্ট।',
          '২৪-অক্ষরের রিকভারি কী, এনক্রিপ্টেড ব্যাকআপ/রিস্টোর, বিল্ট-ইন ২এফএ অথেনটিকেটর, লোকাল সিঙ্ক ও ৩০ দিনের ট্র্যাশ।',
          'পূর্ণ বাংলা ও ইংরেজি ইন্টারফেস, লাইট/ডার্ক থিম এবং অফলাইন PWA সুবিধা।',
        ],
      },
    ],
  },
};

export function getAppInfoContent(language: AppLanguage): AppInfoContentBundle {
  return language === 'bn' ? APP_INFO_BN : APP_INFO_EN;
}
