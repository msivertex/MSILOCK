import {
  Bookmark,
  Briefcase,
  Folder,
  Gamepad2,
  Globe,
  GraduationCap,
  Heart,
  Home,
  KeyRound,
  Music,
  Plane,
  Shield,
  ShoppingBag,
  Sparkles,
  Wallet,
  Wrench,
} from 'lucide-react';
import type React from 'react';
import {
  sanitizeCustomCategoryColorId,
  sanitizeCustomCategoryIconId,
} from '../security/customCategories';
import type { CustomCategoryColorId, CustomCategoryIconId } from '../types/vault';
import type { CategoryVisualTheme } from './categories';

export const CUSTOM_CATEGORY_ICONS: Record<
  CustomCategoryIconId,
  React.FC<{ className?: string }>
> = {
  folder: Folder,
  briefcase: Briefcase,
  home: Home,
  wallet: Wallet,
  key: KeyRound,
  shield: Shield,
  globe: Globe,
  heart: Heart,
  'graduation-cap': GraduationCap,
  plane: Plane,
  'shopping-bag': ShoppingBag,
  wrench: Wrench,
  music: Music,
  gamepad: Gamepad2,
  bookmark: Bookmark,
  sparkles: Sparkles,
};

export interface CustomCategoryColorBundle {
  id: CustomCategoryColorId;
  visualTheme: CategoryVisualTheme;
  badgeClass: string;
  iconBgClass: string;
  cardTintClass: string;
  swatchClass: string;
  swatchSelectedRingClass: string;
}

/**
 * Curated WCAG-accessible palette mapped purely to static Tailwind classes.
 * Works cleanly in both Light Glass and Dark Glass themes with zero inline styles.
 */
export const CUSTOM_CATEGORY_COLOR_THEMES: Record<
  CustomCategoryColorId,
  CustomCategoryColorBundle
