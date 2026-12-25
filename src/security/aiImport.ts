import { isValidCategoryId } from '../data/categories';
import {
  adaptDraftForCategorySwitch,
  buildCleanFieldsForCategory,
  deriveTitleForCategory,
  getConflictFieldKeysForCategory,
} from '../data/categoryFieldConfig';
import type {
  CustomCategory,
  VaultCategoryId,
  VaultEntry,
  VaultEntryFields,
} from '../types/vault';
import { parseCsvText } from './csvImport';
import { getPrimarySecretFromFields } from './passwordChangeTracking';
import { getEntrySecretPassword } from './passwordTools';

import {
  ALLOWED_AI_IMAGE_EXTENSIONS,
  ALLOWED_AI_IMAGE_MIMES,
  ALLOWED_AI_TEXT_EXTENSIONS,
  applySmartFieldValue,
  extractFacebookSignal,
  isClearPhoneShape,
  MAX_AI_IMPORT_CANDIDATES,
  MAX_AI_IMPORT_FILE_BYTES,
  MAX_AI_IMPORT_IMAGE_BYTES,
  MAX_AI_IMPORT_TEXT_CHARS,
  normalizeRawAiImportItem,
  parseDanglingLabelLine,
  parseLabelledCredentialLine,
  parseSmartLabelledLine,
  sanitizeAiImportUrl,
  setFieldWithConflict,
  SMART_EMAIL_SHAPE_REGEX,
  SMART_URL_SHAPE_REGEX,
  splitMessyInlineSegments,
  stripLeadingFieldLabel,
  stripLeadingListPrefix,
  type AiConflictField,
  type AiFieldConfidence,
  type AiFieldConflict,
  type RawAiImportItem,
} from './aiImportShared';

export {
  ALLOWED_AI_IMAGE_EXTENSIONS,
  ALLOWED_AI_IMAGE_MIMES,
  ALLOWED_AI_TEXT_EXTENSIONS,
  extractFacebookSignal,
  MAX_AI_IMPORT_CANDIDATES,
  MAX_AI_IMPORT_FILE_BYTES,
  MAX_AI_IMPORT_IMAGE_BYTES,
  MAX_AI_IMPORT_TEXT_CHARS,
  normalizeRawAiImportItem,
  parseDanglingLabelLine,
  parseLabelledCredentialLine,
  parseSmartLabelledLine,
  sanitizeAiImportUrl,
  splitMessyInlineSegments,
  stripLeadingFieldLabel,
  type AiConflictField,
  type AiFieldConfidence,
  type AiFieldConflict,
  type RawAiImportItem,
};

export type AiImportFileValidationErrorCode =
  | 'empty_file'
  | 'file_too_large'
  | 'unsupported_file_type';

export type AiImportImageValidationErrorCode =
  | 'empty_file'
  | 'image_too_large'
  | 'unsupported_image_type';

export type AiDuplicateReason = 'title_identity' | 'website_identity' | 'same_secret';

export type AiUncertaintyReason =
  | 'missing_title'
  | 'missing_secret_and_identity'
  | 'low_confidence_category'
  | 'inferred_from_unstructured_line'
  | 'conflicting_values'
  | 'unlabelled_routing_guess'
  | 'unlabelled_ambiguous_number';

export interface AiImportCapability {
  geminiConfigured: boolean;
  supportsLocalTextFallback: boolean;
  supportsPhotoExtraction: boolean;
  reasonCode: 'ready' | 'preview_gemini_not_configured';
}

export interface AiImportCandidate {
  id: string;
  included: boolean;
  categoryId: VaultCategoryId;
  customCategoryId?: string;
  title: string;
  fields: VaultEntryFields;
  content: string;
  isDuplicate: boolean;
  duplicateReasons: AiDuplicateReason[];
  isUncertain: boolean;
  uncertaintyReasons: AiUncertaintyReason[];
  fieldConfidence?: Partial<Record<string, AiFieldConfidence>>;
  fieldConflicts: AiFieldConflict[];
  hasConflicts: boolean;
  sourceIndex: number;
}

export interface AiImportExtractionResult {
  ok: true;
  sourceKind: 'paste' | 'file' | 'photo';
  engine: 'local_fallback' | 'gemini_vision' | 'gemini_smart';
  detectedFormat: 'json' | 'csv' | 'text' | 'photo';
  candidates: AiImportCandidate[];
  duplicateCount: number;
  uncertainCount: number;
  truncated: boolean;
}

export interface AiImportExtractionError {
  ok: false;
  code: 'empty_input' | 'input_too_large' | 'no_entries_found' | 'invalid_json';
}

export type AiImportParseOutcome = AiImportExtractionResult | AiImportExtractionError;

/**
 * Returns client-known Add Old Document capability defaults.
 * Photo extraction and optional smart text refinement use server-side `/api/ai-import/*`.
 */
export function getAiImportCapability(): AiImportCapability {
  return {
    geminiConfigured: true,
    supportsLocalTextFallback: true,
    supportsPhotoExtraction: true,
    reasonCode: 'ready',
  };
}

function getLowerExtension(fileName: string): string {
  const trimmed = fileName.trim().toLowerCase();
  const dot = trimmed.lastIndexOf('.');
  return dot >= 0 ? trimmed.slice(dot) : '';
}

export function validateAiImportTextFile(file: {
  name: string;
  size: number;
  type?: string;
}):
  | { ok: true; format: 'txt' | 'csv' | 'json' }
  | { ok: false; code: AiImportFileValidationErrorCode } {
  if (!file || file.size <= 0) {
    return { ok: false, code: 'empty_file' };
  }
  if (file.size > MAX_AI_IMPORT_FILE_BYTES) {
    return { ok: false, code: 'file_too_large' };
  }
  const ext = getLowerExtension(file.name);
  if (ext === '.json') return { ok: true, format: 'json' };
  if (ext === '.csv') return { ok: true, format: 'csv' };
  if (ext === '.txt') return { ok: true, format: 'txt' };

  const mime = (file.type ?? '').toLowerCase();
  if (mime === 'application/json') return { ok: true, format: 'json' };
  if (mime === 'text/csv' || mime === 'application/csv') return { ok: true, format: 'csv' };
  if (mime === 'text/plain') return { ok: true, format: 'txt' };

  return { ok: false, code: 'unsupported_file_type' };
}

export function validateAiImportImageFile(file: {
  name: string;
  size: number;
  type?: string;
}): { ok: true } | { ok: false; code: AiImportImageValidationErrorCode } {
  if (!file || file.size <= 0) {
    return { ok: false, code: 'empty_file' };
  }
  if (file.size > MAX_AI_IMPORT_IMAGE_BYTES) {
    return { ok: false, code: 'image_too_large' };
  }
  const ext = getLowerExtension(file.name);
  const mime = (file.type ?? '').toLowerCase();
  const validExt = (ALLOWED_AI_IMAGE_EXTENSIONS as readonly string[]).includes(ext);
  const validMime =
    (ALLOWED_AI_IMAGE_MIMES as readonly string[]).includes(mime) ||
    mime.startsWith('image/');

  if (!validExt && !validMime) {
    return { ok: false, code: 'unsupported_image_type' };
  }
  return { ok: true };
}

