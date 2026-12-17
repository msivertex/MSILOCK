import React from 'react';

export const SOCIAL_PLATFORM_PRESETS = [
  'Facebook',
  'Instagram',
  'X',
  'LinkedIn',
  'YouTube',
  'TikTok',
  'WhatsApp',
  'Telegram',
  'Snapchat',
  'Discord',
  'Reddit',
  'Threads',
  'Suno',
  'Udio',
  'SoundCloud',
] as const;

export type SocialPlatformPreset = (typeof SOCIAL_PLATFORM_PRESETS)[number];

/**
 * Normalizes platform labels for preset & icon lookup (e.g., legacy 'Twitter/X' -> 'X').
 */
export function normalizeSocialPlatform(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (lower === 'twitter/x' || lower === 'twitter' || lower === 'x') return 'X';
  const matched = SOCIAL_PLATFORM_PRESETS.find((p) => p.toLowerCase() === lower);
  return matched ?? trimmed;
}

export function isPresetSocialPlatform(raw?: string): raw is SocialPlatformPreset {
  const normalized = normalizeSocialPlatform(raw);
  return SOCIAL_PLATFORM_PRESETS.includes(normalized as SocialPlatformPreset);
}

export interface PlatformChipStyle {
  unselectedClass: string;
  unselectedIconClass: string;
  selectedClass: string;
  selectedIconClass: string;
  focusRingClass: string;
}

const CALM_UNSELECTED_CHIP =
  'border-slate-200/80 bg-white/85 text-slate-800 hover:border-slate-300 hover:bg-white dark:border-white/12 dark:bg-slate-900/60 dark:text-slate-100 dark:hover:border-white/24 dark:hover:bg-slate-900/80';