> = {
  teal: {
    id: 'teal',
    swatchClass: 'bg-gradient-to-br from-teal-500 to-teal-600 text-white',
    swatchSelectedRingClass: 'ring-2 ring-offset-2 ring-teal-600 dark:ring-teal-400 dark:ring-offset-slate-900',
    badgeClass:
      'bg-teal-500/12 text-teal-900 border-teal-400/35 dark:bg-teal-400/15 dark:text-teal-200 dark:border-teal-400/25',
    iconBgClass:
      'bg-teal-500/12 text-teal-700 border border-teal-400/30 dark:bg-teal-400/15 dark:text-teal-300 dark:border-teal-400/25',
    cardTintClass: 'hover:border-teal-400/45 dark:hover:border-teal-400/40',
    visualTheme: {
      circleIconClass: 'bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300',
      vaultUnselectedCardClass:
        'border-slate-200/80 bg-white/88 hover:border-teal-300/80 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-teal-400/35 dark:hover:bg-slate-900/80',
      vaultSelectedCardClass:
        'border-teal-500/70 bg-teal-50/70 ring-1 ring-teal-500/20 shadow-xs dark:border-teal-400/65 dark:bg-teal-500/14 dark:ring-teal-400/25',
      countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
      countPillSelectedClass: 'text-teal-800 dark:text-teal-200',
      checkBadgeClass: 'bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950',
      selectedLabelClass: 'text-teal-950 dark:text-teal-50',
      focusRingClass: 'focus-visible:outline-teal-600',
      selectorUnselectedClass:
        'border-slate-200/80 bg-white/88 text-slate-800 hover:border-teal-300/80 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-teal-400/35',
      selectorIconUnselectedClass: 'bg-teal-500/12 text-teal-700 dark:bg-teal-400/16 dark:text-teal-300',
      selectorSelectedClass:
        'border-teal-600 bg-teal-600 text-white shadow-sm shadow-teal-600/20 dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950',
    },
  },
  indigo: {
    id: 'indigo',
    swatchClass: 'bg-gradient-to-br from-indigo-500 to-indigo-600 text-white',
    swatchSelectedRingClass: 'ring-2 ring-offset-2 ring-indigo-600 dark:ring-indigo-400 dark:ring-offset-slate-900',
    badgeClass:
      'bg-indigo-500/12 text-indigo-900 border-indigo-400/35 dark:bg-indigo-400/15 dark:text-indigo-200 dark:border-indigo-400/25',
    iconBgClass:
      'bg-indigo-500/12 text-indigo-700 border border-indigo-400/30 dark:bg-indigo-400/15 dark:text-indigo-300 dark:border-indigo-400/25',
    cardTintClass: 'hover:border-indigo-400/45 dark:hover:border-indigo-400/40',
    visualTheme: {
      circleIconClass: 'bg-indigo-500/12 text-indigo-600 dark:bg-indigo-400/16 dark:text-indigo-300',
      vaultUnselectedCardClass:
        'border-slate-200/80 bg-white/88 hover:border-indigo-300/80 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-indigo-400/35 dark:hover:bg-slate-900/80',
      vaultSelectedCardClass:
        'border-indigo-500/70 bg-indigo-50/70 ring-1 ring-indigo-500/20 shadow-xs dark:border-indigo-400/65 dark:bg-indigo-500/14 dark:ring-indigo-400/25',
      countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
      countPillSelectedClass: 'text-indigo-800 dark:text-indigo-200',
      checkBadgeClass: 'bg-indigo-600 text-white dark:bg-indigo-400 dark:text-slate-950',
      selectedLabelClass: 'text-indigo-950 dark:text-indigo-50',
      focusRingClass: 'focus-visible:outline-indigo-600',
      selectorUnselectedClass:
        'border-slate-200/80 bg-white/88 text-slate-800 hover:border-indigo-300/80 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-indigo-400/35',
      selectorIconUnselectedClass: 'bg-indigo-500/12 text-indigo-600 dark:bg-indigo-400/16 dark:text-indigo-300',
      selectorSelectedClass:
        'border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 dark:border-indigo-400 dark:bg-indigo-500 dark:text-white',
    },
  },
  rose: {
    id: 'rose',
    swatchClass: 'bg-gradient-to-br from-rose-500 to-rose-600 text-white',
    swatchSelectedRingClass: 'ring-2 ring-offset-2 ring-rose-600 dark:ring-rose-400 dark:ring-offset-slate-900',
    badgeClass:
      'bg-rose-500/12 text-rose-900 border-rose-400/35 dark:bg-rose-400/15 dark:text-rose-200 dark:border-rose-400/25',
    iconBgClass:
      'bg-rose-500/12 text-rose-700 border border-rose-400/30 dark:bg-rose-400/15 dark:text-rose-300 dark:border-rose-400/25',
    cardTintClass: 'hover:border-rose-400/45 dark:hover:border-rose-400/40',
    visualTheme: {
      circleIconClass: 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/16 dark:text-rose-300',
      vaultUnselectedCardClass:
        'border-slate-200/80 bg-white/88 hover:border-rose-300/80 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-rose-400/35 dark:hover:bg-slate-900/80',
      vaultSelectedCardClass:
        'border-rose-500/70 bg-rose-50/70 ring-1 ring-rose-500/20 shadow-xs dark:border-rose-400/65 dark:bg-rose-500/14 dark:ring-rose-400/25',
      countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
      countPillSelectedClass: 'text-rose-800 dark:text-rose-200',
      checkBadgeClass: 'bg-rose-600 text-white dark:bg-rose-400 dark:text-slate-950',
      selectedLabelClass: 'text-rose-950 dark:text-rose-50',
      focusRingClass: 'focus-visible:outline-rose-600',
      selectorUnselectedClass:
        'border-slate-200/80 bg-white/88 text-slate-800 hover:border-rose-300/80 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-rose-400/35',
      selectorIconUnselectedClass: 'bg-rose-500/12 text-rose-600 dark:bg-rose-400/16 dark:text-rose-300',
      selectorSelectedClass:
        'border-rose-600 bg-rose-600 text-white shadow-sm shadow-rose-600/20 dark:border-rose-400 dark:bg-rose-500 dark:text-white',
    },
  },
  emerald: {
    id: 'emerald',
    swatchClass: 'bg-gradient-to-br from-emerald-500 to-emerald-600 text-white',
    swatchSelectedRingClass: 'ring-2 ring-offset-2 ring-emerald-600 dark:ring-emerald-400 dark:ring-offset-slate-900',
    badgeClass:
      'bg-emerald-500/12 text-emerald-900 border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-200 dark:border-emerald-400/25',
    iconBgClass:
      'bg-emerald-500/12 text-emerald-700 border border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-300 dark:border-emerald-400/25',
    cardTintClass: 'hover:border-emerald-400/45 dark:hover:border-emerald-400/40',
    visualTheme: {
      circleIconClass: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/16 dark:text-emerald-300',
      vaultUnselectedCardClass:
        'border-slate-200/80 bg-white/88 hover:border-emerald-300/80 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-emerald-400/35 dark:hover:bg-slate-900/80',
      vaultSelectedCardClass:
        'border-emerald-500/70 bg-emerald-50/70 ring-1 ring-emerald-500/20 shadow-xs dark:border-emerald-400/65 dark:bg-emerald-500/14 dark:ring-emerald-400/25',
      countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
      countPillSelectedClass: 'text-emerald-800 dark:text-emerald-200',
      checkBadgeClass: 'bg-emerald-600 text-white dark:bg-emerald-400 dark:text-slate-950',
      selectedLabelClass: 'text-emerald-950 dark:text-emerald-50',
      focusRingClass: 'focus-visible:outline-emerald-600',
      selectorUnselectedClass:
        'border-slate-200/80 bg-white/88 text-slate-800 hover:border-emerald-300/80 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-emerald-400/35',
      selectorIconUnselectedClass: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/16 dark:text-emerald-300',
      selectorSelectedClass:
        'border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950',
    },
  },
  amber: {
    id: 'amber',
    swatchClass: 'bg-gradient-to-br from-amber-500 to-amber-600 text-white',
    swatchSelectedRingClass: 'ring-2 ring-offset-2 ring-amber-600 dark:ring-amber-400 dark:ring-offset-slate-900',
    badgeClass:
      'bg-amber-500/14 text-amber-950 border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-200 dark:border-amber-400/25',
    iconBgClass:
      'bg-amber-500/14 text-amber-800 border border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/25',
    cardTintClass: 'hover:border-amber-400/45 dark:hover:border-amber-400/40',
    visualTheme: {
      circleIconClass: 'bg-amber-500/14 text-amber-700 dark:bg-amber-400/16 dark:text-amber-300',
      vaultUnselectedCardClass:
        'border-slate-200/80 bg-white/88 hover:border-amber-300/85 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-amber-400/35 dark:hover:bg-slate-900/80',
      vaultSelectedCardClass:
        'border-amber-500/75 bg-amber-50/75 ring-1 ring-amber-500/20 shadow-xs dark:border-amber-400/65 dark:bg-amber-500/14 dark:ring-amber-400/25',
      countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
      countPillSelectedClass: 'text-amber-900 dark:text-amber-200',
      checkBadgeClass: 'bg-amber-600 text-white dark:bg-amber-400 dark:text-slate-950',
      selectedLabelClass: 'text-amber-950 dark:text-amber-50',
      focusRingClass: 'focus-visible:outline-amber-600',
      selectorUnselectedClass:
        'border-slate-200/80 bg-white/88 text-slate-800 hover:border-amber-300/85 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-amber-400/35',
      selectorIconUnselectedClass: 'bg-amber-500/14 text-amber-700 dark:bg-amber-400/16 dark:text-amber-300',
      selectorSelectedClass:
        'border-amber-600 bg-amber-600 text-white shadow-sm shadow-amber-600/20 dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950',
    },
  },
  sky: {
    id: 'sky',
    swatchClass: 'bg-gradient-to-br from-sky-500 to-cyan-600 text-white',
    swatchSelectedRingClass: 'ring-2 ring-offset-2 ring-sky-600 dark:ring-sky-400 dark:ring-offset-slate-900',
    badgeClass:
      'bg-sky-500/12 text-sky-900 border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-200 dark:border-sky-400/25',
    iconBgClass:
      'bg-sky-500/12 text-sky-700 border border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/25',
    cardTintClass: 'hover:border-sky-400/45 dark:hover:border-sky-400/40',
    visualTheme: {
      circleIconClass: 'bg-sky-500/12 text-sky-600 dark:bg-sky-400/16 dark:text-sky-300',
      vaultUnselectedCardClass:
        'border-slate-200/80 bg-white/88 hover:border-sky-300/80 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-sky-400/35 dark:hover:bg-slate-900/80',
      vaultSelectedCardClass:
        'border-sky-500/70 bg-sky-50/70 ring-1 ring-sky-500/20 shadow-xs dark:border-sky-400/65 dark:bg-sky-500/14 dark:ring-sky-400/25',
      countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
      countPillSelectedClass: 'text-sky-800 dark:text-sky-200',
      checkBadgeClass: 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950',
      selectedLabelClass: 'text-sky-950 dark:text-sky-50',
      focusRingClass: 'focus-visible:outline-sky-600',
      selectorUnselectedClass:
        'border-slate-200/80 bg-white/88 text-slate-800 hover:border-sky-300/80 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-sky-400/35',
      selectorIconUnselectedClass: 'bg-sky-500/12 text-sky-600 dark:bg-sky-400/16 dark:text-sky-300',
      selectorSelectedClass:
        'border-sky-600 bg-sky-600 text-white shadow-sm shadow-sky-600/20 dark:border-sky-400 dark:bg-sky-500 dark:text-white',
    },
  },
  violet: {
    id: 'violet',
    swatchClass: 'bg-gradient-to-br from-violet-500 to-purple-600 text-white',
    swatchSelectedRingClass: 'ring-2 ring-offset-2 ring-violet-600 dark:ring-violet-400 dark:ring-offset-slate-900',
    badgeClass:
      'bg-violet-500/12 text-violet-900 border-violet-400/35 dark:bg-violet-400/15 dark:text-violet-200 dark:border-violet-400/25',
    iconBgClass:
      'bg-violet-500/12 text-violet-700 border border-violet-400/30 dark:bg-violet-400/15 dark:text-violet-300 dark:border-violet-400/25',
    cardTintClass: 'hover:border-violet-400/45 dark:hover:border-violet-400/40',
    visualTheme: {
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
  },
  slate: {
    id: 'slate',
    swatchClass: 'bg-gradient-to-br from-slate-600 to-slate-700 text-white',
    swatchSelectedRingClass: 'ring-2 ring-offset-2 ring-slate-700 dark:ring-slate-300 dark:ring-offset-slate-900',
    badgeClass:
      'bg-slate-500/12 text-slate-800 border-slate-400/35 dark:bg-slate-400/15 dark:text-slate-200 dark:border-slate-400/25',
    iconBgClass:
      'bg-slate-500/12 text-slate-700 border border-slate-400/30 dark:bg-slate-400/15 dark:text-slate-300 dark:border-slate-400/25',
    cardTintClass: 'hover:border-slate-400/50 dark:hover:border-slate-400/40',
    visualTheme: {
      circleIconClass: 'bg-slate-500/12 text-slate-700 dark:bg-slate-400/16 dark:text-slate-200',
      vaultUnselectedCardClass:
        'border-slate-200/80 bg-white/88 hover:border-slate-300 hover:bg-white dark:border-white/10 dark:bg-slate-900/68 dark:hover:border-white/20 dark:hover:bg-slate-900/80',
      vaultSelectedCardClass:
        'border-slate-500/75 bg-slate-100/80 ring-1 ring-slate-500/20 shadow-xs dark:border-slate-400/65 dark:bg-slate-500/18 dark:ring-slate-400/25',
      countPillUnselectedClass: 'text-slate-600 dark:text-slate-300',
      countPillSelectedClass: 'text-slate-900 dark:text-slate-100',
      checkBadgeClass: 'bg-slate-700 text-white dark:bg-slate-300 dark:text-slate-950',
      selectedLabelClass: 'text-slate-950 dark:text-slate-50',
      focusRingClass: 'focus-visible:outline-slate-600',
      selectorUnselectedClass:
        'border-slate-200/80 bg-white/88 text-slate-800 hover:border-slate-300 dark:border-white/10 dark:bg-slate-900/68 dark:text-slate-100 dark:hover:border-white/20',
      selectorIconUnselectedClass: 'bg-slate-500/12 text-slate-700 dark:bg-slate-400/16 dark:text-slate-200',
      selectorSelectedClass:
        'border-slate-700 bg-slate-800 text-white shadow-sm shadow-slate-700/20 dark:border-slate-300 dark:bg-slate-200 dark:text-slate-950',
    },
  },
};

export function getCustomCategoryIcon(
  iconId: unknown
): React.FC<{ className?: string }> {
  return CUSTOM_CATEGORY_ICONS[sanitizeCustomCategoryIconId(iconId)];
}

export function getCustomCategoryTheme(colorId: unknown): CustomCategoryColorBundle {
  return CUSTOM_CATEGORY_COLOR_THEMES[sanitizeCustomCategoryColorId(colorId)];
}