function generateCandidateId(index: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ai-cand-${crypto.randomUUID()}`;
  }
  return `ai-cand-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`;
}

function generateVaultEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `entry-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeHost(rawUrl: string | undefined): string {
  const safe = sanitizeAiImportUrl(rawUrl);
  if (!safe) return '';
  try {
    return new URL(safe).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function normalizeText(value: string | undefined): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function getCandidateIdentity(fields: VaultEntryFields): string {
  return normalizeText(
    fields.email ||
      fields.username ||
      fields.registrationContact ||
      fields.accountNumber ||
      fields.phoneNumber
  );
}

const SOCIAL_PLATFORM_MATCHERS: readonly { name: string; keywords: readonly string[] }[] = [
  { name: 'Facebook', keywords: ['facebook', 'fb.com', 'fb.me', 'ফেসবুক'] },
  { name: 'Instagram', keywords: ['instagram', 'insta', 'ইনস্টাগ্রাম'] },
  { name: 'X', keywords: ['twitter', 'x.com', 'টুইটার'] },
  { name: 'LinkedIn', keywords: ['linkedin', 'লিংকডইন'] },
  { name: 'YouTube', keywords: ['youtube', 'youtu.be', 'ইউটিউব'] },
  { name: 'TikTok', keywords: ['tiktok', 'টিকটক'] },
  { name: 'WhatsApp', keywords: ['whatsapp', 'হোয়াটসঅ্যাপ', 'হোয়াটসঅ্যাপ'] },
  { name: 'Telegram', keywords: ['telegram', 't.me', 'টেলিগ্রাম'] },
  { name: 'Discord', keywords: ['discord', 'ডিসকর্ড'] },
  { name: 'GitHub', keywords: ['github', 'গিটহাব'] },
  { name: 'Reddit', keywords: ['reddit'] },
  { name: 'Snapchat', keywords: ['snapchat'] },
  { name: 'Pinterest', keywords: ['pinterest'] },
  { name: 'Threads', keywords: ['threads.net', 'threads'] },
  { name: 'Messenger', keywords: ['messenger'] },
];

const EMAIL_PROVIDER_MATCHERS: readonly { name: string; keywords: readonly string[] }[] = [
  { name: 'Gmail', keywords: ['gmail', 'googlemail'] },
  { name: 'Outlook', keywords: ['outlook', 'hotmail', 'live.com', 'office365'] },
  { name: 'Yahoo Mail', keywords: ['yahoo', 'ymail'] },
  { name: 'Proton Mail', keywords: ['protonmail', 'proton.me', 'proton'] },
  { name: 'iCloud Mail', keywords: ['icloud', 'me.com'] },
  { name: 'Zoho Mail', keywords: ['zoho'] },
];

function detectSocialPlatform(haystack: string): string | undefined {
  const lower = haystack.normalize('NFC').toLowerCase();
  for (const item of SOCIAL_PLATFORM_MATCHERS) {
    if (item.keywords.some((kw) => lower.includes(kw.normalize('NFC').toLowerCase()))) {
      return item.name;
    }
  }
  return undefined;
}

function detectEmailProvider(haystack: string): string | undefined {
  const lower = haystack.toLowerCase();
  for (const item of EMAIL_PROVIDER_MATCHERS) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return item.name;
    }
  }
  return undefined;
}

type RawExtractedItem = RawAiImportItem;

function resolveCategory(
  raw: RawExtractedItem,
  customCategories: CustomCategory[]
): { categoryId: VaultCategoryId; customCategoryId?: string; confident: boolean } {
  const explicit = normalizeText(raw.explicitCategory);
  if (explicit) {
    if (isValidCategoryId(explicit)) {
      return { categoryId: explicit, confident: true };
    }
    const matchedCustom = customCategories.find(
      (cat) => normalizeText(cat.name) === explicit || cat.id === raw.explicitCategory
    );
    if (matchedCustom) {
      return { categoryId: 'note', customCategoryId: matchedCustom.id, confident: true };
    }
    if (/(social|সোশ্যাল)/i.test(explicit)) return { categoryId: 'social', confident: true };
    if (/(email|mail|ইমেইল)/i.test(explicit)) return { categoryId: 'email', confident: true };
    if (/(bank|card|finance|ব্যাংক)/i.test(explicit)) return { categoryId: 'bank', confident: true };
    if (/(code|api|token|dev|কোড)/i.test(explicit)) return { categoryId: 'code', confident: true };
    if (/(diary|journal|ডায়েরি|ডায়েরি)/i.test(explicit)) return { categoryId: 'diary', confident: true };
    if (/(note|নোট)/i.test(explicit)) return { categoryId: 'note', confident: true };
  }

  const safeWebsite = sanitizeAiImportUrl(raw.website);
  const combined = `${raw.title ?? ''} ${raw.platform ?? ''} ${raw.provider ?? ''} ${safeWebsite ?? ''} ${raw.bankName ?? ''} ${raw.content ?? ''}`;
  const lower = combined.normalize('NFC').toLowerCase();

  // Bank signals
  if (
    raw.bankName ||
    raw.accountNumber ||
    raw.routingNumber ||
    raw.iban ||
    raw.swiftBic ||
    raw.cardNumber ||
    raw.routingOrBranch ||
    raw.pinOrPassword ||
    /\b(bank|visa|mastercard|debit|credit card|iban|swift|routing|atm|bkash|nagad|rocket)\b|(?:ব্যাংক|একাউন্ট|অ্যাকাউন্ট|রাউটিং|কার্ড)/i.test(
      lower
    )
  ) {
    return { categoryId: 'bank', confident: true };
  }

  // Code / API token signals
  if (
    raw.secretValue ||
    raw.codeLanguage ||
    /\b(api[_\s-]?key|access[_\s-]?token|bearer|ssh|webhook|dotenv|\.env|secret[_\s-]?key|pat|token|snippet)\b/i.test(
      lower
    )
  ) {
    return { categoryId: 'code', confident: true };
  }

  // Social Media signals (including Facebook / ফেসবুক)
  const socialMatch = detectSocialPlatform(combined);
  if (socialMatch || raw.platform) {
    return { categoryId: 'social', confident: true };
  }

  // Email signals
  const emailProvider = detectEmailProvider(
    `${raw.title ?? ''} ${raw.provider ?? ''} ${raw.email ?? ''} ${safeWebsite ?? ''}`
  );
  if (
    raw.provider ||
    (emailProvider && !safeWebsite) ||
    (/\b(email|inbox|webmail|mail account)\b|ইমেইল/i.test(lower) && Boolean(raw.email))
  ) {
    return { categoryId: 'email', confident: true };
  }

  // Diary signals
  if (raw.entryDate || raw.mood || /\b(diary|journal|reflection)\b|ডায়েরি|ডায়েরি/i.test(lower)) {
    return { categoryId: 'diary', confident: true };
  }

  // Email-only (with optional password/title/website, no username/phone/social platform) -> email
  if (raw.email && !raw.username && !raw.phoneNumber && !raw.registrationContact) {
    return { categoryId: 'email', confident: Boolean(emailProvider || raw.password) };
  }

  // Generic login with safe website or username/password/registrationContact -> social
  if (
    (safeWebsite && (raw.password || raw.username || raw.email || raw.registrationContact)) ||
    raw.registrationContact ||
    raw.username ||
    raw.password
  ) {
    return { categoryId: 'social', confident: false };
  }

  return { categoryId: 'note', confident: Boolean(raw.content && !raw.password) };
}

function collectDistinctValues(lists: Array<string | undefined | readonly string[]>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of lists) {
    if (!item) continue;
    const arr = typeof item === 'string' ? [item] : item;
    for (const rawVal of arr) {
      const clean = (rawVal ?? '').trim();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

function isExactEmailShape(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  const m = SMART_EMAIL_SHAPE_REGEX.exec(trimmed);
  return Boolean(m && m[0] === trimmed);
}

function buildCandidateFromRaw(
  rawInput: RawExtractedItem,
  sourceIndex: number,
  existingEntries: VaultEntry[],
  customCategories: CustomCategory[],
  seenSignatures: Set<string>
): AiImportCandidate | null {
  const raw = normalizeRawAiImportItem(rawInput);
  const { categoryId, customCategoryId, confident } = resolveCategory(raw, customCategories);

  const safeWebsite = sanitizeAiImportUrl(raw.website);
  const combinedForPlatform = `${raw.platform ?? ''} ${raw.title ?? ''} ${safeWebsite ?? ''}`;
  const detectedPlatform =
    categoryId === 'social'
      ? raw.platform?.trim() || detectSocialPlatform(combinedForPlatform)
      : undefined;

  const fields: VaultEntryFields = {};
  const fieldConfidence: Partial<Record<string, AiFieldConfidence>> = {
    ...(raw.fieldConfidence ?? {}),
  };
  const rawConflicts = raw.fieldConflicts ?? [];
  const candidateConflicts: AiFieldConflict[] = [];
  const extraReasons = new Set<AiUncertaintyReason>();

  const pushConflict = (field: AiConflictField, values: string[]) => {
    const distinct = collectDistinctValues([values]);
    if (distinct.length >= 2) {
      const existing = candidateConflicts.find((c) => c.field === field);
      if (existing) {
        for (const v of distinct) {
          if (!existing.values.includes(v)) existing.values.push(v);
        }
      } else {
        candidateConflicts.push({ field, values: distinct });
      }
      fieldConfidence[field] = 'low';
      extraReasons.add('conflicting_values');
    }
  };

  const getRawConflictValues = (field: AiConflictField): string[] =>
    rawConflicts.find((c) => c.field === field)?.values ?? [];

  if (categoryId === 'email') {
    // Email: Name -> Email -> Password -> Notes ONLY (never Username or Website; never put Website into Notes)
    const emailCandidates = collectDistinctValues([
      raw.email,
      getRawConflictValues('email'),
      isExactEmailShape(raw.username) ? raw.username : undefined,
      getRawConflictValues('username').filter(isExactEmailShape),
    ]);
    if (emailCandidates.length > 0) {
      fields.email = emailCandidates[0];
      if (emailCandidates.length >= 2) {
        pushConflict('email', emailCandidates);
      }
    }

    const passwordCandidates = collectDistinctValues([
      raw.password,
      getRawConflictValues('password'),
    ]);
    if (passwordCandidates.length > 0) {
      fields.password = passwordCandidates[0];
      if (passwordCandidates.length >= 2) {
        pushConflict('password', passwordCandidates);
      }
    }
  } else if (categoryId === 'social') {
    // Social: Platform -> Name -> Phone or email -> Password -> Notes ONLY (never separate Username/Website/Phone/Email)
    if (detectedPlatform) {
      fields.platform = detectedPlatform;
    }

    const contactCandidates = collectDistinctValues([
      raw.registrationContact,
      getRawConflictValues('registrationContact'),
      raw.email,
      getRawConflictValues('email'),
      raw.phoneNumber,
      getRawConflictValues('phoneNumber'),
      raw.username,
      getRawConflictValues('username'),
    ]);
    if (contactCandidates.length > 0) {
      fields.registrationContact = contactCandidates[0];
      if (contactCandidates.length >= 2) {
        pushConflict('registrationContact', contactCandidates);
      } else if (
        fieldConfidence.email === 'low' ||
        fieldConfidence.phoneNumber === 'low' ||
        fieldConfidence.username === 'low'
      ) {
        fieldConfidence.registrationContact = 'low';
      }
    }

    const passwordCandidates = collectDistinctValues([
      raw.password,
      getRawConflictValues('password'),
    ]);
    if (passwordCandidates.length > 0) {
      fields.password = passwordCandidates[0];
      if (passwordCandidates.length >= 2) {
        pushConflict('password', passwordCandidates);
      }
    }
  } else if (categoryId === 'bank') {
    // Bank: keep all Bank fields and order 100% unchanged
    if (raw.bankName?.trim()) fields.bankName = raw.bankName.trim();
    const holder = raw.accountHolder?.trim() || raw.name?.trim();
    if (holder) fields.accountHolder = holder;
    if (raw.accountNumber?.trim()) fields.accountNumber = raw.accountNumber.trim();
    if (raw.cardNumber?.trim()) fields.cardNumber = raw.cardNumber.trim();
    if (raw.routingNumber?.trim()) fields.routingNumber = raw.routingNumber.trim();
    if (raw.routingOrBranch?.trim()) fields.routingOrBranch = raw.routingOrBranch.trim();
    if (raw.iban?.trim()) fields.iban = raw.iban.trim();
    if (raw.swiftBic?.trim()) fields.swiftBic = raw.swiftBic.trim();
    if (raw.phoneNumber?.trim()) fields.phoneNumber = raw.phoneNumber.trim();
    const bankSecret = raw.pinOrPassword?.trim() || raw.password?.trim();
    if (bankSecret) fields.pinOrPassword = bankSecret;

    pushConflict('accountNumber', getRawConflictValues('accountNumber'));
    pushConflict('routingNumber', getRawConflictValues('routingNumber'));
    pushConflict('phoneNumber', getRawConflictValues('phoneNumber'));
    const pinConflicts = collectDistinctValues([
      raw.pinOrPassword,
      getRawConflictValues('pinOrPassword'),
      raw.password,
      getRawConflictValues('password'),
    ]);
    if (pinConflicts.length >= 2) {
      pushConflict('pinOrPassword', pinConflicts);
    }
  } else if (categoryId === 'code') {
    if (raw.codeLanguage?.trim()) fields.codeLanguage = raw.codeLanguage.trim();
    const codeSecret = raw.secretValue?.trim() || raw.password?.trim();
    if (codeSecret) fields.secretValue = codeSecret;
    const secretConflicts = collectDistinctValues([
      raw.secretValue,
      getRawConflictValues('secretValue'),
      raw.password,
      getRawConflictValues('password'),
    ]);
    if (secretConflicts.length >= 2) {
      pushConflict('secretValue', secretConflicts);
    }
  } else if (categoryId === 'diary') {
    if (raw.entryDate?.trim()) fields.entryDate = raw.entryDate.trim();
    if (raw.mood?.trim()) fields.mood = raw.mood.trim();
  }
  // Note & Custom categories intentionally keep fields empty (Title + Notes/Content only).

  // Enforce single source of truth for allowed fields and conflict fields
  const cleanCategoryFields = buildCleanFieldsForCategory(categoryId, fields);
  const allowedConflictKeys = new Set<AiConflictField>(getConflictFieldKeysForCategory(categoryId));
  const fieldConflicts = candidateConflicts.filter(
    (c) => allowedConflictKeys.has(c.field) && c.values.length >= 2
  );

  const content = (raw.content ?? '').trim();

  // Derive Name / Title strictly from present data (never invent fake credentials)
  let title = (raw.title ?? '').trim();
  if (categoryId === 'bank') {
    if (!title && cleanCategoryFields.bankName) {
      title = cleanCategoryFields.bankName;
    }
  } else if (categoryId === 'social') {
    const rawName = (raw.name ?? '').trim();
    if (rawName) {
      title = rawName;
    } else if (
      title &&
      cleanCategoryFields.platform &&
      title.toLowerCase() === cleanCategoryFields.platform.toLowerCase()
    ) {
      // Avoid duplicating bare platform name ("Facebook") into Name when Platform already holds it
      title = '';
    }
  } else if (categoryId === 'email') {
    const rawName = (raw.name ?? '').trim();
    if (!title && rawName) {
      title = rawName;
    }
  } else if (!title && raw.name?.trim()) {
    title = raw.name.trim();
  }

  let titleMissing = false;
  if (!title && categoryId !== 'social' && categoryId !== 'email') {
    titleMissing = true;
    const host = normalizeHost(safeWebsite);
    title =
      cleanCategoryFields.bankName ||
      host ||
      (content ? content.split(/\r?\n/)[0].slice(0, 48).trim() : '');
  }

  const hasAnyData =
    Boolean(title) ||
    Boolean(content) ||
    Object.values(cleanCategoryFields).some((v) => typeof v === 'string' && v.trim().length > 0);
  if (!hasAnyData) {
    return null;
  }

  // Duplicate detection against existing vault + earlier candidates in same batch
  const duplicateReasons: AiDuplicateReason[] = [];
  const effectiveTitle = deriveTitleForCategory(categoryId, title, cleanCategoryFields);
  const candTitleNorm = normalizeText(effectiveTitle);
  const candIdentity = getCandidateIdentity(cleanCategoryFields);
  const candHost = normalizeHost(safeWebsite);
  const candSecret = (getPrimarySecretFromFields(categoryId, cleanCategoryFields) ?? '').trim();

  for (const existing of existingEntries) {
    const existingTitleNorm = normalizeText(existing.title);
    const existingIdentity = getCandidateIdentity(existing.fields);
    const existingHost = normalizeHost(existing.fields.website);
    const existingSecret = (getEntrySecretPassword(existing) ?? '').trim();

    if (
      candTitleNorm &&
      existingTitleNorm === candTitleNorm &&
      candIdentity &&
      existingIdentity === candIdentity &&
      !duplicateReasons.includes('title_identity')
    ) {
      duplicateReasons.push('title_identity');
    }
    if (
      candHost &&
      existingHost === candHost &&
      candIdentity &&
      existingIdentity === candIdentity &&
      !duplicateReasons.includes('website_identity')
    ) {
      duplicateReasons.push('website_identity');
    }
    if (
      candSecret.length >= 4 &&
      existingSecret === candSecret &&
      (candTitleNorm === existingTitleNorm || (candIdentity && candIdentity === existingIdentity)) &&
      !duplicateReasons.includes('same_secret')
    ) {
      duplicateReasons.push('same_secret');
    }
  }

  const batchSig = `${candTitleNorm}|${candIdentity}|${candHost}|${candSecret}`;
  if (batchSig !== '|||' && seenSignatures.has(batchSig) && !duplicateReasons.includes('title_identity')) {
    duplicateReasons.push('title_identity');
  }
  seenSignatures.add(batchSig);

  const uncertaintyReasons: AiUncertaintyReason[] = [];
  if (titleMissing) {
    uncertaintyReasons.push('missing_title');
  }
  if (!candIdentity && !candSecret && categoryId !== 'note' && categoryId !== 'diary') {
    uncertaintyReasons.push('missing_secret_and_identity');
  }
  if (!confident) {
    uncertaintyReasons.push('low_confidence_category');
  }
  if (raw.unstructured) {
    uncertaintyReasons.push('inferred_from_unstructured_line');
  }
  if (fieldConflicts.length > 0 && !uncertaintyReasons.includes('conflicting_values')) {
    uncertaintyReasons.push('conflicting_values');
  }
  for (const reason of extraReasons) {
    if (!uncertaintyReasons.includes(reason)) {
      uncertaintyReasons.push(reason);
    }
  }

  for (const extra of raw.extraUncertaintyReasons ?? []) {
    if (
      (extra === 'conflicting_values' ||
        extra === 'unlabelled_routing_guess' ||
        extra === 'unlabelled_ambiguous_number') &&
      !uncertaintyReasons.includes(extra)
    ) {
      uncertaintyReasons.push(extra);
    }
  }

  // Keep fieldConfidence entries relevant to active fields only
  const visibleConfidence: Partial<Record<string, AiFieldConfidence>> = {};
  for (const [k, v] of Object.entries(fieldConfidence)) {
    if (
      v &&
      (k === 'title' ||
        k === 'category' ||
        k in cleanCategoryFields ||
        allowedConflictKeys.has(k as AiConflictField))
    ) {
      visibleConfidence[k] = v;
    }
  }

  const hasLowConfidenceField = Object.values(visibleConfidence).some((level) => level === 'low');

  return {
    id: generateCandidateId(sourceIndex),
    included: true,
    categoryId,
    customCategoryId,
    title,
    fields: cleanCategoryFields,
    content,
    isDuplicate: duplicateReasons.length > 0,
    duplicateReasons,
    isUncertain: uncertaintyReasons.length > 0 || hasLowConfidenceField,
    uncertaintyReasons,
    fieldConfidence: Object.keys(visibleConfidence).length > 0 ? visibleConfidence : undefined,
    fieldConflicts,
    hasConflicts: fieldConflicts.length > 0,
    sourceIndex,
  };
}

function readStringKey(obj: Record<string, unknown>, keys: readonly string[]): string | undefined {
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    lowerMap.set(k.trim().normalize('NFC').toLowerCase(), v);
  }
  for (const key of keys) {
    const val = lowerMap.get(key.normalize('NFC').toLowerCase());
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      return String(val);
    }
  }
  return undefined;
}

function extractRawFromObject(obj: Record<string, unknown>): RawExtractedItem {
  const nestedFields =
    obj.fields && typeof obj.fields === 'object' && !Array.isArray(obj.fields)
      ? (obj.fields as Record<string, unknown>)
      : {};
  const merged: Record<string, unknown> = { ...nestedFields, ...obj };

  return {
    explicitCategory: readStringKey(merged, ['category', 'categoryId', 'type', 'folder', 'ক্যাটাগরি']),
    title: readStringKey(merged, ['title', 'label', 'service', 'site', 'accountName', 'শিরোনাম']),
    name: readStringKey(merged, ['name', 'fullName', 'personName', 'নাম']),
    platform: readStringKey(merged, ['platform', 'app', 'social', 'প্ল্যাটফর্ম']),
    provider: readStringKey(merged, ['provider', 'mailProvider', 'প্রোভাইডার']),
    username: readStringKey(merged, [
      'username',
      'user',
      'usrname',
      'user name',
      'login',
      'handle',
      'userName',
      'ইউজারনেম',
    ]),
    email: readStringKey(merged, [
      'email',
      'emial',
      'mail',
      'emailAddress',
      'email address',
      'e-mail',
      'ইমেইল',
      'ই-মেইল',
    ]),
    registrationContact: readStringKey(merged, [
      'registrationContact',
      'phoneOrEmail',
      'phone or email',
      'contact',
      'ফোন বা ইমেইল',
    ]),
    password: readStringKey(merged, [
      'password',
      'passwrod',
      'pasword',
      'pass',
      'pwd',
      'passphrase',
      'পাসওয়ার্ড',
      'পাসওয়ার্ড',
      'পাস',
    ]),
    website: readStringKey(merged, [
      'website',
      'url',
      'uri',
      'link',
      'domain',
      'origin',
      'ওয়েবসাইট',
      'ওয়েবসাইট',
    ]),
    phoneNumber: readStringKey(merged, [
      'phone',
      'phoneNumber',
      'phone number',
      'mobile',
      'tel',
      'ফোন',
      'মোবাইল',
    ]),
    recoveryInfo: readStringKey(merged, ['recovery', 'recoveryInfo', 'backupEmail', 'রিকভারি']),
    bankName: readStringKey(merged, ['bank', 'bankName', 'bank name', 'institution', 'ব্যাংক']),
    accountHolder: readStringKey(merged, [
      'accountHolder',
      'account holder',
      'holder',
      'owner',
      'অ্যাকাউন্ট হোল্ডার',
    ]),
    accountNumber: readStringKey(merged, [
      'accountNumber',
      'account number',
      'account no',
      'account',
      'acct',
      'অ্যাকাউন্ট নম্বর',
      'অ্যাকাউন্ট',
    ]),
    cardNumber: readStringKey(merged, ['cardNumber', 'card number', 'card', 'কার্ড নম্বর', 'কার্ড']),
    routingNumber: readStringKey(merged, [
      'routingNumber',
      'routing number',
      'routing no',
      'routing',
      'aba',
      'রাউটিং নম্বর',
      'রাউটিং',
    ]),
    routingOrBranch: readStringKey(merged, [
      'branch',
      'branchName',
      'branch name',
      'routingOrBranch',
      'ব্রাঞ্চ',
      'শাখা',
    ]),
    iban: readStringKey(merged, ['iban', 'আইবিএএন']),
    swiftBic: readStringKey(merged, ['swift', 'bic', 'swiftBic', 'swift/bic', 'swift code', 'সুইফট']),
    pinOrPassword: readStringKey(merged, ['pin', 'pinOrPassword', 'passcode', 'পিন']),
    codeLanguage: readStringKey(merged, ['codeLanguage', 'language', 'lang']),
    secretValue: readStringKey(merged, [
      'secret',
      'secretValue',
      'token',
      'apiKey',
      'api_key',
      'key',
    ]),
    entryDate: readStringKey(merged, ['entryDate', 'date', 'তারিখ']),
    mood: readStringKey(merged, ['mood', 'অনুভূতি']),
    content: readStringKey(merged, [
      'notes',
      'note',
      'content',
      'memo',
      'description',
      'comments',
      'body',
      'নোট',
    ]),
  };
}

function tryParseJson(cleaned: string): RawExtractedItem[] | null {
  const trimmed = cleaned.trim();
  if (!(trimmed.startsWith('[') || trimmed.startsWith('{'))) {
    return null;
  }
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    let items: unknown[] = [];
    if (Array.isArray(parsed)) {
      items = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const record = parsed as Record<string, unknown>;
      const listKey = [
        'entries',
        'notes',
        'items',
        'logins',
        'passwords',
        'accounts',
        'records',
      ].find((k) => Array.isArray(record[k]));
      if (listKey) {
        items = record[listKey] as unknown[];
      } else {
        items = [record];
      }
    }
    return items
      .filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object' && !Array.isArray(item))
      )
      .map(extractRawFromObject);
  } catch {
    return null;
  }
}

