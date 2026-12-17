import { isValidCategoryId } from '../data/categories';
import type { VaultCategoryId, VaultEntry, VaultEntryFields } from '../types/vault';
import { evaluatePasswordStrength } from './crypto';
import { getPrimarySecretFromFields } from './passwordChangeTracking';
import { getEntrySecretPassword } from './passwordTools';
import { collectAllVaultTags, normalizeTags, parseDelimitedTags } from './tagSearch';

export type CsvTargetField =
  | 'ignore'
  | 'title'
  | 'username'
  | 'email'
  | 'password'
  | 'website'
  | 'notes'
  | 'category'
  | 'tags'
  | 'bankName'
  | 'accountNumber';

export const CSV_TARGET_FIELDS: CsvTargetField[] = [
  'ignore',
  'title',
  'username',
  'email',
  'password',
  'website',
  'notes',
  'category',
  'tags',
  'bankName',
  'accountNumber',
];

export type CsvParseErrorCode = 'empty' | 'no_rows' | 'malformed_quotes' | 'too_large';

export interface ParsedCsvTable {
  headers: string[];
  rows: string[][];
  delimiter: ',' | ';' | '\t';
}

export type CsvParseResult =
  | { ok: true; table: ParsedCsvTable }
  | { ok: false; code: CsvParseErrorCode };

export const MAX_CSV_ROWS = 5000;
export const MAX_CSV_BYTES = 5 * 1024 * 1024;
export const MAX_CSV_CELL_CHARS = 50_000;

function detectDelimiter(sample: string): ',' | ';' | '\t' {
  // Inspect first non-empty line outside quotes
  let inQuotes = false;
  let comma = 0;
  let semi = 0;
  let tab = 0;

  for (let i = 0; i < sample.length; i += 1) {
    const ch = sample[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === '\n' || ch === '\r') break;
      if (ch === ',') comma += 1;
      else if (ch === ';') semi += 1;
      else if (ch === '\t') tab += 1;
    }
  }

  if (tab > comma && tab >= semi && tab > 0) return '\t';
  if (semi > comma && semi > 0) return ';';
  return ',';
}

/**
 * Pure client-side RFC 4180 CSV parser handling UTF-8 BOM, quoted fields,
 * escaped quotes (""), commas inside quotes, and multi-line quoted values.
 */
export function parseCsvText(rawText: string): CsvParseResult {
  if (rawText.length > MAX_CSV_BYTES) {
    return { ok: false, code: 'too_large' };
  }

  const cleaned = rawText.replace(/^\uFEFF/, '');
  if (!cleaned.trim()) {
    return { ok: false, code: 'empty' };
  }

  const delimiter = detectDelimiter(cleaned);
  const allRows: string[][] = [];
  let currentRow: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldStart = true;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (fieldStart && ch === '"') {
      inQuotes = true;
      fieldStart = false;
      continue;
    }

    if (ch === delimiter) {
      currentRow.push(field);
      field = '';
      fieldStart = true;
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') {
        i += 1;
      }
      currentRow.push(field);
      allRows.push(currentRow);
      currentRow = [];
      field = '';
      fieldStart = true;
      if (allRows.length > MAX_CSV_ROWS + 1) {
        return { ok: false, code: 'too_large' };
      }
      continue;
    }

    field += ch;
    fieldStart = false;
  }

  if (inQuotes) {
    return { ok: false, code: 'malformed_quotes' };
  }

  if (!fieldStart || currentRow.length > 0) {
    currentRow.push(field);
    allRows.push(currentRow);
  }

  // Drop trailing completely empty rows
  const nonEmptyRows = allRows.filter((row) => row.some((cell) => cell.trim().length > 0));
  if (nonEmptyRows.length === 0) {
    return { ok: false, code: 'empty' };
  }

  const rawHeaders = nonEmptyRows[0].map((h, idx) => h.trim() || `Column ${idx + 1}`);
  const dataRows = nonEmptyRows.slice(1);

  if (dataRows.length === 0) {
    return { ok: false, code: 'no_rows' };
  }

  // Normalize row lengths to match header count
  const normalizedRows = dataRows.map((row) => {
    const copy = row.slice(0, rawHeaders.length);
    while (copy.length < rawHeaders.length) copy.push('');
    return copy;
  });

  return {
    ok: true,
    table: {
      headers: rawHeaders,
      rows: normalizedRows,
      delimiter,
    },
  };
}

