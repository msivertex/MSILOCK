import {
  getAllowedVaultFieldKeys,
  getCategoryFieldConfig,
  type CategoryValidationKey,
} from '../data/categoryFieldConfig';
import type { VaultCategoryId, VaultEntryFields } from '../types/vault';

export type EntryValidationFieldKey = CategoryValidationKey;

export type EntryValidationErrorCode =
  | 'socialPlatformRequired'
  | 'socialAccountRequired'
  | 'emailAddressRequired'
  | 'emailAddressInvalid'
  | 'emailPasswordRequired'
  | 'bankNameRequired'
  | 'bankNumberRequired'
  | 'diaryTitleRequired'
  | 'diaryContentRequired'
  | 'codeTitleRequired'
  | 'codeContentOrSecretRequired'
  | 'noteTitleRequired'
  | 'noteContentRequired'
  | 'customTitleRequired'
  | 'customContentRequired';

export interface EntryValidationInput {
  categoryId: VaultCategoryId | (string & {});
  title: string;
  content: string;
  fields: VaultEntryFields;
}

export interface EntryValidationResult {
  valid: boolean;
  errors: Partial<Record<EntryValidationFieldKey, EntryValidationErrorCode>>;
  firstErrorField: EntryValidationFieldKey | null;
}

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function hasNonWhitespace(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Checks whether an entry draft contains at least one meaningful non-whitespace value
 * among ONLY the visible fields configured for `categoryId`
 * (ignoring auto-filled metadata like entryDate alone and ignoring hidden/inapplicable fields).
 */
export function hasMeaningfulEntryContent(input: EntryValidationInput): boolean {
  const config = getCategoryFieldConfig(input.categoryId);
  const fields = input.fields ?? {};

  for (const spec of config.fields) {
    if (spec.target === 'title' && hasNonWhitespace(input.title)) {
      return true;
    }
    if (spec.target === 'content' && hasNonWhitespace(input.content)) {
      return true;
    }
    if (spec.target === 'field' && spec.fieldKey) {
      if (spec.fieldKey === 'entryDate') continue;
      if (hasNonWhitespace(fields[spec.fieldKey])) {
        return true;
      }
    }
  }

  // Fallback check against allowed keys in case of custom categories
  const allowed = getAllowedVaultFieldKeys(input.categoryId);
  return allowed.some((key) => key !== 'entryDate' && hasNonWhitespace(fields[key]));
}

/**
 * Category-aware validation strictly driven by `CATEGORY_FIELD_CONFIG`.
 * Only visible fields for the active category are validated; hidden/inapplicable fields
 * are never required or validated.
 * Returns field errors and the first invalid field in exact top-to-bottom visual form order.
 */
export function validateEntryInput(input: EntryValidationInput): EntryValidationResult {
  const { categoryId, title, content, fields } = input;
  const config = getCategoryFieldConfig(categoryId);
  const isKnownBuiltIn =
    categoryId === 'social' ||
    categoryId === 'email' ||
    categoryId === 'bank' ||
    categoryId === 'code' ||
    categoryId === 'diary' ||
    categoryId === 'note';

  const errors: Partial<Record<EntryValidationFieldKey, EntryValidationErrorCode>> = {};
  let firstErrorField: EntryValidationFieldKey | null = null;
  const checkedEitherGroups = new Set<string>();

  const setError = (field: EntryValidationFieldKey, code: EntryValidationErrorCode) => {
    errors[field] = code;
    if (firstErrorField === null) {
      firstErrorField = field;
    }
  };

  const readSpecValue = (spec: (typeof config.fields)[number]): string => {
    if (spec.target === 'title') return title ?? '';
    if (spec.target === 'content') return content ?? '';
    if (spec.fieldKey) return fields[spec.fieldKey] ?? '';
    return '';
  };

  for (const spec of config.fields) {
    if (spec.requirement === 'optional') continue;

    if (spec.requirement === 'either' && spec.eitherGroup) {
      if (checkedEitherGroups.has(spec.eitherGroup)) continue;
      checkedEitherGroups.add(spec.eitherGroup);

      const groupSpecs = config.fields.filter((s) => s.eitherGroup === spec.eitherGroup);
      const anyFilled = groupSpecs.some((s) => hasNonWhitespace(readSpecValue(s)));
      if (!anyFilled) {
        const errorCode: EntryValidationErrorCode =
          spec.eitherGroup === 'bankNumber'
            ? 'bankNumberRequired'
            : 'codeContentOrSecretRequired';
        for (const member of groupSpecs) {
          if (member.validationKey) {
            setError(member.validationKey, errorCode);
          }
        }
      }
      continue;
    }

    if (spec.requirement === 'required' && spec.validationKey) {
      const rawVal = readSpecValue(spec);
      const trimmed = rawVal.trim();

      if (spec.id === 'platform') {
        if (!trimmed) setError('platform', 'socialPlatformRequired');
      } else if (spec.id === 'registrationContact') {
        if (!trimmed) setError('registrationContact', 'socialAccountRequired');
      } else if (spec.id === 'email') {
        if (!trimmed) {
          setError('email', 'emailAddressRequired');
        } else if (!BASIC_EMAIL_REGEX.test(trimmed)) {
          setError('email', 'emailAddressInvalid');
        }
      } else if (spec.id === 'password') {
        if (!trimmed) setError('password', 'emailPasswordRequired');
      } else if (spec.id === 'bankName') {
        if (!trimmed) setError('bankName', 'bankNameRequired');
      } else if (spec.id === 'title') {
        if (!trimmed) {
          const code: EntryValidationErrorCode = !isKnownBuiltIn
            ? 'customTitleRequired'
            : categoryId === 'diary'
              ? 'diaryTitleRequired'
              : categoryId === 'code'
                ? 'codeTitleRequired'
                : 'noteTitleRequired';
          setError('title', code);
        }
      } else if (spec.id === 'content') {
        if (!trimmed) {
          const code: EntryValidationErrorCode = !isKnownBuiltIn
            ? 'customContentRequired'
            : categoryId === 'diary'
              ? 'diaryContentRequired'
              : 'noteContentRequired';
          setError('content', code);
        }
      }
    }
  }

  return {
    valid: firstErrorField === null && hasMeaningfulEntryContent(input),
    errors,
    firstErrorField,
  };
}