const CSV_HEADER_HINTS = [
  'title',
  'name',
  'url',
  'website',
  'username',
  'usrname',
  'email',
  'emial',
  'password',
  'passwrod',
  'pasword',
  'notes',
  'note',
  'category',
  'bank',
  'account',
  'routing',
  'branch',
  'iban',
  'swift',
  'phone',
  'login',
  'site',
];

function looksLikeCsv(text: string, forceCsv: boolean): boolean {
  const nonEmptyLines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const firstLine = nonEmptyLines[0] ?? '';
  if (!firstLine) return false;
  if (forceCsv) {
    return firstLine.includes(',') || firstLine.includes('\t') || firstLine.includes(';');
  }
  // Never confuse a single messy comma-separated sentence like
  // "facebook dummy.fb.user, Email - dummy@example.com, Password: ..." with a CSV table!
  if (nonEmptyLines.length < 2) return false;
  const hasDelim = firstLine.includes(',') || firstLine.includes('\t') || firstLine.includes(';');
  if (!hasDelim) return false;
  // If the first line already contains key:value or key - value pairs, it's messy text, not CSV headers
  const firstLineParts = firstLine.split(/[,;\t]/).map((p) => p.trim());
  if (firstLineParts.some((p) => /[:=\u2013\u2014]|\s-\s/.test(p))) {
    return false;
  }
  const lower = firstLine.toLowerCase();
  const hits = CSV_HEADER_HINTS.filter((h) => lower.includes(h)).length;
  return hits >= 2;
}

