/**
 * Pure, runtime-agnostic Smart Add Old Document constants, URL sanitizer,
 * bilingual (EN/BN) label parser, Facebook/Bank smart normalizer, and conflict detector
 * shared across paste, file (.txt/.csv/.json), photo, and AI extraction paths.
 *
 * Intentionally has zero React, UI, or DOM dependencies.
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

export type AiFieldConfidence = 'high' | 'medium' | 'low';

export type AiConflictField =
  | 'password'
  | 'pinOrPassword'
  | 'secretValue'
  | 'email'
  | 'registrationContact'
  | 'username'
  | 'accountNumber'
  | 'routingNumber'
  | 'phoneNumber';

export interface AiFieldConflict {
  field: AiConflictField;
  values: string[];
}

export interface RawAiImportItem {
  explicitCategory?: string;
  title?: string;
  name?: string;
  platform?: string;
  provider?: string;
  registrationContact?: string;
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
  routingNumber?: string;
  routingOrBranch?: string;
  iban?: string;
  swiftBic?: string;
  pinOrPassword?: string;
  codeLanguage?: string;
  secretValue?: string;
  entryDate?: string;
  mood?: string;
  content?: string;
  unstructured?: boolean;
  fieldConfidence?: Partial<Record<string, AiFieldConfidence>>;
  fieldConflicts?: AiFieldConflict[];
  extraUncertaintyReasons?: string[];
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

export type NormalizedCredentialField = 'password' | 'email' | 'username';

export type SmartLabelField =
  | 'password'
  | 'email'
  | 'username'
  | 'name'
  | 'accountHolder'
  | 'title'
  | 'platform'
  | 'provider'
  | 'category'
  | 'facebook'
  | 'bankName'
  | 'accountNumber'
  | 'routingNumber'
  | 'branch'
  | 'iban'
  | 'swiftBic'
  | 'cardNumber'
  | 'pin'
  | 'phoneNumber'
  | 'website'
  | 'recoveryInfo'
  | 'secretValue'
  | 'codeLanguage'
  | 'entryDate'
  | 'mood'
  | 'notes';

const LEADING_LIST_PREFIX_REGEX = /^\s*(?:(?:[-*•▪▸›–—·>]|\d+[.)]|[০-৯]+[.)])\s+)+/;

// Bilingual (EN/BN) label patterns with common typos and both NFC & decomposed Bangla য়/য়.
// Longer multi-word / hyphenated labels come first so the FIRST separator after the full label
// is stripped while inner separators inside the value (-, :, =) stay intact.
const PASSWORD_LABEL_SRC =
  'password|passwrod|pasword|passward|passwd|passphrase|pass|pwd|pswd|পাসও(?:\\u09af\\u09bc|\\u09df)ার্ড|পাসও(?:\\u09af\\u09bc|\\u09df)াড|পাস';
const EMAIL_LABEL_SRC =
  'email\\s*address|mail\\s*address|e-mail|e\\s+mail|email|emial|emai|mail|ই-মেইল|ইমেইল|মেইল';
const USERNAME_LABEL_SRC =
  'facebook\\s*username|fb\\s*username|facebook\\s*id|fb\\s*id|profile\\s*name|user\\s*name|user\\s*id|username|usrname|usernmae|usename|userid|user|login\\s*id|login|handle|ইউজার\\s*নেম|ইউজারনেম|ব্যবহারকারীর\\s*নাম|ফেসবুক\\s*আইডি|ফেসবুক\\s*নাম';

const ACCOUNT_NUMBER_LABEL_SRC =
  'account\\s*number|account\\s*no\\.?|account\\s*#|acct\\s*number|acct\\s*no\\.?|acct|a\\/c\\s*no\\.?|a\\/c|acc\\s*no\\.?|acount\\s*number|acount|account|অ্যাকাউন্ট\\s*নম্বর|অ্যাকাউন্ট\\s*নং|একাউন্ট\\s*নম্বর|একাউন্ট\\s*নং|অ্যাকাউন্ট|একাউন্ট|হিসাব\\s*নম্বর|হিসাব\\s*নং';
const ROUTING_NUMBER_LABEL_SRC =
  'routing\\s*number|routing\\s*no\\.?|routing\\s*#|aba\\s*routing|routing|roting|routng|aba|rtn|রাউটিং\\s*নম্বর|রাউটিং\\s*নং|রাউটিং';
const BRANCH_LABEL_SRC = 'branch\\s*name|branch|ব্রাঞ্চ\\s*নাম|ব্রাঞ্চ|শাখার\\s*নাম|শাখা';
const IBAN_LABEL_SRC = 'iban|আইবিএএন';
const SWIFT_LABEL_SRC = 'swift\\s*\\/\\s*bic|swift\\s*code|bic\\s*code|swift|bic|সুইফট\\s*কোড|সুইফট';
const BANK_NAME_LABEL_SRC = 'bank\\s*name|bank|ব্যাংকের\\s*নাম|ব্যাংক\\s*নাম|ব্যাংক';
const ACCOUNT_HOLDER_LABEL_SRC =
  'account\\s*holder\\s*name|account\\s*holder|holder\\s*name|holder|owner|অ্যাকাউন্ট\\s*হোল্ডার|একাউন্ট\\s*হোল্ডার|হোল্ডার';
const NAME_LABEL_SRC = 'full\\s*name|person\\s*name|name|নাম';
const CARD_LABEL_SRC = 'debit\\s*card|credit\\s*card|card\\s*number|card\\s*no\\.?|card|কার্ড\\s*নম্বর|কার্ড\\s*নং|কার্ড';
const PIN_LABEL_SRC = 'atm\\s*pin|pin\\s*number|pin\\s*code|passcode|pin|এটিএম\\s*পিন|পিন\\s*নম্বর|পিন';
const PHONE_LABEL_SRC =
  'phone\\s*number|phone\\s*no\\.?|mobile\\s*number|mobile\\s*no\\.?|contact\\s*no\\.?|phone|mobile|cell|tel|phn|ফোন\\s*নম্বর|ফোন\\s*নং|ফোন|মোবাইল\\s*নম্বর|মোবাইল\\s*নং|মোবাইল';
const WEBSITE_LABEL_SRC =
  'website\\s*url|web\\s*address|website|url|uri|web|link|domain|ও(?:\\u09af\\u09bc|\\u09df)েবসাইট|লিংক';
const FACEBOOK_LABEL_SRC = 'facebook|fb|ফেসবুক';
const TITLE_LABEL_SRC = 'title|service|site|account\\s*name|শিরোনাম|সাইট';
const PLATFORM_LABEL_SRC = 'platform|app|social|প্ল্যাটফর্ম';
const PROVIDER_LABEL_SRC = 'mail\\s*provider|provider|প্রোভাইডার';
const CATEGORY_LABEL_SRC = 'category|type|folder|ক্যাটাগরি';
const RECOVERY_LABEL_SRC = 'recovery\\s*info|recovery\\s*email|backup\\s*email|recovery|রিকভারি';
const SECRET_LABEL_SRC = 'api\\s*key|api_key|access\\s*token|secret\\s*key|secret|token|টোকেন|কী';
const CODE_LANG_LABEL_SRC = 'code\\s*language|language|lang';
const DATE_LABEL_SRC = 'entry\\s*date|date|তারিখ';
const MOOD_LABEL_SRC = 'mood|অনুভূতি';
const NOTES_LABEL_SRC = 'notes|note|memo|comments|comment|description|নোট|মন্তব্য';

const SEP_SRC = '[:=\\-\\u2013\\u2014]';

const PASSWORD_LABEL_LINE_REGEX = new RegExp(`^(?:${PASSWORD_LABEL_SRC})\\s*${SEP_SRC}\\s*(.*)$`, 'i');
const EMAIL_LABEL_LINE_REGEX = new RegExp(`^(?:${EMAIL_LABEL_SRC})\\s*${SEP_SRC}\\s*(.*)$`, 'i');
const USERNAME_LABEL_LINE_REGEX = new RegExp(`^(?:${USERNAME_LABEL_SRC})\\s*${SEP_SRC}\\s*(.*)$`, 'i');

const SMART_LABEL_PATTERNS: readonly { field: SmartLabelField; regex: RegExp; danglingRegex: RegExp }[] = [
  { field: 'password', src: PASSWORD_LABEL_SRC },
  { field: 'email', src: EMAIL_LABEL_SRC },
  { field: 'username', src: USERNAME_LABEL_SRC },
  { field: 'accountNumber', src: ACCOUNT_NUMBER_LABEL_SRC },
  { field: 'routingNumber', src: ROUTING_NUMBER_LABEL_SRC },
  { field: 'branch', src: BRANCH_LABEL_SRC },
  { field: 'iban', src: IBAN_LABEL_SRC },
  { field: 'swiftBic', src: SWIFT_LABEL_SRC },
  { field: 'bankName', src: BANK_NAME_LABEL_SRC },
  { field: 'accountHolder', src: ACCOUNT_HOLDER_LABEL_SRC },
  { field: 'cardNumber', src: CARD_LABEL_SRC },
  { field: 'pin', src: PIN_LABEL_SRC },
  { field: 'phoneNumber', src: PHONE_LABEL_SRC },
  { field: 'website', src: WEBSITE_LABEL_SRC },
  { field: 'facebook', src: FACEBOOK_LABEL_SRC },
  { field: 'name', src: NAME_LABEL_SRC },
  { field: 'title', src: TITLE_LABEL_SRC },
  { field: 'platform', src: PLATFORM_LABEL_SRC },
  { field: 'provider', src: PROVIDER_LABEL_SRC },
  { field: 'category', src: CATEGORY_LABEL_SRC },
  { field: 'recoveryInfo', src: RECOVERY_LABEL_SRC },
  { field: 'secretValue', src: SECRET_LABEL_SRC },
  { field: 'codeLanguage', src: CODE_LANG_LABEL_SRC },
  { field: 'entryDate', src: DATE_LABEL_SRC },
  { field: 'mood', src: MOOD_LABEL_SRC },
  { field: 'notes', src: NOTES_LABEL_SRC },
].map(({ field, src }) => ({
  field: field as SmartLabelField,
  regex: new RegExp(`^(?:${src})\\s*${SEP_SRC}\\s*(.*)$`, 'i'),
  danglingRegex: new RegExp(`^(?:${src})\\s*${SEP_SRC}?\\s*$`, 'i'),
}));

export const SMART_EMAIL_SHAPE_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
export const SMART_URL_SHAPE_REGEX = /\bhttps?:\/\/[^\s,;|]+/i;
const SMART_DOMAIN_URL_REGEX =
  /\b(?:www\.|m\.|mbasic\.)?(?:facebook\.com|fb\.com|fb\.me|instagram\.com|x\.com|twitter\.com|linkedin\.com|github\.com|youtube\.com|gmail\.com|[a-z0-9-]+\.(?:com|org|net|io|co|gov|edu|bd|uk|me|app|dev))(?:\/[^\s,;|]*)?/i;

const FACEBOOK_URL_EXTRACT_REGEX =
  /(?:https?:\/\/)?(?:www\.|m\.|mbasic\.)?(?:facebook\.com|fb\.com|fb\.me)\/([^\s,;|?#]+)(?:\?([^\s,;|#]+))?/i;
const FACEBOOK_RESERVED_PATHS = new Set([
  'login',
  'login.php',
  'home',
  'home.php',
  'pages',
  'groups',
  'share',
  'sharer.php',
  'watch',
  'photo',
  'photo.php',
  'reel',
  'reels',
  'stories',
  'marketplace',
  'messages',
  'notifications',
  'settings',
  'help',
]);

const BARE_FACEBOOK_HEADING_REGEX = /^(?:facebook|fb|ফেসবুক)(?:\s+(?:account|login|profile|id|অ্যাকাউন্ট|লগইন|আইডি))?$/i;
const INLINE_FACEBOOK_HANDLE_REGEX = /^(?:facebook|fb|ফেসবুক)\s+([^\s,;|]+)$/i;
const BANK_NAME_HINT_REGEX = /(?:^|\s)(?:bank|ব্যাংক)(?:\s|$|[.,])/i;

export function stripLeadingListPrefix(line: string): string {
  return line.replace(LEADING_LIST_PREFIX_REGEX, '').trim();
}

/**
 * Parses a single line starting with a known Password / Email / Username label
 * (English, Bangla, or common typos) followed by its FIRST separator (-, –, —, :, =).
 * Preserves any inner separators inside the remaining value.
 */
