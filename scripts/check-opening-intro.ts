import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  OPENING_SOUND_CUES,
  OPENING_SOUND_STORAGE_KEY,
  getOpeningSoundEnabled,
  setOpeningSoundEnabled,
  startOpeningSound,
} from '../src/audio/openingSound';
import { OPENING_INTRO_TIMING, OpeningIntro } from '../src/components/OpeningIntro';
import { getTranslations } from '../src/i18n/translations';

const root = process.cwd();
const noop = () => {};

interface CheckResult {
  name: string;
  ok: boolean;
  detail: string;
}

const results: CheckResult[] = [];

async function runCheck(name: string, fn: () => string | Promise<string>) {
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail });
    console.log(`  [PASS] ${name}: ${detail}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ name, ok: false, detail: msg });
    console.error(`  [FAIL] ${name}: ${msg}`);
  }
}

interface MockAudioStats {
  oscillatorsCreated: number;
  bufferSourcesCreated: number;
  scheduledStops: number;
  immediateStops: number;
  sourcesDisconnected: number;
  closedCount: number;
  masterGainValues: number[];
}

function createMockAudioContext(options: {
  initialState: 'running' | 'suspended';
  resumeBehavior?: 'resolve-running' | 'resolve-suspended' | 'reject';
}) {
  const stats: MockAudioStats = {
    oscillatorsCreated: 0,
    bufferSourcesCreated: 0,
    scheduledStops: 0,
    immediateStops: 0,
    sourcesDisconnected: 0,
    closedCount: 0,
    masterGainValues: [],
  };

  let state: AudioContextState = options.initialState;
  const makeParam = (initial = 0) => ({
    value: initial,
    setValueAtTime: (v: number) => {
      stats.masterGainValues.push(v);
    },
    linearRampToValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
    cancelScheduledValues: () => {},
  });

  const makeNode = (trackSource: boolean) => ({
    type: 'sine',
    buffer: null,
    frequency: makeParam(440),
    Q: makeParam(1),
    gain: makeParam(1),
    threshold: makeParam(-12),
    knee: makeParam(12),
    ratio: makeParam(6),
    attack: makeParam(0.003),
    release: makeParam(0.12),
    connect: () => {},
    disconnect: () => {
      if (trackSource) stats.sourcesDisconnected += 1;
    },
    start: () => {},
    stop: (when?: number) => {
      if (!trackSource) return;
      if (typeof when === 'number') {
        stats.scheduledStops += 1;
      } else {
        stats.immediateStops += 1;
      }
    },
  });

  const ctx = {
    get state() {
      return state;
    },
    currentTime: 1.0,
    sampleRate: 44100,
    destination: {},
    createGain: () => makeNode(false),
    createBiquadFilter: () => makeNode(false),
    createDynamicsCompressor: () => makeNode(false),
    createOscillator: () => {
      stats.oscillatorsCreated += 1;
      return makeNode(true);
    },
    createBufferSource: () => {
      stats.bufferSourcesCreated += 1;
      return makeNode(true);
    },
    createBuffer: (_ch: number, len: number) => ({
      getChannelData: () => new Float32Array(len),
    }),
    resume: () => {
      if (options.resumeBehavior === 'reject') {
        return Promise.reject(new Error('Autoplay blocked'));
      }
      if (options.resumeBehavior === 'resolve-running') {
        state = 'running';
      }
      return Promise.resolve();
    },
    close: () => {
      state = 'closed';
      stats.closedCount += 1;
      return Promise.resolve();
    },
  } as unknown as AudioContext;

  return { ctx, stats };
}

async function main() {
  console.log('[check:intro] Verifying MSI LOCK Batch 1 & Batch 2 opening animation + sound...');

  await runCheck('Timing choreography (~2.5s full, short reduced-motion fade)', () => {
    const t = OPENING_INTRO_TIMING;
    assert.equal(t.totalDurationMs, 2500, 'Total duration must be ~2.5s (2500ms)');
    assert(
      t.ringsStartMs < t.msAssembleStartMs &&
        t.msAssembleStartMs < t.keyInsertStartMs &&
        t.keyInsertStartMs < t.lockAssembleStartMs &&
        t.lockAssembleStartMs < t.pulseStartMs &&
        t.pulseStartMs < t.vaultOpenStartMs &&
        t.vaultOpenStartMs < t.revealStartMs &&
        t.revealStartMs < t.totalDurationMs,
      'Choreography phases must occur in strictly ascending order within 2500ms'
    );
    assert(
      t.reducedRevealStartMs > 0 &&
        t.reducedRevealStartMs < t.reducedMotionDurationMs &&
        t.reducedMotionDurationMs <= 900,
      'Reduced-motion duration must be a short calm fade'
    );
    return `Full=${t.totalDurationMs}ms, revealStart=${t.revealStartMs}ms, reduced=${t.reducedMotionDurationMs}ms`;
  });

  await runCheck('Full-motion SSR layers, bottom-up fingerprint reveal, circular logo blend & zero horizontal sweep/beam (EN + BN)', () => {
    for (const lang of ['en', 'bn'] as const) {
      const t = getTranslations(lang);
      const html = renderToStaticMarkup(
        React.createElement(OpeningIntro, {
          appName: t.appName,
          skipAriaLabel: t.introSkipAriaLabel,
          onComplete: noop,
          onSkip: noop,
          forceReducedMotion: false,
        })
      );

      assert(html.includes('data-opening-intro="full"'), `[${lang}] Missing full intro marker`);
      assert(
        html.includes('data-fingerprint-reveal="bottom-to-top"') &&
          html.includes('msi-intro-fp-reveal') &&
          html.includes('data-fingerprint-spark="bottom-to-top"') &&
          html.includes('msi-intro-fp-spark-front'),
        `[${lang}] Missing bottom-to-top electric spark fingerprint reveal`
      );
      assert(
        html.includes('msi-intro-ring-0') && html.includes('msi-intro-ring-6'),
        `[${lang}] Missing concentric fingerprint pattern rings`
      );
      assert(
        html.includes('msi-intro-letter-m') && html.includes('msi-intro-letter-s'),
        `[${lang}] Missing silver M & S`
      );
      assert(
        html.includes('msi-intro-key-i') && html.includes('msi-intro-key-flash'),
        `[${lang}] Missing silver key-I and localized insertion spark`
      );
      assert(
        html.includes('msi-intro-gold-l') &&
          html.includes('msi-intro-gold-o') &&
          html.includes('msi-intro-gold-c') &&
          html.includes('msi-intro-gold-k'),
        `[${lang}] Missing gold L O C K assembly`
      );
      assert(html.includes('msi-intro-pulse-wave'), `[${lang}] Missing single circular fingerprint pulse wave`);
      assert(html.includes('msi-intro-vault-bloom'), `[${lang}] Missing subtle radial fade bloom`);
      assert(
        !html.includes('msi-intro-vault-beam') && !html.includes('msi-intro-ms-shine'),
        `[${lang}] Must NOT render horizontal light beam or sweep flash across MSI`
      );
      assert(
        html.includes('src="/msi-lock-logo.jpg"') &&
          html.includes('msi-intro-logo-circular') &&
          html.includes('data-logo-blend="circular-radial-mask"') &&
          !html.includes('rounded-[28px]') &&
          !html.includes('rounded-[24px]'),
        `[${lang}] Exact stored logo must use circular radial mask blending with no square corners`
      );
      assert(html.includes('alt="MSI LOCK"'), `[${lang}] Logo alt must remain exact MSI LOCK`);
      assert(!/tap to enter/i.test(html), `[${lang}] Must NOT contain a blocking "Tap to enter" gate`);
      assert(!/https?:\/\//i.test(html), `[${lang}] Must NOT reference external network assets`);
    }
    return 'Bottom-up fingerprint reveal + spark front, M/S/key-I/gold LOCK, circular radial-masked logo, zero horizontal beam/sweep verified in EN & BN';
  });

  await runCheck('CSS refinements: zero ring rotation/spin, bottom-up clip-path, circular radial mask & no horizontal beam/sweep keyframes', () => {
    const cssSrc = fs.readFileSync(path.join(root, 'src', 'index.css'), 'utf8');
    const introSectionStart = cssSrc.indexOf('/* ============================================================================');
    assert(introSectionStart !== -1, 'Could not locate MSI LOCK Opening Animation CSS section');
    const introCss = cssSrc.slice(introSectionStart);

    // 1) No rotation or clockwise stroke-dashoffset spinning on fingerprint formation
    assert(!/rotate[XYZ3d]*\(/i.test(introCss), 'Opening intro CSS must NOT contain any rotate() transform');
    assert(
      !introCss.includes('stroke-dasharray') &&
        !introCss.includes('stroke-dashoffset') &&
        !introCss.includes('msiRingDraw'),
      'Fingerprint rings must NOT use stroke-dashoffset ring-drawing spin'
    );

    // 2) Bottom-to-top reveal & rising electric spark front present
    assert(
      introCss.includes('@keyframes msiFingerprintBottomUp') &&
        introCss.includes('clip-path: inset(94% 0% 0% 0%)') &&
        introCss.includes('clip-path: inset(0% 0% 0% 0%)') &&
        introCss.includes('@keyframes msiFingerprintSparkRise'),
      'Opening intro CSS missing bottom-to-top clip-path reveal or rising spark keyframes'
    );

    // 3) Seamless circular radial mask with no box-shadow or square corners
    assert(
      introCss.includes('.msi-intro-logo-circular') &&
        introCss.includes('border-radius: 9999px') &&
        introCss.includes('box-shadow: none') &&
        introCss.includes('circle closest-side at 50% 50%') &&
        introCss.includes('-webkit-mask-image:') &&
        introCss.includes('mask-image:'),
      'Logo compositing CSS missing circular closest-side radial mask or box-shadow removal'
    );

    // 4) No horizontal beam or letter sweep flash keyframes
    assert(
      !introCss.includes('msi-intro-vault-beam') &&
        !introCss.includes('msiVaultBeam') &&
        !introCss.includes('msi-intro-ms-shine') &&
        !introCss.includes('msiMetallicSweep'),
      'Opening intro CSS must NOT include horizontal vault beam or metallic letter sweep keyframes'
    );

    return 'Zero rotate()/stroke-dashoffset spin, bottom-to-top clip-path + spark rise, circular closest-side radial mask, zero horizontal beam/sweep verified';
  });

  await runCheck('Reduced-motion SSR renders short circular-blended logo fade only (no rings/assembly motion)', () => {
    const t = getTranslations('en');
    const html = renderToStaticMarkup(
      React.createElement(OpeningIntro, {
        appName: t.appName,
        skipAriaLabel: t.introSkipAriaLabel,
        onComplete: noop,
        onSkip: noop,
        forceReducedMotion: true,
      })
    );

    assert(html.includes('data-opening-intro="reduced"'), 'Missing reduced-motion marker');
    assert(html.includes('src="/msi-lock-logo.jpg"'), 'Reduced-motion must display exact /msi-lock-logo.jpg');
    assert(
      html.includes('msi-intro-reduced-logo') &&
        html.includes('msi-intro-logo-circular') &&
        html.includes('data-logo-blend="circular-radial-mask"') &&
        html.includes('bg-[#000000]'),
      'Reduced-motion must use seamless circular radial mask on matched pure-black backdrop'
    );
    assert(!html.includes('<svg'), 'Reduced-motion must not render animated SVG rings/assembly');
    assert(!html.includes('msi-intro-ring'), 'Reduced-motion must not render fingerprint rings');
    assert(!html.includes('msi-intro-vault-beam'), 'Reduced-motion must not render vault-open beam');
    const introSrc = fs.readFileSync(path.join(root, 'src', 'components', 'OpeningIntro.tsx'), 'utf8');
    assert(
      introSrc.includes("reducedStage === 'out' || fadingOut ? 'msi-intro-exiting' : ''"),
      'Reduced-motion fade-out must use unlayered msi-intro-exiting class to override .msi-intro-overlay opacity'
    );
    return 'Simple short circular-blended /msi-lock-logo.jpg opacity fade verified with zero rings or assembly SVG';
  });

  await runCheck('Skip, cleanup, unmount/pagehide safety & Batch 2 sound hooks', () => {
    const introSrc = fs.readFileSync(path.join(root, 'src', 'components', 'OpeningIntro.tsx'), 'utf8');
    const requiredTokens = [
      'onStart?:',
      'onPhaseChange?:',
      'onRevealStart?:',
      'onComplete:',
      'onSkip:',
      'onCleanup?:',
      'touch-manipulation',
      'handleOverlayClick',
      'e.preventDefault()',
      'e.stopPropagation()',
      "window.addEventListener('keydown'",
      "document.addEventListener('visibilitychange'",
      "window.addEventListener('pagehide'",
      'mountedRef.current = false',
      'clearAllTimers',
      'settledRef.current',
    ];
    for (const tok of requiredTokens) {
      assert(introSrc.includes(tok), `OpeningIntro.tsx missing required token: ${tok}`);
    }
    return 'Click/tap + keydown skip, Batch 2 hooks, and timer/listener teardown on skip/unmount/pagehide verified';
  });

  await runCheck('Once-per-load gating, zero secret exposure during animation & card rise in App/Entry screens', () => {
    const appSrc = fs.readFileSync(path.join(root, 'src', 'App.tsx'), 'utf8');
    const cssSrc = fs.readFileSync(path.join(root, 'src', 'index.css'), 'utf8');
    const lockSrc = fs.readFileSync(path.join(root, 'src', 'components', 'LockScreen.tsx'), 'utf8');
    const setupSrc = fs.readFileSync(path.join(root, 'src', 'components', 'SetupScreen.tsx'), 'utf8');

    assert(appSrc.includes('let introCompletedForPageLoad = false;'), 'App.tsx missing module-level once-per-load guard');
    assert(appSrc.includes('key="msi-opening-intro"'), 'App.tsx must keep OpeningIntro at a stable React Fragment key');
    assert(appSrc.includes("if (introStage === 'playing')"), 'App.tsx must not mount SetupScreen/LockScreen during opaque playing stage');
    assert(appSrc.includes("el.inert = introStage !== 'done'"), 'App.tsx must mark entry container inert until intro finishes');
    assert(appSrc.includes('suppressAutoFocus={introActive}'), 'App.tsx must suppress password autoFocus while overlay fades out');
    assert(lockSrc.includes('autoFocus={!suppressAutoFocus}'), 'LockScreen must respect suppressAutoFocus');
    assert(lockSrc.includes('msi-entry-card-rise') && setupSrc.includes('msi-entry-card-rise'), 'Both LockScreen and SetupScreen must animate entry card rise');
    assert(cssSrc.includes('@keyframes msiEntryCardRise') && cssSrc.includes('@keyframes msiReducedFadeIn'), 'Global CSS missing intro & entry card keyframes');
    return 'Once-per-load guard, zero password DOM mount during animation, inert reveal lock & smooth card rise verified';
  });

  // === BATCH 2 SOUND & SETTING VERIFICATION ===

  await runCheck('Sound cue schedule strictly synced to OPENING_INTRO_TIMING & conservative master gain', () => {
    const c = OPENING_SOUND_CUES;
    assert.equal(c.scanHumStartMs, OPENING_INTRO_TIMING.ringsStartMs);
    assert.equal(c.letterMTickMs, OPENING_INTRO_TIMING.msAssembleStartMs);
    assert.equal(c.letterSTickMs, OPENING_INTRO_TIMING.msAssembleStartMs + 150);
    assert.equal(c.keyInsertStartMs, OPENING_INTRO_TIMING.keyInsertStartMs);
    assert.equal(c.keyImpactClickMs, OPENING_INTRO_TIMING.keyInsertStartMs + 170);
    assert.deepEqual([...c.lockLetterTicksMs], [1180, 1245, 1310, 1375]);
    assert.equal(c.pulseAccentStartMs, OPENING_INTRO_TIMING.pulseStartMs);
    assert(c.vaultUnlockClickMs >= 1900 && c.vaultUnlockClickMs <= 1980);
    assert.equal(c.vaultWhooshStartMs, OPENING_INTRO_TIMING.vaultOpenStartMs);
    assert(c.vaultWhooshEndMs <= OPENING_INTRO_TIMING.totalDurationMs);
    assert(c.masterGain > 0 && c.masterGain <= 0.25, 'Master gain must remain conservative');
    return `Synced cues (0->2480ms), masterGain=${c.masterGain}`;
  });

  await runCheck('Opening Sound preference default ON, localStorage persistence & OFF gate', () => {
    const mem = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };

    assert.equal(OPENING_SOUND_STORAGE_KEY, 'msi_lock_opening_sound');
    assert.equal(getOpeningSoundEnabled(fakeStorage), true, 'Default must be ON when unset');

    setOpeningSoundEnabled(false, fakeStorage);
    assert.equal(mem.get(OPENING_SOUND_STORAGE_KEY), 'off');
    assert.equal(getOpeningSoundEnabled(fakeStorage), false, 'Must read back OFF after persisting');

    setOpeningSoundEnabled(true, fakeStorage);
    assert.equal(mem.get(OPENING_SOUND_STORAGE_KEY), 'on');
    assert.equal(getOpeningSoundEnabled(fakeStorage), true, 'Must read back ON after persisting');

    // Storage throwing must fail safely to default ON
    const throwingStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    assert.equal(getOpeningSoundEnabled(throwingStorage), true);
    setOpeningSoundEnabled(false, throwingStorage); // must not throw

    // OFF must prevent AudioContext creation completely
    let factoryCalls = 0;
    const ctrlOff = startOpeningSound({
      enabled: false,
      reducedMotion: false,
      audioContextFactory: () => {
        factoryCalls += 1;
        return null;
      },
    });
    assert.equal(factoryCalls, 0, 'OFF preference must never instantiate AudioContext');
    assert.equal(ctrlOff.active, false);

    // Reduced motion must prefer silence and never instantiate AudioContext
    const ctrlReduced = startOpeningSound({
      enabled: true,
      reducedMotion: true,
      audioContextFactory: () => {
        factoryCalls += 1;
        return null;
      },
    });
    assert.equal(factoryCalls, 0, 'Reduced motion must stay silent and never instantiate AudioContext');
    assert.equal(ctrlReduced.active, false);

    return 'Default ON, dedicated msi_lock_opening_sound key, OFF & reduced-motion zero-AudioContext gates verified';
  });

  await runCheck('WebAudio synthesis scheduling, stop-cleanup & silent autoplay-blocked fallbacks', async () => {
    // 1) Running context schedules full synthesis & stop() terminates all nodes + closes context
    const running = createMockAudioContext({ initialState: 'running' });
    const ctrlRun = startOpeningSound({
      enabled: true,
      reducedMotion: false,
      audioContextFactory: () => running.ctx,
    });
    assert.equal(ctrlRun.active, true);
    assert(running.stats.oscillatorsCreated >= 16, 'Expected oscillators for scan/M/S/key/LOCK/pulse/vault');
    assert(running.stats.bufferSourcesCreated >= 2, 'Expected local noise buffers for key click & vault whoosh');
    const totalSources = running.stats.oscillatorsCreated + running.stats.bufferSourcesCreated;
    ctrlRun.stop();
    ctrlRun.stop(); // idempotent
    assert.equal(ctrlRun.active, false);
    assert.equal(running.stats.scheduledStops, totalSources, 'Every source must have a finite scheduled end time');
    assert.equal(running.stats.immediateStops, totalSources, 'Every scheduled source must stop immediately on stop()');
    assert.equal(running.stats.sourcesDisconnected, totalSources, 'Every scheduled source must disconnect on stop()');
    assert.equal(running.stats.closedCount, 1, 'AudioContext must close cleanly once');

    // 2) Missing AudioContext fails silently
    const ctrlMissing = startOpeningSound({
      enabled: true,
      reducedMotion: false,
      audioContextFactory: () => null,
    });
    assert.equal(ctrlMissing.active, false);

    // 3) Throwing AudioContext fails silently
    const ctrlThrow = startOpeningSound({
      enabled: true,
      reducedMotion: false,
      audioContextFactory: () => {
        throw new Error('NotAllowedError');
      },
    });
    assert.equal(ctrlThrow.active, false);

    // 4) Suspended context with rejected resume() fails silently & closes context
    const blocked = createMockAudioContext({
      initialState: 'suspended',
      resumeBehavior: 'reject',
    });
    startOpeningSound({
      enabled: true,
      reducedMotion: false,
      audioContextFactory: () => blocked.ctx,
    });
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(blocked.stats.oscillatorsCreated, 0, 'Blocked autoplay must not schedule sound');
    assert.equal(blocked.stats.closedCount, 1, 'Blocked context must close cleanly');

    // 5) Delayed resume (>350ms, e.g. unrelated later tap) must NOT play stale audio
    let fakeTime = 1000;
    const delayed = createMockAudioContext({
      initialState: 'suspended',
      resumeBehavior: 'resolve-running',
    });
    const origResume = delayed.ctx.resume;
    delayed.ctx.resume = () => {
      fakeTime += 600; // exceed maxAutoplayResumeGraceMs
      return origResume();
    };
    startOpeningSound({
      enabled: true,
      reducedMotion: false,
      audioContextFactory: () => delayed.ctx,
      nowMs: () => fakeTime,
    });
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(delayed.stats.oscillatorsCreated, 0, 'Late autoplay unlock must never play delayed intro sound');
    assert.equal(delayed.stats.closedCount, 1, 'Stale context must close cleanly');

    // 6) Stop before suspended resume resolves must prevent any playback
    const skipped = createMockAudioContext({
      initialState: 'suspended',
      resumeBehavior: 'resolve-running',
    });
    const ctrlSkipped = startOpeningSound({
      enabled: true,
      reducedMotion: false,
      audioContextFactory: () => skipped.ctx,
    });
    ctrlSkipped.stop();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(skipped.stats.oscillatorsCreated, 0, 'Skipped intro must never play sound if resume settles later');

    return `Running (${totalSources} sources stopped/closed), missing/throwing/rejected/delayed/skipped silent paths verified`;
  });

  await runCheck('Zero external audio assets, stop-on-skip/hide/lock/unmount wiring & bilingual Settings toggle', () => {
    const soundSrc = fs.readFileSync(path.join(root, 'src', 'audio', 'openingSound.ts'), 'utf8');
    const appSrc = fs.readFileSync(path.join(root, 'src', 'App.tsx'), 'utf8');
    const settingsSrc = fs.readFileSync(path.join(root, 'src', 'components', 'SettingsView.tsx'), 'utf8');
    const enT = getTranslations('en');
    const bnT = getTranslations('bn');

    assert(!/https?:\/\/|\.(mp3|wav|ogg|m4a|flac)/i.test(soundSrc), 'openingSound.ts must use WebAudio synthesis only (no external audio files/URLs)');
    assert(appSrc.includes('onStart={handleIntroStart}'), 'App.tsx must wire onStart to OpeningIntro');
    assert(appSrc.includes('stopOpeningSoundNow()'), 'App.tsx must wire stopOpeningSoundNow()');
    // Verify stopOpeningSoundNow called in lockVaultNow, complete, skip, cleanup, and unmount
    const stopMatches = appSrc.match(/stopOpeningSoundNow\(\)/g) ?? [];
    assert(stopMatches.length >= 6, `Expected stopOpeningSoundNow() across start/complete/skip/cleanup/lock/unmount/off, found ${stopMatches.length}`);

    assert.equal(enT.settingsOpeningSoundLabel, 'Opening Sound');
    assert.equal(bnT.settingsOpeningSoundLabel, 'ওপেনিং সাউন্ড');
    assert(enT.settingsOpeningSoundHint.length > 20 && bnT.settingsOpeningSoundHint.length > 20);
    assert(settingsSrc.includes('id="settings-opening-sound"'), 'SettingsView.tsx missing Opening Sound section');
    assert(settingsSrc.includes('role="switch"') && settingsSrc.includes('aria-checked={effectiveOpeningSoundEnabled}'), 'SettingsView.tsx missing accessible Opening Sound switch');
    return `EN "${enT.settingsOpeningSoundLabel}" / BN "${bnT.settingsOpeningSoundLabel}", ${stopMatches.length} stop hooks & zero external audio verified`;
  });

  await runCheck('Exact stored logo asset integrity (public/msi-lock-logo.jpg untouched)', () => {
    const logoPath = path.join(root, 'public', 'msi-lock-logo.jpg');
    const bytes = fs.readFileSync(logoPath);
    const sha = crypto.createHash('sha256').update(bytes).digest('hex');
    assert.equal(
      sha,
      'c638bfd6e23c4578c4277e55bb487fb8c64a4ffd13d5076351fcecc2bca6ebec',
      'public/msi-lock-logo.jpg SHA-256 changed unexpectedly'
    );
    return `Byte-exact SHA-256 confirmed (${bytes.length} bytes)`;
  });

  const passed = results.filter((r) => r.ok).length;
  console.log(`\n[check:intro] Summary: ${passed}/${results.length} checks passed.`);
  if (passed !== results.length) {
    process.exit(1);
  }
}

void main();
