import { isValidCategoryId } from '../data/categories';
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
  MAX_AI_IMPORT_CANDIDATES,
  MAX_AI_IMPORT_FILE_BYTES,
  MAX_AI_IMPORT_IMAGE_BYTES,
  MAX_AI_IMPORT_TEXT_CHARS,
  sanitizeAiImportUrl,
  type RawAiImportItem,
} from './aiImportShared';

export {
  ALLOWED_AI_IMAGE_EXTENSIONS,
  ALLOWED_AI_IMAGE_MIMES,
  ALLOWED_AI_TEXT_EXTENSIONS,
  MAX_AI_IMPORT_CANDIDATES,
  MAX_AI_IMPORT_FILE_BYTES,
  MAX_AI_IMPORT_IMAGE_BYTES,
  MAX_AI_IMPORT_TEXT_CHARS,
  sanitizeAiImportUrl,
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
  | 'inferred_from_unstructured_line';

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
  sourceIndex: number;
}

export interface AiImportExtractionResult {
  ok: true;
  sourceKind: 'paste' | 'file' | 'photo';
  engine: 'local_fallback' | 'gemini_vision';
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
 * Returns client-known AI Import capability defaults.
 * Photo extraction uses server-side POST /api/ai-import/photo (server credentials stay server-only).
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
  { name: 'Facebook', keywords: ['facebook', 'fb.com', 'ফেসবুক'] },
  { name: 'Instagram', keywords: ['instagram', 'insta', 'ইনস্টাগ্রাম'] },
  { name: 'X (Twitter)', keywords: ['twitter', 'x.com', 'টুইটার'] },
  { name: 'LinkedIn', keywords: ['linkedin', 'লিংকডইন'] },
  { name: 'YouTube', keywords: ['youtube', 'youtu.be', 'ইউটিউব'] },
  { name: 'TikTok', keywords: ['tiktok', 'টিকটক'] },
  { name: 'WhatsApp', keywords: ['whatsapp', 'হোয়াটসঅ্যাপ'] },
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
  const lower = haystack.toLowerCase();
  for (const item of SOCIAL_PLATFORM_MATCHERS) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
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
    if (/(diary|journal|ডায়েরি)/i.test(explicit)) return { categoryId: 'diary', confident: true };
    if (/(note|নোট)/i.test(explicit)) return { categoryId: 'note', confident: true };
  }

  const safeWebsite = sanitizeAiImportUrl(raw.website);
  const combined = `${raw.title ?? ''} ${raw.platform ?? ''} ${raw.provider ?? ''} ${safeWebsite ?? ''} ${raw.bankName ?? ''} ${raw.content ?? ''}`;
  const lower = combined.toLowerCase();

  // Bank signals
  if (
    raw.bankName ||
    raw.accountNumber ||
    raw.cardNumber ||
    raw.routingOrBranch ||
    raw.pinOrPassword ||
    /\b(bank|visa|mastercard|debit|credit card|iban|swift|routing|atm|bkash|nagad|rocket|ব্যাংক|একাউন্ট|অ্যাকাউন্ট|কার্ড)\b/i.test(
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

  // Social Media signals
  const socialMatch = detectSocialPlatform(combined);
  if (socialMatch || raw.platform) {
    return { categoryId: 'social', confident: true };
  }

  // Email signals
  const emailProvider = detectEmailProvider(`${raw.title ?? ''} ${raw.provider ?? ''} ${raw.email ?? ''} ${safeWebsite ?? ''}`);
  if (
    raw.provider ||
    (emailProvider && !safeWebsite) ||
    (/\b(email|inbox|webmail|mail account|ইমেইল)\b/i.test(lower) && Boolean(raw.email))
  ) {
    return { categoryId: 'email', confident: true };
  }

  // Diary signals
  if (raw.entryDate || raw.mood || /\b(diary|journal|reflection|ডায়েরি)\b/i.test(lower)) {
    return { categoryId: 'diary', confident: true };
  }

  // Generic login with safe website + password -> social/login
  if (safeWebsite && (raw.password || raw.username || raw.email)) {
    return { categoryId: 'social', confident: false };
  }

  // Email + password without site -> email
  if (raw.email && raw.password && !raw.username) {
    return { categoryId: 'email', confident: false };
  }

  return { categoryId: 'note', confident: Boolean(raw.content && !raw.password) };
}

function buildCandidateFromRaw(
  raw: RawExtractedItem,
  sourceIndex: number,
  existingEntries: VaultEntry[],
  customCategories: CustomCategory[],
  seenSignatures: Set<string>
): AiImportCandidate | null {
  const { categoryId, customCategoryId, confident } = resolveCategory(raw, customCategories);

  const safeWebsite = sanitizeAiImportUrl(raw.website);
  const combinedForPlatform = `${raw.platform ?? ''} ${raw.title ?? ''} ${safeWebsite ?? ''}`;
  const detectedPlatform =
    categoryId === 'social' ? raw.platform?.trim() || detectSocialPlatform(combinedForPlatform) : undefined;
  const detectedProvider =
    categoryId === 'email'
      ? raw.provider?.trim() ||
        detectEmailProvider(`${raw.title ?? ''} ${raw.email ?? ''} ${safeWebsite ?? ''}`)
      : undefined;

  const fields: VaultEntryFields = {};
  if (detectedPlatform) fields.platform = detectedPlatform;
  if (detectedProvider) fields.provider = detectedProvider;
  if (raw.username?.trim()) fields.username = raw.username.trim();
  if (raw.email?.trim()) fields.email = raw.email.trim();
  if (raw.phoneNumber?.trim()) fields.phoneNumber = raw.phoneNumber.trim();
  if (raw.recoveryInfo?.trim()) fields.recoveryInfo = raw.recoveryInfo.trim();
  if (safeWebsite) fields.website = safeWebsite;

  if (categoryId === 'bank') {
    if (raw.bankName?.trim()) fields.bankName = raw.bankName.trim();
    if (raw.accountHolder?.trim()) fields.accountHolder = raw.accountHolder.trim();
    if (raw.accountNumber?.trim()) fields.accountNumber = raw.accountNumber.trim();
    if (raw.cardNumber?.trim()) fields.cardNumber = raw.cardNumber.trim();
    if (raw.routingOrBranch?.trim()) fields.routingOrBranch = raw.routingOrBranch.trim();
    const bankSecret = raw.pinOrPassword?.trim() || raw.password?.trim();
    if (bankSecret) fields.pinOrPassword = bankSecret;
  } else if (categoryId === 'code') {
    if (raw.codeLanguage?.trim()) fields.codeLanguage = raw.codeLanguage.trim();
    const codeSecret = raw.secretValue?.trim() || raw.password?.trim();
    if (codeSecret) fields.secretValue = codeSecret;
  } else if (categoryId === 'diary') {
    if (raw.entryDate?.trim()) fields.entryDate = raw.entryDate.trim();
    if (raw.mood?.trim()) fields.mood = raw.mood.trim();
  } else {
    if (raw.password?.trim()) fields.password = raw.password.trim();
  }

  const content = (raw.content ?? '').trim();

  // Derive title strictly from present data (never invent fake credentials)
  let title = (raw.title ?? '').trim();
  let titleMissing = false;
  if (!title) {
    titleMissing = true;
    const host = normalizeHost(safeWebsite);
    title =
      fields.bankName ||
      fields.platform ||
      fields.provider ||
      host ||
      fields.email ||
      fields.username ||
      (content ? content.split(/\r?\n/)[0].slice(0, 48).trim() : '');
  }

  const hasAnyData =
    Boolean(title) ||
    Boolean(content) ||
    Object.values(fields).some((v) => typeof v === 'string' && v.trim().length > 0);
  if (!hasAnyData) {
    return null;
  }

  // Duplicate detection against existing vault + earlier candidates in same batch
  const duplicateReasons: AiDuplicateReason[] = [];
  const candTitleNorm = normalizeText(title);
  const candIdentity = getCandidateIdentity(fields);
  const candHost = normalizeHost(fields.website);
  const candSecret = (getPrimarySecretFromFields(categoryId, fields) ?? '').trim();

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

  return {
    id: generateCandidateId(sourceIndex),
    included: true,
    categoryId,
    customCategoryId,
    title,
    fields,
    content,
    isDuplicate: duplicateReasons.length > 0,
    duplicateReasons,
    isUncertain: uncertaintyReasons.length > 0,
    uncertaintyReasons,
    sourceIndex,
  };
}

function readStringKey(obj: Record<string, unknown>, keys: readonly string[]): string | undefined {
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    lowerMap.set(k.trim().toLowerCase(), v);
  }
  for (const key of keys) {
    const val = lowerMap.get(key.toLowerCase());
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
    explicitCategory: readStringKey(merged, ['category', 'categoryId', 'type', 'folder']),
    title: readStringKey(merged, ['title', 'name', 'label', 'service', 'site', 'accountName']),
    platform: readStringKey(merged, ['platform', 'app', 'social']),
    provider: readStringKey(merged, ['provider', 'mailProvider']),
    username: readStringKey(merged, ['username', 'user', 'login', 'handle', 'userName']),
    email: readStringKey(merged, ['email', 'mail', 'emailAddress', 'e-mail']),
    password: readStringKey(merged, ['password', 'pass', 'pwd', 'passphrase']),
    website: readStringKey(merged, ['website', 'url', 'uri', 'link', 'domain', 'origin']),
    phoneNumber: readStringKey(merged, ['phone', 'phoneNumber', 'mobile', 'tel']),
    recoveryInfo: readStringKey(merged, ['recovery', 'recoveryInfo', 'backupEmail']),
    bankName: readStringKey(merged, ['bank', 'bankName', 'institution']),
    accountHolder: readStringKey(merged, ['accountHolder', 'holder', 'owner']),
    accountNumber: readStringKey(merged, ['accountNumber', 'account', 'iban', 'acct']),
    cardNumber: readStringKey(merged, ['cardNumber', 'card']),
    routingOrBranch: readStringKey(merged, ['routing', 'branch', 'routingOrBranch', 'swift']),
    pinOrPassword: readStringKey(merged, ['pin', 'pinOrPassword', 'passcode']),
    codeLanguage: readStringKey(merged, ['codeLanguage', 'language', 'lang']),
    secretValue: readStringKey(merged, ['secret', 'secretValue', 'token', 'apiKey', 'api_key', 'key']),
    entryDate: readStringKey(merged, ['entryDate', 'date']),
    mood: readStringKey(merged, ['mood']),
    content: readStringKey(merged, ['notes', 'note', 'content', 'memo', 'description', 'comments', 'body']),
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
      const listKey = ['entries', 'notes', 'items', 'logins', 'passwords', 'accounts', 'records'].find(
        (k) => Array.isArray(record[k])
      );
      if (listKey) {
        items = record[listKey] as unknown[];
      } else {
        items = [record];
      }
    }
    return items
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object' && !Array.isArray(item)))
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
  'email',
  'password',
  'notes',
  'category',
  'bank',
  'account',
  'login',
  'site',
];