export function parseLabelledCredentialLine(
  line: string
): { field: NormalizedCredentialField; value: string } | null {
  const cleaned = stripLeadingListPrefix(line).normalize('NFC');
  if (!cleaned) return null;

  const passMatch = PASSWORD_LABEL_LINE_REGEX.exec(cleaned);
  if (passMatch) {
    return { field: 'password', value: passMatch[1].trim() };
  }

  const emailMatch = EMAIL_LABEL_LINE_REGEX.exec(cleaned);
  if (emailMatch) {
    return { field: 'email', value: emailMatch[1].trim() };
  }

  const userMatch = USERNAME_LABEL_LINE_REGEX.exec(cleaned);
  if (userMatch) {
    return { field: 'username', value: userMatch[1].trim() };
  }

  return null;
}

/**
 * Parses ANY supported smart label line (Password, Email, Username, Bank, Account,
 * Routing, Branch, IBAN, SWIFT, Facebook, Name, Phone, Website, etc.).
 */
export function parseSmartLabelledLine(
  line: string
): { field: SmartLabelField; value: string } | null {
  const cleaned = stripLeadingListPrefix(line).normalize('NFC');
  if (!cleaned) return null;

  for (const pattern of SMART_LABEL_PATTERNS) {
    const match = pattern.regex.exec(cleaned);
    if (match) {
      return { field: pattern.field, value: match[1].trim() };
    }
  }
  return null;
}

