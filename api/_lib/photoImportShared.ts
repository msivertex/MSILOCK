/**
 * Zero-dependency shared constants and URL sanitizer for Vercel Node ESM
 * functions inside `api/` (private `_lib` folder is never exposed as a route).
 */

export const PHOTO_IMPORT_GEMINI_MODEL = 'gemini-helium';

export const MAX_AI_IMPORT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_AI_IMPORT_CANDIDATES = 200;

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