function looksLikeCsv(text: string, forceCsv: boolean): boolean {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) ?? '';
  if (!firstLine) return false;
  const hasDelim = firstLine.includes(',') || firstLine.includes('\t') || firstLine.includes(';');
  if (!hasDelim) return false;
  if (forceCsv) return true;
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
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const URL_REGEX = /\bhttps?:\/\/[^\s|]+/i;

function assignKeyValue(target: RawExtractedItem, rawKey: string, rawVal: string): boolean {
  const k = rawKey.trim().toLowerCase();
  const v = rawVal.trim();
  if (!v) return false;

  if (/^(category|type|folder|ক্যাটাগরি)$/i.test(k)) {
    target.explicitCategory = v;
    return true;
  }
  if (/^(title|name|service|site|account\s*name|শিরোনাম|নাম|সাইট)$/i.test(k)) {
    target.title = target.title || v;
    return true;
  }
  if (/^(platform|app|social|প্ল্যাটফর্ম)$/i.test(k)) {
    target.platform = v;
    if (!target.title) target.title = v;
    return true;
  }
  if (/^(provider|mail\s*provider|প্রোভাইডার)$/i.test(k)) {
    target.provider = v;
    return true;
  }
  if (/^(email|e-mail|mail|email\s*address|ইমেইল)$/i.test(k)) {
    target.email = v;
    return true;
  }
  if (/^(username|user|user\s*name|login|handle|id|ইউজারনেম)$/i.test(k)) {
    target.username = v;
    return true;
  }
  if (/^(password|pass|pwd|passphrase|পাসওয়ার্ড|পাসওয়ার্ড)$/i.test(k)) {
    target.password = v;
    return true;
  }
  if (/^(pin|atm\s*pin|passcode|পিন)$/i.test(k)) {
    target.pinOrPassword = v;
    return true;
  }
  if (/^(url|website|link|uri|web|domain|ওয়েবসাইট|লিংক)$/i.test(k)) {
    target.website = v;
    return true;
  }
  if (/^(phone|mobile|phone\s*number|tel|ফোন|মোবাইল)$/i.test(k)) {
    target.phoneNumber = v;
    return true;
  }
  if (/^(recovery|recovery\s*info|backup\s*email|রিকভারি)$/i.test(k)) {
    target.recoveryInfo = v;
    return true;
  }
  if (/^(bank|bank\s*name|ব্যাংক)$/i.test(k)) {
    target.bankName = v;
    if (!target.title) target.title = v;
    return true;
  }
  if (/^(account\s*holder|holder|owner)$/i.test(k)) {
    target.accountHolder = v;
    return true;
  }
  if (/^(account|account\s*number|account\s*no|acct|iban|একাউন্ট|অ্যাকাউন্ট)$/i.test(k)) {
    target.accountNumber = v;
    return true;
  }
  if (/^(card|card\s*number|card\s*no|কার্ড)$/i.test(k)) {
    target.cardNumber = v;
    return true;
  }
  if (/^(routing|branch|swift|routing\s*number|ব্রাঞ্চ)$/i.test(k)) {
    target.routingOrBranch = v;
    return true;
  }
  if (/^(token|api\s*key|api_key|secret|secret\s*key|access\s*token|key|টোকেন|কী)$/i.test(k)) {
    target.secretValue = v;
    if (!target.title) target.title = rawKey.trim();
    return true;
  }
  if (/^(language|code\s*language|lang)$/i.test(k)) {
    target.codeLanguage = v;
    return true;
  }
  if (/^(date|entry\s*date|তারিখ)$/i.test(k)) {
    target.entryDate = v;
    return true;
  }
  if (/^(mood|অনুভূতি)$/i.test(k)) {
    target.mood = v;
    return true;
  }
  if (/^(note|notes|memo|comment|comments|description|নোট|মন্তব্য)$/i.test(k)) {
    target.content = target.content ? `${target.content}\n${v}` : v;
    return true;
  }
  return false;
}