function tryParseCsv(text: string): RawExtractedItem[] | null {
  const parsed = parseCsvText(text);
  if (!parsed.ok) return null;
  const { headers, rows } = parsed.table;
  const results: RawExtractedItem[] = [];
  for (const row of rows) {
    const obj: Record<string, unknown> = {};
    for (let i = 0; i < headers.length; i += 1) {
      const h = headers[i];
      const v = row[i] ?? '';
      if (h && v.trim()) {
        obj[h] = v.trim();
      }
    }
    if (Object.keys(obj).length > 0) {
      results.push(extractRawFromObject(obj));
    }
  }
  return results;
}

const KEY_VALUE_REGEX = /^([^:=\n]{1,40}?)\s*[:=]\s*(.+)$/;
const KEY_VALUE_DASH_REGEX = /^([^:=\-\u2013\u2014\n]{1,40}?)\s*[:=\-\u2013\u2014]\s*(.+)$/;
const BANK_SEGMENT_HINT_REGEX = /(?:^|\s)(?:bank|ব্যাংক)(?:\s|$|[.,])/i;

function hasAnyCoreSignal(raw: RawExtractedItem): boolean {
  return Boolean(
    raw.email ||
      raw.registrationContact ||
      raw.username ||
      raw.password ||
      raw.pinOrPassword ||
      raw.accountNumber ||
      raw.routingNumber ||
      raw.secretValue
  );
}