/**
 * Detects a label-only line (e.g. "Passwrod:", "Email -", "পাসওয়ার্ড:") whose
 * value appears on the very next line.
 */
export function parseDanglingLabelLine(line: string): SmartLabelField | null {
  const cleaned = stripLeadingListPrefix(line).normalize('NFC');
  if (!cleaned) return null;
  // Require either a trailing separator OR an unambiguous single-purpose label
  // so an ordinary single word like "Bank" isn't falsely treated unless it matches
  // a known field label cleanly.
  for (const pattern of SMART_LABEL_PATTERNS) {
    if (pattern.danglingRegex.test(cleaned)) {
      return pattern.field;
    }
  }
  return null;
}

/**
 * Extracts Facebook platform/website/handle from a URL or inline segment like
 * "facebook dummy.fb.user", "FB: dummy.fb.user", "https://facebook.com/dummy.fb.user", or "ফেসবুক".
 */
export function extractFacebookSignal(rawText: string): {
  matched: boolean;
  website?: string;
  username?: string;
  email?: string;
  phoneNumber?: string;
} {
  const cleaned = stripLeadingListPrefix(rawText).normalize('NFC');
  if (!cleaned) return { matched: false };

  // 1) Facebook URL anywhere in the segment
  const urlMatch = FACEBOOK_URL_EXTRACT_REGEX.exec(cleaned);
  if (urlMatch) {
    const rawUrl = urlMatch[0];
    const safeWebsite = sanitizeAiImportUrl(rawUrl) ?? 'https://facebook.com/';
    const seg = (urlMatch[1] ?? '').replace(/\/+$/, '').trim();
    const query = urlMatch[2] ?? '';
    let username: string | undefined;
    if (seg.toLowerCase() === 'profile.php') {
      const idMatch = /(?:^|&)id=([^&\s]+)/i.exec(query);
      if (idMatch && idMatch[1]) {
        username = idMatch[1].trim();
      }
    } else if (seg && !FACEBOOK_RESERVED_PATHS.has(seg.toLowerCase())) {
      username = seg.replace(/^@/, '');
    }
    return { matched: true, website: safeWebsite, username };
  }

  // 2) Bare heading: "Facebook" / "ফেসবুক" / "FB"
  if (BARE_FACEBOOK_HEADING_REGEX.test(cleaned)) {
    return { matched: true, website: 'https://facebook.com/' };
  }

  // 3) Labelled form: "Facebook: value" / "FB - value" / "ফেসবুক - value"
  const fbLabelMatch = new RegExp(`^(?:${FACEBOOK_LABEL_SRC})\\s*${SEP_SRC}\\s*(.+)$`, 'i').exec(cleaned);
  if (fbLabelMatch) {
    const rest = fbLabelMatch[1].trim();
    const nestedUrl = FACEBOOK_URL_EXTRACT_REGEX.exec(rest);
    if (nestedUrl) {
      return extractFacebookSignal(rest);
    }
    const emailMatch = SMART_EMAIL_SHAPE_REGEX.exec(rest);
    if (emailMatch && emailMatch[0] === rest) {
      return { matched: true, website: 'https://facebook.com/', email: rest };
    }
    if (isClearPhoneShape(rest)) {
      return { matched: true, website: 'https://facebook.com/', phoneNumber: rest };
    }
    const handle = rest.replace(/^@/, '').trim();
    return {
      matched: true,
      website: 'https://facebook.com/',
      username: handle || undefined,
    };
  }

  // 4) Space-separated inline handle: "facebook dummy.fb.user" / "ফেসবুক dummy_fb"
  const inlineMatch = INLINE_FACEBOOK_HANDLE_REGEX.exec(cleaned);
  if (inlineMatch) {
    const token = inlineMatch[1].trim();
    if (SMART_EMAIL_SHAPE_REGEX.test(token)) {
      return { matched: true, website: 'https://facebook.com/', email: token };
    }
    if (isClearPhoneShape(token)) {
      return { matched: true, website: 'https://facebook.com/', phoneNumber: token };
    }
    const nestedUrl = FACEBOOK_URL_EXTRACT_REGEX.exec(token);
    if (nestedUrl) {
      return extractFacebookSignal(token);
    }
    return {
      matched: true,
      website: 'https://facebook.com/',
      username: token.replace(/^@/, ''),
    };
  }

  return { matched: false };
}

