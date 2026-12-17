import React, { useCallback, useEffect, useRef, useState } from 'react';

export type OpeningIntroPhase =
  | 'rings'
  | 'ms-assemble'
  | 'key-insert'
  | 'lock-assemble'
  | 'pulse'
  | 'vault-open'
  | 'reduced-fade';

/**
 * Shared choreography timing table (milliseconds).
 * Exported so Batch 2 sound synthesis and automated verification can stay
 * strictly synchronized with the visual beats (~2.5s total for full motion).
 */
export const OPENING_INTRO_TIMING = {
  totalDurationMs: 2500,
  ringsStartMs: 0,
  msAssembleStartMs: 480,
  keyInsertStartMs: 920,
  lockAssembleStartMs: 1180,
  pulseStartMs: 1540,
  vaultOpenStartMs: 1960,
  revealStartMs: 2020,
  reducedMotionDurationMs: 680,
  reducedRevealStartMs: 440,
} as const;

export interface OpeningIntroProps {
  /** Exact brand name ("MSI LOCK"). */
  appName: string;
  /** Localized accessible label describing the intro & skip affordance. */
  skipAriaLabel: string;
  /** Called once when the opening sequence begins (Batch 2 audio start hook). */
  onStart?: (info: { reducedMotion: boolean; totalDurationMs: number }) => void;
  /** Called as each choreography phase starts (Batch 2 audio cue hook). */
  onPhaseChange?: (phase: OpeningIntroPhase) => void;
  /** Called when the final cross-fade begins so the entry card can rise smoothly behind it. */
  onRevealStart?: () => void;
  /** Called when the intro completes naturally. */
  onComplete: () => void;
  /** Called immediately when the user skips via tap, click, or key press (Batch 2 stops sound). */
  onSkip: () => void;
  /** Called on unmount, skip, completion, or page hide so Batch 2 can always tear down audio. */
  onCleanup?: () => void;
  /** Optional override used only by automated SSR/unit verification. */
  forceReducedMotion?: boolean;
}

interface RingArc {
  id: string;
  r: number;
  d: string;
  ringIndex: number;
}

/** Builds a circular SVG arc centered at (200, 200) between startDeg and endDeg. */
function describeArc(r: number, startDeg: number, endDeg: number): string {
  const cx = 200;
  const cy = 200;
  const toRad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(toRad(startDeg));
  const y1 = cy + r * Math.sin(toRad(startDeg));
  const x2 = cx + r * Math.cos(toRad(endDeg));
  const y2 = cy + r * Math.sin(toRad(endDeg));
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/**
 * 7 concentric electric-blue fingerprint tracks radiating from inside outward,
 * segmented with biometric ridge gaps matching the MSI LOCK emblem geometry.
 */
const FINGERPRINT_ARCS: RingArc[] = [
  // Ring 0 (innermost)
  { id: 'r0-top', r: 48, d: describeArc(48, -68, 66), ringIndex: 0 },
  { id: 'r0-bot', r: 48, d: describeArc(48, 128, 232), ringIndex: 0 },
  // Ring 1
  { id: 'r1-top', r: 68, d: describeArc(68, -76, 74), ringIndex: 1 },
  { id: 'r1-bot', r: 68, d: describeArc(68, 120, 240), ringIndex: 1 },
  // Ring 2
  { id: 'r2-top', r: 88, d: describeArc(88, -82, 78), ringIndex: 2 },
  { id: 'r2-bot', r: 88, d: describeArc(88, 118, 244), ringIndex: 2 },
  // Ring 3
  { id: 'r3-tl', r: 108, d: describeArc(108, -86, -12), ringIndex: 3 },
  { id: 'r3-tr', r: 108, d: describeArc(108, -2, 82), ringIndex: 3 },
  { id: 'r3-bl', r: 108, d: describeArc(108, 124, 198), ringIndex: 3 },
  { id: 'r3-br', r: 108, d: describeArc(108, 208, 254), ringIndex: 3 },
  // Ring 4
  { id: 'r4-tl', r: 128, d: describeArc(128, -92, -32), ringIndex: 4 },
  { id: 'r4-tr', r: 128, d: describeArc(128, -22, 84), ringIndex: 4 },
  { id: 'r4-bl', r: 128, d: describeArc(128, 114, 174), ringIndex: 4 },
  { id: 'r4-br', r: 128, d: describeArc(128, 184, 260), ringIndex: 4 },
  // Ring 5
  { id: 'r5-tl', r: 148, d: describeArc(148, -96, -46), ringIndex: 5 },
  { id: 'r5-tc', r: 148, d: describeArc(148, -36, 48), ringIndex: 5 },
  { id: 'r5-tr', r: 148, d: describeArc(148, 58, 86), ringIndex: 5 },
  { id: 'r5-bl', r: 148, d: describeArc(148, 112, 162), ringIndex: 5 },
  { id: 'r5-bc', r: 148, d: describeArc(148, 172, 224), ringIndex: 5 },
  { id: 'r5-br', r: 148, d: describeArc(148, 234, 264), ringIndex: 5 },
  // Ring 6 (outermost)
  { id: 'r6-tl', r: 168, d: describeArc(168, -104, -52), ringIndex: 6 },
  { id: 'r6-tc', r: 168, d: describeArc(168, -42, 34), ringIndex: 6 },
  { id: 'r6-tr', r: 168, d: describeArc(168, 44, 88), ringIndex: 6 },
  { id: 'r6-bl', r: 168, d: describeArc(168, 110, 152), ringIndex: 6 },
  { id: 'r6-bc', r: 168, d: describeArc(168, 162, 214), ringIndex: 6 },
  { id: 'r6-br', r: 168, d: describeArc(168, 224, 258), ringIndex: 6 },
];

function detectReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const MODIFIER_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'CapsLock',
  'NumLock',
  'ScrollLock',
]);

