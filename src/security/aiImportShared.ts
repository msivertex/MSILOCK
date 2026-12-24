/**
 * Pure, runtime-agnostic AI Import constants, URL sanitizer, and raw item shape
 * shared between the browser client (`src/security/aiImport.ts`) and server-side
 * photo extraction endpoints (`server/photoImportApi.ts` + Vercel `api/ai-import/*`).
 *
 * Intentionally has zero React, UI, or DOM dependencies so Vercel Node serverless
 * bundles stay minimal and fast.
 */

export const MAX_AI_IMPORT_TEXT_CHARS = 200_000;
export const MAX_AI_IMPORT_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_AI_IMPORT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_AI_IMPORT_CANDIDATES = 200;

export const ALLOWED_AI_TEXT_EXTENSIONS = ['.txt', '.csv', '.json'] as const;
export const ALLOWED_AI_IMAGE_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.heic',
  '.heif',
] as const;
export const ALLOWED_AI_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
] as const;

export interface RawAiImportItem {
  explicitCategory?: string;
  title?: string;
  platform?: string;
  provider?: string;
  username?: string;
  email?: string;
  password?: string;
  website?: string;
  phoneNumber?: string;
  recoveryInfo?: string;
  bankName?: string;
  accountHolder?: string;
  accountNumber?: string;
  cardNumber?: string;
  routingOrBranch?: string;
  pinOrPassword?: string;
  codeLanguage?: string;
  secretValue?: string;
  entryDate?: string;
  mood?: string;
  content?: string;
  unstructured?: boolean;
}

/**
 * Only allows http:// or https:// URLs. Rejects javascript:, data:, vbscript:, file:, etc.
 */
export function sanitizeAiImportUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return undefined;
  }
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return undefined;
    }
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return undefined;
  } catch {
    return undefined;
  }
}
