import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.hasAttribute('disabled')) return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
    // Skip elements inside sr-only file inputs or display:none subtrees
    if (el.classList.contains('sr-only')) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    return true;
  });
}

interface UseDialogAccessibilityOptions {
  isOpen: boolean;
  containerRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  disableClose?: boolean;
  /** Optional initial element to focus instead of container/first focusable. */
  initialFocusRef?: RefObject<HTMLElement | null>;
}

let openDialogScrollLockCount = 0;
let savedBodyOverflow = '';
let savedRootOverscrollY = '';

function lockBackgroundScroll(): void {
  if (typeof document === 'undefined') return;
  if (openDialogScrollLockCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    savedRootOverscrollY = document.documentElement.style.overscrollBehaviorY;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehaviorY = 'none';
  }
  openDialogScrollLockCount += 1;
}

function unlockBackgroundScroll(): void {
  if (typeof document === 'undefined') return;
  if (openDialogScrollLockCount <= 0) return;
  openDialogScrollLockCount -= 1;
  if (openDialogScrollLockCount === 0) {
    document.body.style.overflow = savedBodyOverflow;
    document.documentElement.style.overscrollBehaviorY = savedRootOverscrollY;
  }
}

/**
 * Shared accessible dialog hook:
 * - Locks background page scrolling (ref-counted for nested dialogs) while open.
 * - Saves the previously focused element on open and restores focus on close.
 * - Moves focus cleanly into the dialog on open.
 * - Traps Tab / Shift+Tab within visible focusable controls inside the dialog.
 * - Closes on Escape (respecting disableClose and nested dialogs).
 */
export function useDialogAccessibility({
  isOpen,
  containerRef,
  onClose,
  disableClose = false,
  initialFocusRef,
}: UseDialogAccessibilityOptions): void {
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);
  onCloseRef.current = onClose;
  disableCloseRef.current = disableClose;

  useEffect(() => {
    if (!isOpen) return;

    lockBackgroundScroll();

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // Move focus into the dialog after mount without forcing awkward scroll jumps
    const rafId = window.requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container) return;
      if (container.contains(document.activeElement)) return;

      const explicitTarget = initialFocusRef?.current;
      if (explicitTarget && container.contains(explicitTarget)) {
        explicitTarget.focus({ preventScroll: true });
        return;
      }

      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0].focus({ preventScroll: true });
      } else {
        container.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      const container = containerRef.current;
      if (!container) return;

      // If another dialog was opened on top of this one, let the topmost dialog handle keyboard events
      const allDialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'));
      const topmostDialog = allDialogs[allDialogs.length - 1];
      if (topmostDialog && !topmostDialog.contains(container) && topmostDialog !== container) {
        return;
      }

      if (event.key === 'Escape') {
        if (!disableCloseRef.current) {
          event.preventDefault();
          event.stopPropagation();
          onCloseRef.current();
        }
        return;
      }

      if (event.key === 'Tab') {
        const focusables = getFocusableElements(container);
        if (focusables.length === 0) {
          event.preventDefault();
          container.focus({ preventScroll: true });
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (!active || active === first || !container.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else {
          if (!active || active === last || !container.contains(active)) {
            event.preventDefault();
            first.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', handleKeyDown);
      unlockBackgroundScroll();
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen, containerRef, initialFocusRef]);
}

/**
 * Shared WAI-ARIA keyboard handler for horizontal/grid tablists and radiogroups.
 * Supports ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Home, and End, moving both
 * selection and DOM focus to the target sibling control.
 */
export function handleRovingKeyDown(
  event: ReactKeyboardEvent<HTMLElement>,
  currentIndex: number,
  totalItems: number,
  onSelectIndex: (nextIndex: number) => void,
  options?: { orientation?: 'horizontal' | 'both' }
): void {
  if (totalItems <= 1) return;
  const orientation = options?.orientation ?? 'horizontal';

  let nextIndex: number | null = null;
  switch (event.key) {
    case 'ArrowRight':
      nextIndex = (currentIndex + 1) % totalItems;
      break;
    case 'ArrowLeft':
      nextIndex = (currentIndex - 1 + totalItems) % totalItems;
      break;
    case 'ArrowDown':
      if (orientation === 'both') nextIndex = (currentIndex + 1) % totalItems;
      break;
    case 'ArrowUp':
      if (orientation === 'both') nextIndex = (currentIndex - 1 + totalItems) % totalItems;
      break;
    case 'Home':
      nextIndex = 0;
      break;
    case 'End':
      nextIndex = totalItems - 1;
      break;
    default:
      return;
  }

  if (nextIndex === null) return;
  event.preventDefault();
  onSelectIndex(nextIndex);

  const group = event.currentTarget.parentElement;
  if (!group) return;
  const role = event.currentTarget.getAttribute('role');
  const selector = role ? `[role="${role}"]:not([disabled])` : 'button:not([disabled])';
  const items = Array.from(group.querySelectorAll<HTMLElement>(selector));
  items[nextIndex]?.focus();
}
