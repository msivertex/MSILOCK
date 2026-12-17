import React, { useMemo, useRef, useState } from 'react';
import { Plus, Tag, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import {
  MAX_TAGS_PER_ITEM,
  MAX_TAG_LENGTH,
  normalizeSingleTag,
  normalizeTags,
} from '../security/tagSearch';

import type { AppLanguage } from '../types/vault';

interface TagInputProps {
  id: string;
  t: Translations;
  language?: AppLanguage;
  tags: string[];
  onChange: (nextTags: string[]) => void;
  suggestions: string[];
  disabled?: boolean;
}

function formatTagDigits(num: number, language: AppLanguage = 'en'): string {
  if (language !== 'bn') return String(num);
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(num).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

export const TagInput: React.FC<TagInputProps> = ({
  id,
  t,
  language = 'en',
  tags,
  onChange,
  suggestions,
  disabled = false,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState<number>(-1);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const normalizedTags = useMemo(() => normalizeTags(tags), [tags]);
  const atLimit = normalizedTags.length >= MAX_TAGS_PER_ITEM;

  const filteredSuggestions = useMemo(() => {
    if (atLimit || disabled) return [];
    const existingSet = new Set(normalizedTags);
    const query = normalizeSingleTag(inputValue);
    return suggestions
      .filter((sug) => {
        const norm = normalizeSingleTag(sug);
        if (!norm || existingSet.has(norm)) return false;
        if (!query) return true;
        return norm.includes(query);
      })
      .slice(0, 8);
  }, [suggestions, normalizedTags, inputValue, atLimit, disabled]);

  const showSuggestions = isFocused && filteredSuggestions.length > 0 && !atLimit && !disabled;

  const addTagsFromText = (raw: string) => {
    if (disabled) return;
    const parts = raw.split(/[,;|]+/);
    const next = normalizeTags([...normalizedTags, ...parts]);
    if (next.length !== normalizedTags.length) {
      onChange(next);
    }
    setInputValue('');
    setActiveSuggestionIdx(-1);
  };

  const addSingleSuggestion = (tag: string) => {
    if (disabled) return;
    const next = normalizeTags([...normalizedTags, tag]);
    onChange(next);
    setInputValue('');
    setActiveSuggestionIdx(-1);
    inputRef.current?.focus();
  };

  const removeTag = (tagToRemove: string) => {
    if (disabled) return;
    onChange(normalizedTags.filter((item) => item !== tagToRemove));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;

    if (e.key === 'ArrowDown' && showSuggestions) {
      e.preventDefault();
      setActiveSuggestionIdx((prev) =>
        prev < filteredSuggestions.length - 1 ? prev + 1 : 0
      );
      return;
    }

    if (e.key === 'ArrowUp' && showSuggestions) {
      e.preventDefault();
      setActiveSuggestionIdx((prev) =>
        prev > 0 ? prev - 1 : filteredSuggestions.length - 1
      );
      return;
    }

    if (e.key === 'Escape' && showSuggestions) {
      e.preventDefault();
      e.stopPropagation();
      setIsFocused(false);
      setActiveSuggestionIdx(-1);
      return;
    }

    if (e.key === 'Enter' || e.key === ',') {
      if (showSuggestions && activeSuggestionIdx >= 0 && filteredSuggestions[activeSuggestionIdx]) {
        e.preventDefault();
        addSingleSuggestion(filteredSuggestions[activeSuggestionIdx]);
        return;
      }
      if (inputValue.trim()) {
        e.preventDefault();
        addTagsFromText(inputValue);
      } else if (e.key === ',') {
        e.preventDefault();
      }
      return;
    }

    if (e.key === 'Backspace' && !inputValue && normalizedTags.length > 0) {
      e.preventDefault();
      removeTag(normalizedTags[normalizedTags.length - 1]);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val.includes(',') || val.includes(';')) {
      addTagsFromText(val);
      return;
    }
    setInputValue(val);
    setActiveSuggestionIdx(-1);
  };

  const handleBlur = () => {
    if (inputValue.trim()) {
      addTagsFromText(inputValue);
    }
    setIsFocused(false);
    setActiveSuggestionIdx(-1);
  };

  const listboxId = `${id}-suggestions`;

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="inline-flex items-center gap-1.5 text-[15px] sm:text-[13px] font-semibold leading-snug text-slate-800 dark:text-slate-100"
        >
          <Tag className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          <span>{t.tagsFieldLabel}</span>
        </label>
        <span className="font-mono text-[13px] sm:text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
          {formatTagDigits(normalizedTags.length, language)}/{formatTagDigits(MAX_TAGS_PER_ITEM, language)}
        </span>
      </div>

      {/* Selected tag chips */}
      {normalizedTags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" role="list" aria-label={t.tagsFieldLabel}>
          {normalizedTags.map((tag) => (
            <span
              key={tag}
              role="listitem"
              className="inline-flex min-h-[44px] max-w-full items-center gap-1 rounded-xl border border-teal-500/30 bg-teal-500/10 dark:bg-teal-500/15 pl-3 pr-0.5 text-[14px] sm:text-xs font-medium text-teal-900 dark:text-teal-200"
            >
              <span className="min-w-0 break-words [overflow-wrap:anywhere] py-1.5 leading-snug">
                #{tag}
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => removeTag(tag)}
                aria-label={t.tagsRemoveAria(tag)}
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-teal-700 dark:text-teal-300 transition hover:bg-teal-500/20 focus-visible:outline-2 focus-visible:outline-teal-500 disabled:opacity-50"
              >
                <X className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Input + explicit Add button */}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={showSuggestions}
          aria-controls={showSuggestions ? listboxId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            showSuggestions && activeSuggestionIdx >= 0
              ? `${listboxId}-opt-${activeSuggestionIdx}`
              : undefined
          }
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={handleBlur}
          disabled={disabled || atLimit}
          maxLength={MAX_TAG_LENGTH + 4}
          placeholder={atLimit ? t.tagsMaxReachedHint(MAX_TAGS_PER_ITEM) : t.tagsFieldPlaceholder}
          autoComplete="off"
          className="min-h-[50px] sm:min-h-[46px] min-w-[160px] flex-1 rounded-xl border border-slate-300/85 dark:border-white/15 bg-white/95 dark:bg-slate-950/65 px-3.5 py-2.5 text-base sm:text-sm leading-normal text-slate-900 dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:border-teal-600 dark:focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60 transition-colors"
        />
        <button
          type="button"
          disabled={disabled || atLimit || !normalizeSingleTag(inputValue)}
          onMouseDown={(e) => {
            // Prevent blur from firing before click
            e.preventDefault();
          }}
          onClick={() => addTagsFromText(inputValue)}
          className="inline-flex min-h-[50px] sm:min-h-[46px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200/85 dark:border-white/15 bg-white/90 dark:bg-slate-800/85 px-4 py-2 text-[14px] sm:text-xs font-semibold leading-snug text-slate-800 dark:text-slate-100 transition hover:bg-white dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-500 disabled:opacity-45"
        >
          <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
          <span>{t.tagsAddCta}</span>
        </button>
      </div>

      {/* Autocomplete dropdown from existing vault tags */}
      {showSuggestions && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={t.tagsSuggestionsLabel}
          className="mt-1.5 rounded-xl border border-slate-200/90 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 p-2.5 sm:p-2 shadow-lg backdrop-blur-md"
        >
          <p className="px-2 pb-1.5 text-[13px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {t.tagsSuggestionsLabel}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {filteredSuggestions.map((sug, idx) => {
              const isHighlighted = idx === activeSuggestionIdx;
              return (
                <button
                  key={sug}
                  id={`${listboxId}-opt-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    addSingleSuggestion(sug);
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-1 rounded-lg border px-3 py-1.5 text-[13.5px] sm:text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-teal-500 ${
                    isHighlighted
                      ? 'border-teal-500 bg-teal-500/20 text-teal-900 dark:text-teal-100'
                      : 'border-slate-200/80 dark:border-white/12 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:border-teal-500/40 hover:bg-teal-500/10 hover:text-teal-900 dark:hover:text-teal-200'
                  }`}
                >
                  <span>#{sug}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <p className="mt-1.5 text-[13px] sm:text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {atLimit ? t.tagsMaxReachedHint(MAX_TAGS_PER_ITEM) : t.tagsFieldHint(MAX_TAGS_PER_ITEM)}
      </p>
    </div>
  );
};
