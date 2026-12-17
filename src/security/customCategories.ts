import type {
  CustomCategory,
  CustomCategoryColorId,
  CustomCategoryIconId,
  VaultEntry,
} from '../types/vault';

export const DEFAULT_CUSTOM_CATEGORY_ICON: CustomCategoryIconId = 'folder';
export const DEFAULT_CUSTOM_CATEGORY_COLOR: CustomCategoryColorId = 'teal';
export const MAX_CUSTOM_CATEGORIES = 30;
export const MAX_CUSTOM_CATEGORY_NAME_LENGTH = 40;
export const MAX_CUSTOM_CATEGORY_DESC_LENGTH = 120;

export const CUSTOM_CATEGORY_ICON_IDS: readonly CustomCategoryIconId[] = [
  'folder',
  'briefcase',
  'home',
  'wallet',
  'key',
  'shield',
  'globe',
  'heart',
  'graduation-cap',
  'plane',
  'shopping-bag',
  'wrench',
  'music',
  'gamepad',
  'bookmark',
  'sparkles',
] as const;

export const CUSTOM_CATEGORY_COLOR_IDS: readonly CustomCategoryColorId[] = [
  'teal',
  'indigo',
  'rose',
  'emerald',
  'amber',
  'sky',
  'violet',
  'slate',
] as const;

const ICON_SET: ReadonlySet<string> = new Set(CUSTOM_CATEGORY_ICON_IDS);
const COLOR_SET: ReadonlySet<string> = new Set(CUSTOM_CATEGORY_COLOR_IDS);
const RESERVED_CATEGORY_IDS: ReadonlySet<string> = new Set([
  'all',
  'social',
  'email',
  'bank',
  'diary',
  'code',
  'note',
]);

export function isValidCustomCategoryIconId(value: unknown): value is CustomCategoryIconId {
  return typeof value === 'string' && ICON_SET.has(value);
}

export function isValidCustomCategoryColorId(value: unknown): value is CustomCategoryColorId {
  return typeof value === 'string' && COLOR_SET.has(value);
}

/**
 * Strictly validates a stored icon id against the curated local allowlist.
 * Unknown or malformed values always fall back to the safe default ('folder').
 */
export function sanitizeCustomCategoryIconId(value: unknown): CustomCategoryIconId {
  return isValidCustomCategoryIconId(value) ? value : DEFAULT_CUSTOM_CATEGORY_ICON;
}

/**
 * Strictly validates a stored color id against the curated accessible palette allowlist.
 * Arbitrary hex/CSS/HTML strings are rejected and fall back safely to 'teal'.
 */
export function sanitizeCustomCategoryColorId(value: unknown): CustomCategoryColorId {
  return isValidCustomCategoryColorId(value) ? value : DEFAULT_CUSTOM_CATEGORY_COLOR;
}

export function sanitizeCustomCategoryName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const chars = Array.from(cleaned);
  return chars.length <= MAX_CUSTOM_CATEGORY_NAME_LENGTH
    ? cleaned
    : chars.slice(0, MAX_CUSTOM_CATEGORY_NAME_LENGTH).join('').trim();
}

export function sanitizeCustomCategoryDescription(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return undefined;
  const chars = Array.from(cleaned);
  return chars.length <= MAX_CUSTOM_CATEGORY_DESC_LENGTH
    ? cleaned
    : chars.slice(0, MAX_CUSTOM_CATEGORY_DESC_LENGTH).join('').trim();
}

export function sanitizeCustomCategoryId(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  if (!cleaned || cleaned.length > 80) return undefined;
  if (RESERVED_CATEGORY_IDS.has(cleaned.toLowerCase())) return undefined;
  return cleaned;
}

export function createCustomCategoryId(): string {
  return `custom_${crypto.randomUUID()}`;
}

export function sanitizeCustomCategory(raw: unknown): CustomCategory | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  const name = sanitizeCustomCategoryName(c.name);
  if (!name) return null;

  const now = Date.now();
  const hasExplicitId = typeof c.id === 'string' && c.id.trim().length > 0;
  const sanitizedId = sanitizeCustomCategoryId(c.id);
  if (hasExplicitId && !sanitizedId) return null;
  const id = sanitizedId ?? createCustomCategoryId();
  const description = sanitizeCustomCategoryDescription(c.description);
  const iconId = sanitizeCustomCategoryIconId(c.iconId);
  const colorId = sanitizeCustomCategoryColorId(c.colorId);
  const createdAt =
    typeof c.createdAt === 'number' && Number.isFinite(c.createdAt) ? c.createdAt : now;
  const updatedAt =
    typeof c.updatedAt === 'number' && Number.isFinite(c.updatedAt) ? c.updatedAt : createdAt;
  const revision =
    typeof c.revision === 'number' && Number.isInteger(c.revision) && c.revision >= 1
      ? c.revision
      : 1;

  return {
    id,
    name,
    ...(description ? { description } : {}),
    iconId,
    colorId,
    createdAt,
    updatedAt,
    revision,
  };
}

export function sanitizeCustomCategories(raw: unknown): CustomCategory[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: CustomCategory[] = [];

  for (const item of raw) {
    const sanitized = sanitizeCustomCategory(item);
    if (!sanitized || seenIds.has(sanitized.id)) continue;
    seenIds.add(sanitized.id);
    result.push(sanitized);
    if (result.length >= MAX_CUSTOM_CATEGORIES) break;
  }

  return result;
}

export function resolveEntryCustomCategory(
  entry: Pick<VaultEntry, 'customCategoryId'>,
  customCategories: CustomCategory[] = []
): CustomCategory | undefined {
  if (!entry.customCategoryId) return undefined;
  return customCategories.find((c) => c.id === entry.customCategoryId);
}

/**
 * Deterministic content fingerprint for a custom category (includes name, description, iconId, colorId).
 * Used during local sync reconciliation without altering the sync protocol.
 */
export function computeCustomCategoryContentFingerprint(cat: CustomCategory): string {
  return JSON.stringify({
    name: sanitizeCustomCategoryName(cat.name),
    description: sanitizeCustomCategoryDescription(cat.description) ?? '',
    iconId: sanitizeCustomCategoryIconId(cat.iconId),
    colorId: sanitizeCustomCategoryColorId(cat.colorId),
  });
}
