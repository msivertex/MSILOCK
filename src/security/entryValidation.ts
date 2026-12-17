import type { VaultCategoryId, VaultEntryFields } from '../types/vault';

export type EntryValidationFieldKey =
  | 'title'
  | 'platform'
  | 'registrationContact'
  | 'username'
  | 'email'
  | 'password'
  | 'bankName'
  | 'accountNumber'
  | 'cardNumber'
  | 'secretValue'
  | 'content';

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
 * Checks whether an entry draft contains at least one meaningful non-whitespace field
 * (ignoring auto-filled metadata like entryDate alone).
 */
export function hasMeaningfulEntryContent(input: EntryValidationInput): boolean {
  if (hasNonWhitespace(input.title) || hasNonWhitespace(input.content)) {
    return true;
  }
  const fields = input.fields ?? {};
  return (Object.keys(fields) as (keyof VaultEntryFields)[]).some((key) => {
    if (key === 'entryDate') return false;
    return hasNonWhitespace(fields[key]);
  });
}

/**
 * Category-aware validation for vault entries.
 * All fields are trimmed before checking so spaces-only values never count as content.
 * Returns field errors and the first invalid field in visual top-to-bottom form order.
 */
export function validateEntryInput(input: EntryValidationInput): EntryValidationResult {
  const { categoryId, title, content, fields } = input;
  const errors: Partial<Record<EntryValidationFieldKey, EntryValidationErrorCode>> = {};
  let firstErrorField: EntryValidationFieldKey | null = null;

  const setError = (field: EntryValidationFieldKey, code: EntryValidationErrorCode) => {
    errors[field] = code;
    if (firstErrorField === null) {
      firstErrorField = field;
    }
  };

  switch (categoryId) {
    case 'social': {
      if (!hasNonWhitespace(fields.platform)) {
        setError('platform', 'socialPlatformRequired');
      }
      const hasAccountIdentity =
        hasNonWhitespace(fields.registrationContact) ||
        hasNonWhitespace(fields.username) ||
        hasNonWhitespace(fields.email);
      if (!hasAccountIdentity) {
        setError('registrationContact', 'socialAccountRequired');
        setError('username', 'socialAccountRequired');
      }
      break;
    }

    case 'email': {
      const trimmedEmail = (fields.email ?? '').trim();
      if (!trimmedEmail) {
        setError('email', 'emailAddressRequired');
      } else if (!BASIC_EMAIL_REGEX.test(trimmedEmail)) {
        setError('email', 'emailAddressInvalid');
      }
      if (!hasNonWhitespace(fields.password)) {
        setError('password', 'emailPasswordRequired');
      }
      break;
    }

    case 'bank': {
      if (!hasNonWhitespace(fields.bankName)) {
        setError('bankName', 'bankNameRequired');
      }
      const hasPrimaryBankNumber =
        hasNonWhitespace(fields.accountNumber) || hasNonWhitespace(fields.cardNumber);
      if (!hasPrimaryBankNumber) {
        setError('accountNumber', 'bankNumberRequired');
        setError('cardNumber', 'bankNumberRequired');
      }
      break;
    }

    case 'diary': {
      if (!hasNonWhitespace(title)) {
        setError('title', 'diaryTitleRequired');
      }
      if (!hasNonWhitespace(content)) {
        setError('content', 'diaryContentRequired');
      }
      break;
    }

    case 'code': {
      if (!hasNonWhitespace(title)) {
        setError('title', 'codeTitleRequired');
      }
      const hasCodeOrSecret = hasNonWhitespace(fields.secretValue) || hasNonWhitespace(content);
      if (!hasCodeOrSecret) {
        setError('secretValue', 'codeContentOrSecretRequired');
        setError('content', 'codeContentOrSecretRequired');
      }
      break;
    }

    case 'note': {
      if (!hasNonWhitespace(title)) {
        setError('title', 'noteTitleRequired');
      }
      if (!hasNonWhitespace(content)) {
        setError('content', 'noteContentRequired');
      }
      break;
    }

    default: {
      // Custom or future categories require both Title and Details / Body
      if (!hasNonWhitespace(title)) {
        setError('title', 'customTitleRequired');
      }
      if (!hasNonWhitespace(content)) {
        setError('content', 'customContentRequired');
      }
      break;
    }
  }

  return {
    valid: firstErrorField === null && hasMeaningfulEntryContent(input),
    errors,
    firstErrorField,
  };
}
