import type { VaultCardDensity, VaultEntry } from '../types/vault';
import { getEntrySecretPassword } from './passwordTools';

export const DEFAULT_VAULT_CARD_DENSITY: VaultCardDensity = 'comfortable';
export const CARD_DENSITY_STORAGE_KEY = 'selfkeep_vault_card_density';

export function sanitizeVaultCardDensity(value: unknown): VaultCardDensity {
  return value === 'compact' ? 'compact' : 'comfortable';
}

export function loadLocalCardDensityPreference(
  storage: Pick<Storage, 'getItem'> | null | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): VaultCardDensity {
  try {
    if (!storage) return DEFAULT_VAULT_CARD_DENSITY;
    return sanitizeVaultCardDensity(storage.getItem(CARD_DENSITY_STORAGE_KEY));
  } catch {
    return DEFAULT_VAULT_CARD_DENSITY;
  }
}

export function saveLocalCardDensityPreference(
  density: VaultCardDensity,
  storage: Pick<Storage, 'setItem'> | null | undefined =
    typeof window !== 'undefined' ? window.localStorage : undefined
): VaultCardDensity {
  const clean = sanitizeVaultCardDensity(density);
  try {
    storage?.setItem(CARD_DENSITY_STORAGE_KEY, clean);
  } catch {
    // Ignore restricted/private-mode storage errors
  }
  return clean;
}

export interface TruncatedTagsResult {
  visible: string[];
  overflowCount: number;
}

export function truncateCardTags(
  tags: readonly string[] | undefined,
  maxVisible: number
): TruncatedTagsResult {
  if (!tags || tags.length === 0 || maxVisible <= 0) {
    return { visible: [], overflowCount: tags?.length ?? 0 };
  }
  const clean = tags.map((t) => t.trim()).filter((t) => t.length > 0);
  if (clean.length <= maxVisible) {
    return { visible: clean, overflowCount: 0 };
  }
  return {
    visible: clean.slice(0, maxVisible),
    overflowCount: clean.length - maxVisible,
  };
}

function normalizeDisplayHost(website: string | undefined): string {
  const raw = (website ?? '').trim();
  if (!raw) return '';
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    return new URL(withProto).hostname.replace(/^www\./, '');
  } catch {
    return raw;
  }
}

/**
 * Extracts strictly non-secret subtitle text for Vault-home cards.
 * Never includes passwords, PINs, card/account numbers, or API tokens/secretValues.
 */
export function buildSafeCardSubtitle(
  entry: VaultEntry,
  emptyFallback: string,
  density: VaultCardDensity
): string {
  const f = entry.fields ?? {};
  const parts: string[] = [];

  if (entry.categoryId === 'social') {
    if (f.username) parts.push(f.username.trim());
    else if (f.email) parts.push(f.email.trim());
    else if (f.registrationContact) parts.push(f.registrationContact.trim());

    const host = normalizeDisplayHost(f.website);
    if (host) parts.push(host);
    else if (density === 'comfortable' && f.platform) parts.push(f.platform.trim());
  } else if (entry.categoryId === 'email') {
    if (f.email && f.email.trim() !== entry.title.trim()) parts.push(f.email.trim());
    if (f.provider) parts.push(f.provider.trim());
    else if (density === 'comfortable' && f.recoveryInfo) parts.push(f.recoveryInfo.trim());
  } else if (entry.categoryId === 'bank') {
    if (f.bankName && f.bankName.trim() !== entry.title.trim()) parts.push(f.bankName.trim());
    if (f.accountHolder) parts.push(f.accountHolder.trim());
    if (density === 'comfortable' && f.routingOrBranch) parts.push(f.routingOrBranch.trim());
  } else if (entry.categoryId === 'diary') {
    if (f.entryDate) parts.push(f.entryDate.trim());
    if (f.mood) parts.push(f.mood.trim());
  } else if (entry.categoryId === 'code') {
    if (f.codeLanguage) parts.push(f.codeLanguage.trim());
  }

  const cleanParts = parts.filter((p) => p.length > 0);
  if (density === 'compact') {
    if (cleanParts.length > 0) return cleanParts.join(' · ');
    const snippet = entry.content.trim().replace(/\s+/g, ' ');
    return snippet || emptyFallback;
  }

  const contentSnippet = entry.content.trim().replace(/\s+/g, ' ');
  if (cleanParts.length > 0 && contentSnippet) {
    return `${cleanParts.join(' · ')} — ${contentSnippet}`;
  }
  if (cleanParts.length > 0) {
    return cleanParts.join(' · ');
  }
  return contentSnippet || emptyFallback;
}

/**
 * Strictly non-secret card presentation model for Vault home.
 * Never carries password, PIN, secretValue, or accountNumber strings.
 */
export interface VaultCardDisplayModel {
  entryId: string;
  subtitle: string;
  visibleTags: string[];
  overflowTagCount: number;
  hasUsernameCopy: boolean;
  hasSecretCopy: boolean;
}

export function buildVaultCardDisplayModel(
  entry: VaultEntry,
  emptyFallback: string,
  density: VaultCardDensity
): VaultCardDisplayModel {
  const maxTags = density === 'compact' ? 2 : 4;
  const { visible, overflowCount } = truncateCardTags(entry.tags, maxTags);
  const quickCopy = getCardQuickCopyValues(entry);

  return {
    entryId: entry.id,
    subtitle: buildSafeCardSubtitle(entry, emptyFallback, density),
    visibleTags: visible,
    overflowTagCount: overflowCount,
    hasUsernameCopy: quickCopy.usernameValue !== null,
    hasSecretCopy: quickCopy.secretValue !== null,
  };
}

/**
 * Resolves quick-copy targets ONLY at click time so secrets are never stored in display models.
 */
export function getCardQuickCopyValues(entry: VaultEntry): {
  usernameValue: string | null;
  secretValue: string | null;
} {
  const f = entry.fields ?? {};
  const rawUsername = (
    f.username ||
    f.email ||
    f.registrationContact ||
    ''
  ).trim();
  const rawSecret = getEntrySecretPassword(entry).trim();

  return {
    usernameValue: rawUsername.length > 0 ? rawUsername : null,
    secretValue: rawSecret.length > 0 ? rawSecret : null,
  };
}
