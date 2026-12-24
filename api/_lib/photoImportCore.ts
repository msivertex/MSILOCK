import { GoogleGenAI } from '@google/genai';
import {
  ALLOWED_AI_IMAGE_MIMES,
  MAX_AI_IMPORT_CANDIDATES,
  MAX_AI_IMPORT_IMAGE_BYTES,
  MAX_AI_IMPORT_TEXT_CHARS,
  normalizeRawAiImportItem,
  PHOTO_IMPORT_GEMINI_MODEL,
  sanitizeAiImportUrl,
  type AiFieldConfidence,
  type RawAiImportItem,
} from './photoImportShared.js';

export { PHOTO_IMPORT_GEMINI_MODEL };

const ALLOWED_CATEGORIES = new Set(['social', 'email', 'bank', 'code', 'diary', 'note']);
const ALLOWED_CONFIDENCE = new Set<AiFieldConfidence>(['high', 'medium', 'low']);

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const rateLimitBuckets = new Map<string, number[]>();

export type PhotoImportApiErrorCode =
  | 'method_not_allowed'
  | 'invalid_content_type'
  | 'invalid_request'
  | 'empty_file'
  | 'image_too_large'
  | 'input_too_large'
  | 'unsupported_image_type'
  | 'rate_limited'
  | 'gemini_not_configured'
  | 'gemini_quota_exceeded'
  | 'gemini_billing_or_key_error'
  | 'extraction_failed';

export interface PhotoImportApiSuccess {
  ok: true;
  model: string;
  entries: RawAiImportItem[];
  truncated: boolean;
}

export interface PhotoImportApiFailure {
  ok: false;
  code: PhotoImportApiErrorCode;
}

export type PhotoImportApiResponse = PhotoImportApiSuccess | PhotoImportApiFailure;

export interface PhotoImportPayload {
  imageBase64?: unknown;
  mimeType?: unknown;
  fileName?: unknown;
}

export interface SmartTextImportPayload {
  text?: unknown;
  sourceKind?: unknown;
}

const CONFIDENCE_LEVEL_SCHEMA = {
  type: 'string',
  enum: ['high', 'medium', 'low'],
};

const STRUCTURED_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    entries: {
      type: 'array',
      description: 'List of vault entries clearly present in the source.',
      items: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ['social', 'email', 'bank', 'code', 'diary', 'note'],
            description: 'Best matching existing MSI LOCK category.',
          },
          title: { type: 'string', description: 'Short entry title, service, or site name.' },
          name: { type: 'string', description: 'Person or account holder name if explicitly present.' },
          platform: { type: 'string', description: 'Social platform name (e.g. Facebook) if present.' },
          provider: { type: 'string', description: 'Email provider name if present.' },
          username: { type: 'string', description: 'Username or handle ONLY (strip labels and URL prefixes).' },
          email: { type: 'string', description: 'Email address ONLY if explicitly present.' },
          password: { type: 'string', description: 'Exact password ONLY if explicitly present (preserve all symbols/separators).' },
          website: { type: 'string', description: 'HTTP/HTTPS website URL if present.' },
          phoneNumber: { type: 'string', description: 'Phone number if explicitly present.' },
          recoveryInfo: { type: 'string', description: 'Recovery email/phone/info if present.' },
          bankName: { type: 'string', description: 'Bank or card institution name if present.' },
          accountHolder: { type: 'string', description: 'Bank account holder name if present.' },
          accountNumber: { type: 'string', description: 'Exact bank account number (preserve leading zeros; never swap with routing).' },
          routingNumber: { type: 'string', description: 'Exact bank routing number (preserve leading zeros; never swap with account).' },
          routingOrBranch: { type: 'string', description: 'Bank branch name if present.' },
          iban: { type: 'string', description: 'IBAN if explicitly present.' },
          swiftBic: { type: 'string', description: 'SWIFT or BIC code if explicitly present.' },
          cardNumber: { type: 'string', description: 'Card number if explicitly present.' },
          pinOrPassword: { type: 'string', description: 'Bank PIN or password ONLY if explicitly present.' },
          codeLanguage: { type: 'string', description: 'Programming language or token type if present.' },
          secretValue: { type: 'string', description: 'API key, token, or secret snippet ONLY if explicitly present.' },
          entryDate: { type: 'string', description: 'Diary date if present.' },
          mood: { type: 'string', description: 'Diary mood if present.' },
          notes: { type: 'string', description: 'ONLY genuinely unassigned leftover text; never duplicate placed fields.' },
          uncertain: {
            type: 'boolean',
            description: 'True if text is blurry, ambiguous, partial, conflicting, or category/field placement is uncertain.',
          },
          fieldConfidence: {
            type: 'object',
            description: 'Per-field confidence level for extracted fields.',
            properties: {
              title: CONFIDENCE_LEVEL_SCHEMA,
              category: CONFIDENCE_LEVEL_SCHEMA,
              email: CONFIDENCE_LEVEL_SCHEMA,
              username: CONFIDENCE_LEVEL_SCHEMA,
              password: CONFIDENCE_LEVEL_SCHEMA,
              website: CONFIDENCE_LEVEL_SCHEMA,
              phoneNumber: CONFIDENCE_LEVEL_SCHEMA,
              bankName: CONFIDENCE_LEVEL_SCHEMA,
              accountHolder: CONFIDENCE_LEVEL_SCHEMA,
              accountNumber: CONFIDENCE_LEVEL_SCHEMA,
              routingNumber: CONFIDENCE_LEVEL_SCHEMA,
              iban: CONFIDENCE_LEVEL_SCHEMA,
              swiftBic: CONFIDENCE_LEVEL_SCHEMA,
            },
          },
        },
        required: ['category'],
      },
    },
  },
  required: ['entries'],
};

