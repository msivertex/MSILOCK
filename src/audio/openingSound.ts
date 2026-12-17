import { OPENING_INTRO_TIMING } from '../components/OpeningIntro';

/**
 * Dedicated localStorage key for the Opening Sound toggle.
 * Intentionally separate from existing vault/theme/density keys.
 */
export const OPENING_SOUND_STORAGE_KEY = 'msi_lock_opening_sound';

/**
 * Sound cue schedule anchored directly to Batch 1's OPENING_INTRO_TIMING offsets
 * so synthesized sound remains tightly synced with every visual beat (~2.5s total).
 */
export const OPENING_SOUND_CUES = {
  scanHumStartMs: OPENING_INTRO_TIMING.ringsStartMs, // 0ms
  scanHumEndMs: 900,
  letterMTickMs: OPENING_INTRO_TIMING.msAssembleStartMs, // 480ms
  letterSTickMs: OPENING_INTRO_TIMING.msAssembleStartMs + 150, // 630ms
  keyInsertStartMs: OPENING_INTRO_TIMING.keyInsertStartMs, // 920ms
  keyImpactClickMs: OPENING_INTRO_TIMING.keyInsertStartMs + 170, // 1090ms
  lockLetterTicksMs: [
    OPENING_INTRO_TIMING.lockAssembleStartMs, // 1180ms (L)
    OPENING_INTRO_TIMING.lockAssembleStartMs + 65, // 1245ms (O)
    OPENING_INTRO_TIMING.lockAssembleStartMs + 130, // 1310ms (C)
    OPENING_INTRO_TIMING.lockAssembleStartMs + 195, // 1375ms (K)
  ] as const,
  pulseAccentStartMs: OPENING_INTRO_TIMING.pulseStartMs, // 1540ms
  pulseAccentPeakMs: OPENING_INTRO_TIMING.pulseStartMs + 80, // 1620ms
  vaultUnlockClickMs: OPENING_INTRO_TIMING.vaultOpenStartMs - 20, // 1940ms
  vaultWhooshStartMs: OPENING_INTRO_TIMING.vaultOpenStartMs, // 1960ms
  vaultWhooshEndMs: OPENING_INTRO_TIMING.totalDurationMs - 20, // 2480ms
  maxAutoplayResumeGraceMs: 350,
  masterGain: 0.22,
} as const;

export interface OpeningSoundController {
  /** Immediately stops all scheduled/playing synthesis nodes and closes AudioContext. */
  stop: () => void;
  /** Whether playback was initiated (true if sound engine attempted start). */
  readonly active: boolean;
}

export interface StartOpeningSoundOptions {
  /** User preference; defaults to persisted localStorage value (default ON). */
  enabled?: boolean;
  /** When true, prefers silence and never creates an AudioContext. */
  reducedMotion?: boolean;
  /** Optional custom factory used by automated verification tests. */
  audioContextFactory?: () => AudioContext | null;
  /** Optional monotonic clock override used by automated verification tests. */
  nowMs?: () => number;
}

const NOOP_CONTROLLER: OpeningSoundController = {
  stop: () => {},
  active: false,
};

/**
 * Reads persisted Opening Sound preference from localStorage.
 * Defaults to ON (true) when unset or when storage is unavailable.
 */
