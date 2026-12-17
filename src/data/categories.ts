import { AtSign, BookOpen, Code2, FileText, Landmark, Mail } from 'lucide-react';
import type React from 'react';
import type { VaultCategoryId } from '../types/vault';

export interface CategoryDefinition {
  id: VaultCategoryId;
  icon: React.FC<{ className?: string }>;
  badgeClass: string;
  iconBgClass: string;
  activeChipClass: string;
  cardTintClass: string;
}

export const VAULT_CATEGORY_IDS: readonly VaultCategoryId[] = [
  'social',
  'email',
  'bank',
  'diary',
  'code',
  'note',
] as const;

/**
 * Display order for the Vault 2-column category grid and New Entry 3-row selector:
 * Row 1: Social Media | Email
 * Row 2: Bank         | Code
 * Row 3: Diary        | Note
 */
export const CATEGORY_DISPLAY_ORDER: readonly VaultCategoryId[] = [
  'social',
  'email',
  'bank',
  'code',
  'diary',
  'note',
] as const;

export interface CategoryVisualTheme {
  /** Vibrant circular icon chip for Vault category cards */
  circleIconClass: string;
  /** Soft tinted Vault card surface (unselected) */
  vaultUnselectedCardClass: string;
  /** Richer tinted Vault card with colored border & ring (selected) */
  vaultSelectedCardClass: string;
  /** Unselected horizontal count pill */
  countPillUnselectedClass: string;
  /** Selected horizontal count pill */
  countPillSelectedClass: string;
  /** Selected check badge on Vault card */
  checkBadgeClass: string;
  /** Selected label color on Vault card */
  selectedLabelClass: string;
  /** Focus-visible outline color */
  focusRingClass: string;
  /** New Entry selector button (unselected) */
  selectorUnselectedClass: string;
  /** New Entry selector icon chip (unselected) */
  selectorIconUnselectedClass: string;
  /** New Entry selector button (selected filled gradient + white text/icon) */
  selectorSelectedClass: string;
}