const PLATFORM_CHIP_STYLES: Record<SocialPlatformPreset | 'Other', PlatformChipStyle> = {
  Facebook: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-[#1877F2] dark:text-[#60A5FA]',
    selectedClass:
      'border-[#1877F2] bg-[#1877F2] text-white ring-2 ring-[#1877F2]/25 shadow-xs dark:border-[#3B82F6] dark:bg-[#1877F2] dark:text-white dark:ring-[#60A5FA]/30',
    selectedIconClass: 'text-white',
    focusRingClass: 'focus-visible:outline-[#1877F2]',
  },
  Instagram: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-[#E1306C] dark:text-pink-400',
    selectedClass:
      'border-pink-600/80 bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#F77737] text-white ring-2 ring-pink-500/25 shadow-xs',
    selectedIconClass: 'text-white',
    focusRingClass: 'focus-visible:outline-pink-500',
  },
  X: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-slate-950 dark:text-white',
    selectedClass:
      'border-slate-950 bg-slate-950 text-white ring-2 ring-slate-900/20 shadow-xs dark:border-white dark:bg-white dark:text-slate-950 dark:ring-white/25',
    selectedIconClass: 'text-white dark:text-slate-950',
    focusRingClass: 'focus-visible:outline-slate-900 dark:focus-visible:outline-white',
  },
  LinkedIn: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-[#0A66C2] dark:text-[#60A5FA]',
    selectedClass:
      'border-[#0A66C2] bg-[#0A66C2] text-white ring-2 ring-[#0A66C2]/25 shadow-xs dark:border-[#3B82F6] dark:bg-[#0A66C2] dark:text-white dark:ring-[#60A5FA]/30',
    selectedIconClass: 'text-white',
    focusRingClass: 'focus-visible:outline-[#0A66C2]',
  },
  YouTube: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-[#FF0000] dark:text-red-400',
    selectedClass:
      'border-[#DC2626] bg-[#DC2626] text-white ring-2 ring-red-600/25 shadow-xs dark:border-red-500 dark:bg-[#DC2626] dark:text-white dark:ring-red-400/30',
    selectedIconClass: 'text-white',
    focusRingClass: 'focus-visible:outline-red-600',
  },
  TikTok: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass:
      'text-slate-950 drop-shadow-[1px_0_0_rgba(254,44,85,0.55)] dark:text-[#25F4EE]',
    selectedClass:
      'border-[#25F4EE]/75 bg-slate-950 text-white ring-2 ring-[#FE2C55]/35 shadow-xs',
    selectedIconClass: 'text-[#25F4EE] drop-shadow-[1px_1px_0_#FE2C55]',
    focusRingClass: 'focus-visible:outline-[#FE2C55]',
  },
  WhatsApp: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-[#15803D] dark:text-[#4ADE80]',
    selectedClass:
      'border-[#15803D] bg-[#15803D] text-white ring-2 ring-emerald-600/25 shadow-xs dark:border-[#22C55E] dark:bg-[#16A34A] dark:text-white dark:ring-emerald-400/30',
    selectedIconClass: 'text-white',
    focusRingClass: 'focus-visible:outline-[#16A34A]',
  },
  Telegram: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-[#0284C7] dark:text-[#38BDF8]',
    selectedClass:
      'border-[#0284C7] bg-[#0284C7] text-white ring-2 ring-sky-600/25 shadow-xs dark:border-sky-400 dark:bg-[#0284C7] dark:text-white dark:ring-sky-400/30',
    selectedIconClass: 'text-white',
    focusRingClass: 'focus-visible:outline-sky-500',
  },
  Snapchat: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-amber-500 dark:text-yellow-300',
    selectedClass:
      'border-yellow-500 bg-[#FFFC00] text-slate-950 ring-2 ring-yellow-500/35 shadow-xs dark:border-yellow-300 dark:bg-[#FFFC00] dark:text-slate-950',
    selectedIconClass: 'text-slate-950',
    focusRingClass: 'focus-visible:outline-yellow-500',
  },
  Discord: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-[#5865F2] dark:text-[#818CF8]',
    selectedClass:
      'border-[#5865F2] bg-[#5865F2] text-white ring-2 ring-[#5865F2]/25 shadow-xs dark:border-[#818CF8] dark:bg-[#5865F2] dark:text-white dark:ring-[#818CF8]/30',
    selectedIconClass: 'text-white',
    focusRingClass: 'focus-visible:outline-[#5865F2]',
  },
  Reddit: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-[#E03D00] dark:text-[#FF6B35]',
    selectedClass:
      'border-[#E03D00] bg-[#E03D00] text-white ring-2 ring-[#FF4500]/25 shadow-xs dark:border-orange-400 dark:bg-[#E03D00] dark:text-white dark:ring-orange-400/30',
    selectedIconClass: 'text-white',
    focusRingClass: 'focus-visible:outline-[#FF4500]',
  },
  Threads: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-zinc-900 dark:text-white',
    selectedClass:
      'border-zinc-950 bg-zinc-950 text-white ring-2 ring-zinc-900/20 shadow-xs dark:border-white dark:bg-white dark:text-zinc-950 dark:ring-white/25',
    selectedIconClass: 'text-white dark:text-zinc-950',
    focusRingClass: 'focus-visible:outline-zinc-900 dark:focus-visible:outline-white',
  },
  Suno: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-amber-700 dark:text-amber-300',
    selectedClass:
      'border-amber-500/70 bg-gradient-to-r from-zinc-950 via-stone-900 to-amber-950 text-white ring-2 ring-amber-500/30 shadow-xs',
    selectedIconClass: 'text-amber-300',
    focusRingClass: 'focus-visible:outline-amber-600',
  },
  Udio: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-violet-700 dark:text-violet-300',
    selectedClass:
      'border-violet-500/75 bg-gradient-to-r from-slate-950 via-violet-950 to-fuchsia-900 text-white ring-2 ring-violet-500/30 shadow-xs',
    selectedIconClass: 'text-fuchsia-300',
    focusRingClass: 'focus-visible:outline-violet-600',
  },
  SoundCloud: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-[#EA580C] dark:text-[#FB923C]',
    selectedClass:
      'border-[#EA580C] bg-[#EA580C] text-white ring-2 ring-orange-600/25 shadow-xs dark:border-orange-400 dark:bg-[#EA580C]',
    selectedIconClass: 'text-white',
    focusRingClass: 'focus-visible:outline-orange-600',
  },
  Other: {
    unselectedClass: CALM_UNSELECTED_CHIP,
    unselectedIconClass: 'text-teal-700 dark:text-teal-300',
    selectedClass:
      'border-teal-700 bg-teal-700 text-white ring-2 ring-teal-600/25 shadow-xs dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950 dark:ring-teal-400/30',
    selectedIconClass: 'text-white dark:text-slate-950',
    focusRingClass: 'focus-visible:outline-teal-600',
  },
};

export function getPlatformChipStyle(platform: SocialPlatformPreset | 'Other'): PlatformChipStyle {
  return PLATFORM_CHIP_STYLES[platform] ?? PLATFORM_CHIP_STYLES.Other;
}

interface SocialPlatformIconProps {
  platform?: string;
  className?: string;
}