export function getOpeningSoundEnabled(
  storage?: Pick<Storage, 'getItem'> | null
): boolean {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (!store) return true;
    const raw = store.getItem(OPENING_SOUND_STORAGE_KEY);
    if (raw === 'off' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

/**
 * Persists Opening Sound preference to its dedicated localStorage key.
 */
export function setOpeningSoundEnabled(
  enabled: boolean,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (!store) return;
    store.setItem(OPENING_SOUND_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage quota or restricted private-mode errors silently
  }
}

function createDefaultAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function getNowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/**
 * Generates a short deterministic local noise buffer (zero external audio files).
 */
function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = Math.max(8000, ctx.sampleRate || 44100);
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  // Deterministic linear congruential generator for smooth, reproducible texture
  let seed = 0x5a17c3;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

/**
 * Schedules the full ~2.5s synthesized MSI LOCK soundscape on a running AudioContext.
 * Every node is tracked in `trackedNodes` so `stop()` can terminate cleanly with zero leaks.
 */
function scheduleIntroSoundscape(
  ctx: AudioContext,
  masterGain: GainNode,
  trackedSources: AudioScheduledSourceNode[],
  elapsedOffsetSec: number
): void {
  const baseTime = ctx.currentTime + 0.015 - elapsedOffsetSec;
  const minNow = ctx.currentTime + 0.005;

  const at = (ms: number): number | null => {
    const t = baseTime + ms / 1000;
    return t >= minNow - 0.04 ? Math.max(t, minNow) : null;
  };

  const track = <T extends AudioScheduledSourceNode>(node: T): T => {
    trackedSources.push(node);
    return node;
  };

  // 1. Soft electric fingerprint scan hum (0ms – 900ms)
  const scanStart = at(OPENING_SOUND_CUES.scanHumStartMs);
  const scanEnd = baseTime + OPENING_SOUND_CUES.scanHumEndMs / 1000;
  if (scanStart !== null && scanEnd > minNow + 0.06) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(2.6, scanStart);
    filter.frequency.setValueAtTime(280, scanStart);
    filter.frequency.exponentialRampToValueAtTime(920, Math.max(scanStart + 0.05, scanStart + 0.56));
    filter.frequency.exponentialRampToValueAtTime(340, scanEnd);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, scanStart);
    env.gain.linearRampToValueAtTime(0.14, Math.min(scanEnd - 0.04, scanStart + 0.14));
    env.gain.setValueAtTime(0.12, Math.max(scanStart + 0.15, scanEnd - 0.22));
    env.gain.exponentialRampToValueAtTime(0.0001, scanEnd);

    const oscA = track(ctx.createOscillator());
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(142, scanStart);
    oscA.frequency.exponentialRampToValueAtTime(232, scanEnd);

    const oscB = track(ctx.createOscillator());
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(428, scanStart);
    oscB.frequency.exponentialRampToValueAtTime(684, scanEnd);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.28, scanStart);

    oscA.connect(filter);
    oscB.connect(subGain);
    subGain.connect(filter);
    filter.connect(env);
    env.connect(masterGain);

    oscA.start(scanStart);
    oscB.start(scanStart);
    oscA.stop(scanEnd + 0.02);
    oscB.stop(scanEnd + 0.02);
  }

  // Helper for crisp digital-metallic assembly ticks
  const scheduleMetalTick = (timeMs: number, baseHz: number, harmonicHz: number, peakGain: number, decaySec: number) => {
    const t = at(timeMs);
    if (t === null) return;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peakGain, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decaySec);

    const oscMain = track(ctx.createOscillator());
    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(baseHz, t);
    oscMain.frequency.exponentialRampToValueAtTime(baseHz * 0.86, t + decaySec);

    const oscHarm = track(ctx.createOscillator());
    oscHarm.type = 'triangle';
    oscHarm.frequency.setValueAtTime(harmonicHz, t);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.32, t);

    oscMain.connect(env);
    oscHarm.connect(harmGain);
    harmGain.connect(env);
    env.connect(masterGain);

    oscMain.start(t);
    oscHarm.start(t);
    oscMain.stop(t + decaySec + 0.015);
    oscHarm.stop(t + decaySec + 0.015);
  };

  // 2. Subtle digital metal ticks for silver M (~480ms) and S (~630ms)
  scheduleMetalTick(OPENING_SOUND_CUES.letterMTickMs, 1680, 2520, 0.16, 0.062);
  scheduleMetalTick(OPENING_SOUND_CUES.letterSTickMs, 1980, 2970, 0.16, 0.062);

  // 3. Key-I drop slide (~920ms) + crisp metal click & electric spark (~1090ms)
  const keyStart = at(OPENING_SOUND_CUES.keyInsertStartMs);
  if (keyStart !== null) {
    const slideEnd = keyStart + 0.16;
    const slideEnv = ctx.createGain();
    slideEnv.gain.setValueAtTime(0.0001, keyStart);
    slideEnv.gain.linearRampToValueAtTime(0.085, keyStart + 0.025);
    slideEnv.gain.exponentialRampToValueAtTime(0.0001, slideEnd);

    const slideOsc = track(ctx.createOscillator());
    slideOsc.type = 'sine';
    slideOsc.frequency.setValueAtTime(1180, keyStart);
    slideOsc.frequency.exponentialRampToValueAtTime(680, slideEnd);

    slideOsc.connect(slideEnv);
    slideEnv.connect(masterGain);
    slideOsc.start(keyStart);
    slideOsc.stop(slideEnd + 0.015);
  }

  const keyClick = at(OPENING_SOUND_CUES.keyImpactClickMs);
  if (keyClick !== null) {
    // Metallic latch click impulse (filtered noise)
    const clickNoise = track(ctx.createBufferSource());
    clickNoise.buffer = createNoiseBuffer(ctx, 0.05);

    const clickBp = ctx.createBiquadFilter();
    clickBp.type = 'bandpass';
    clickBp.frequency.setValueAtTime(2900, keyClick);
    clickBp.Q.setValueAtTime(3.2, keyClick);

    const clickEnv = ctx.createGain();
    clickEnv.gain.setValueAtTime(0.0001, keyClick);
    clickEnv.gain.linearRampToValueAtTime(0.24, keyClick + 0.003);
    clickEnv.gain.exponentialRampToValueAtTime(0.0001, keyClick + 0.036);

    clickNoise.connect(clickBp);
    clickBp.connect(clickEnv);
    clickEnv.connect(masterGain);
    clickNoise.start(keyClick);
    clickNoise.stop(keyClick + 0.045);

    // Metallic body + small electric flash ping
    scheduleMetalTick(OPENING_SOUND_CUES.keyImpactClickMs, 1480, 3120, 0.19, 0.085);
  }

  // 4. Subtle metallic assembly ticks for gold L O C K (~1180–1375ms)
  const lockFreqs = [1320, 1480, 1660, 1975] as const;
  OPENING_SOUND_CUES.lockLetterTicksMs.forEach((ms, idx) => {
    const f = lockFreqs[idx] ?? 1500;
    scheduleMetalTick(ms, f, f * 1.5, 0.11, 0.048);
  });

  // 5. Fingerprint pulse accent (~1540–1860ms)
  const pulseStart = at(OPENING_SOUND_CUES.pulseAccentStartMs);
  if (pulseStart !== null) {
    const pulseEnd = pulseStart + 0.34;
    const pulseLp = ctx.createBiquadFilter();
    pulseLp.type = 'lowpass';
    pulseLp.frequency.setValueAtTime(1400, pulseStart);
    pulseLp.frequency.exponentialRampToValueAtTime(520, pulseEnd);

    const pulseEnv = ctx.createGain();
    pulseEnv.gain.setValueAtTime(0.0001, pulseStart);
    pulseEnv.gain.linearRampToValueAtTime(0.13, pulseStart + 0.075);
    pulseEnv.gain.exponentialRampToValueAtTime(0.0001, pulseEnd);

    for (const freq of [523.25, 783.99, 1046.5]) {
      const osc = track(ctx.createOscillator());
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, pulseStart);
      osc.connect(pulseLp);
      osc.start(pulseStart);
      osc.stop(pulseEnd + 0.02);
    }

    pulseLp.connect(pulseEnv);
    pulseEnv.connect(masterGain);
  }

  // 6. Vault unlock / heavy lock click (~1940ms) + soft electric whoosh (~1960–2480ms)
  const boltTime = at(OPENING_SOUND_CUES.vaultUnlockClickMs);
  if (boltTime !== null) {
    // Low weighted vault bolt thump
    const boltEnv = ctx.createGain();
    boltEnv.gain.setValueAtTime(0.0001, boltTime);
    boltEnv.gain.linearRampToValueAtTime(0.26, boltTime + 0.006);
    boltEnv.gain.exponentialRampToValueAtTime(0.0001, boltTime + 0.11);

    const boltOsc = track(ctx.createOscillator());
    boltOsc.type = 'triangle';
    boltOsc.frequency.setValueAtTime(124, boltTime);
    boltOsc.frequency.exponentialRampToValueAtTime(54, boltTime + 0.095);

    boltOsc.connect(boltEnv);
    boltEnv.connect(masterGain);
    boltOsc.start(boltTime);
    boltOsc.stop(boltTime + 0.12);

    // Crisp mechanical latch release overtone
    scheduleMetalTick(OPENING_SOUND_CUES.vaultUnlockClickMs, 1850, 2760, 0.17, 0.055);
  }

  const whooshStart = at(OPENING_SOUND_CUES.vaultWhooshStartMs);
  const whooshEnd = baseTime + OPENING_SOUND_CUES.vaultWhooshEndMs / 1000;
  if (whooshStart !== null && whooshEnd > minNow + 0.08) {
    const dur = Math.max(0.12, whooshEnd - whooshStart);
    const whooshNoise = track(ctx.createBufferSource());
    whooshNoise.buffer = createNoiseBuffer(ctx, dur + 0.05);

    const whooshBp = ctx.createBiquadFilter();
    whooshBp.type = 'bandpass';
    whooshBp.Q.setValueAtTime(1.6, whooshStart);
    whooshBp.frequency.setValueAtTime(240, whooshStart);
    whooshBp.frequency.exponentialRampToValueAtTime(1480, whooshStart + dur * 0.42);
    whooshBp.frequency.exponentialRampToValueAtTime(340, whooshEnd);

    const whooshEnv = ctx.createGain();
    whooshEnv.gain.setValueAtTime(0.0001, whooshStart);
    whooshEnv.gain.linearRampToValueAtTime(0.15, whooshStart + dur * 0.32);
    whooshEnv.gain.exponentialRampToValueAtTime(0.0001, whooshEnd);

    whooshNoise.connect(whooshBp);
    whooshBp.connect(whooshEnv);
    whooshEnv.connect(masterGain);

    whooshNoise.start(whooshStart);
    whooshNoise.stop(whooshEnd + 0.02);

    // Soft electric airy swell paired with the blue vault-open bloom
    const swellEnv = ctx.createGain();
    swellEnv.gain.setValueAtTime(0.0001, whooshStart);
    swellEnv.gain.linearRampToValueAtTime(0.085, whooshStart + dur * 0.35);
    swellEnv.gain.exponentialRampToValueAtTime(0.0001, whooshEnd);

    const swellOsc = track(ctx.createOscillator());
    swellOsc.type = 'sine';
    swellOsc.frequency.setValueAtTime(392, whooshStart);
    swellOsc.frequency.exponentialRampToValueAtTime(587.33, whooshEnd);

    swellOsc.connect(swellEnv);
    swellEnv.connect(masterGain);
    swellOsc.start(whooshStart);
    swellOsc.stop(whooshEnd + 0.02);
  }
}