function hasAnyContent(raw: RawExtractedItem): boolean {
  return Boolean(
    raw.title ||
      raw.name ||
      raw.platform ||
      raw.bankName ||
      raw.email ||
      raw.registrationContact ||
      raw.username ||
      raw.password ||
      raw.accountNumber ||
      raw.routingNumber ||
      raw.routingOrBranch ||
      raw.iban ||
      raw.swiftBic ||
      raw.cardNumber ||
      raw.pinOrPassword ||
      raw.phoneNumber ||
      raw.website ||
      raw.secretValue ||
      raw.content
  );
}

function isBankishItem(raw: RawExtractedItem): boolean {
  return Boolean(
    raw.explicitCategory?.toLowerCase() === 'bank' ||
      raw.bankName ||
      raw.accountNumber ||
      raw.routingNumber ||
      raw.routingOrBranch ||
      raw.iban ||
      raw.swiftBic ||
      raw.cardNumber ||
      raw.pinOrPassword ||
      (raw.title && BANK_SEGMENT_HINT_REGEX.test(raw.title))
  );
}

function parseFreeformText(cleaned: string): RawExtractedItem[] {
  const topBlocks = cleaned
    .split(/\r?\n\s*(?:[-=]{3,}\s*\r?\n|\r?\n)+/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);

  const items: RawExtractedItem[] = [];

  for (const block of topBlocks) {
    const rawLines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (rawLines.length === 0) continue;

    // Compact pipe-separated table rows: e.g. "Facebook | user@mail.com | pass123"
    const allPipeLines =
      rawLines.length >= 1 &&
      rawLines.every((line) => line.includes('|') && line.split('|').length >= 2);
    if (allPipeLines) {
      for (const line of rawLines) {
        const parts = line
          .split('|')
          .map((p) => p.trim())
          .filter(Boolean);
        const raw: RawExtractedItem = { unstructured: true };
        for (const part of parts) {
          const smart = parseSmartLabelledLine(part);
          if (smart) {
            if (smart.value) applySmartFieldValue(raw, smart.field, smart.value, 'high');
            continue;
          }
          const fb = extractFacebookSignal(part);
          if (fb.matched) {
            raw.platform = raw.platform || 'Facebook';
            if (fb.website && !raw.website) raw.website = fb.website;
            if (fb.username) setFieldWithConflict(raw, 'username', fb.username, 'high');
            if (fb.email) setFieldWithConflict(raw, 'email', fb.email, 'high');
            continue;
          }
          if (!raw.website && SMART_URL_SHAPE_REGEX.test(part)) {
            raw.website = part;
          } else if (!raw.email && SMART_EMAIL_SHAPE_REGEX.test(part)) {
            raw.email = part;
          } else if (!raw.title) {
            raw.title = part;
          } else if (!raw.username && !raw.email) {
            raw.username = part;
          } else if (!raw.password) {
            raw.password = part;
          } else {
            raw.content = raw.content ? `${raw.content}\n${part}` : part;
          }
        }
        items.push(raw);
      }
      continue;
    }

    // Smart multi-line / messy-line parser with automatic new-entry splitting
    // when a second clear entry heading (Title/Platform/Bank/Facebook/heading-before-label) starts.
    let raw: RawExtractedItem = {};
    let matchedFieldCount = 0;
    let leftoverLines: string[] = [];
    let isFirstLineInEntry = true;

    const flushCurrentEntry = () => {
      if (leftoverLines.length > 0) {
        const joined = leftoverLines.join('\n');
        raw.content = raw.content ? `${raw.content}\n${joined}` : joined;
      }
      if (matchedFieldCount === 0) {
        raw.unstructured = true;
      }
      if (hasAnyContent(raw)) {
        items.push(raw);
      }
      raw = {};
      matchedFieldCount = 0;
      leftoverLines = [];
      isFirstLineInEntry = true;
    };

    for (let idx = 0; idx < rawLines.length; idx += 1) {
      const line = rawLines[idx];
      const cleanedLine = stripLeadingListPrefix(line);
      if (!cleanedLine) continue;

      // Check for a clear new-entry boundary inside a continuous non-blank-line block
      if (hasAnyCoreSignal(raw)) {
        const smartPeek = parseSmartLabelledLine(cleanedLine);
        const fbPeek = extractFacebookSignal(cleanedLine);
        const startsNewExplicitHeader =
          (smartPeek &&
            (smartPeek.field === 'title' ||
              smartPeek.field === 'platform' ||
              smartPeek.field === 'bankName' ||
              smartPeek.field === 'facebook')) ||
          (fbPeek.matched && (Boolean(raw.platform) || Boolean(raw.bankName) || Boolean(raw.title))) ||
          (!smartPeek &&
            !parseDanglingLabelLine(cleanedLine) &&
            !SMART_EMAIL_SHAPE_REGEX.test(cleanedLine) &&
            !SMART_URL_SHAPE_REGEX.test(cleanedLine) &&
            idx + 1 < rawLines.length &&
            (Boolean(parseSmartLabelledLine(rawLines[idx + 1])) ||
              Boolean(parseDanglingLabelLine(rawLines[idx + 1])) ||
              SMART_EMAIL_SHAPE_REGEX.test(rawLines[idx + 1])) &&
            (BANK_SEGMENT_HINT_REGEX.test(cleanedLine) ||
              (cleanedLine.length <= 48 &&
                !isClearPhoneShape(cleanedLine) &&
                !/^\d[\d\s-]+$/.test(cleanedLine) &&
                Boolean(raw.password || raw.accountNumber))));

        if (startsNewExplicitHeader) {
          flushCurrentEntry();
        }
      }

      // Check for dangling label-only line whose value sits on the very next line (e.g. "Passwrod:\ndummyPass999")
      const danglingField = parseDanglingLabelLine(cleanedLine);
      if (danglingField && idx + 1 < rawLines.length) {
        const nextLineRaw = rawLines[idx + 1];
        const nextCleaned = stripLeadingListPrefix(nextLineRaw);
        const nextIsLabel =
          Boolean(parseSmartLabelledLine(nextCleaned)) ||
          Boolean(parseDanglingLabelLine(nextCleaned));
        // Don't treat a bare "Facebook" / "ফেসবুক" heading as a dangling label when next line is a label or email
        const isBareFacebookHeading =
          danglingField === 'facebook' &&
          !/[:=\-\u2013\u2014]\s*$/.test(cleanedLine);

        if (!isBareFacebookHeading && nextCleaned && !nextIsLabel) {
          applySmartFieldValue(raw, danglingField, nextLineRaw.trim(), 'high');
          matchedFieldCount += 1;
          idx += 1;
          isFirstLineInEntry = false;
          continue;
        }
      }

      // Split messy inline segments (e.g. "facebook dummy.fb.user, Email - ..., Password: ..., note")
      const segments = splitMessyInlineSegments(line);
      const lineHasMultipleSegments = segments.length > 1;

      for (let segIdx = 0; segIdx < segments.length; segIdx += 1) {
        const seg = segments[segIdx];
        const cleanedSeg = stripLeadingListPrefix(seg);
        if (!cleanedSeg) continue;

        // 1) Explicit smart labelled line (Password/Email/Username/Bank/Account/Routing/Branch/IBAN/SWIFT/Phone/Website/etc.)
        const smartLabel = parseSmartLabelledLine(cleanedSeg);
        if (smartLabel) {
          if (smartLabel.field === 'notes') {
            if (smartLabel.value) leftoverLines.push(smartLabel.value);
          } else if (smartLabel.value) {
            applySmartFieldValue(raw, smartLabel.field, smartLabel.value, 'high');
          }
          matchedFieldCount += 1;
          continue;
        }

        // 2) Facebook signal (bare heading "ফেসবুক", inline "facebook dummy.fb.user", or facebook.com URL)
        const fbSig = extractFacebookSignal(cleanedSeg);
        if (fbSig.matched) {
          raw.platform = raw.platform || 'Facebook';
          if (fbSig.website && !raw.website) raw.website = fbSig.website;
          if (fbSig.username) setFieldWithConflict(raw, 'username', fbSig.username, 'high');
          if (fbSig.email) setFieldWithConflict(raw, 'email', fbSig.email, 'high');
          if (fbSig.phoneNumber) setFieldWithConflict(raw, 'phoneNumber', fbSig.phoneNumber, 'high');
          matchedFieldCount += 1;
          continue;
        }

        // 3) Compact `email@domain.com:password` or `ENV_KEY=secret`
        const kv = KEY_VALUE_REGEX.exec(cleanedSeg);
        if (kv) {
          const keyPart = kv[1].trim();
          const valPart = kv[2].trim();
          if (SMART_EMAIL_SHAPE_REGEX.test(keyPart) && !valPart.includes(' ')) {
            setFieldWithConflict(raw, 'email', keyPart, 'high');
            setFieldWithConflict(raw, 'password', valPart, 'high');
            matchedFieldCount += 1;
            continue;
          }
          if (/^[A-Z][A-Z0-9_]{2,}$/.test(keyPart)) {
            raw.title = raw.title || keyPart;
            raw.secretValue = valPart;
            matchedFieldCount += 1;
            continue;
          }
        }

        // 4) Standalone email shape anywhere
        const emailMatch = SMART_EMAIL_SHAPE_REGEX.exec(cleanedSeg);
        if (emailMatch && emailMatch[0] === cleanedSeg) {
          setFieldWithConflict(raw, 'email', emailMatch[0], 'high');
          matchedFieldCount += 1;
          continue;
        }

        // 5) Standalone URL shape anywhere
        const urlMatch = SMART_URL_SHAPE_REGEX.exec(cleanedSeg);
        if (urlMatch && urlMatch[0] === cleanedSeg) {
          const safeUrl = sanitizeAiImportUrl(urlMatch[0]);
          if (safeUrl) {
            const fbUrl = extractFacebookSignal(safeUrl);
            if (fbUrl.matched) {
              raw.platform = raw.platform || 'Facebook';
              raw.website = raw.website || fbUrl.website;
              if (fbUrl.username) setFieldWithConflict(raw, 'username', fbUrl.username, 'high');
            } else if (!raw.website) {
              raw.website = safeUrl;
            }
            matchedFieldCount += 1;
            continue;
          }
        }

        // 6) Standalone clear phone shape
        if (isClearPhoneShape(cleanedSeg) && !raw.phoneNumber) {
          setFieldWithConflict(raw, 'phoneNumber', cleanedSeg, 'medium');
          matchedFieldCount += 1;
          continue;
        }

        // 7) Bank name hint on a bare segment (e.g. "Dummy Bank" or "ডামি ব্যাংক")
        if (
          !raw.bankName &&
          cleanedSeg.length <= 64 &&
          BANK_SEGMENT_HINT_REGEX.test(cleanedSeg)
        ) {
          raw.bankName = cleanedSeg.replace(/^#+\s*/, '').trim();
          if (!raw.title) raw.title = raw.bankName;
          matchedFieldCount += 1;
          continue;
        }

        // 8) Unlabelled 9-digit routing-shaped number ONLY in bank context -> suggest with low confidence
        if (/^\d{9}$/.test(cleanedSeg) && isBankishItem(raw) && !raw.routingNumber) {
          raw.routingNumber = cleanedSeg;
          if (!raw.fieldConfidence) raw.fieldConfidence = {};
          raw.fieldConfidence.routingNumber = 'low';
          if (!raw.extraUncertaintyReasons) raw.extraUncertaintyReasons = [];
          if (!raw.extraUncertaintyReasons.includes('unlabelled_routing_guess')) {
            raw.extraUncertaintyReasons.push('unlabelled_routing_guess');
          }
          matchedFieldCount += 1;
          continue;
        }

        // 9) Unlabelled long digit string -> do NOT silently guess account/routing/card/phone; leave in Notes & flag
        const digitsOnly = cleanedSeg.replace(/[\s-]/g, '');
        if (/^\d{8,24}$/.test(digitsOnly) && /^[\d\s-]+$/.test(cleanedSeg)) {
          if (!raw.extraUncertaintyReasons) raw.extraUncertaintyReasons = [];
          if (!raw.extraUncertaintyReasons.includes('unlabelled_ambiguous_number')) {
            raw.extraUncertaintyReasons.push('unlabelled_ambiguous_number');
          }
          leftoverLines.push(seg);
          continue;
        }

        // 10) Bare first line (not a value of another field) -> likely Title
        if (
          isFirstLineInEntry &&
          segIdx === 0 &&
          (rawLines.length > 1 || lineHasMultipleSegments) &&
          cleanedSeg.length <= 72 &&
          !raw.title &&
          !SMART_URL_SHAPE_REGEX.test(cleanedSeg) &&
          !SMART_EMAIL_SHAPE_REGEX.test(cleanedSeg)
        ) {
          raw.title = cleanedSeg.replace(/^#+\s*/, '').trim();
          continue;
        }

        // 11) Dash-separated fallback for any generic key-value not already handled
        const dashKv = KEY_VALUE_DASH_REGEX.exec(cleanedSeg);
        if (dashKv) {
          const parsedFallback = parseSmartLabelledLine(`${dashKv[1]}: ${dashKv[2]}`);
          if (parsedFallback && parsedFallback.value) {
            applySmartFieldValue(raw, parsedFallback.field, parsedFallback.value, 'high');
            matchedFieldCount += 1;
            continue;
          }
        }

        // 12) Check for embedded email or URL inside a messy prose segment
        let remaining = seg;
        let extractedInline = false;
        const inlineEmail = SMART_EMAIL_SHAPE_REGEX.exec(remaining);
        if (inlineEmail && !raw.email) {
          setFieldWithConflict(raw, 'email', inlineEmail[0], 'high');
          remaining = remaining.replace(inlineEmail[0], ' ').replace(/\s+/g, ' ').trim();
          matchedFieldCount += 1;
          extractedInline = true;
        }
        const inlineUrl = SMART_URL_SHAPE_REGEX.exec(remaining);
        if (inlineUrl && !raw.website) {
          const safe = sanitizeAiImportUrl(inlineUrl[0]);
          if (safe) {
            raw.website = safe;
            remaining = remaining.replace(inlineUrl[0], ' ').replace(/\s+/g, ' ').trim();
            matchedFieldCount += 1;
            extractedInline = true;
          }
        }

        if (remaining && !/^[,;:\-\u2013\u2014|/\s]+$/.test(remaining)) {
          leftoverLines.push(extractedInline ? remaining : seg);
        }
      }

      isFirstLineInEntry = false;
    }

    flushCurrentEntry();
  }

  return items;
}

/**
 * Deterministic, purely client-side smart extractor for pasted text and
 * supported text/CSV/JSON files. Never sends data over the network, never logs
 * secrets, and never invents missing credentials.
 */
export function extractAiImportCandidates(
  input: {
    kind: 'paste' | 'file';
    text: string;
    fileName?: string;
  },
  existingEntries: VaultEntry[],
  customCategories: CustomCategory[] = []
): AiImportParseOutcome {
  const cleaned = (input.text ?? '').replace(/^\uFEFF/, '');
  if (!cleaned.trim()) {
    return { ok: false, code: 'empty_input' };
  }
  if (cleaned.length > MAX_AI_IMPORT_TEXT_CHARS) {
    return { ok: false, code: 'input_too_large' };
  }

  const ext = input.fileName ? getLowerExtension(input.fileName) : '';
  let detectedFormat: 'json' | 'csv' | 'text' = 'text';
  let rawItems: RawExtractedItem[] | null = null;

  if (ext === '.json' || cleaned.trim().startsWith('[') || cleaned.trim().startsWith('{')) {
    const jsonItems = tryParseJson(cleaned);
    if (jsonItems !== null) {
      rawItems = jsonItems;
      detectedFormat = 'json';
    } else if (ext === '.json') {
      return { ok: false, code: 'invalid_json' };
    }
  }

  if (rawItems === null && looksLikeCsv(cleaned, ext === '.csv')) {
    const csvItems = tryParseCsv(cleaned);
    if (csvItems !== null && csvItems.length > 0) {
      rawItems = csvItems;
      detectedFormat = 'csv';
    }
  }

  if (rawItems === null) {
    rawItems = parseFreeformText(cleaned);
    detectedFormat = 'text';
  }

  return buildCandidatesFromAiRawItems(
    rawItems,
    existingEntries,
    customCategories,
    input.kind,
    'local_fallback',
    detectedFormat
  );
}

/**
 * Converts sanitized raw items (from local parser, server-side Gemini photo vision,
 * or Gemini smart text refinement) into editable, duplicate-checked, conflict-aware,
 * uncertainty-flagged confirmation preview candidates.
 */
export function buildCandidatesFromAiRawItems(
  rawItems: RawAiImportItem[],
  existingEntries: VaultEntry[],
  customCategories: CustomCategory[] = [],
  sourceKind: 'paste' | 'file' | 'photo' = 'photo',
  engine: 'local_fallback' | 'gemini_vision' | 'gemini_smart' = 'gemini_vision',
  detectedFormat: 'json' | 'csv' | 'text' | 'photo' = 'photo',
  alreadyTruncated = false
): AiImportParseOutcome {
  const seenSignatures = new Set<string>();
  const truncated = alreadyTruncated || rawItems.length > MAX_AI_IMPORT_CANDIDATES;
  const bounded = rawItems.slice(0, MAX_AI_IMPORT_CANDIDATES);

  const candidates: AiImportCandidate[] = [];
  for (let i = 0; i < bounded.length; i += 1) {
    const candidate = buildCandidateFromRaw(
      bounded[i],
      i,
      existingEntries,
      customCategories,
      seenSignatures
    );
    if (candidate) {
      candidates.push(candidate);
    }
  }

  if (candidates.length === 0) {
    return { ok: false, code: 'no_entries_found' };
  }

  const duplicateCount = candidates.filter((c) => c.isDuplicate).length;
  const uncertainCount = candidates.filter((c) => c.isUncertain).length;

  return {
    ok: true,
    sourceKind,
    engine,
    detectedFormat,
    candidates,
    duplicateCount,
    uncertainCount,
    truncated,
  };
}

/**
 * Switches a review candidate's category using the shared single-source-of-truth
 * `adaptDraftForCategorySwitch`, preserving compatible values and conflicts while
 * exposing only the new category's configured conflict keys.
 */
export function adaptCandidateForCategorySwitch(
  cand: AiImportCandidate,
  nextCategoryId: VaultCategoryId,
  nextCustomCategoryId?: string
): AiImportCandidate {
  const adapted = adaptDraftForCategorySwitch(
    cand.categoryId,
    nextCategoryId,
    {
      title: cand.title,
      content: cand.content,
      fields: cand.fields,
      fieldConflicts: cand.fieldConflicts,
      fieldConfidence: cand.fieldConfidence,
    },
    { pruneToAllowedFields: true }
  );
  const allowedConflictKeys = new Set<AiConflictField>(
    getConflictFieldKeysForCategory(nextCategoryId)
  );
  const visibleConflicts = adapted.fieldConflicts.filter(
    (c) => allowedConflictKeys.has(c.field) && c.values.length >= 2
  );
  return {
    ...cand,
    categoryId: nextCategoryId,
    customCategoryId: nextCustomCategoryId,
    title: adapted.title,
    content: adapted.content,
    fields: adapted.fields,
    fieldConflicts: visibleConflicts,
    fieldConfidence: adapted.fieldConfidence,
    hasConflicts: visibleConflicts.length > 0,
  };
}

/**
 * Builds encrypted-vault-ready `VaultEntry[]` ONLY from candidates explicitly
 * kept (`included === true`) by the user during confirmation preview.
 * Uses `buildCleanFieldsForCategory` so save payloads omit inapplicable & empty fields.
 */
export function buildVaultEntriesFromAiCandidates(
  candidates: AiImportCandidate[],
  now = Date.now()
): VaultEntry[] {
  const entries: VaultEntry[] = [];
  for (const cand of candidates) {
    if (!cand.included) continue;

    const resolvedCatId: VaultCategoryId = isValidCategoryId(cand.categoryId)
      ? cand.categoryId
      : 'note';
    const cleanFields = buildCleanFieldsForCategory(resolvedCatId, cand.fields);
    const secret = getPrimarySecretFromFields(resolvedCatId, cleanFields);
    const title = deriveTitleForCategory(
      resolvedCatId,
      cand.title,
      cleanFields,
      'Imported Entry'
    );

    const entry: VaultEntry = {
      id: generateVaultEntryId(),
      title,
      content: cand.content.trim(),
      createdAt: now,
      updatedAt: now,
      ...(secret ? { passwordUpdatedAt: now } : {}),
      isFavorite: false,
      categoryId: resolvedCatId,
      ...(cand.customCategoryId ? { customCategoryId: cand.customCategoryId } : {}),
      revision: 1,
      fields: cleanFields,
    };

    entries.push(entry);
  }
  return entries;
}