/**
 * Heuristically maps CSV header names (Chrome, Firefox, Bitwarden, 1Password, spreadsheets, Bengali)
 * to MSI LOCK vault fields.
 */
export function autoDetectColumnMapping(headers: string[]): CsvTargetField[] {
  const used = new Set<CsvTargetField>();

  return headers.map((header) => {
    const norm = header.toLowerCase().trim();
    const pick = (candidate: CsvTargetField): CsvTargetField => {
      // Allow multiple note columns to be concatenated cleanly, otherwise pick once
      if (candidate !== 'notes' && used.has(candidate)) return 'ignore';
      used.add(candidate);
      return candidate;
    };

    if (/^(name|title|service|site|account\s*name|item|label|শিরোনাম)$/.test(norm) || norm.includes('title')) {
      return pick('title');
    }
    if (norm.includes('email') || norm.includes('e-mail') || norm.includes('ইমেইল')) {
      return pick('email');
    }
    if (
      norm.includes('username') ||
      norm.includes('user_name') ||
      norm === 'user' ||
      norm === 'login' ||
      norm.includes('login_username') ||
      norm.includes('handle') ||
      norm.includes('ইউজারনেম')
    ) {
      return pick('username');
    }
    if (
      norm.includes('password') ||
      norm.includes('passcode') ||
      norm === 'pass' ||
      norm === 'pin' ||
      norm.includes('secret') ||
      norm.includes('পাসওয়ার্ড')
    ) {
      return pick('password');
    }
    if (
      norm.includes('url') ||
      norm.includes('website') ||
      norm.includes('uri') ||
      norm.includes('domain') ||
      norm.includes('link') ||
      norm.includes('ওয়েবসাইট')
    ) {
      return pick('website');
    }
    if (norm.includes('bank') || norm.includes('institution') || norm.includes('ব্যাংক')) {
      return pick('bankName');
    }
    if (norm.includes('account_number') || norm.includes('account number') || norm.includes('card')) {
      return pick('accountNumber');
    }
    if (
      norm.includes('category') ||
      norm.includes('folder') ||
      norm.includes('group') ||
      norm.includes('type') ||
      norm.includes('ক্যাটাগরি')
    ) {
      return pick('category');
    }
    if (
      norm === 'tag' ||
      norm === 'tags' ||
      norm.includes('tags') ||
      norm.includes('ট্যাগ')
    ) {
      return pick('tags');
    }
    if (
      norm.includes('note') ||
      norm.includes('extra') ||
      norm.includes('comment') ||
      norm.includes('content') ||
      norm.includes('description') ||
      norm.includes('নোট')
    ) {
      return pick('notes');
    }

    return 'ignore';
  });
}

function resolveCategoryCell(rawValue: string | undefined, fallback: VaultCategoryId): VaultCategoryId {
  if (!rawValue || !rawValue.trim()) return fallback;
  const v = rawValue.trim().toLowerCase();
  if (isValidCategoryId(v)) return v;
  if (v.includes('social') || v.includes('সোশ্যাল')) return 'social';
  if (v.includes('mail') || v.includes('ইমেইল')) return 'email';
  if (v.includes('bank') || v.includes('finance') || v.includes('card') || v.includes('ব্যাংক')) {
    return 'bank';
  }
  if (v.includes('diary') || v.includes('journal') || v.includes('ডায়েরি')) return 'diary';
  if (v.includes('code') || v.includes('dev') || v.includes('api') || v.includes('কোড')) {
    return 'code';
  }
  if (v.includes('note') || v.includes('নোট')) return 'note';
  return fallback;
}