const PHOTO_EXTRACTION_SYSTEM_INSTRUCTION = [
  'You are an accurate extraction engine for MSI LOCK, a personal password and encrypted note vault.',
  'Read the provided image (English, Bangla, or mixed) and extract ONLY entries whose text is clearly visible in the image.',
  'STRICT RULES:',
  '1. NEVER invent, guess, autocomplete, correct, or fabricate any password, PIN, username, email, account number, routing number, IBAN, SWIFT, API key, or URL.',
  '2. Copy values verbatim (preserve exact passwords including inner -, :, = and symbols; preserve exact leading zeros in account and routing numbers).',
  '3. Never swap accountNumber and routingNumber: trust labels/context first; put branch name in routingOrBranch.',
  '4. Choose "category" strictly from: social, email, bank, code, diary, note. Map Facebook/ফেসবুক accounts to category "social", platform "Facebook", website "https://facebook.com" (or detected profile URL), and handle only in "username".',
  '5. Strip field labels and separators (e.g. "Password - ", "পাসওয়ার্ড: ", "Email - ", "Username: ", "Account Number - ", "Routing: ") so each field contains ONLY its value. Put ONLY genuinely unassigned leftover text in "notes" — never copy already-extracted values into "notes".',
  '6. Omit any field that is not visibly present (do not write "N/A", "none", or placeholders).',
  '7. Set "uncertain": true and mark fieldConfidence as "low" whenever handwriting/text is blurry, ambiguous, unlabelled numbers appear, or category is not obvious.',
  '8. If the image contains no readable account/credential/note entries, return { "entries": [] }.',
  '9. Return strictly valid JSON matching the provided schema.',
].join('\n');

const SMART_TEXT_SYSTEM_INSTRUCTION = [
  'You are a careful structured field organizer for MSI LOCK, a personal password and encrypted note vault.',
  'Organize the messy pasted/file text (English, Bangla, or mixed, including typos, missing separators, or next-line values) into vault entries.',
  'STRICT RULES:',
  '1. NEVER invent, alter, autocomplete, or "correct" any value. Copy passwords, emails, usernames, account numbers, routing numbers, IBANs, and SWIFT codes character-for-character (keep leading zeros and inner -, :, = symbols).',
  '2. Strip field labels (including English/Bangla labels and typos like passwrod/emial/usrname/পাসওয়ার্ড/ইমেইল/অ্যাকাউন্ট/রাউটিং) so each field holds ONLY its value.',
  '3. Never swap accountNumber and routingNumber. If a long digit string has no label or clear bank context, keep it in "notes" and set "uncertain": true.',
  '4. Put ONLY genuinely unassigned leftover text in "notes". Never duplicate a value already placed in a field.',
  '5. Split into multiple entries ONLY when distinct entries are clearly present.',
  '6. Mark "uncertain": true and fieldConfidence "low" for any ambiguous placement.',
  '7. Return strictly valid JSON matching the provided schema.',
].join('\n');

