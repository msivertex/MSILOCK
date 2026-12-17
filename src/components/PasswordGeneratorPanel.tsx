import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { handleRovingKeyDown } from '../hooks/useDialogAccessibility';
import { formatNumberForLanguage, type Translations } from '../i18n/translations';
import type { AppLanguage } from '../types/vault';
import {
  DEFAULT_GENERATOR_OPTIONS,
  DEFAULT_PASSPHRASE_OPTIONS,
  MAX_PASSPHRASE_WORDS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSPHRASE_WORDS,
  MIN_PASSWORD_LENGTH,
  estimatePassphraseEntropy,
  estimatePasswordEntropy,
  generateSecurePassphrase,
  generateSecurePassword,
  type PassphraseGeneratorOptions,
  type PassphraseSeparator,
  type PasswordGeneratorMode,
  type PasswordGeneratorOptions,
} from '../security/passwordTools';

interface PasswordGeneratorPanelProps {
  t: Translations;
  language?: AppLanguage;
  onApply: (password: string) => void;
  onCopy: (value: string) => Promise<void>;
}

export const PasswordGeneratorPanel: React.FC<PasswordGeneratorPanelProps> = ({
  t,
  language = 'en',
  onApply,
  onCopy,
}) => {
  const [mode, setMode] = useState<PasswordGeneratorMode>('password');
  const [passwordOptions, setPasswordOptions] =
    useState<PasswordGeneratorOptions>(DEFAULT_GENERATOR_OPTIONS);
  const [passphraseOptions, setPassphraseOptions] =
    useState<PassphraseGeneratorOptions>(DEFAULT_PASSPHRASE_OPTIONS);
  const [generated, setGenerated] = useState<string>(() =>
    generateSecurePassword(DEFAULT_GENERATOR_OPTIONS)
  );
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  // Re-mask on background/hide and clear generated value from component state on unmount
  useEffect(() => {
    const handleHide = () => {
      if (document.visibilityState === 'hidden') {
        setRevealed(false);
      }
    };
    const handlePageHide = () => {
      setRevealed(false);
      setGenerated('');
    };
    document.addEventListener('visibilitychange', handleHide);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleHide);
      window.removeEventListener('pagehide', handlePageHide);
      setRevealed(false);
      setGenerated('');
    };
  }, []);

  const entropy = useMemo(
    () =>
      mode === 'password'
        ? estimatePasswordEntropy(passwordOptions)
        : estimatePassphraseEntropy(passphraseOptions),
    [mode, passwordOptions, passphraseOptions]
  );

  const handleModeSwitch = (nextMode: PasswordGeneratorMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setRevealed(false);
    setCopied(false);
    setGenerated(
      nextMode === 'password'
        ? generateSecurePassword(passwordOptions)
        : generateSecurePassphrase(passphraseOptions)
    );
  };

  const regeneratePasswordWith = (nextOptions: PasswordGeneratorOptions) => {
    setPasswordOptions(nextOptions);
    setCopied(false);
    setGenerated(generateSecurePassword(nextOptions));
  };

  const regeneratePassphraseWith = (nextOptions: PassphraseGeneratorOptions) => {
    setPassphraseOptions(nextOptions);
    setCopied(false);
    setGenerated(generateSecurePassphrase(nextOptions));
  };

  const handleRegenerate = () => {
    setCopied(false);
    setGenerated(
      mode === 'password'
        ? generateSecurePassword(passwordOptions)
        : generateSecurePassphrase(passphraseOptions)
    );
  };

  const handleCopyGenerated = async () => {
    if (!generated) return;
    await onCopy(generated);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleUseGenerated = () => {
    if (!generated) return;
    const valueToApply = generated;
    setRevealed(false);
    setGenerated('');
    onApply(valueToApply);
  };

  const toggleCharset = (key: 'uppercase' | 'lowercase' | 'numbers' | 'symbols') => {
    const next = { ...passwordOptions, [key]: !passwordOptions[key] };
    if (!next.uppercase && !next.lowercase && !next.numbers && !next.symbols) {
      return;
    }
    regeneratePasswordWith(next);
  };

  const barColors: Record<number, string> = {
    1: 'bg-red-500',
    2: 'bg-amber-500',
    3: 'bg-teal-500',
    4: 'bg-emerald-500',
  };

  const labelColors: Record<number, string> = {
    1: 'text-red-700 dark:text-red-400',
    2: 'text-amber-700 dark:text-amber-400',
    3: 'text-teal-700 dark:text-teal-300',
    4: 'text-emerald-700 dark:text-emerald-300',
  };

  const separatorChoices: { value: PassphraseSeparator; label: string }[] = [
    { value: '-', label: t.generatorSepHyphen },
    { value: '.', label: t.generatorSepDot },
    { value: '_', label: t.generatorSepUnderscore },
    { value: ' ', label: t.generatorSepSpace },
  ];

  const maskedPlaceholder =
    mode === 'passphrase'
      ? '•••••-•••••-•••••-•••••'
      : '•'.repeat(Math.min(24, Math.max(12, generated.length || passwordOptions.length)));

  return (
    <div
      data-password-generator-panel="true"
      className="mt-3 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/90 dark:bg-slate-950/55 p-3.5 sm:p-4 space-y-3 sm:space-y-3.5"
    >
      {/* Header + Entropy Estimate */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[14.5px] sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100">
          {t.generatorTitle}
        </span>
        <div className="flex items-center gap-2 text-[13.5px] sm:text-xs" aria-live="polite">
          <span className="font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
            {t.generatorEntropyBits(entropy.roundedBits)}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span className={`font-semibold ${labelColors[entropy.score]}`}>
            {t.strengthLevels[entropy.level]}
          </span>
        </div>
      </div>

      {/* Mode Switcher: Password vs Passphrase */}
      <div
        role="tablist"
        aria-label={t.generatorModeLabel}
        className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-100/75 dark:bg-slate-950/60 p-1"
      >
        {(
          [
            { id: 'password', label: t.generatorModePassword },
            { id: 'passphrase', label: t.generatorModePassphrase },
          ] as const
        ).map((tab, idx) => {
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => handleModeSwitch(tab.id)}
              onKeyDown={(e) =>
                handleRovingKeyDown(e, idx, 2, (nextIdx) =>
                  handleModeSwitch(nextIdx === 0 ? 'password' : 'passphrase')
                )
              }
              className={`min-h-[46px] sm:min-h-[44px] rounded-lg px-3 py-2 text-[14px] sm:text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Masked-by-default Preview Box */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-slate-200/85 dark:border-white/12 bg-white/95 dark:bg-slate-900/80 pl-3.5 pr-1.5 py-1.5">
          <code
            aria-label={revealed ? generated : t.generatorMaskedNotice}
            className={`min-w-0 flex-1 break-all font-mono text-[15px] sm:text-sm font-medium ${
              revealed
                ? 'text-slate-900 dark:text-slate-100 select-all'
                : 'text-slate-500 dark:text-slate-400 tracking-widest select-none'
            }`}
          >
            {revealed ? generated : maskedPlaceholder}
          </code>
          <button
            type="button"
            onClick={() => setRevealed((prev) => !prev)}
            aria-label={revealed ? t.generatorHidePreview : t.generatorShowPreview}
            aria-pressed={revealed}
            title={revealed ? t.generatorHidePreview : t.generatorShowPreview}
            className={`flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-teal-500 ${
              revealed
                ? 'bg-teal-500/12 text-teal-800 dark:bg-teal-400/15 dark:text-teal-200'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {revealed ? (
              <EyeOff className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void handleCopyGenerated()}
            aria-label={t.copy}
            title={t.copy}
            className={`flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-teal-500 ${
              copied
                ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {copied ? (
              <Check className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={handleRegenerate}
            aria-label={t.generatorRegenerate}
            title={t.generatorRegenerate}
            className="flex min-h-[46px] min-w-[46px] sm:min-h-[44px] sm:min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-teal-500"
          >
            <RefreshCw className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
          </button>
        </div>
        {!revealed && (
          <p className="px-1 text-[13px] sm:text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            {t.generatorMaskedNotice}
          </p>
        )}
      </div>

      {/* Strength meter */}
      <div className="grid grid-cols-4 gap-1.5" role="presentation">
        {[1, 2, 3, 4].map((seg) => (
          <div
            key={seg}
            className={`h-2 sm:h-1.5 rounded-full transition-colors ${
              entropy.score >= seg ? barColors[entropy.score] : 'bg-slate-200 dark:bg-slate-700/70'
            }`}
          />
        ))}
      </div>

      {mode === 'password' ? (
        <div className="space-y-3">
          {/* Length Slider (12–64) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[14px] sm:text-xs">
              <label
                htmlFor="pw-gen-length"
                className="font-medium text-slate-700 dark:text-slate-300"
              >
                {t.generatorLength}
              </label>
              <span className="font-mono text-[15px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatNumberForLanguage(passwordOptions.length, language)}
              </span>
            </div>
            <input
              id="pw-gen-length"
              type="range"
              min={MIN_PASSWORD_LENGTH}
              max={MAX_PASSWORD_LENGTH}
              step={1}
              value={passwordOptions.length}
              onChange={(e) =>
                regeneratePasswordWith({ ...passwordOptions, length: Number(e.target.value) })
              }
              className="h-3 sm:h-2 w-full cursor-pointer accent-teal-600 dark:accent-teal-400"
            />
          </div>

          {/* Character Class Toggles */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                { key: 'uppercase', label: t.generatorUppercase },
                { key: 'lowercase', label: t.generatorLowercase },
                { key: 'numbers', label: t.generatorNumbers },
                { key: 'symbols', label: t.generatorSymbols },
              ] as const
            ).map((item) => {
              const active = passwordOptions[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCharset(item.key)}
                  className={`flex min-h-[46px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[14px] sm:text-xs font-mono font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                    active
                      ? 'border-teal-600/50 bg-teal-500/15 text-teal-900 dark:border-teal-400/50 dark:bg-teal-500/20 dark:text-teal-200'
                      : 'border-slate-200/80 dark:border-white/12 bg-white/75 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Exclude Ambiguous Option */}
          <button
            type="button"
            role="switch"
            aria-label={t.generatorExcludeAmbiguous}
            aria-checked={Boolean(passwordOptions.excludeAmbiguous)}
            onClick={() =>
              regeneratePasswordWith({
                ...passwordOptions,
                excludeAmbiguous: !passwordOptions.excludeAmbiguous,
              })
            }
            className={`flex min-h-[50px] sm:min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 sm:py-2 text-left text-[14px] sm:text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
              passwordOptions.excludeAmbiguous
                ? 'border-teal-600/45 bg-teal-500/10 text-teal-950 dark:border-teal-400/45 dark:bg-teal-500/15 dark:text-teal-100'
                : 'border-slate-200/80 dark:border-white/12 bg-white/70 dark:bg-slate-900/45 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/60'
            }`}
          >
            <span>{t.generatorExcludeAmbiguous}</span>
            <span
              aria-hidden="true"
              className={`flex h-7 w-12 sm:h-5 sm:w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                passwordOptions.excludeAmbiguous
                  ? 'bg-teal-600 dark:bg-teal-400 justify-end'
                  : 'bg-slate-300 dark:bg-slate-700 justify-start'
              }`}
            >
              <span className="h-6 w-6 sm:h-4 sm:w-4 rounded-full bg-white dark:bg-slate-950 shadow-xs" />
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Word Count Slider (4–8) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[14px] sm:text-xs">
              <label
                htmlFor="pw-gen-word-count"
                className="font-medium text-slate-700 dark:text-slate-300"
              >
                {t.generatorWordCount}
              </label>
              <span className="font-mono text-[15px] sm:text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatNumberForLanguage(passphraseOptions.wordCount, language)}
              </span>
            </div>
            <input
              id="pw-gen-word-count"
              type="range"
              min={MIN_PASSPHRASE_WORDS}
              max={MAX_PASSPHRASE_WORDS}
              step={1}
              value={passphraseOptions.wordCount}
              onChange={(e) =>
                regeneratePassphraseWith({
                  ...passphraseOptions,
                  wordCount: Number(e.target.value),
                })
              }
              className="h-3 sm:h-2 w-full cursor-pointer accent-teal-600 dark:accent-teal-400"
            />
          </div>

          {/* Separator Selector */}
          <div className="space-y-1.5">
            <span className="block text-[14px] sm:text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.generatorSeparator}
            </span>
            <div
              role="radiogroup"
              aria-label={t.generatorSeparator}
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {separatorChoices.map((choice, idx) => {
                const selected = passphraseOptions.separator === choice.value;
                return (
                  <button
                    key={choice.value === ' ' ? 'space' : choice.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() =>
                      regeneratePassphraseWith({
                        ...passphraseOptions,
                        separator: choice.value,
                      })
                    }
                    onKeyDown={(e) =>
                      handleRovingKeyDown(
                        e,
                        idx,
                        separatorChoices.length,
                        (nextIdx) =>
                          regeneratePassphraseWith({
                            ...passphraseOptions,
                            separator: separatorChoices[nextIdx].value,
                          }),
                        { orientation: 'both' }
                      )
                    }
                    className={`flex min-h-[46px] sm:min-h-[44px] items-center justify-center rounded-xl border px-2.5 py-2 text-center text-[14px] sm:text-xs font-semibold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                      selected
                        ? 'border-teal-600/50 bg-teal-500/15 text-teal-900 dark:border-teal-400/50 dark:bg-teal-500/20 dark:text-teal-200'
                        : 'border-slate-200/80 dark:border-white/12 bg-white/75 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span>{choice.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Capitalize & Include Number Toggles */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              role="switch"
              aria-label={t.generatorCapitalizeWords}
              aria-checked={passphraseOptions.capitalize}
              onClick={() =>
                regeneratePassphraseWith({
                  ...passphraseOptions,
                  capitalize: !passphraseOptions.capitalize,
                })
              }
              className={`flex min-h-[50px] sm:min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 sm:py-2 text-left text-[14px] sm:text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                passphraseOptions.capitalize
                  ? 'border-teal-600/45 bg-teal-500/10 text-teal-950 dark:border-teal-400/45 dark:bg-teal-500/15 dark:text-teal-100'
                  : 'border-slate-200/80 dark:border-white/12 bg-white/70 dark:bg-slate-900/45 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/60'
              }`}
            >
              <span>{t.generatorCapitalizeWords}</span>
              <span
                aria-hidden="true"
                className={`flex h-7 w-12 sm:h-5 sm:w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  passphraseOptions.capitalize
                    ? 'bg-teal-600 dark:bg-teal-400 justify-end'
                    : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="h-6 w-6 sm:h-4 sm:w-4 rounded-full bg-white dark:bg-slate-950 shadow-xs" />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-label={t.generatorIncludeNumber}
              aria-checked={passphraseOptions.includeNumber}
              onClick={() =>
                regeneratePassphraseWith({
                  ...passphraseOptions,
                  includeNumber: !passphraseOptions.includeNumber,
                })
              }
              className={`flex min-h-[50px] sm:min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 sm:py-2 text-left text-[14px] sm:text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 ${
                passphraseOptions.includeNumber
                  ? 'border-teal-600/45 bg-teal-500/10 text-teal-950 dark:border-teal-400/45 dark:bg-teal-500/15 dark:text-teal-100'
                  : 'border-slate-200/80 dark:border-white/12 bg-white/70 dark:bg-slate-900/45 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/60'
              }`}
            >
              <span>{t.generatorIncludeNumber}</span>
              <span
                aria-hidden="true"
                className={`flex h-7 w-12 sm:h-5 sm:w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  passphraseOptions.includeNumber
                    ? 'bg-teal-600 dark:bg-teal-400 justify-end'
                    : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="h-6 w-6 sm:h-4 sm:w-4 rounded-full bg-white dark:bg-slate-950 shadow-xs" />
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={handleRegenerate}
          className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-slate-800/80 px-4 py-2 text-[14px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap"
        >
          <RefreshCw className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
          <span>{t.generatorRegenerate}</span>
        </button>
        <button
          type="button"
          onClick={handleUseGenerated}
          className="inline-flex min-h-[46px] sm:min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 dark:bg-teal-500 px-4 py-2 text-[14.5px] sm:text-xs font-semibold text-white dark:text-slate-950 transition-colors hover:bg-teal-800 dark:hover:bg-teal-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 whitespace-nowrap"
        >
          <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
          <span>{mode === 'passphrase' ? t.generatorUsePassphrase : t.generatorUsePassword}</span>
        </button>
      </div>
    </div>
  );
};