/**
 * Best-effort local WebAudio opening sound playback.
 * - Never blocks animation or throws errors if autoplay is blocked or WebAudio is absent.
 * - Prefers silence for reduced-motion users and does not touch AudioContext when OFF.
 * - Guaranteed silent teardown on stop(), preventing delayed audio after skip/finish.
 */
export function startOpeningSound(
  options: StartOpeningSoundOptions = {}
): OpeningSoundController {
  const enabled =
    typeof options.enabled === 'boolean' ? options.enabled : getOpeningSoundEnabled();
  const reducedMotion = Boolean(options.reducedMotion);

  // OFF or reduced-motion: never create AudioContext or play sound.
  if (!enabled || reducedMotion) {
    return NOOP_CONTROLLER;
  }

  const factory = options.audioContextFactory ?? createDefaultAudioContext;
  let ctx: AudioContext | null = null;
  try {
    ctx = factory();
  } catch {
    ctx = null;
  }
  if (!ctx) {
    return NOOP_CONTROLLER;
  }

  const clock = options.nowMs ?? getNowMs;
  const startedAtMs = clock();
  let stopped = false;
  let scheduled = false;
  let masterGain: GainNode | null = null;
  const trackedSources: AudioScheduledSourceNode[] = [];

  const closeContextQuietly = (audioCtx: AudioContext) => {
    try {
      if (audioCtx.state !== 'closed' && typeof audioCtx.close === 'function') {
        const p = audioCtx.close();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {});
        }
      }
    } catch {
      // Ignore close errors silently
    }
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;

    const currentCtx = ctx;
    if (!currentCtx) return;

    try {
      if (masterGain && currentCtx.state === 'running') {
        const now = currentCtx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
      }
    } catch {
      // Ignore parameter ramp errors silently
    }

    for (const src of trackedSources) {
      try {
        src.stop();
      } catch {
        // Node may have already ended or not started
      }
      try {
        src.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    trackedSources.length = 0;

    try {
      masterGain?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    masterGain = null;

    closeContextQuietly(currentCtx);
    ctx = null;
  };

  const beginSynthesis = (audioCtx: AudioContext, elapsedMs: number) => {
    if (stopped || scheduled || audioCtx.state !== 'running') {
      if (!stopped && audioCtx.state !== 'running') {
        stop();
      }
      return;
    }

    // Never fire delayed sound if autoplay only unlocked late after an unrelated tap
    if (elapsedMs > OPENING_SOUND_CUES.maxAutoplayResumeGraceMs) {
      stop();
      return;
    }

    scheduled = true;
    try {
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(OPENING_SOUND_CUES.masterGain, audioCtx.currentTime);
      masterGain = gain;

      if (typeof audioCtx.createDynamicsCompressor === 'function') {
        const limiter = audioCtx.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-12, audioCtx.currentTime);
        limiter.knee.setValueAtTime(12, audioCtx.currentTime);
        limiter.ratio.setValueAtTime(6, audioCtx.currentTime);
        limiter.attack.setValueAtTime(0.003, audioCtx.currentTime);
        limiter.release.setValueAtTime(0.12, audioCtx.currentTime);
        gain.connect(limiter);
        limiter.connect(audioCtx.destination);
      } else {
        gain.connect(audioCtx.destination);
      }

      scheduleIntroSoundscape(audioCtx, gain, trackedSources, Math.max(0, elapsedMs) / 1000);
    } catch {
      // Fail silently on any browser WebAudio quirk
      stop();
    }
  };

  if (ctx.state === 'running') {
    beginSynthesis(ctx, 0);
  } else if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
    try {
      const resumePromise = ctx.resume();
      if (resumePromise && typeof resumePromise.then === 'function') {
        resumePromise.then(
          () => {
            if (stopped || !ctx) return;
            beginSynthesis(ctx, Math.max(0, clock() - startedAtMs));
          },
          () => {
            // Autoplay blocked — fail silently without logging or throwing
            stop();
          }
        );
      } else {
        stop();
      }
    } catch {
      stop();
    }
  } else {
    stop();
  }

  return {
    stop,
    get active() {
      return !stopped;
    },
  };
}
