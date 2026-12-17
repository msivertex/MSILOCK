import React from 'react';

interface BrandMarkProps {
  className?: string;
  alt?: string;
}

/**
 * Displays the exact approved MSI LOCK logo artwork without distortion, redrawing, or cropping.
 * Defaults to decorative (alt="" + aria-hidden) when paired adjacent to the visible "MSI LOCK" title,
 * or accepts an explicit accessible alt text when presented standalone.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'h-8 w-8',
  alt = '',
}) => {
  const isDecorative = alt === '';
  return (
    <img
      src="/msi-lock-logo.jpg"
      alt={alt}
      aria-hidden={isDecorative ? true : undefined}
      decoding="async"
      draggable={false}
      className={`${className} aspect-square shrink-0 rounded-xl bg-black object-contain ring-1 ring-slate-900/15 dark:ring-white/20 shadow-xs select-none`}
    />
  );
};
