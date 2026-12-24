import { GoogleGenAI } from '@google/genai';
import {
  ALLOWED_AI_IMAGE_MIMES,
  MAX_AI_IMPORT_CANDIDATES,
  MAX_AI_IMPORT_IMAGE_BYTES,
  sanitizeAiImportUrl,
  type RawAiImportItem,
} from '../src/security/aiImportShared';

export const PHOTO_IMPORT_GEMINI_MODEL = 'gemini-helium';

const ALLOWED_CATEGORIES = new Set(['social', 'email', 'bank', 'code', 'diary', 'note']);

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const rateLimitBuckets = new Map<string, number[]>();

export type PhotoImportApiErrorCode =
  | 'method_not_allowed'
  | 'invalid_content_type'
  | 'invalid_request'
  | 'empty_file'
  | 'image_too_large'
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

const PHOTO_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    entries: {
      type: 'array',
      description: 'List of vault entries clearly visible in the image.',
      items: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ['social', 'email', 'bank', 'code', 'diary', 'note'],
            description: 'Best matching existing MSI LOCK category.',
          },
          title: { type: 'string', description: 'Short entry title or service name visible in image.' },
          platform: { type: 'string', description: 'Social platform name if visible.' },
          provider: { type: 'string', description: 'Email provider name if visible.' },
          username: { type: 'string', description: 'Username or login ID if visible.' },
          email: { type: 'string', description: 'Email address if visible.' },
          password: { type: 'string', description: 'Password ONLY if explicitly visible in the image.' },
          website: { type: 'string', description: 'HTTP/HTTPS website URL if visible.' },
          phoneNumber: { type: 'string', description: 'Phone number if visible.' },
          recoveryInfo: { type: 'string', description: 'Recovery email/phone/info if visible.' },
          bankName: { type: 'string', description: 'Bank or card institution name if visible.' },
          accountHolder: { type: 'string', description: 'Account holder name if visible.' },
          accountNumber: { type: 'string', description: 'Bank account number if visible.' },
          cardNumber: { type: 'string', description: 'Card number if visible.' },
          routingOrBranch: { type: 'string', description: 'Routing number, SWIFT, or branch if visible.' },
          pinOrPassword: { type: 'string', description: 'Bank PIN or password ONLY if explicitly visible.' },
          codeLanguage: { type: 'string', description: 'Programming language or token type if visible.' },
          secretValue: { type: 'string', description: 'API key, token, or secret snippet ONLY if explicitly visible.' },
          entryDate: { type: 'string', description: 'Diary date if visible.' },
          mood: { type: 'string', description: 'Diary mood if visible.' },
          notes: { type: 'string', description: 'Remaining visible note text or details.' },
          uncertain: {
            type: 'boolean',
            description: 'True if handwriting/text is blurry, partial, or category is uncertain.',
          },
        },
        required: ['category'],
      },
    },
  },
  required: ['entries'],
};

const PHOTO_EXTRACTION_SYSTEM_INSTRUCTION = [
  'You are an OCR extraction engine for MSI LOCK, a personal password and encrypted note vault.',
  'Read the provided image (English, Bangla, or mixed) and extract ONLY entries whose text is clearly visible in the image.',
  'STRICT RULES:',
  '1. NEVER invent, guess, autocomplete, or fabricate any password, PIN, username, email, account number, API key, or URL that is not visibly written in the image.',
  '2. Omit any field that is not visibly present (do not write "N/A", "none", or placeholders).',
  '3. Choose "category" strictly from: social, email, bank, code, diary, note.',
  '4. Set "uncertain": true whenever text is blurry, ambiguous, partial, or the category is not obvious.',
  '5. If the image contains no readable account/credential/note entries, return { "entries": [] }.',
  '6. Return strictly valid JSON matching the provided schema.',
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
  // Keep map bounded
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

  // Quick pre-decode base64 size cap (~6.9 MB base64 max for 5 MB binary)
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

function cleanOptionalField(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^(n\/a|none|null|undefined|-)$/i.test(trimmed)) return undefined;
  return trimmed.slice(0, maxLen);
}

/**
 * Validates and sanitizes raw structured JSON output returned by Gemini vision.
 * Caps candidate count, enforces existing categories only, strips unsafe URLs,
 * and drops empty objects without ever inventing credentials.
 */
export function sanitizeGeminiPhotoExtractionOutput(rawJsonText: string): {
  entries: RawAiImportItem[];
  truncated: boolean;
} {
  const trimmed = (rawJsonText ?? '').trim();
  if (!trimmed) {
    return { entries: [], truncated: false };
  }

  // Strip optional markdown code fences if a model ever wraps JSON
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
    const validCat = ALLOWED_CATEGORIES.has(rawCat) ? rawCat : undefined;
    const safeWebsite = sanitizeAiImportUrl(
      typeof rec.website === 'string'
        ? rec.website
        : typeof rec.url === 'string'
          ? rec.url
          : undefined
    );

    const sanitized: RawAiImportItem = {
      explicitCategory: validCat ?? 'note',
      title: cleanOptionalField(rec.title, 160),
      platform: cleanOptionalField(rec.platform, 80),
      provider: cleanOptionalField(rec.provider, 80),
      username: cleanOptionalField(rec.username, 160),
      email: cleanOptionalField(rec.email, 254),
      password: cleanOptionalField(rec.password, 256),
      website: safeWebsite,
      phoneNumber: cleanOptionalField(rec.phoneNumber, 64),
      recoveryInfo: cleanOptionalField(rec.recoveryInfo, 256),
      bankName: cleanOptionalField(rec.bankName, 160),
      accountHolder: cleanOptionalField(rec.accountHolder, 160),
      accountNumber: cleanOptionalField(rec.accountNumber, 128),
      cardNumber: cleanOptionalField(rec.cardNumber, 64),
      routingOrBranch: cleanOptionalField(rec.routingOrBranch, 160),
      pinOrPassword: cleanOptionalField(rec.pinOrPassword, 128),
      codeLanguage: cleanOptionalField(rec.codeLanguage, 64),
      secretValue: cleanOptionalField(rec.secretValue, 1024),
      entryDate: cleanOptionalField(rec.entryDate, 64),
      mood: cleanOptionalField(rec.mood, 64),
      content: cleanOptionalField(rec.notes ?? rec.content, 4000),
      unstructured: Boolean(rec.uncertain) || !validCat,
    };

    const hasContent = Boolean(
      sanitized.title ||
        sanitized.platform ||
        sanitized.provider ||
        sanitized.username ||
        sanitized.email ||
        sanitized.password ||
        sanitized.website ||
        sanitized.phoneNumber ||
        sanitized.bankName ||
        sanitized.accountNumber ||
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
          text: 'Extract all clearly visible login, account, bank, code/token, diary, or note entries from this image into the JSON schema. Do not invent any missing fields.',
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PHOTO_EXTRACTION_SCHEMA,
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