export const CATEGORY_VISUAL_THEMES: Record<VaultCategoryId | 'all', CategoryVisualTheme> = {
  all: {
    circleIconClass: 'bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300',
    vaultUnselectedCardClass:
      'border-slate-200/80 bg-white/88 hover:border-slate-300/90 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-white/18 dark:hover:bg-slate-900/80',
    vaultSelectedCardClass:
      'border-teal-500/75 bg-teal-50/75 ring-1 ring-teal-500/20 shadow-xs dark:border-teal-400/65 dark:bg-teal-500/14 dark:ring-teal-400/25',
    countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
    countPillSelectedClass: 'text-teal-800 dark:text-teal-200',
    checkBadgeClass: 'bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950',
    selectedLabelClass: 'text-teal-950 dark:text-teal-50',
    focusRingClass: 'focus-visible:outline-teal-600',
    selectorUnselectedClass:
      'border-slate-200/80 bg-white/88 text-slate-800 hover:border-slate-300 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-white/20',
    selectorIconUnselectedClass: 'bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300',
    selectorSelectedClass:
      'border-teal-600 bg-teal-600 text-white shadow-sm shadow-teal-600/20 dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950',
  },
  social: {
    circleIconClass: 'bg-pink-500/12 text-pink-600 dark:bg-pink-400/16 dark:text-pink-300',
    vaultUnselectedCardClass:
      'border-slate-200/80 bg-white/88 hover:border-pink-300/80 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-pink-400/35 dark:hover:bg-slate-900/80',
    vaultSelectedCardClass:
      'border-pink-500/70 bg-pink-50/70 ring-1 ring-pink-500/20 shadow-xs dark:border-pink-400/65 dark:bg-pink-500/14 dark:ring-pink-400/25',
    countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
    countPillSelectedClass: 'text-pink-800 dark:text-pink-200',
    checkBadgeClass: 'bg-pink-600 text-white dark:bg-pink-400 dark:text-slate-950',
    selectedLabelClass: 'text-pink-950 dark:text-pink-50',
    focusRingClass: 'focus-visible:outline-pink-500',
    selectorUnselectedClass:
      'border-slate-200/80 bg-white/88 text-slate-800 hover:border-pink-300/80 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-pink-400/35',
    selectorIconUnselectedClass: 'bg-pink-500/12 text-pink-600 dark:bg-pink-400/16 dark:text-pink-300',
    selectorSelectedClass:
      'border-pink-600 bg-pink-600 text-white shadow-sm shadow-pink-600/20 dark:border-pink-400 dark:bg-pink-500 dark:text-white',
  },
  email: {
    circleIconClass: 'bg-sky-500/12 text-sky-600 dark:bg-sky-400/16 dark:text-sky-300',
    vaultUnselectedCardClass:
      'border-slate-200/80 bg-white/88 hover:border-sky-300/80 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-sky-400/35 dark:hover:bg-slate-900/80',
    vaultSelectedCardClass:
      'border-sky-500/70 bg-sky-50/70 ring-1 ring-sky-500/20 shadow-xs dark:border-sky-400/65 dark:bg-sky-500/14 dark:ring-sky-400/25',
    countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
    countPillSelectedClass: 'text-sky-800 dark:text-sky-200',
    checkBadgeClass: 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950',
    selectedLabelClass: 'text-sky-950 dark:text-sky-50',
    focusRingClass: 'focus-visible:outline-sky-500',
    selectorUnselectedClass:
      'border-slate-200/80 bg-white/88 text-slate-800 hover:border-sky-300/80 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-sky-400/35',
    selectorIconUnselectedClass: 'bg-sky-500/12 text-sky-600 dark:bg-sky-400/16 dark:text-sky-300',
    selectorSelectedClass:
      'border-sky-600 bg-sky-600 text-white shadow-sm shadow-sky-600/20 dark:border-sky-400 dark:bg-sky-500 dark:text-white',
  },
  bank: {
    circleIconClass: 'bg-amber-500/14 text-amber-700 dark:bg-amber-400/16 dark:text-amber-300',
    vaultUnselectedCardClass:
      'border-slate-200/80 bg-white/88 hover:border-amber-300/85 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-amber-400/35 dark:hover:bg-slate-900/80',
    vaultSelectedCardClass:
      'border-amber-500/75 bg-amber-50/75 ring-1 ring-amber-500/20 shadow-xs dark:border-amber-400/65 dark:bg-amber-500/14 dark:ring-amber-400/25',
    countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
    countPillSelectedClass: 'text-amber-900 dark:text-amber-200',
    checkBadgeClass: 'bg-amber-600 text-white dark:bg-amber-400 dark:text-slate-950',
    selectedLabelClass: 'text-amber-950 dark:text-amber-50',
    focusRingClass: 'focus-visible:outline-amber-500',
    selectorUnselectedClass:
      'border-slate-200/80 bg-white/88 text-slate-800 hover:border-amber-300/85 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-amber-400/35',
    selectorIconUnselectedClass: 'bg-amber-500/14 text-amber-700 dark:bg-amber-400/16 dark:text-amber-300',
    selectorSelectedClass:
      'border-amber-600 bg-amber-600 text-white shadow-sm shadow-amber-600/20 dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950',
  },
  code: {
    circleIconClass: 'bg-violet-500/12 text-violet-600 dark:bg-violet-400/16 dark:text-violet-300',
    vaultUnselectedCardClass:
      'border-slate-200/80 bg-white/88 hover:border-violet-300/80 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-violet-400/35 dark:hover:bg-slate-900/80',
    vaultSelectedCardClass:
      'border-violet-500/70 bg-violet-50/70 ring-1 ring-violet-500/20 shadow-xs dark:border-violet-400/65 dark:bg-violet-500/14 dark:ring-violet-400/25',
    countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
    countPillSelectedClass: 'text-violet-800 dark:text-violet-200',
    checkBadgeClass: 'bg-violet-600 text-white dark:bg-violet-400 dark:text-slate-950',
    selectedLabelClass: 'text-violet-950 dark:text-violet-50',
    focusRingClass: 'focus-visible:outline-violet-600',
    selectorUnselectedClass:
      'border-slate-200/80 bg-white/88 text-slate-800 hover:border-violet-300/80 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-violet-400/35',
    selectorIconUnselectedClass: 'bg-violet-500/12 text-violet-600 dark:bg-violet-400/16 dark:text-violet-300',
    selectorSelectedClass:
      'border-violet-600 bg-violet-600 text-white shadow-sm shadow-violet-600/20 dark:border-violet-400 dark:bg-violet-500 dark:text-white',
  },
  diary: {
    circleIconClass: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/16 dark:text-emerald-300',
    vaultUnselectedCardClass:
      'border-slate-200/80 bg-white/88 hover:border-emerald-300/80 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-emerald-400/35 dark:hover:bg-slate-900/80',
    vaultSelectedCardClass:
      'border-emerald-500/70 bg-emerald-50/70 ring-1 ring-emerald-500/20 shadow-xs dark:border-emerald-400/65 dark:bg-emerald-500/14 dark:ring-emerald-400/25',
    countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
    countPillSelectedClass: 'text-emerald-800 dark:text-emerald-200',
    checkBadgeClass: 'bg-emerald-600 text-white dark:bg-emerald-400 dark:text-slate-950',
    selectedLabelClass: 'text-emerald-950 dark:text-emerald-50',
    focusRingClass: 'focus-visible:outline-emerald-500',
    selectorUnselectedClass:
      'border-slate-200/80 bg-white/88 text-slate-800 hover:border-emerald-300/80 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-emerald-400/35',
    selectorIconUnselectedClass: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/16 dark:text-emerald-300',
    selectorSelectedClass:
      'border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950',
  },
  note: {
    circleIconClass: 'bg-orange-500/12 text-orange-600 dark:bg-orange-400/16 dark:text-orange-300',
    vaultUnselectedCardClass:
      'border-slate-200/80 bg-white/88 hover:border-orange-300/80 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-orange-400/35 dark:hover:bg-slate-900/80',
    vaultSelectedCardClass:
      'border-orange-500/70 bg-orange-50/70 ring-1 ring-orange-500/20 shadow-xs dark:border-orange-400/65 dark:bg-orange-500/14 dark:ring-orange-400/25',
    countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
    countPillSelectedClass: 'text-orange-800 dark:text-orange-200',
    checkBadgeClass: 'bg-orange-600 text-white dark:bg-orange-400 dark:text-slate-950',
    selectedLabelClass: 'text-orange-950 dark:text-orange-50',
    focusRingClass: 'focus-visible:outline-orange-500',
    selectorUnselectedClass:
      'border-slate-200/80 bg-white/88 text-slate-800 hover:border-orange-300/80 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-orange-400/35',
    selectorIconUnselectedClass: 'bg-orange-500/12 text-orange-600 dark:bg-orange-400/16 dark:text-orange-300',
    selectorSelectedClass:
      'border-orange-600 bg-orange-600 text-white shadow-sm shadow-orange-600/20 dark:border-orange-400 dark:bg-orange-500 dark:text-white',
  },
};