/**
 * 100% offline-bundled SVG brand logos/icons for Social Media and Music Creation platforms.
 * Zero external image/CDN requests — strict CSP compliant.
 */
export const SocialPlatformIcon: React.FC<SocialPlatformIconProps> = ({
  platform,
  className = 'h-4 w-4',
}) => {
  const key = normalizeSocialPlatform(platform).toLowerCase();

  switch (key) {
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.84c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94Z" />
        </svg>
      );

    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'x':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
      );

    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19.5 3A1.5 1.5 0 0 1 21 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5v-15A1.5 1.5 0 0 1 4.5 3h15ZM8.34 18.34v-8.2H5.66v8.2h2.68ZM7 8.95a1.55 1.55 0 1 0 0-3.1 1.55 1.55 0 0 0 0 3.1Zm11.34 9.39v-4.5c0-2.41-1.29-3.53-3-3.53-1.39 0-2.01.76-2.36 1.3v-1.47h-2.68c.04.78 0 8.2 0 8.2h2.68v-4.58c0-.25.02-.49.09-.67.2-.49.65-1 1.4-1 .99 0 1.38.75 1.38 1.86v4.39h2.49Z" />
        </svg>
      );

    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.2 28.8 28.8 0 0 0 2 12a28.8 28.8 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.8 28.8 0 0 0 22 12a28.8 28.8 0 0 0-.42-4.81ZM10 15.1V8.9L15.2 12 10 15.1Z" />
        </svg>
      );

    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V8.93a6.3 6.3 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.69a8.18 8.18 0 0 0 4.76 1.52V6.77a4.85 4.85 0 0 1-1-.08Z" />
        </svg>
      );

    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.87 9.87 0 0 0 4.74 1.2h.01c5.46 0 9.91-4.45 9.91-9.91A9.86 9.86 0 0 0 12.04 2Zm5.76 14.08c-.24.68-1.42 1.3-1.96 1.38-.5.07-1.14.1-1.84-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07s.77-2.18 1.04-2.48c.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.66 2.06 1.14 1.01 2.1 1.33 2.4 1.48.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.07.12.07.72-.17 1.4Z" />
        </svg>
      );

    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M21.42 4.35a1.25 1.25 0 0 0-1.33-.19L2.88 11.1c-.95.38-.9 1.74.08 2.04l4.28 1.33 1.66 5.26c.22.69 1.08.92 1.6.42l2.42-2.32 4.62 3.4c.74.54 1.8.14 2-.76l2.8-14.84a1.24 1.24 0 0 0-.92-1.28Zm-3.7 3.74-8.17 7.36-.34 2.86-1.18-3.74 9.69-6.48Z" />
        </svg>
      );

    case 'snapchat':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12.2 3c-2.9 0-5.15 2-5.15 5.2 0 .93.1 1.8.17 2.27-.24.13-.6.2-.92.18-.52-.03-.96.26-1.06.72-.1.47.2.93.75 1.15.6.24 1.06.45 1.15.72.07.22-.2 1.04-1.1 2.04-.72.8-1.64 1.3-2.37 1.54-.34.11-.57.42-.54.78.03.42.42.73 1.18.88.43.09.76.22.92.54.15.32.27.72.82.72.42 0 .88-.18 1.58-.18.78 0 1.44.4 2.38.94.75.43 1.48.7 2.2.7s1.45-.27 2.2-.7c.94-.54 1.6-.94 2.38-.94.7 0 1.16.18 1.58.18.55 0 .67-.4.82-.72.16-.32.49-.45.92-.54.76-.15 1.15-.46 1.18-.88.03-.36-.2-.67-.54-.78-.73-.24-1.65-.74-2.37-1.54-.9-1-1.17-1.82-1.1-2.04.09-.27.55-.48 1.15-.72.55-.22.85-.68.75-1.15-.1-.46-.54-.75-1.06-.72-.32.02-.68-.05-.92-.18.07-.47.17-1.34.17-2.27 0-3.2-2.25-5.2-5.15-5.2Z" />
        </svg>
      );

    case 'discord':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19.73 4.87A18.2 18.2 0 0 0 15.24 3.5a12.5 12.5 0 0 0-.56 1.15 16.9 16.9 0 0 0-5.36 0A12.5 12.5 0 0 0 8.76 3.5a18.2 18.2 0 0 0-4.49 1.37C1.43 9.1.66 13.22 1.05 17.28a18.3 18.3 0 0 0 5.51 2.78 13.4 13.4 0 0 0 1.18-1.92 11.8 11.8 0 0 1-1.86-.9c.15-.11.3-.23.45-.35a12.9 12.9 0 0 0 11.34 0c.15.12.3.24.45.35-.6.35-1.22.65-1.86.9.34.67.74 1.31 1.18 1.92a18.3 18.3 0 0 0 5.51-2.78c.46-4.7-.78-8.79-3.22-12.41ZM8.68 14.8c-1.08 0-1.97-.99-1.97-2.2 0-1.22.87-2.21 1.97-2.21s1.99 1 1.97 2.21c0 1.21-.87 2.2-1.97 2.2Zm6.64 0c-1.08 0-1.97-.99-1.97-2.2 0-1.22.87-2.21 1.97-2.21s1.99 1 1.97 2.21c0 1.21-.87 2.2-1.97 2.2Z" />
        </svg>
      );

    case 'reddit':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2.25A9.75 9.75 0 1 0 21.75 12 9.76 9.76 0 0 0 12 2.25Zm5.84 11.17a1.52 1.52 0 0 1-.12 1.72c-.39 1.9-2.8 3.36-5.72 3.36s-5.33-1.46-5.72-3.36a1.52 1.52 0 0 1-.12-1.72 1.56 1.56 0 0 1 1.94-.67 6.82 6.82 0 0 1 3.38-1.09l.64-3.04a.44.44 0 0 1 .52-.34l2.22.47a1.12 1.12 0 1 1-.18.88l-1.85-.4-.55 2.62a6.8 6.8 0 0 1 3.62 1.09 1.56 1.56 0 0 1 1.94.48ZM9.65 13.7a1 1 0 1 0 1 1 1 1 0 0 0-1-1Zm4.7 0a1 1 0 1 0 1 1 1 1 0 0 0-1-1Zm-4.38 2.86a.44.44 0 0 1 .62 0c.54.54 2.28.54 2.82 0a.44.44 0 0 1 .62.62c-.86.86-3.2.86-4.06 0a.44.44 0 0 1 0-.62Z" />
        </svg>
      );

    case 'threads':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M19.2 10.6c-.4-4.2-3.2-6.6-7.2-6.6-4.5 0-7.5 3.3-7.5 8s3 8 7.6 8c3.1 0 5.5-1.3 6.7-3.4" />
          <path d="M15.4 11.8c0 2.5-1.5 3.9-3.6 3.9-1.7 0-2.8-1-2.8-2.4 0-1.5 1.3-2.5 3.4-2.5 1.1 0 2.1.2 3 .6 0-2.1-1-3.3-2.9-3.3-1.4 0-2.5.6-3.1 1.5" />
          <path d="M15.4 11.8c.2 2.4 1.3 3.7 2.5 3.7 1.3 0 2.1-1.3 2.1-3.3 0-.6-.1-1.1-.2-1.6" />
        </svg>
      );

    case 'suno':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 15.2c1.2.9 2.4 1.1 3.7.7 1.8-.5 2.5-2.1 1.5-3.4-.7-.9-2.2-1.1-3.3-1.8-1.1-.7-1.2-2.2.1-3 1.2-.7 2.6-.5 3.8.3" />
          <circle cx="16.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'udio':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 10v4" />
          <path d="M8 7v10" />
          <path d="M12 4.5v15" />
          <path d="M16 7v10" />
          <path d="M20 10v4" />
        </svg>
      );

    case 'soundcloud':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M18.3 10.6a3.4 3.4 0 0 0-1.15.2 4.7 4.7 0 0 0-4.65-4.1c-.45 0-.88.07-1.28.18-.28.08-.42.26-.42.55v9.82c0 .28.22.5.5.5h6.95a3.57 3.57 0 0 0 .05-7.15ZM8.6 8.9c-.4 0-.7.3-.7.7v7.5c0 .4.3.7.7.7s.7-.3.7-.7V9.6c0-.4-.3-.7-.7-.7Zm-2.5 2.1c-.4 0-.7.3-.7.7v5.4c0 .4.3.7.7.7s.7-.3.7-.7v-5.4c0-.4-.3-.7-.7-.7Zm-2.5 1.8c-.4 0-.7.3-.7.7v3.4c0 .4.3.7.7.7s.7-.3.7-.7v-3.4c0-.4-.3-.7-.7-.7Z" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8" />
          <path d="M3.6 15h16.8" />
          <path d="M12 3a13.5 13.5 0 0 0 0 18" />
          <path d="M12 3a13.5 13.5 0 0 1 0 18" />
        </svg>
      );
  }
};