export function checkPhotoImportRateLimit(
  clientKey: string,
  nowMs = Date.now(),
  maxRequests = RATE_LIMIT_MAX_REQUESTS,
  windowMs = RATE_LIMIT_WINDOW_MS
): boolean {
  const key = clientKey || 'unknown';
  const cutoff = nowMs - windowMs;
  const existing = rateLimitBuckets.get(key) ?? [];
  const recent = existing.filter((ts) => ts > cutoff);
  if (recent.length >= maxRequests) {
    rateLimitBuckets.set(key, recent);
    return false;
  }
  recent.push(nowMs);
  rateLimitBuckets.set(key, recent);
  if (rateLimitBuckets.size > 500) {
    for (const [k, stamps] of rateLimitBuckets.entries()) {
      if (stamps.every((ts) => ts <= cutoff)) {
        rateLimitBuckets.delete(k);
      }
    }
  }
  return true;
}

export function resetPhotoImportRateLimitForTests(): void {
  rateLimitBuckets.clear();
}

export function hasValidImageMagicBytes(bytes: Buffer, mimeType: string): boolean {
  if (bytes.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === 'image/gif') {
    const header = bytes.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (mimeType === 'image/webp') {
    return (
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'image/heic' || mimeType === 'image/heif') {
    return bytes.length >= 12 && bytes.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  return false;
}

export function validatePhotoImportRequestPayload(payload: PhotoImportPayload):
  | { ok: true; mimeType: string; cleanBase64: string; byteLength: number }
  | { ok: false; status: number; code: PhotoImportApiErrorCode } {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, status: 400, code: 'invalid_request' };
  }

  const rawMime = typeof payload.mimeType === 'string' ? payload.mimeType.trim().toLowerCase() : '';
  const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  if (!(ALLOWED_AI_IMAGE_MIMES as readonly string[]).includes(normalizedMime)) {
    return { ok: false, status: 400, code: 'unsupported_image_type' };
  }

  if (typeof payload.imageBase64 !== 'string' || payload.imageBase64.trim().length === 0) {
    return { ok: false, status: 400, code: 'empty_file' };
  }

  let cleanBase64 = payload.imageBase64.trim();
  const dataUrlMatch = cleanBase64.match(/^data:image\/[a-z0-9.+-]+;base64,(.+)$/i);
  if (dataUrlMatch) {
    cleanBase64 = dataUrlMatch[1];
  }
  cleanBase64 = cleanBase64.replace(/\s+/g, '');

  if (cleanBase64.length > Math.ceil((MAX_AI_IMPORT_IMAGE_BYTES * 4) / 3) + 64) {
    return { ok: false, status: 413, code: 'image_too_large' };
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleanBase64)) {
    return { ok: false, status: 400, code: 'invalid_request' };
  }

  const decoded = Buffer.from(cleanBase64, 'base64');
  if (decoded.length === 0) {
    return { ok: false, status: 400, code: 'empty_file' };
  }
  if (decoded.length > MAX_AI_IMPORT_IMAGE_BYTES) {
    return { ok: false, status: 413, code: 'image_too_large' };
  }
  if (!hasValidImageMagicBytes(decoded, normalizedMime)) {
    return { ok: false, status: 400, code: 'unsupported_image_type' };
  }

  return {
    ok: true,
    mimeType: normalizedMime,
    cleanBase64,
    byteLength: decoded.length,
  };
}

export function validateSmartTextRequestPayload(payload: SmartTextImportPayload):
  | { ok: true; text: string }
  | { ok: false; status: number; code: PhotoImportApiErrorCode } {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, status: 400, code: 'invalid_request' };
  }
  if (typeof payload.text !== 'string' || payload.text.trim().length === 0) {
    return { ok: false, status: 400, code: 'empty_file' };
  }
  if (payload.text.length > MAX_AI_IMPORT_TEXT_CHARS) {
    return { ok: false, status: 413, code: 'input_too_large' };
  }
  return { ok: true, text: payload.text.trim() };
}

function cleanOptionalField(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^(n\/a|none|null|undefined|-)$/i.test(trimmed)) return undefined;
  return trimmed.slice(0, maxLen);
}