export const OpeningIntro: React.FC<OpeningIntroProps> = ({
  appName,
  skipAriaLabel,
  onStart,
  onPhaseChange,
  onRevealStart,
  onComplete,
  onSkip,
  onCleanup,
  forceReducedMotion,
}) => {
  const [reducedMotion] = useState<boolean>(() =>
    typeof forceReducedMotion === 'boolean' ? forceReducedMotion : detectReducedMotion()
  );
  const [reducedStage, setReducedStage] = useState<'in' | 'out'>('in');
  const [fadingOut, setFadingOut] = useState(false);

  const mountedRef = useRef(true);
  const settledRef = useRef(false);
  const cleanedUpRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  // Latest callback refs so effect runs strictly once per mount
  const callbacksRef = useRef({
    onStart,
    onPhaseChange,
    onRevealStart,
    onComplete,
    onSkip,
    onCleanup,
  });
  callbacksRef.current = {
    onStart,
    onPhaseChange,
    onRevealStart,
    onComplete,
    onSkip,
    onCleanup,
  };

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const runCleanupOnce = useCallback(() => {
    clearAllTimers();
    if (!cleanedUpRef.current) {
      cleanedUpRef.current = true;
      callbacksRef.current.onCleanup?.();
    }
  }, [clearAllTimers]);

  const triggerSkip = useCallback(() => {
    if (settledRef.current || !mountedRef.current) return;
    settledRef.current = true;
    runCleanupOnce();
    callbacksRef.current.onSkip();
  }, [runCleanupOnce]);

  useEffect(() => {
    mountedRef.current = true;
    settledRef.current = false;
    cleanedUpRef.current = false;

    const schedule = (delayMs: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        if (!mountedRef.current || settledRef.current) return;
        fn();
      }, delayMs);
      timersRef.current.push(id);
    };

    const totalDurationMs = reducedMotion
      ? OPENING_INTRO_TIMING.reducedMotionDurationMs
      : OPENING_INTRO_TIMING.totalDurationMs;

    callbacksRef.current.onStart?.({ reducedMotion, totalDurationMs });

    if (reducedMotion) {
      callbacksRef.current.onPhaseChange?.('reduced-fade');

      schedule(OPENING_INTRO_TIMING.reducedRevealStartMs, () => {
        setReducedStage('out');
        setFadingOut(true);
        callbacksRef.current.onRevealStart?.();
      });

      schedule(OPENING_INTRO_TIMING.reducedMotionDurationMs, () => {
        settledRef.current = true;
        runCleanupOnce();
        callbacksRef.current.onComplete();
      });
    } else {
      callbacksRef.current.onPhaseChange?.('rings');

      schedule(OPENING_INTRO_TIMING.msAssembleStartMs, () => {
        callbacksRef.current.onPhaseChange?.('ms-assemble');
      });

      schedule(OPENING_INTRO_TIMING.keyInsertStartMs, () => {
        callbacksRef.current.onPhaseChange?.('key-insert');
      });

      schedule(OPENING_INTRO_TIMING.lockAssembleStartMs, () => {
        callbacksRef.current.onPhaseChange?.('lock-assemble');
      });

      schedule(OPENING_INTRO_TIMING.pulseStartMs, () => {
        callbacksRef.current.onPhaseChange?.('pulse');
      });

      schedule(OPENING_INTRO_TIMING.vaultOpenStartMs, () => {
        callbacksRef.current.onPhaseChange?.('vault-open');
      });

      schedule(OPENING_INTRO_TIMING.revealStartMs, () => {
        setFadingOut(true);
        callbacksRef.current.onRevealStart?.();
      });

      schedule(OPENING_INTRO_TIMING.totalDurationMs, () => {
        settledRef.current = true;
        runCleanupOnce();
        callbacksRef.current.onComplete();
      });
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || MODIFIER_KEYS.has(e.key)) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
      }
      e.stopPropagation();
      triggerSkip();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && !settledRef.current) {
        settledRef.current = true;
        runCleanupOnce();
        if (mountedRef.current) {
          callbacksRef.current.onSkip();
        }
      }
    };

    const handlePageHide = () => {
      settledRef.current = true;
      runCleanupOnce();
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      mountedRef.current = false;
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      runCleanupOnce();
    };
  }, [reducedMotion, runCleanupOnce, triggerSkip]);

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    triggerSkip();
  };

  if (reducedMotion) {
    return (
      <div
        role="region"
        aria-label={skipAriaLabel}
        data-opening-intro="reduced"
        onClick={handleOverlayClick}
        className={`msi-intro-overlay msi-intro-overlay-reduced fixed inset-0 z-[120] flex min-h-dvh w-full cursor-pointer select-none items-center justify-center overflow-hidden bg-[#000000] touch-manipulation ${
          reducedStage === 'out' || fadingOut ? 'msi-intro-exiting' : ''
        }`}
      >
        <div className="relative flex h-[min(66vw,260px)] w-[min(66vw,260px)] items-center justify-center rounded-full">
          <img
            src="/msi-lock-logo.jpg"
            alt={appName}
            draggable={false}
            decoding="sync"
            data-logo-blend="circular-radial-mask"
            className="msi-intro-reduced-logo msi-intro-logo-circular h-full w-full rounded-full object-contain"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={skipAriaLabel}
      data-opening-intro="full"
      onClick={handleOverlayClick}
      className={`msi-intro-overlay fixed inset-0 z-[120] flex min-h-dvh w-full cursor-pointer select-none items-center justify-center overflow-hidden touch-manipulation ${
        fadingOut ? 'msi-intro-exiting' : ''
      }`}
    >
      {/* Pure obsidian backdrop with subtle centered deep-navy depth (zero corner contrast) */}
      <div className="msi-intro-backdrop pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* Subtle biometric ambient glow while fingerprint energizes (fades before logo hand-off) */}
      <div className="msi-intro-scan-glow pointer-events-none absolute" aria-hidden="true" />

      {/* Single subtle circular pulse ring once emblem is assembled */}
      <div className="msi-intro-pulse-wave pointer-events-none absolute" aria-hidden="true" />

      {/* Main emblem stage (circular-blended, zero square shadow or box corners) */}
      <div className="msi-intro-stage relative flex h-[min(74vw,304px)] w-[min(74vw,304px)] items-center justify-center">
        {/* Layer 1A: Fingerprint pattern revealed progressively bottom-to-top (zero rotation/spin) */}
        <div
          className="msi-intro-fp-layer pointer-events-none absolute inset-0"
          data-fingerprint-reveal="bottom-to-top"
          aria-hidden="true"
        >
          <div className="msi-intro-fp-reveal h-full w-full">
            <svg
              viewBox="0 0 400 400"
              className="h-full w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                {/* Electric cyan-to-royal-blue fingerprint gradient */}
                <linearGradient id="msiRingGrad" x1="20%" y1="5%" x2="80%" y2="95%">
                  <stop offset="0%" stopColor="#67f9ff" />
                  <stop offset="38%" stopColor="#00d4ff" />
                  <stop offset="72%" stopColor="#0077ff" />
                  <stop offset="100%" stopColor="#0044dd" />
                </linearGradient>
              </defs>

              <g className="msi-intro-rings-group">
                {FINGERPRINT_ARCS.map((arc) => (
                  <path
                    key={arc.id}
                    d={arc.d}
                    fill="none"
                    stroke="url(#msiRingGrad)"
                    strokeWidth="10.5"
                    strokeLinecap="round"
                    className={`msi-intro-ring msi-intro-ring-${arc.ringIndex}`}
                  />
                ))}
              </g>
            </svg>
          </div>

          {/* Rising electric spark/scan front confined cleanly inside the circular fingerprint perimeter */}
          <div className="msi-intro-fp-spark-bounds pointer-events-none absolute inset-[4.5%] overflow-hidden rounded-full">
            <div
              className="msi-intro-fp-spark-front"
              data-fingerprint-spark="bottom-to-top"
            >
              <span className="msi-intro-fp-spark-dot msi-intro-fp-spark-dot-1" />
              <span className="msi-intro-fp-spark-dot msi-intro-fp-spark-dot-2" />
              <span className="msi-intro-fp-spark-dot msi-intro-fp-spark-dot-3" />
            </div>
          </div>
        </div>

        {/* Layer 1B: Silver M, S, Key-I & Gold LOCK assembly (zero horizontal sweep/beam across letters) */}
        <svg
          viewBox="0 0 400 400"
          className="msi-intro-svg pointer-events-none relative h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            {/* Sculpted brushed silver/chrome gradient for M, S, and Key-I */}
            <linearGradient id="msiSilverGrad" x1="0%" y1="0%" x2="12%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="28%" stopColor="#e5eef7" />
              <stop offset="52%" stopColor="#8fa1b5" />
              <stop offset="68%" stopColor="#f8fafc" />
              <stop offset="88%" stopColor="#c7d4e3" />
              <stop offset="100%" stopColor="#6c7c8f" />
            </linearGradient>

            {/* Rich metallic gold gradient for LOCK */}
            <linearGradient id="msiGoldGrad" x1="0%" y1="0%" x2="8%" y2="100%">
              <stop offset="0%" stopColor="#fff7a8" />
              <stop offset="30%" stopColor="#ffd826" />
              <stop offset="62%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>

            {/* Soft localized cyan-white radial spark at Key-I seat */}
            <radialGradient id="msiKeyFlashGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#67f9ff" stopOpacity="0.85" />
              <stop offset="72%" stopColor="#0088ff" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#0055ff" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* 2. Silver M & S assembly with crisp dark contour */}
          <g className="msi-intro-letter-m">
            <path
              d="M 30 242 L 64 150 L 95 150 L 130 198 L 166 150 L 198 150 L 198 242 L 169 242 L 169 187 L 130 236 L 86 187 L 64 242 Z"
              fill="url(#msiSilverGrad)"
              stroke="#050b16"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </g>

          <g className="msi-intro-letter-s">
            <path
              d="M 314 150 L 246 150 C 221 150 207 161 207 177 C 207 194 221 203 247 205 L 274 208 C 285 209 289 213 289 219 C 289 225 282 229 268 229 L 207 229 L 207 242 L 276 242 C 304 242 320 231 320 214 C 320 197 305 188 278 185 L 252 183 C 241 182 237 179 237 173 C 237 167 244 163 257 163 L 314 163 Z"
              fill="url(#msiSilverGrad)"
              stroke="#050b16"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </g>

          {/* 3. Silver Key as the I (drops/inserts into place) */}
          <g className="msi-intro-key-i">
            <path
              d="M 344 149 C 333 149 327 156 327 167 L 327 178 C 327 186 331 191 336 194 L 336 242 L 352 242 L 352 238 L 361 238 L 361 231 L 352 231 L 352 225 L 361 225 L 361 218 L 352 218 L 352 212 L 361 212 L 361 205 L 352 205 L 352 194 C 357 191 361 186 361 178 L 361 167 C 361 156 355 149 344 149 Z M 344 161 C 347.5 161 349.5 163.5 349.5 167.5 L 349.5 177.5 C 349.5 181.5 347.5 184 344 184 C 340.5 184 338.5 181.5 338.5 177.5 L 338.5 167.5 C 338.5 163.5 340.5 161 344 161 Z"
              fill="url(#msiSilverGrad)"
              fillRule="evenodd"
              stroke="#050b16"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </g>

          {/* Soft localized circular cyan spark on Key-I insertion */}
          <g className="msi-intro-key-flash">
            <circle cx="344" cy="196" r="32" fill="url(#msiKeyFlashGrad)" />
          </g>

          {/* 4. Gold L O C K assembling below */}
          <g className="msi-intro-gold-l">
            <path
              d="M 121 250 L 136 250 L 136 281 L 160 281 L 160 293 L 121 293 Z"
              fill="url(#msiGoldGrad)"
              stroke="#0a0905"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          </g>

          <g className="msi-intro-gold-o">
            <path
              d="M 192 249 C 174 249 164 258 164 271.5 C 164 285 174 294 192 294 C 210 294 220 285 220 271.5 C 220 258 210 249 192 249 Z M 192 260.5 C 200.5 260.5 205 264.8 205 271.5 C 205 278.2 200.5 282.5 192 282.5 C 183.5 282.5 179 278.2 179 271.5 C 179 264.8 183.5 260.5 192 260.5 Z"
              fill="url(#msiGoldGrad)"
              fillRule="evenodd"
              stroke="#0a0905"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          </g>

          <g className="msi-intro-gold-c">
            <path
              d="M 275 263 C 270.5 254 261 249 249 249 C 232 249 223 258 223 271.5 C 223 285 232 294 249 294 C 261 294 270.5 289 275 280 L 260.5 276.5 C 258 280.5 254.2 282.5 249 282.5 C 241.5 282.5 237.5 278.2 237.5 271.5 C 237.5 264.8 241.5 260.5 249 260.5 C 254.2 260.5 258 262.5 260.5 266.5 Z"
              fill="url(#msiGoldGrad)"
              stroke="#0a0905"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          </g>

          <g className="msi-intro-gold-k">
            <path
              d="M 281 250 L 296 250 L 296 266.5 L 313 250 L 331 250 L 310.5 270.5 L 333 293 L 314 293 L 299.5 278 L 296 281.5 L 296 293 L 281 293 Z"
              fill="url(#msiGoldGrad)"
              stroke="#0a0905"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          </g>
        </svg>

        {/* Layer 2: Exact stored MSI LOCK logo cross-fades in with seamless circular radial mask (zero square corners) */}
        <img
          src="/msi-lock-logo.jpg"
          alt={appName}
          draggable={false}
          decoding="sync"
          data-logo-blend="circular-radial-mask"
          className="msi-intro-exact-logo msi-intro-logo-circular pointer-events-none absolute inset-0 h-full w-full rounded-full object-contain"
        />
      </div>

      {/* Layer 3: Subtle soft radial fade transition into the interface (no horizontal flash/beam) */}
      <div className="msi-intro-vault-bloom pointer-events-none absolute inset-0" aria-hidden="true" />
    </div>
  );
};