export const CATEGORY_DEFINITIONS: Record<VaultCategoryId, CategoryDefinition> = {
  social: {
    id: 'social',
    icon: AtSign,
    badgeClass:
      'bg-pink-500/12 text-pink-800 border-pink-400/30 dark:bg-pink-400/15 dark:text-pink-200 dark:border-pink-400/25',
    iconBgClass:
      'bg-pink-500/12 text-pink-700 border border-pink-400/25 dark:bg-pink-400/15 dark:text-pink-300 dark:border-pink-400/25',
    activeChipClass:
      'bg-gradient-to-r from-pink-600 to-fuchsia-600 text-white border-pink-500 shadow-sm shadow-pink-600/25 dark:from-pink-500 dark:to-fuchsia-600 dark:text-white dark:border-pink-400',
    cardTintClass: 'hover:border-pink-400/45 dark:hover:border-pink-400/40',
  },
  email: {
    id: 'email',
    icon: Mail,
    badgeClass:
      'bg-sky-500/12 text-sky-800 border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-200 dark:border-sky-400/25',
    iconBgClass:
      'bg-sky-500/12 text-sky-700 border border-sky-400/25 dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/25',
    activeChipClass:
      'bg-gradient-to-r from-sky-600 to-cyan-600 text-white border-sky-500 shadow-sm shadow-sky-600/25 dark:from-sky-500 dark:to-cyan-600 dark:text-white dark:border-sky-400',
    cardTintClass: 'hover:border-sky-400/45 dark:hover:border-sky-400/40',
  },
  bank: {
    id: 'bank',
    icon: Landmark,
    badgeClass:
      'bg-amber-500/14 text-amber-900 border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-200 dark:border-amber-400/25',
    iconBgClass:
      'bg-amber-500/14 text-amber-700 border border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/25',
    activeChipClass:
      'bg-gradient-to-r from-amber-600 to-amber-500 text-white border-amber-500 shadow-sm shadow-amber-600/25 dark:from-amber-600 dark:to-amber-500 dark:text-white dark:border-amber-400',
    cardTintClass: 'hover:border-amber-400/45 dark:hover:border-amber-400/40',
  },
  diary: {
    id: 'diary',
    icon: BookOpen,
    badgeClass:
      'bg-emerald-500/12 text-emerald-800 border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-200 dark:border-emerald-400/25',
    iconBgClass:
      'bg-emerald-500/12 text-emerald-700 border border-emerald-400/25 dark:bg-emerald-400/15 dark:text-emerald-300 dark:border-emerald-400/25',
    activeChipClass:
      'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-500 shadow-sm shadow-emerald-600/25 dark:from-emerald-600 dark:to-teal-600 dark:text-white dark:border-emerald-400',
    cardTintClass: 'hover:border-emerald-400/45 dark:hover:border-emerald-400/40',
  },
  code: {
    id: 'code',
    icon: Code2,
    badgeClass:
      'bg-violet-500/12 text-violet-800 border-violet-400/30 dark:bg-violet-400/15 dark:text-violet-200 dark:border-violet-400/25',
    iconBgClass:
      'bg-violet-500/12 text-violet-700 border border-violet-400/25 dark:bg-violet-400/15 dark:text-violet-300 dark:border-violet-400/25',
    activeChipClass:
      'bg-gradient-to-r from-violet-600 to-purple-600 text-white border-violet-500 shadow-sm shadow-violet-600/25 dark:from-violet-500 dark:to-purple-600 dark:text-white dark:border-violet-400',
    cardTintClass: 'hover:border-violet-400/45 dark:hover:border-violet-400/40',
  },
  note: {
    id: 'note',
    icon: FileText,
    badgeClass:
      'bg-orange-500/12 text-orange-800 border-orange-400/30 dark:bg-orange-400/15 dark:text-orange-200 dark:border-orange-400/25',
    iconBgClass:
      'bg-orange-500/12 text-orange-700 border border-orange-400/25 dark:bg-orange-400/15 dark:text-orange-300 dark:border-orange-400/25',
    activeChipClass:
      'bg-gradient-to-r from-orange-600 to-amber-600 text-white border-orange-500 shadow-sm shadow-orange-600/25 dark:from-orange-500 dark:to-amber-600 dark:text-white dark:border-orange-400',
    cardTintClass: 'hover:border-orange-400/45 dark:hover:border-orange-400/40',
  },
};

export function isValidCategoryId(value: unknown): value is VaultCategoryId {
  return typeof value === 'string' && value in CATEGORY_DEFINITIONS;
}