function normalizeText(value: string | undefined): string {
  return (value ?? '').normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeWebsiteHost(website: string | undefined): string {
  const raw = (website ?? '').trim();
  if (!raw) return '';
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    return new URL(withProto).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return normalizeText(raw);
  }
}

export type DuplicateMatchReason =
  | 'title_identity'
  | 'website_identity'
  | 'same_secret';

export type CsvRowSkipReason = 'blank' | 'cell_too_large';

export type CsvDuplicatePolicy = 'skip' | 'import_all';
export type CsvRowDecision = 'import' | 'skip';

function extractEntryTitleIdentityKeys(
  entry: Pick<VaultEntry, 'title' | 'fields' | 'content'>
): string[] {
  const title = normalizeText(entry.title);
  if (!title) return [];
  const candidates = [
    normalizeText(entry.fields.email),
    normalizeText(entry.fields.username),
    normalizeText(entry.fields.registrationContact),
    normalizeText(entry.fields.accountNumber),
    normalizeWebsiteHost(entry.fields.website),
  ].filter((v) => v.length > 0);
  if (candidates.length > 0) {
    return Array.from(new Set(candidates.map((id) => `${title}::${id}`)));
  }
  return [`${title}::${normalizeText(entry.content).slice(0, 60)}`];
}

function extractEntryWebsiteIdentityKeys(entry: Pick<VaultEntry, 'fields'>): string[] {
  const host = normalizeWebsiteHost(entry.fields.website || entry.fields.platform);
  if (!host) return [];
  const identities = [
    normalizeText(entry.fields.email),
    normalizeText(entry.fields.username),
    normalizeText(entry.fields.registrationContact),
  ].filter((v) => v.length > 0);
  return Array.from(new Set(identities.map((id) => `${host}::${id}`)));
}

export interface CsvCandidateRow {
  rowIndex: number;
  entry: VaultEntry;
  isDuplicateExisting: boolean;
  isDuplicateInCsv: boolean;
  duplicateReasons: DuplicateMatchReason[];
  isBlank: boolean;
  isInvalid: boolean;
  invalidReason?: CsvRowSkipReason;
  hasWeakPassword: boolean;
  missingTitle: boolean;
  missingUsername: boolean;
  hasPassword: boolean;
  hasTotpHint: boolean;
}

export interface SafeCsvRowPreview {
  rowIndex: number;
  title: string;
  categoryId: VaultCategoryId;
  nonSecretSubtitle: string;
  hasPassword: boolean;
  hasTotpHint: boolean;
  tags: string[];
  isDuplicateExisting: boolean;
  isDuplicateInCsv: boolean;
  duplicateReasons: DuplicateMatchReason[];
  isBlank: boolean;
  isInvalid: boolean;
  invalidReason?: CsvRowSkipReason;
  hasWeakPassword: boolean;
  missingTitle: boolean;
  missingUsername: boolean;
}

export interface CsvImportPreview {
  candidates: CsvCandidateRow[];
  totalRows: number;
  validCount: number;
  duplicateExistingCount: number;
  duplicateInCsvCount: number;
  blankRowCount: number;
  invalidRowCount: number;
  weakPasswordCount: number;
  missingTitleCount: number;
  missingUsernameCount: number;
  totpHintCount: number;
  newTagsToCreate: string[];
  categoriesUsed: VaultCategoryId[];
}

export interface CsvImportCommitPlan {
  entries: VaultEntry[];
  toAddCount: number;
  skippedDuplicatesCount: number;
  skippedInvalidCount: number;
  skippedManualCount: number;
}

/**
 * Extracts strictly non-secret preview metadata for a candidate CSV row.
 * Never exposes passwords, PINs, account numbers, secretValues, or TOTP URIs.
 */