function parseFreeformText(cleaned: string): RawExtractedItem[] {
  const blocks = cleaned
    .split(/\r?\n\s*(?:[-=]{3,}\s*\r?\n|\r?\n)+/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);

  const items: RawExtractedItem[] = [];

  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length === 0) continue;

    // Check if every line is a compact pipe-separated record: e.g. "Facebook | user@mail.com | pass123"
    const allPipeLines =
      lines.length >= 1 && lines.every((line) => line.includes('|') && line.split('|').length >= 2);
    if (allPipeLines) {
      for (const line of lines) {
        const parts = line.split('|').map((p) => p.trim()).filter(Boolean);
        const raw: RawExtractedItem = { unstructured: true };
        for (const part of parts) {
          const kv = KEY_VALUE_REGEX.exec(part);
          if (kv && assignKeyValue(raw, kv[1], kv[2])) {
            continue;
          }
          if (!raw.website && URL_REGEX.test(part)) {
            raw.website = part;
          } else if (!raw.email && EMAIL_REGEX.test(part)) {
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

    // Standard multi-line key-value block (with optional heading line at the top)
    const raw: RawExtractedItem = {};
    let matchedKvCount = 0;
    const leftoverLines: string[] = [];

    for (let idx = 0; idx < lines.length; idx += 1) {
      const line = lines[idx];
      const kv = KEY_VALUE_REGEX.exec(line);
      if (kv) {
        const keyPart = kv[1].trim();
        const valPart = kv[2].trim();
        // Handle "email@domain.com:password" or "ENV_KEY=secret"
        if (EMAIL_REGEX.test(keyPart) && !valPart.includes(' ')) {
          raw.email = keyPart;
          raw.password = valPart;
          matchedKvCount += 1;
          continue;
        }
        if (assignKeyValue(raw, keyPart, valPart)) {
          matchedKvCount += 1;
          continue;
        }
        if (/^[A-Z][A-Z0-9_]{2,}$/.test(keyPart)) {
          raw.title = raw.title || keyPart;
          raw.secretValue = valPart;
          matchedKvCount += 1;
          continue;
        }
      }

      if (idx === 0 && lines.length > 1 && line.length <= 72 && !URL_REGEX.test(line)) {
        raw.title = line.replace(/^#+\s*/, '').trim();
      } else {
        // Check if line contains standalone URL or email
        const urlMatch = URL_REGEX.exec(line);
        if (urlMatch && !raw.website && line.trim() === urlMatch[0]) {
          raw.website = urlMatch[0];
          continue;
        }
        const emailMatch = EMAIL_REGEX.exec(line);
        if (emailMatch && !raw.email && line.trim() === emailMatch[0]) {
          raw.email = emailMatch[0];
          continue;
        }
        leftoverLines.push(line);
      }
    }

    if (leftoverLines.length > 0) {
      const joined = leftoverLines.join('\n');
      raw.content = raw.content ? `${raw.content}\n${joined}` : joined;
    }
    if (matchedKvCount === 0) {
      raw.unstructured = true;
    }
    items.push(raw);
  }

  return items;
}

/**
 * Deterministic, purely client-side fallback extractor for pasted text and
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
 * Converts sanitized raw items (from local parser or server-side Gemini vision)
 * into editable, duplicate-checked, uncertainty-flagged confirmation preview candidates.
 */
export function buildCandidatesFromAiRawItems(
  rawItems: RawAiImportItem[],
  existingEntries: VaultEntry[],
  customCategories: CustomCategory[] = [],
  sourceKind: 'paste' | 'file' | 'photo' = 'photo',
  engine: 'local_fallback' | 'gemini_vision' = 'gemini_vision',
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
 * Builds encrypted-vault-ready `VaultEntry[]` ONLY from candidates explicitly
 * kept (`included === true`) by the user during confirmation preview.
 */
export function buildVaultEntriesFromAiCandidates(
  candidates: AiImportCandidate[],
  now = Date.now()
): VaultEntry[] {
  const entries: VaultEntry[] = [];
  for (const cand of candidates) {
    if (!cand.included) continue;

    const cleanFields: VaultEntryFields = {};
    for (const [k, v] of Object.entries(cand.fields)) {
      if (typeof v === 'string' && v.trim().length > 0) {
        if (k === 'website') {
          const safe = sanitizeAiImportUrl(v);
          if (safe) cleanFields.website = safe;
        } else {
          (cleanFields as Record<string, string>)[k] = v.trim();
        }
      }
    }

    const resolvedCatId: VaultCategoryId = isValidCategoryId(cand.categoryId)
      ? cand.categoryId
      : 'note';
    const secret = getPrimarySecretFromFields(resolvedCatId, cleanFields);
    const title = cand.title.trim() || cleanFields.platform || cleanFields.bankName || cleanFields.email || cleanFields.username || 'Imported Entry';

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