/**
 * Returns true only for unmistakably phone-shaped values (international +prefix,
 * formatted phone with dashes/parens, or BD mobile 01[3-9]xxxxxxxx).
 * Rejects bare bank account/routing numbers.
 */
export function isClearPhoneShape(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^\+\d[\d\s\-().]{7,18}\d$/.test(trimmed)) return true;
  if (/^01[3-9]\d{8}$/.test(trimmed.replace(/[\s-]/g, ''))) return true;
  if (/^\(\d{3}\)\s*\d{3}[\s-]\d{4}$/.test(trimmed)) return true;
  return false;
}

/**
 * Strips a leading field label + first separator (-, –, —, :, =) from an
 * already-extracted field value, preserving inner separators inside the actual value.
 */
export function stripLeadingFieldLabel(
  field: NormalizedCredentialField,
  rawValue: string | undefined
): string | undefined {
  if (typeof rawValue !== 'string') return undefined;
  const trimmed = rawValue.trim();
  if (!trimmed) return undefined;

  const parsed = parseLabelledCredentialLine(trimmed);
  if (parsed && parsed.field === field) {
    return parsed.value || undefined;
  }
  return trimmed;
}

function stripLeadingSpecificLabel(
  allowedFields: readonly SmartLabelField[],
  rawValue: string | undefined
): string | undefined {
  if (typeof rawValue !== 'string') return undefined;
  const trimmed = rawValue.trim();
  if (!trimmed) return undefined;
  const parsed = parseSmartLabelledLine(trimmed);
  if (parsed && allowedFields.includes(parsed.field)) {
    return parsed.value || undefined;
  }
  return trimmed;
}