export function buildSafeCsvRowPreview(candidate: CsvCandidateRow): SafeCsvRowPreview {
  const f = candidate.entry.fields;
  const parts = [
    f.email || f.username || f.registrationContact,
    f.website ? normalizeWebsiteHost(f.website) : f.bankName,
  ].filter((v): v is string => Boolean(v && v.trim()));

  return {
    rowIndex: candidate.rowIndex,
    title: candidate.entry.title,
    categoryId: candidate.entry.categoryId,
    nonSecretSubtitle: parts.join(' · '),
    hasPassword: candidate.hasPassword,
    hasTotpHint: candidate.hasTotpHint,
    tags: candidate.entry.tags ?? [],
    isDuplicateExisting: candidate.isDuplicateExisting,
    isDuplicateInCsv: candidate.isDuplicateInCsv,
    duplicateReasons: candidate.duplicateReasons,
    isBlank: candidate.isBlank,
    isInvalid: candidate.isInvalid,
    invalidReason: candidate.invalidReason,
    hasWeakPassword: candidate.hasWeakPassword,
    missingTitle: candidate.missingTitle,
    missingUsername: candidate.missingUsername,
  };
}

/**
 * Converts parsed CSV rows using user column mapping into previewed VaultEntry candidates
 * with local duplicate detection (title+identity, website+identity, or exact matching secret),
 * weak-password detection, missing field flags, invalid-row reasons, and new-tag discovery.
 * Transient secret comparison maps are discarded before returning.
 */