function cleanFieldConfidence(raw: unknown): Partial<Record<string, AiFieldConfidence>> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Partial<Record<string, AiFieldConfidence>> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'string' && ALLOWED_CONFIDENCE.has(v as AiFieldConfidence)) {
      out[k] = v as AiFieldConfidence;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function sanitizeGeminiPhotoExtractionOutput(rawJsonText: string): {
  entries: RawAiImportItem[];
  truncated: boolean;
} {
  const trimmed = (rawJsonText ?? '').trim();
  if (!trimmed) {
    return { entries: [], truncated: false };
  }

  const unwrapped = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(unwrapped);
  } catch {
    return { entries: [], truncated: false };
  }

  let rawList: unknown[] = [];
  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { entries?: unknown }).entries)) {
    rawList = (parsed as { entries: unknown[] }).entries;
  }

  const truncated = rawList.length > MAX_AI_IMPORT_CANDIDATES;
  const limited = rawList.slice(0, MAX_AI_IMPORT_CANDIDATES);

  const entries: RawAiImportItem[] = [];
  for (const item of limited) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;

    const rawCat = typeof rec.category === 'string' ? rec.category.trim().toLowerCase() : '';
    const validCat = ALLOWED_CATEGORIES.has(rawCat) ? rawCat : rawCat ? 'note' : undefined;
    const safeWebsite = sanitizeAiImportUrl(
      typeof rec.website === 'string'
        ? rec.website
        : typeof rec.url === 'string'
          ? rec.url
          : undefined
    );

    const sanitized: RawAiImportItem = normalizeRawAiImportItem({
      explicitCategory: validCat,
      title: cleanOptionalField(rec.title, 160),
      name: cleanOptionalField(rec.name, 160),
      platform: cleanOptionalField(rec.platform, 80),
      provider: cleanOptionalField(rec.provider, 80),
      username: cleanOptionalField(rec.username, 160),
      email: cleanOptionalField(rec.email, 254),
      password: cleanOptionalField(rec.password, 256),
      website: safeWebsite,
      phoneNumber: cleanOptionalField(rec.phoneNumber ?? rec.phone, 64),
      recoveryInfo: cleanOptionalField(rec.recoveryInfo, 256),
      bankName: cleanOptionalField(rec.bankName, 160),
      accountHolder: cleanOptionalField(rec.accountHolder, 160),
      accountNumber: cleanOptionalField(rec.accountNumber, 128),
      routingNumber: cleanOptionalField(rec.routingNumber, 64),
      routingOrBranch: cleanOptionalField(rec.routingOrBranch ?? rec.branch, 160),
      iban: cleanOptionalField(rec.iban, 64),
      swiftBic: cleanOptionalField(rec.swiftBic ?? rec.swift, 64),
      cardNumber: cleanOptionalField(rec.cardNumber, 64),
      pinOrPassword: cleanOptionalField(rec.pinOrPassword, 128),
      codeLanguage: cleanOptionalField(rec.codeLanguage, 64),
      secretValue: cleanOptionalField(rec.secretValue, 1024),
      entryDate: cleanOptionalField(rec.entryDate, 64),
      mood: cleanOptionalField(rec.mood, 64),
      content: cleanOptionalField(rec.notes ?? rec.content, 4000),
      unstructured: Boolean(rec.uncertain) || !validCat,
      fieldConfidence: cleanFieldConfidence(rec.fieldConfidence),
    });

    const hasContent = Boolean(
      sanitized.title ||
        sanitized.name ||
        sanitized.platform ||
        sanitized.provider ||
        sanitized.username ||
        sanitized.email ||
        sanitized.password ||
        sanitized.website ||
        sanitized.phoneNumber ||
        sanitized.bankName ||
        sanitized.accountHolder ||
        sanitized.accountNumber ||
        sanitized.routingNumber ||
        sanitized.routingOrBranch ||
        sanitized.iban ||
        sanitized.swiftBic ||
        sanitized.cardNumber ||
        sanitized.pinOrPassword ||
        sanitized.secretValue ||
        sanitized.content
    );
    if (hasContent) {
      entries.push(sanitized);
    }
  }

  return { entries, truncated };
}

export function classifyGeminiPhotoError(error: unknown): {
  status: number;
  code: PhotoImportApiErrorCode;
} {
  const statusNum =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : NaN;
  const message = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();

  if (
    statusNum === 429 ||
    message.includes('resource_exhausted') ||
    message.includes('quota') ||
    message.includes('rate limit')
  ) {
    return { status: 429, code: 'gemini_quota_exceeded' };
  }

  if (
    statusNum === 401 ||
    statusNum === 403 ||
    message.includes('permission_denied') ||
    message.includes('api_key_invalid') ||
    message.includes('api key not valid') ||
    message.includes('billing') ||
    message.includes('paid')
  ) {
    return { status: 503, code: 'gemini_billing_or_key_error' };
  }

  return { status: 502, code: 'extraction_failed' };
}