export function setFieldWithConflict(
  target: RawAiImportItem,
  field: AiConflictField,
  incomingValue: string | undefined,
  confidence: AiFieldConfidence = 'high'
): void {
  const clean = (incomingValue ?? '').trim();
  if (!clean) return;

  const current = (target[field] ?? '').trim();
  if (!current) {
    target[field] = clean;
    if (!target.fieldConfidence) target.fieldConfidence = {};
    if (!target.fieldConfidence[field]) {
      target.fieldConfidence[field] = confidence;
    }
    return;
  }

  if (current === clean) {
    return;
  }

  // Distinct value for the same field -> record conflict so nothing is silently lost
  if (!target.fieldConflicts) target.fieldConflicts = [];
  let conflict = target.fieldConflicts.find((c) => c.field === field);
  if (!conflict) {
    conflict = { field, values: [current] };
    target.fieldConflicts.push(conflict);
  }
  if (!conflict.values.includes(clean)) {
    conflict.values.push(clean);
  }
  // Preserve the existing primary value (do not silently overwrite) while surfacing all distinct values for user review
  if (!target.fieldConfidence) target.fieldConfidence = {};
  target.fieldConfidence[field] = 'low';
  if (!target.extraUncertaintyReasons) target.extraUncertaintyReasons = [];
  if (!target.extraUncertaintyReasons.includes('conflicting_values')) {
    target.extraUncertaintyReasons.push('conflicting_values');
  }
}

export function applySmartFieldValue(
  target: RawAiImportItem,
  field: SmartLabelField,
  rawVal: string,
  confidence: AiFieldConfidence = 'high'
): boolean {
  const v = rawVal.trim();
  if (!v) return false;

  switch (field) {
    case 'password':
      setFieldWithConflict(target, 'password', v, confidence);
      return true;
    case 'email': {
      const stripped = stripLeadingFieldLabel('email', v) ?? v;
      setFieldWithConflict(target, 'email', stripped, confidence);
      return true;
    }
    case 'username': {
      const fb = extractFacebookSignal(v);
      if (fb.matched) {
        target.platform = target.platform || 'Facebook';
        if (fb.website && !target.website) target.website = fb.website;
        if (fb.username) setFieldWithConflict(target, 'username', fb.username, confidence);
        if (fb.email) setFieldWithConflict(target, 'email', fb.email, confidence);
        if (fb.phoneNumber) setFieldWithConflict(target, 'phoneNumber', fb.phoneNumber, confidence);
        return true;
      }
      setFieldWithConflict(target, 'username', v, confidence);
      return true;
    }
    case 'facebook': {
      target.platform = 'Facebook';
      const fb = extractFacebookSignal(`facebook: ${v}`);
      if (fb.website && !target.website) target.website = fb.website;
      if (fb.username) setFieldWithConflict(target, 'username', fb.username, confidence);
      if (fb.email) setFieldWithConflict(target, 'email', fb.email, confidence);
      if (fb.phoneNumber) setFieldWithConflict(target, 'phoneNumber', fb.phoneNumber, confidence);
      return true;
    }
    case 'bankName':
      target.bankName = target.bankName || v;
      if (!target.title) target.title = v;
      return true;
    case 'accountHolder':
      target.accountHolder = target.accountHolder || v;
      return true;
    case 'name':
      target.name = target.name || v;
      return true;
    case 'title':
      target.title = target.title || v;
      return true;
    case 'platform':
      target.platform = v;
      if (!target.title) target.title = v;
      return true;
    case 'provider':
      target.provider = v;
      return true;
    case 'category':
      target.explicitCategory = v;
      return true;
    case 'accountNumber':
      setFieldWithConflict(target, 'accountNumber', v, confidence);
      return true;
    case 'routingNumber':
      setFieldWithConflict(target, 'routingNumber', v, confidence);
      return true;
    case 'branch':
      target.routingOrBranch = target.routingOrBranch || v;
      return true;
    case 'iban':
      target.iban = target.iban || v;
      return true;
    case 'swiftBic':
      target.swiftBic = target.swiftBic || v;
      return true;
    case 'cardNumber':
      target.cardNumber = target.cardNumber || v;
      return true;
    case 'pin':
      target.pinOrPassword = target.pinOrPassword || v;
      return true;
    case 'phoneNumber':
      setFieldWithConflict(target, 'phoneNumber', v, confidence);
      return true;
    case 'website': {
      const fb = extractFacebookSignal(v);
      if (fb.matched) {
        target.platform = target.platform || 'Facebook';
        if (fb.website) target.website = fb.website;
        if (fb.username && !target.username) {
          setFieldWithConflict(target, 'username', fb.username, confidence);
        }
        return true;
      }
      target.website = v;
      return true;
    }
    case 'recoveryInfo':
      target.recoveryInfo = target.recoveryInfo || v;
      return true;
    case 'secretValue':
      target.secretValue = target.secretValue || v;
      return true;
    case 'codeLanguage':
      target.codeLanguage = target.codeLanguage || v;
      return true;
    case 'entryDate':
      target.entryDate = target.entryDate || v;
      return true;
    case 'mood':
      target.mood = target.mood || v;
      return true;
    case 'notes':
      target.content = target.content ? `${target.content}\n${v}` : v;
      return true;
    default:
      return false;
  }
}

/**
 * Splits a single messy line into segments on `, `, `;`, `|`, tabs, or ` / `
 * ONLY when the line contains multiple recognizable field/entity signals.
 */