export function analyzeCsvImportRows(
  table: ParsedCsvTable,
  mapping: CsvTargetField[],
  defaultCategory: VaultCategoryId,
  existingEntries: VaultEntry[],
  now: number = Date.now()
): CsvImportPreview {
  const existingTitleKeys = new Set<string>();
  const existingWebsiteKeys = new Set<string>();
  const existingSecrets = new Set<string>();
  for (const e of existingEntries) {
    for (const tk of extractEntryTitleIdentityKeys(e)) existingTitleKeys.add(tk);
    for (const wk of extractEntryWebsiteIdentityKeys(e)) existingWebsiteKeys.add(wk);
    const secret = getEntrySecretPassword(e);
    if (secret.length >= 6) existingSecrets.add(secret);
  }
  const existingTagSet = new Set<string>(collectAllVaultTags(existingEntries));

  const seenCsvTitleKeys = new Set<string>();
  const seenCsvWebsiteKeys = new Set<string>();
  const seenCsvSecrets = new Set<string>();
  const newTagsSet = new Set<string>();
  const categoriesUsedSet = new Set<VaultCategoryId>();

  const candidates: CsvCandidateRow[] = [];
  let validCount = 0;
  let duplicateExistingCount = 0;
  let duplicateInCsvCount = 0;
  let blankRowCount = 0;
  let invalidRowCount = 0;
  let weakPasswordCount = 0;
  let missingTitleCount = 0;
  let missingUsernameCount = 0;
  let totpHintCount = 0;

  table.rows.forEach((row, idx) => {
    let title = '';
    let username = '';
    let email = '';
    let password = '';
    let website = '';
    let bankName = '';
    let accountNumber = '';
    let categoryRaw = '';
    const notesParts: string[] = [];
    const tagParts: string[] = [];
    let hasOversizedCell = false;
    let hasTotpHint = false;

    row.forEach((rawCell, colIdx) => {
      if (rawCell.length > MAX_CSV_CELL_CHARS) {
        hasOversizedCell = true;
      }
      if (/otpauth:\/\/totp\//i.test(rawCell)) {
        hasTotpHint = true;
      }
      const target = mapping[colIdx] ?? 'ignore';
      const val = rawCell.trim();
      if (!val || target === 'ignore') return;
      switch (target) {
        case 'title':
          if (!title) title = val;
          break;
        case 'username':
          if (!username) username = val;
          break;
        case 'email':
          if (!email) email = val;
          break;
        case 'password':
          if (!password) password = val;
          break;
        case 'website':
          if (!website) website = val;
          break;
        case 'bankName':
          if (!bankName) bankName = val;
          break;
        case 'accountNumber':
          if (!accountNumber) accountNumber = val;
          break;
        case 'category':
          if (!categoryRaw) categoryRaw = val;
          break;
        case 'tags':
          tagParts.push(...parseDelimitedTags(val));
          break;
        case 'notes':
          notesParts.push(val);
          break;
      }
    });

    const categoryId = resolveCategoryCell(categoryRaw, defaultCategory);
    const content = notesParts.join('\n\n');
    const tags = normalizeTags(tagParts);
    const rawTitleMissing = !title;

    // Derive sensible fallback title from website / bankName / email / username if omitted
    let finalTitle = title;
    if (!finalTitle && website) {
      finalTitle = normalizeWebsiteHost(website) || website;
    }
    if (!finalTitle) finalTitle = bankName || email || username || '';

    const fields: VaultEntryFields = {};
    if (username) fields.username = username;
    if (email) fields.email = email;
    if (website) fields.website = website;
    if (bankName) fields.bankName = bankName;
    if (accountNumber) fields.accountNumber = accountNumber;

    if (password) {
      if (categoryId === 'bank') {
        fields.pinOrPassword = password;
      } else if (categoryId === 'code') {
        fields.secretValue = password;
      } else {
        fields.password = password;
      }
    }

    const isBlank = !finalTitle && !content && Object.keys(fields).length === 0;
    const isInvalid = isBlank || hasOversizedCell;
    const invalidReason: CsvRowSkipReason | undefined = hasOversizedCell
      ? 'cell_too_large'
      : isBlank
        ? 'blank'
        : undefined;

    const hasImportedSecret = getPrimarySecretFromFields(categoryId, fields).length > 0;

    const entry: VaultEntry = {
      id: crypto.randomUUID(),
      categoryId,
      title: finalTitle || `Imported #${idx + 1}`,
      content,
      createdAt: now,
      updatedAt: now,
      ...(hasImportedSecret ? { passwordUpdatedAt: now } : {}),
      isFavorite: false,
      revision: 1,
      fields,
      ...(tags.length > 0 ? { tags } : {}),
    };

    const titleKeys = extractEntryTitleIdentityKeys(entry);
    const webKeys = extractEntryWebsiteIdentityKeys(entry);
    const secret = getEntrySecretPassword(entry);

    const existingReasons: DuplicateMatchReason[] = [];
    const csvReasons: DuplicateMatchReason[] = [];

    if (!isInvalid) {
      if (titleKeys.some((k) => existingTitleKeys.has(k))) existingReasons.push('title_identity');
      if (webKeys.some((k) => existingWebsiteKeys.has(k))) existingReasons.push('website_identity');
      if (secret.length >= 6 && existingSecrets.has(secret)) existingReasons.push('same_secret');

      if (existingReasons.length === 0) {
        if (titleKeys.some((k) => seenCsvTitleKeys.has(k))) csvReasons.push('title_identity');
        if (webKeys.some((k) => seenCsvWebsiteKeys.has(k))) csvReasons.push('website_identity');
        if (secret.length >= 6 && seenCsvSecrets.has(secret)) csvReasons.push('same_secret');
      }
    }

    const isDuplicateExisting = existingReasons.length > 0;
    const isDuplicateInCsv = !isDuplicateExisting && csvReasons.length > 0;
    const duplicateReasons = isDuplicateExisting ? existingReasons : csvReasons;

    const hasPassword = secret.length > 0;
    const strength = hasPassword ? evaluatePasswordStrength(secret) : null;
    const hasWeakPassword = Boolean(
      hasPassword && (secret.length < 10 || (strength !== null && strength.score <= 2))
    );
    const missingTitle = !isInvalid && rawTitleMissing;
    const missingUsername =
      !isInvalid &&
      hasPassword &&
      (categoryId === 'social' || categoryId === 'email') &&
      !username &&
      !email;

    if (!isInvalid) {
      for (const tk of titleKeys) seenCsvTitleKeys.add(tk);
      for (const wk of webKeys) seenCsvWebsiteKeys.add(wk);
      if (secret.length >= 6) seenCsvSecrets.add(secret);
      validCount += 1;
      categoriesUsedSet.add(categoryId);
      for (const tag of tags) {
        if (!existingTagSet.has(tag)) newTagsSet.add(tag);
      }
    } else {
      invalidRowCount += 1;
      if (isBlank) blankRowCount += 1;
    }

    if (isDuplicateExisting) duplicateExistingCount += 1;
    if (isDuplicateInCsv) duplicateInCsvCount += 1;
    if (!isInvalid && hasWeakPassword) weakPasswordCount += 1;
    if (missingTitle) missingTitleCount += 1;
    if (missingUsername) missingUsernameCount += 1;
    if (!isInvalid && hasTotpHint) totpHintCount += 1;

    candidates.push({
      rowIndex: idx + 1,
      entry,
      isDuplicateExisting,
      isDuplicateInCsv,
      duplicateReasons,
      isBlank,
      isInvalid,
      invalidReason,
      hasWeakPassword: !isInvalid && hasWeakPassword,
      missingTitle,
      missingUsername,
      hasPassword,
      hasTotpHint: !isInvalid && hasTotpHint,
    });
  });

  // Clear transient secret lookup sets immediately
  existingSecrets.clear();
  seenCsvSecrets.clear();

  return {
    candidates,
    totalRows: table.rows.length,
    validCount,
    duplicateExistingCount,
    duplicateInCsvCount,
    blankRowCount,
    invalidRowCount,
    weakPasswordCount,
    missingTitleCount,
    missingUsernameCount,
    totpHintCount,
    newTagsToCreate: Array.from(newTagsSet).sort((a, b) => a.localeCompare(b)),
    categoriesUsed: Array.from(categoriesUsedSet),
  };
}