export interface HandlePhotoImportOptions {
  clientIp?: string;
  apiKey?: string;
  extractViaModel?: (mimeType: string, cleanBase64: string) => Promise<string>;
}

export async function handlePhotoImportRequest(
  payload: PhotoImportPayload,
  options: HandlePhotoImportOptions = {}
): Promise<{ status: number; body: PhotoImportApiResponse }> {
  const clientIp = options.clientIp ?? 'local';
  if (!checkPhotoImportRateLimit(clientIp)) {
    return { status: 429, body: { ok: false, code: 'rate_limited' } };
  }

  const validation = validatePhotoImportRequestPayload(payload);
  if (!validation.ok) {
    return { status: validation.status, body: { ok: false, code: validation.code } };
  }

  if (options.extractViaModel) {
    try {
      const rawJson = await options.extractViaModel(validation.mimeType, validation.cleanBase64);
      const { entries, truncated } = sanitizeGeminiPhotoExtractionOutput(rawJson);
      return {
        status: 200,
        body: { ok: true, model: PHOTO_IMPORT_GEMINI_MODEL, entries, truncated },
      };
    } catch (error) {
      const classified = classifyGeminiPhotoError(error);
      return { status: classified.status, body: { ok: false, code: classified.code } };
    }
  }

  const apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    return { status: 503, body: { ok: false, code: 'gemini_not_configured' } };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: PHOTO_IMPORT_GEMINI_MODEL,
      system_instruction: PHOTO_EXTRACTION_SYSTEM_INSTRUCTION,
      input: [
        {
          type: 'image',
          mime_type: validation.mimeType as
            | 'image/png'
            | 'image/jpeg'
            | 'image/webp'
            | 'image/heic'
            | 'image/heif',
          data: validation.cleanBase64,
        },
        {
          type: 'text',
          text: 'Extract all clearly visible login, account, bank, code/token, diary, or note entries from this image into the JSON schema. Copy values verbatim and do not invent missing fields.',
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: STRUCTURED_EXTRACTION_SCHEMA,
      },
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() ?? '';
    const { entries, truncated } = sanitizeGeminiPhotoExtractionOutput(rawText);

    return {
      status: 200,
      body: {
        ok: true,
        model: PHOTO_IMPORT_GEMINI_MODEL,
        entries,
        truncated,
      },
    };
  } catch (error) {
    const classified = classifyGeminiPhotoError(error);
    return { status: classified.status, body: { ok: false, code: classified.code } };
  }
}

export interface HandleSmartTextImportOptions {
  clientIp?: string;
  apiKey?: string;
  extractViaModel?: (text: string) => Promise<string>;
}

export async function handleSmartTextImportRequest(
  payload: SmartTextImportPayload,
  options: HandleSmartTextImportOptions = {}
): Promise<{ status: number; body: PhotoImportApiResponse }> {
  const clientIp = options.clientIp ?? 'local';
  if (!checkPhotoImportRateLimit(clientIp)) {
    return { status: 429, body: { ok: false, code: 'rate_limited' } };
  }

  const validation = validateSmartTextRequestPayload(payload);
  if (!validation.ok) {
    return { status: validation.status, body: { ok: false, code: validation.code } };
  }

  if (options.extractViaModel) {
    try {
      const rawJson = await options.extractViaModel(validation.text);
      const { entries, truncated } = sanitizeGeminiPhotoExtractionOutput(rawJson);
      return {
        status: 200,
        body: { ok: true, model: PHOTO_IMPORT_GEMINI_MODEL, entries, truncated },
      };
    } catch (error) {
      const classified = classifyGeminiPhotoError(error);
      return { status: classified.status, body: { ok: false, code: classified.code } };
    }
  }

  const apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    return { status: 503, body: { ok: false, code: 'gemini_not_configured' } };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: PHOTO_IMPORT_GEMINI_MODEL,
      system_instruction: SMART_TEXT_SYSTEM_INSTRUCTION,
      input: validation.text,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: STRUCTURED_EXTRACTION_SCHEMA,
      },
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() ?? '';
    const { entries, truncated } = sanitizeGeminiPhotoExtractionOutput(rawText);

    return {
      status: 200,
      body: {
        ok: true,
        model: PHOTO_IMPORT_GEMINI_MODEL,
        entries,
        truncated,
      },
    };
  } catch (error) {
    const classified = classifyGeminiPhotoError(error);
    return { status: classified.status, body: { ok: false, code: classified.code } };
  }
}