export function splitMessyInlineSegments(line: string): string[] {
  const trimmed = line.trim();
  if (!trimmed) return [];

  // Never split a single pure labelled password line if there are no other field signals
  const hasDelim = /,\s+|\s*;\s*|\s*\|\s*|\t+|\s+\/\s+/.test(trimmed);
  if (!hasDelim) return [trimmed];

  const parts = trimmed
    .split(/,\s+|\s*;\s*|\s*\|\s*|\t+|\s+\/\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (parts.length < 2) return [trimmed];

  let recognizedCount = 0;
  for (const part of parts) {
    if (
      parseSmartLabelledLine(part) ||
      extractFacebookSignal(part).matched ||
      SMART_EMAIL_SHAPE_REGEX.test(part) ||
      SMART_URL_SHAPE_REGEX.test(part) ||
      BANK_NAME_HINT_REGEX.test(part)
    ) {
      recognizedCount += 1;
    }
  }

  // Only split when at least 2 segments carry recognizable signals (or when `|` / `\t` / ` / ` is used with >=1 signal)
  const hasStrongDelim = /\s*\|\s*|\t+|\s+\/\s+/.test(trimmed);
  if (recognizedCount >= 2 || (hasStrongDelim && recognizedCount >= 1)) {
    return parts;
  }

  return [trimmed];
}

function hasBankContext(item: RawAiImportItem): boolean {
  if (item.explicitCategory?.toLowerCase() === 'bank') return true;
  if (
    item.bankName ||
    item.accountNumber ||
    item.routingNumber ||
    item.routingOrBranch ||
    item.iban ||
    item.swiftBic ||
    item.cardNumber ||
    item.pinOrPassword
  ) {
    return true;
  }
  const probe = `${item.title ?? ''} ${item.content ?? ''}`;
  return BANK_NAME_HINT_REGEX.test(probe);
}

function addUncertainty(target: RawAiImportItem, reason: string): void {
  if (!target.extraUncertaintyReasons) target.extraUncertaintyReasons = [];
  if (!target.extraUncertaintyReasons.includes(reason)) {
    target.extraUncertaintyReasons.push(reason);
  }
}

/**
 * Unified smart normalization pipeline run across ALL Add Old Document paths
 * (paste, .txt/.csv/.json files, photo OCR, and Gemini text enrichment):
 * 1. Strips leading EN/BN/typo labels from every structured field.
 * 2. Detects Facebook platform/URL/handles & Bank fields cleanly without swapping account/routing.
 * 3. Reassigns misplaced fields (e.g. email placed in username, labelled lines trapped in Notes).
 * 4. Surfaces conflicts in `fieldConflicts` instead of silently discarding or leaking into Notes.
 * 5. Ensures ONLY genuine unassigned leftover text remains in `content` (Notes).
 */
export function normalizeRawAiImportItem(raw: RawAiImportItem): RawAiImportItem {
  const normalized: RawAiImportItem = {
    ...raw,
    fieldConfidence: raw.fieldConfidence ? { ...raw.fieldConfidence } : undefined,
    fieldConflicts: raw.fieldConflicts
      ? raw.fieldConflicts.map((c) => ({ field: c.field, values: [...c.values] }))
      : undefined,
    extraUncertaintyReasons: raw.extraUncertaintyReasons ? [...raw.extraUncertaintyReasons] : undefined,
    title: stripLeadingSpecificLabel(['title', 'name', 'platform', 'bankName'], raw.title),
    name: stripLeadingSpecificLabel(['name', 'accountHolder'], raw.name),
    platform: stripLeadingSpecificLabel(['platform', 'facebook'], raw.platform),
    provider: stripLeadingSpecificLabel(['provider'], raw.provider),
    password: stripLeadingFieldLabel('password', raw.password),
    pinOrPassword: stripLeadingSpecificLabel(['pin', 'password'], raw.pinOrPassword),
    email: stripLeadingFieldLabel('email', raw.email),
    username: stripLeadingFieldLabel('username', raw.username),
    phoneNumber: stripLeadingSpecificLabel(['phoneNumber'], raw.phoneNumber),
    website: stripLeadingSpecificLabel(['website'], raw.website),
    bankName: stripLeadingSpecificLabel(['bankName'], raw.bankName),
    accountHolder: stripLeadingSpecificLabel(['accountHolder', 'name'], raw.accountHolder),
    accountNumber: stripLeadingSpecificLabel(['accountNumber'], raw.accountNumber),
    routingNumber: stripLeadingSpecificLabel(['routingNumber'], raw.routingNumber),
    routingOrBranch: stripLeadingSpecificLabel(['branch', 'routingNumber'], raw.routingOrBranch),
    iban: stripLeadingSpecificLabel(['iban'], raw.iban),
    swiftBic: stripLeadingSpecificLabel(['swiftBic'], raw.swiftBic),
    cardNumber: stripLeadingSpecificLabel(['cardNumber'], raw.cardNumber),
  };

  // Strip Facebook prefixes/URLs inside username/title/platform/website
  if (normalized.username) {
    const fbInUser = extractFacebookSignal(normalized.username);
    if (fbInUser.matched) {
      normalized.platform = normalized.platform || 'Facebook';
      if (fbInUser.website && !normalized.website) normalized.website = fbInUser.website;
      if (fbInUser.username) {
        normalized.username = fbInUser.username;
      } else if (fbInUser.email) {
        if (!normalized.email) normalized.email = fbInUser.email;
        normalized.username = undefined;
      }
    }
  }

  if (normalized.website) {
    const fbInWeb = extractFacebookSignal(normalized.website);
    if (fbInWeb.matched) {
      normalized.platform = normalized.platform || 'Facebook';
      normalized.website = fbInWeb.website ?? normalized.website;
      if (fbInWeb.username && !normalized.username) {
        normalized.username = fbInWeb.username;
      }
    }
  }

  if (normalized.title) {
    const fbInTitle = extractFacebookSignal(normalized.title);
    if (fbInTitle.matched) {
      normalized.platform = normalized.platform || 'Facebook';
      if (fbInTitle.website && !normalized.website) normalized.website = fbInTitle.website;
      if (fbInTitle.username && !normalized.username) {
        normalized.username = fbInTitle.username;
      }
      if (fbInTitle.email && !normalized.email) {
        normalized.email = fbInTitle.email;
      }
      if (BARE_FACEBOOK_HEADING_REGEX.test(normalized.title.normalize('NFC')) || fbInTitle.username) {
        normalized.title = 'Facebook';
      }
    }
  }

  if (normalized.platform && /^(?:facebook|fb|ফেসবুক)$/i.test(normalized.platform.normalize('NFC'))) {
    normalized.platform = 'Facebook';
    if (!normalized.website) normalized.website = 'https://facebook.com/';
  }

  // Reassign email-shaped username into email (or surface an email conflict if a different email already exists)
  if (
    normalized.username &&
    SMART_EMAIL_SHAPE_REGEX.test(normalized.username) &&
    SMART_EMAIL_SHAPE_REGEX.exec(normalized.username)?.[0] === normalized.username
  ) {
    setFieldWithConflict(normalized, 'email', normalized.username, 'high');
    normalized.username = undefined;
  }

  // If routingOrBranch came from AI/legacy with a labelled routing value like "Routing: 021000021"
  if (raw.routingOrBranch && !normalized.routingNumber) {
    const parsedRb = parseSmartLabelledLine(raw.routingOrBranch);
    if (parsedRb?.field === 'routingNumber' && parsedRb.value) {
      normalized.routingNumber = parsedRb.value;
      normalized.routingOrBranch = undefined;
    }
  }

  // Scan `content` (Notes) for trapped labelled lines, messy inline segments, or bare emails/URLs
  if (typeof raw.content === 'string' && raw.content.trim().length > 0) {
    const remainingNoteLines: string[] = [];
    const rawLines = raw.content.split(/\r?\n/);

    for (let i = 0; i < rawLines.length; i += 1) {
      const origLine = rawLines[i];
      const trimmedLine = origLine.trim();
      if (!trimmedLine) continue;

      // Dangling label followed by value on next line inside Notes
      const danglingField = parseDanglingLabelLine(trimmedLine);
      if (danglingField && i + 1 < rawLines.length) {
        const nextLine = rawLines[i + 1].trim();
        if (nextLine && !parseSmartLabelledLine(nextLine) && !parseDanglingLabelLine(nextLine)) {
          applySmartFieldValue(normalized, danglingField, nextLine, 'high');
          i += 1;
          continue;
        }
      }

      const segments = splitMessyInlineSegments(trimmedLine);
      const leftoverSegments: string[] = [];

      for (const seg of segments) {
        const cleanedSeg = stripLeadingListPrefix(seg);
        if (!cleanedSeg) continue;

        // 1) Known labelled credential/bank/contact/facebook line
        const smartLabel = parseSmartLabelledLine(cleanedSeg);
        if (smartLabel) {
          if (smartLabel.field === 'notes') {
            if (smartLabel.value) leftoverSegments.push(smartLabel.value);
          } else if (smartLabel.value) {
            applySmartFieldValue(normalized, smartLabel.field, smartLabel.value, 'high');
          }
          continue;
        }

        // 2) Facebook inline / heading / URL
        const fbSig = extractFacebookSignal(cleanedSeg);
        if (fbSig.matched) {
          normalized.platform = normalized.platform || 'Facebook';
          if (fbSig.website && !normalized.website) normalized.website = fbSig.website;
          if (fbSig.username) setFieldWithConflict(normalized, 'username', fbSig.username, 'high');
          if (fbSig.email) setFieldWithConflict(normalized, 'email', fbSig.email, 'high');
          if (fbSig.phoneNumber) setFieldWithConflict(normalized, 'phoneNumber', fbSig.phoneNumber, 'high');
          continue;
        }

        // 3) Standalone email shape
        const emailMatch = SMART_EMAIL_SHAPE_REGEX.exec(cleanedSeg);
        if (emailMatch && emailMatch[0] === cleanedSeg) {
          setFieldWithConflict(normalized, 'email', emailMatch[0], 'high');
          continue;
        }

        // 4) Standalone URL shape
        const urlMatch = SMART_URL_SHAPE_REGEX.exec(cleanedSeg) ?? SMART_DOMAIN_URL_REGEX.exec(cleanedSeg);
        if (urlMatch && urlMatch[0] === cleanedSeg) {
          const safeUrl = sanitizeAiImportUrl(urlMatch[0]);
          if (safeUrl) {
            const fbUrl = extractFacebookSignal(safeUrl);
            if (fbUrl.matched) {
              normalized.platform = normalized.platform || 'Facebook';
              normalized.website = normalized.website || fbUrl.website;
              if (fbUrl.username && !normalized.username) {
                setFieldWithConflict(normalized, 'username', fbUrl.username, 'high');
              }
            } else if (!normalized.website) {
              normalized.website = safeUrl;
            }
            continue;
          }
        }

        // 5) Standalone phone shape
        if (isClearPhoneShape(cleanedSeg) && !normalized.phoneNumber) {
          setFieldWithConflict(normalized, 'phoneNumber', cleanedSeg, 'medium');
          continue;
        }

        // 6) Unlabelled 9-digit routing-shaped number ONLY with bank context -> suggest with low confidence
        if (/^\d{9}$/.test(cleanedSeg) && hasBankContext(normalized) && !normalized.routingNumber) {
          normalized.routingNumber = cleanedSeg;
          if (!normalized.fieldConfidence) normalized.fieldConfidence = {};
          normalized.fieldConfidence.routingNumber = 'low';
          addUncertainty(normalized, 'unlabelled_routing_guess');
          continue;
        }

        // 7) Other unlabelled long digit strings -> NEVER silently assign; leave in Notes & flag for review
        const digitsOnly = cleanedSeg.replace(/[\s-]/g, '');
        if (/^\d{8,24}$/.test(digitsOnly) && /^[\d\s-]+$/.test(cleanedSeg)) {
          addUncertainty(normalized, 'unlabelled_ambiguous_number');
          leftoverSegments.push(seg);
          continue;
        }

        // 8) Bank name hint on a short bare segment when bankName is empty
        if (
          !normalized.bankName &&
          cleanedSeg.length <= 64 &&
          BANK_NAME_HINT_REGEX.test(cleanedSeg) &&
          !/\s{2,}/.test(cleanedSeg)
        ) {
          normalized.bankName = cleanedSeg;
          if (!normalized.title) normalized.title = cleanedSeg;
          continue;
        }

        // 9) Extract embedded email or URL inside a longer note line only if clearly separate
        let working = seg;
        const inlineEmail = SMART_EMAIL_SHAPE_REGEX.exec(working);
        if (inlineEmail && !normalized.email) {
          setFieldWithConflict(normalized, 'email', inlineEmail[0], 'high');
          working = working.replace(inlineEmail[0], ' ').replace(/\s+/g, ' ').trim();
        }
        const inlineUrl = SMART_URL_SHAPE_REGEX.exec(working);
        if (inlineUrl && !normalized.website) {
          const safe = sanitizeAiImportUrl(inlineUrl[0]);
          if (safe) {
            normalized.website = safe;
            working = working.replace(inlineUrl[0], ' ').replace(/\s+/g, ' ').trim();
          }
        }

        if (working && !/^[,;:\-\u2013\u2014|/\s]+$/.test(working)) {
          leftoverSegments.push(working);
        }
      }

      if (leftoverSegments.length > 0) {
        remainingNoteLines.push(leftoverSegments.join(', '));
      }
    }

    // Map `name` appropriately before deduplicating notes
    if (normalized.name) {
      if (hasBankContext(normalized)) {
        if (!normalized.accountHolder) normalized.accountHolder = normalized.name;
      } else if (
        !normalized.title ||
        BARE_FACEBOOK_HEADING_REGEX.test(normalized.title.normalize('NFC'))
      ) {
        normalized.title = normalized.name;
      }
    }

    // Deduplicate any note line that exactly repeats a value already placed in a structured field
    const assignedValues = new Set(
      [
        normalized.title,
        normalized.name,
        normalized.platform,
        normalized.provider,
        normalized.username,
        normalized.email,
        normalized.password,
        normalized.pinOrPassword,
        normalized.website,
        normalized.phoneNumber,
        normalized.bankName,
        normalized.accountHolder,
        normalized.accountNumber,
        normalized.routingNumber,
        normalized.routingOrBranch,
        normalized.iban,
        normalized.swiftBic,
        normalized.cardNumber,
        normalized.secretValue,
        ...(normalized.fieldConflicts ?? []).flatMap((c) => c.values),
      ]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim().normalize('NFC').toLowerCase())
    );

    const dedupedNotes = remainingNoteLines.filter((line) => {
      const key = stripLeadingListPrefix(line).normalize('NFC').toLowerCase();
      return key.length > 0 && !assignedValues.has(key);
    });

    const joinedNotes = dedupedNotes.join('\n').trim();
    normalized.content = joinedNotes || undefined;
  } else if (normalized.name) {
    if (hasBankContext(normalized)) {
      if (!normalized.accountHolder) normalized.accountHolder = normalized.name;
    } else if (
      !normalized.title ||
      BARE_FACEBOOK_HEADING_REGEX.test(normalized.title.normalize('NFC'))
    ) {
      normalized.title = normalized.name;
    }
  }

  return normalized;
}