/**
 * Resolves the exact CSV commit plan applying the bulk duplicate policy (default 'skip')
 * plus optional per-row user overrides. Invalid/blank rows are always skipped.
 */
export function resolveCsvImportPlan(
  preview: CsvImportPreview,
  duplicatePolicy: CsvDuplicatePolicy = 'skip',
  rowOverrides: Readonly<Record<number, CsvRowDecision>> = {}
): CsvImportCommitPlan {
  const entries: VaultEntry[] = [];
  let skippedDuplicatesCount = 0;
  let skippedInvalidCount = 0;
  let skippedManualCount = 0;

  for (const c of preview.candidates) {
    if (c.isInvalid || c.isBlank) {
      skippedInvalidCount += 1;
      continue;
    }

    const isDup = c.isDuplicateExisting || c.isDuplicateInCsv;
    const defaultDecision: CsvRowDecision =
      duplicatePolicy === 'skip' && isDup ? 'skip' : 'import';
    const finalDecision = rowOverrides[c.rowIndex] ?? defaultDecision;

    if (finalDecision === 'skip') {
      if (isDup && rowOverrides[c.rowIndex] !== 'skip') {
        skippedDuplicatesCount += 1;
      } else if (isDup) {
        skippedDuplicatesCount += 1;
      } else {
        skippedManualCount += 1;
      }
      continue;
    }

    entries.push(c.entry);
  }

  return {
    entries,
    toAddCount: entries.length,
    skippedDuplicatesCount,
    skippedInvalidCount,
    skippedManualCount,
  };
}

/**
 * Selects the final entries to import based on duplicate preference and optional per-row overrides.
 */
export function buildEntriesToImport(
  preview: CsvImportPreview,
  duplicatePolicy: CsvDuplicatePolicy = 'skip',
  rowOverrides: Readonly<Record<number, CsvRowDecision>> = {}
): VaultEntry[] {
  return resolveCsvImportPlan(preview, duplicatePolicy, rowOverrides).entries;
}
