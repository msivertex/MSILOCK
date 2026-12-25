import type { Translations } from '../i18n/translations';
import type { AiConflictField, AiFieldConfidence, AiFieldConflict } from '../security/aiImportShared';
import type { VaultCategoryId, VaultEntry, VaultEntryFields } from '../types/vault';

export type CategoryFieldId =
  | 'title'
  | 'content'
  | 'platform'
  | 'registrationContact'
  | 'email'
  | 'password'
  | 'bankName'
  | 'accountHolder'
  | 'accountNumber'
  | 'cardNumber'
  | 'routingNumber'
  | 'routingOrBranch'
  | 'iban'
  | 'swiftBic'
  | 'phoneNumber'
  | 'pinOrPassword'
  | 'codeLanguage'
  | 'secretValue'
  | 'entryDate'
  | 'mood';

export type CategoryFieldRequirement = 'required' | 'either' | 'optional';

export type CategoryFieldInputType =
  | 'text'
  | 'email'
  | 'password'
  | 'tel'
  | 'date'
  | 'textarea'
  | 'platform';

export type CategoryFormSection = 'platform' | 'account' | 'secret' | 'extra';

export type CategoryValidationKey =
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

export type CategoryEitherGroup = 'bankNumber' | 'codePayload';

export interface CategoryFieldSpec {
  id: CategoryFieldId;
  target: 'title' | 'content' | 'field';
  fieldKey?: keyof VaultEntryFields;
  entryInputId: string;
  reviewInputIdPrefix: string;
  inputType: CategoryFieldInputType;
  autoComplete: string;
  isSecret?: boolean;
  isMasked?: boolean;
  mono?: boolean;
  reviewFullWidth?: boolean;
  supportsConflict?: boolean;
  conflictKey?: AiConflictField;
  requirement: CategoryFieldRequirement;
  eitherGroup?: CategoryEitherGroup;
  validationKey?: CategoryValidationKey;
  entrySection: CategoryFormSection;
  entryRowGroup?: string;
  autoFocusInEntry?: boolean;
  getLabel: (t: Translations) => string;
  getPlaceholder: (t: Translations) => string;
}

export interface CategoryFieldConfig {
  categoryId: VaultCategoryId;
  accountSectionTitle: (t: Translations) => string;
  fields: readonly CategoryFieldSpec[];
  secretFieldKey: 'password' | 'pinOrPassword' | 'secretValue' | null;
  allowedVaultFieldKeys: readonly (keyof VaultEntryFields)[];
  conflictFieldKeys: readonly AiConflictField[];
}

const SECRET_VAULT_KEYS = new Set<keyof VaultEntryFields>([
  'password',
  'pinOrPassword',
  'secretValue',
]);

/**
 * Single source of truth for category-specific fields and their exact display/focus order,
 * shared across:
 * 1) Add Old Document review (paste/file/photo imports)
 * 2) Manual entry & shared edit form (EntryModal)
 * 3) Category switching
 * 4) Validation
 * 5) Save payload construction
 * 6) Conflict-picker fields
 */
export const CATEGORY_FIELD_CONFIG: Record<VaultCategoryId, CategoryFieldConfig> = {
  email: {
    categoryId: 'email',
    accountSectionTitle: (t) => t.formSectionAccount,
    secretFieldKey: 'password',
    allowedVaultFieldKeys: ['email', 'password'],
    conflictFieldKeys: ['email', 'password'],
    fields: [
      {
        id: 'title',
        target: 'title',
        entryInputId: 'entry-title-input',
        reviewInputIdPrefix: 'ai-cand-title',
        inputType: 'text',
        autoComplete: 'name',
        requirement: 'optional',
        entrySection: 'account',
        autoFocusInEntry: true,
        getLabel: (t) => t.fieldName,
        getPlaceholder: (t) => t.fieldEmailNamePlaceholder,
      },
      {
        id: 'email',
        target: 'field',
        fieldKey: 'email',
        entryInputId: 'field-email-addr',
        reviewInputIdPrefix: 'ai-cand-email',
        inputType: 'email',
        autoComplete: 'email',
        supportsConflict: true,
        conflictKey: 'email',
        requirement: 'required',
        validationKey: 'email',
        entrySection: 'account',
        getLabel: (t) => t.fieldEmail,
        getPlaceholder: (t) => t.fieldEmailPlaceholder,
      },
      {
        id: 'password',
        target: 'field',
        fieldKey: 'password',
        entryInputId: 'field-password',
        reviewInputIdPrefix: 'ai-cand-secret',
        inputType: 'password',
        autoComplete: 'new-password',
        isSecret: true,
        mono: true,
        supportsConflict: true,
        conflictKey: 'password',
        requirement: 'required',
        validationKey: 'password',
        entrySection: 'secret',
        getLabel: (t) => t.fieldPassword,
        getPlaceholder: (t) => t.fieldPasswordPlaceholder,
      },
      {
        id: 'content',
        target: 'content',
        entryInputId: 'entry-content-input',
        reviewInputIdPrefix: 'ai-cand-notes',
        inputType: 'textarea',
        autoComplete: 'off',
        reviewFullWidth: true,
        requirement: 'optional',
        entrySection: 'extra',
        getLabel: (t) => t.extraNotesLabel,
        getPlaceholder: (t) => t.extraNotesPlaceholder,
      },
    ],
  },

  social: {
    categoryId: 'social',
    accountSectionTitle: (t) => t.formSectionAccount,
    secretFieldKey: 'password',
    allowedVaultFieldKeys: ['platform', 'registrationContact', 'password'],
    conflictFieldKeys: ['registrationContact', 'password'],
    fields: [
      {
        id: 'platform',
        target: 'field',
        fieldKey: 'platform',
        entryInputId: 'field-platform-trigger',
        reviewInputIdPrefix: 'ai-cand-platform',
        inputType: 'platform',
        autoComplete: 'off',
        requirement: 'required',
        validationKey: 'platform',
        entrySection: 'platform',
        getLabel: (t) => t.fieldPlatform,
        getPlaceholder: (t) => t.fieldPlatformCustomPlaceholder,
      },
      {
        id: 'title',
        target: 'title',
        entryInputId: 'entry-title-input',
        reviewInputIdPrefix: 'ai-cand-title',
        inputType: 'text',
        autoComplete: 'name',
        requirement: 'optional',
        entrySection: 'account',
        getLabel: (t) => t.fieldName,
        getPlaceholder: (t) => t.fieldSocialNamePlaceholder,
      },
      {
        id: 'registrationContact',
        target: 'field',
        fieldKey: 'registrationContact',
        entryInputId: 'field-reg-contact',
        reviewInputIdPrefix: 'ai-cand-contact',
        inputType: 'text',
        autoComplete: 'username',
        supportsConflict: true,
        conflictKey: 'registrationContact',
        requirement: 'required',
        validationKey: 'registrationContact',
        entrySection: 'account',
        getLabel: (t) => t.fieldPhoneOrEmail,
        getPlaceholder: (t) => t.fieldPhoneOrEmailPlaceholder,
      },
      {
        id: 'password',
        target: 'field',
        fieldKey: 'password',
        entryInputId: 'field-password',
        reviewInputIdPrefix: 'ai-cand-secret',
        inputType: 'password',
        autoComplete: 'new-password',
        isSecret: true,
        mono: true,
        supportsConflict: true,
        conflictKey: 'password',
        requirement: 'optional',
        entrySection: 'secret',
        getLabel: (t) => t.fieldPassword,
        getPlaceholder: (t) => t.fieldPasswordPlaceholder,
      },
      {
        id: 'content',
        target: 'content',
        entryInputId: 'entry-content-input',
        reviewInputIdPrefix: 'ai-cand-notes',
        inputType: 'textarea',
        autoComplete: 'off',
        reviewFullWidth: true,
        requirement: 'optional',
        entrySection: 'extra',
        getLabel: (t) => t.extraNotesLabel,
        getPlaceholder: (t) => t.extraNotesPlaceholder,
      },
    ],
  },

  bank: {
    categoryId: 'bank',
    accountSectionTitle: (t) => t.formSectionBank,
    secretFieldKey: 'pinOrPassword',
    allowedVaultFieldKeys: [
      'bankName',
      'accountHolder',
      'accountNumber',
      'cardNumber',
      'routingNumber',
      'routingOrBranch',
      'iban',
      'swiftBic',
      'phoneNumber',
      'pinOrPassword',
    ],
    conflictFieldKeys: ['accountNumber', 'routingNumber', 'phoneNumber', 'pinOrPassword'],
    fields: [
      {
        id: 'bankName',
        target: 'field',
        fieldKey: 'bankName',
        entryInputId: 'field-bankName',
        reviewInputIdPrefix: 'ai-cand-bankName',
        inputType: 'text',
        autoComplete: 'organization',
        requirement: 'required',
        validationKey: 'bankName',
        entrySection: 'account',
        entryRowGroup: 'bank-row-1',
        autoFocusInEntry: true,
        getLabel: (t) => t.fieldBankName,
        getPlaceholder: (t) => t.fieldBankNamePlaceholder,
      },
      {
        id: 'accountHolder',
        target: 'field',
        fieldKey: 'accountHolder',
        entryInputId: 'field-accountHolder',
        reviewInputIdPrefix: 'ai-cand-holder',
        inputType: 'text',
        autoComplete: 'name',
        requirement: 'optional',
        entrySection: 'account',
        entryRowGroup: 'bank-row-1',
        getLabel: (t) => t.fieldAccountHolder,
        getPlaceholder: (t) => t.fieldAccountHolderPlaceholder,
      },
      {
        id: 'accountNumber',
        target: 'field',
        fieldKey: 'accountNumber',
        entryInputId: 'field-accountNumber',
        reviewInputIdPrefix: 'ai-cand-acct',
        inputType: 'text',
        autoComplete: 'off',
        isMasked: true,
        mono: true,
        supportsConflict: true,
        conflictKey: 'accountNumber',
        requirement: 'either',
        eitherGroup: 'bankNumber',
        validationKey: 'accountNumber',
        entrySection: 'account',
        entryRowGroup: 'bank-row-2',
        getLabel: (t) => t.fieldAccountNumber,
        getPlaceholder: (t) => t.fieldAccountNumberPlaceholder,
      },
      {
        id: 'cardNumber',
        target: 'field',
        fieldKey: 'cardNumber',
        entryInputId: 'field-cardNumber',
        reviewInputIdPrefix: 'ai-cand-card',
        inputType: 'text',
        autoComplete: 'off',
        isMasked: true,
        mono: true,
        requirement: 'either',
        eitherGroup: 'bankNumber',
        validationKey: 'cardNumber',
        entrySection: 'account',
        entryRowGroup: 'bank-row-2',
        getLabel: (t) => t.fieldCardNumber,
        getPlaceholder: (t) => t.fieldCardNumberPlaceholder,
      },
      {
        id: 'routingNumber',
        target: 'field',
        fieldKey: 'routingNumber',
        entryInputId: 'field-routingNumber',
        reviewInputIdPrefix: 'ai-cand-routing',
        inputType: 'text',
        autoComplete: 'off',
        mono: true,
        supportsConflict: true,
        conflictKey: 'routingNumber',
        requirement: 'optional',
        entrySection: 'account',
        entryRowGroup: 'bank-row-3',
        getLabel: (t) => t.fieldRoutingNumber,
        getPlaceholder: (t) => t.fieldRoutingNumberPlaceholder,
      },
      {
        id: 'routingOrBranch',
        target: 'field',
        fieldKey: 'routingOrBranch',
        entryInputId: 'field-routing',
        reviewInputIdPrefix: 'ai-cand-branch',
        inputType: 'text',
        autoComplete: 'off',
        requirement: 'optional',
        entrySection: 'account',
        entryRowGroup: 'bank-row-3',
        getLabel: (t) => t.fieldRoutingOrBranch,
        getPlaceholder: (t) => t.fieldRoutingOrBranchPlaceholder,
      },
      {
        id: 'iban',
        target: 'field',
        fieldKey: 'iban',
        entryInputId: 'field-iban',
        reviewInputIdPrefix: 'ai-cand-iban',
        inputType: 'text',
        autoComplete: 'off',
        mono: true,
        requirement: 'optional',
        entrySection: 'account',
        entryRowGroup: 'bank-row-4',
        getLabel: (t) => t.fieldIban,
        getPlaceholder: (t) => t.fieldIbanPlaceholder,
      },
      {
        id: 'swiftBic',
        target: 'field',
        fieldKey: 'swiftBic',
        entryInputId: 'field-swiftBic',
        reviewInputIdPrefix: 'ai-cand-swift',
        inputType: 'text',
        autoComplete: 'off',
        mono: true,
        requirement: 'optional',
        entrySection: 'account',
        entryRowGroup: 'bank-row-4',
        getLabel: (t) => t.fieldSwiftBic,
        getPlaceholder: (t) => t.fieldSwiftBicPlaceholder,
      },
      {
        id: 'phoneNumber',
        target: 'field',
        fieldKey: 'phoneNumber',
        entryInputId: 'field-phoneNumber',
        reviewInputIdPrefix: 'ai-cand-phone',
        inputType: 'tel',
        autoComplete: 'tel',
        isMasked: true,
        mono: true,
        supportsConflict: true,
        conflictKey: 'phoneNumber',
        requirement: 'optional',
        entrySection: 'account',
        entryRowGroup: 'bank-row-5',
        getLabel: (t) => t.fieldPhoneNumber,
        getPlaceholder: (t) => t.fieldPhoneNumberPlaceholder,
      },
      {
        id: 'pinOrPassword',
        target: 'field',
        fieldKey: 'pinOrPassword',
        entryInputId: 'field-pinOrPassword',
        reviewInputIdPrefix: 'ai-cand-secret',
        inputType: 'password',
        autoComplete: 'new-password',
        isSecret: true,
        mono: true,
        supportsConflict: true,
        conflictKey: 'pinOrPassword',
        requirement: 'optional',
        entrySection: 'secret',
        getLabel: (t) => t.fieldPinOrPassword,
        getPlaceholder: (t) => t.fieldPinOrPasswordPlaceholder,
      },
      {
        id: 'content',
        target: 'content',
        entryInputId: 'entry-content-input',
        reviewInputIdPrefix: 'ai-cand-notes',
        inputType: 'textarea',
        autoComplete: 'off',
        reviewFullWidth: true,
        requirement: 'optional',
        entrySection: 'extra',
        getLabel: (t) => t.extraNotesLabel,
        getPlaceholder: (t) => t.extraNotesPlaceholder,
      },
    ],
  },

  code: {
    categoryId: 'code',
    accountSectionTitle: (t) => t.formSectionCode,
    secretFieldKey: 'secretValue',
    allowedVaultFieldKeys: ['codeLanguage', 'secretValue'],
    conflictFieldKeys: ['secretValue'],
    fields: [
      {
        id: 'title',
        target: 'title',
        entryInputId: 'entry-title-input',
        reviewInputIdPrefix: 'ai-cand-title',
        inputType: 'text',
        autoComplete: 'off',
        requirement: 'required',
        validationKey: 'title',
        entrySection: 'account',
        autoFocusInEntry: true,
        getLabel: (t) => t.noteTitleLabel,
        getPlaceholder: (t) => t.fieldCodeTitlePlaceholder,
      },
      {
        id: 'codeLanguage',
        target: 'field',
        fieldKey: 'codeLanguage',
        entryInputId: 'field-codeLanguage',
        reviewInputIdPrefix: 'ai-cand-codeLanguage',
        inputType: 'text',
        autoComplete: 'off',
        mono: true,
        requirement: 'optional',
        entrySection: 'account',
        getLabel: (t) => t.fieldCodeLanguage,
        getPlaceholder: (t) => t.fieldCodeLanguagePlaceholder,
      },
      {
        id: 'secretValue',
        target: 'field',
        fieldKey: 'secretValue',
        entryInputId: 'field-secretValue',
        reviewInputIdPrefix: 'ai-cand-secret',
        inputType: 'password',
        autoComplete: 'new-password',
        isSecret: true,
        mono: true,
        supportsConflict: true,
        conflictKey: 'secretValue',
        requirement: 'either',
        eitherGroup: 'codePayload',
        validationKey: 'secretValue',
        entrySection: 'secret',
        getLabel: (t) => t.fieldSecretValue,
        getPlaceholder: (t) => t.fieldSecretValuePlaceholder,
      },
      {
        id: 'content',
        target: 'content',
        entryInputId: 'entry-content-input',
        reviewInputIdPrefix: 'ai-cand-notes',
        inputType: 'textarea',
        autoComplete: 'off',
        mono: true,
        reviewFullWidth: true,
        requirement: 'either',
        eitherGroup: 'codePayload',
        validationKey: 'content',
        entrySection: 'secret',
        getLabel: (t) => t.codeContentLabel,
        getPlaceholder: (t) => t.codeContentPlaceholder,
      },
    ],
  },

  diary: {
    categoryId: 'diary',
    accountSectionTitle: (t) => t.formSectionDiary,
    secretFieldKey: null,
    allowedVaultFieldKeys: ['entryDate', 'mood'],
    conflictFieldKeys: [],
    fields: [
      {
        id: 'title',
        target: 'title',
        entryInputId: 'entry-title-input',
        reviewInputIdPrefix: 'ai-cand-title',
        inputType: 'text',
        autoComplete: 'off',
        requirement: 'required',
        validationKey: 'title',
        entrySection: 'account',
        autoFocusInEntry: true,
        getLabel: (t) => t.noteTitleLabel,
        getPlaceholder: (t) => t.noteTitlePlaceholder,
      },
      {
        id: 'entryDate',
        target: 'field',
        fieldKey: 'entryDate',
        entryInputId: 'field-entryDate',
        reviewInputIdPrefix: 'ai-cand-entryDate',
        inputType: 'date',
        autoComplete: 'off',
        mono: true,
        requirement: 'optional',
        entrySection: 'account',
        entryRowGroup: 'diary-row-1',
        getLabel: (t) => t.fieldEntryDate,
        getPlaceholder: () => '',
      },
      {
        id: 'mood',
        target: 'field',
        fieldKey: 'mood',
        entryInputId: 'field-mood',
        reviewInputIdPrefix: 'ai-cand-mood',
        inputType: 'text',
        autoComplete: 'off',
        requirement: 'optional',
        entrySection: 'account',
        entryRowGroup: 'diary-row-1',
        getLabel: (t) => t.fieldMood,
        getPlaceholder: (t) => t.fieldMoodPlaceholder,
      },
      {
        id: 'content',
        target: 'content',
        entryInputId: 'entry-content-input',
        reviewInputIdPrefix: 'ai-cand-notes',
        inputType: 'textarea',
        autoComplete: 'off',
        reviewFullWidth: true,
        requirement: 'required',
        validationKey: 'content',
        entrySection: 'account',
        getLabel: (t) => t.diaryContentLabel,
        getPlaceholder: (t) => t.diaryContentPlaceholder,
      },
    ],
  },

  note: {
    categoryId: 'note',
    accountSectionTitle: (t) => t.formSectionNote,
    secretFieldKey: null,
    allowedVaultFieldKeys: [],
    conflictFieldKeys: [],
    fields: [
      {
        id: 'title',
        target: 'title',
        entryInputId: 'entry-title-input',
        reviewInputIdPrefix: 'ai-cand-title',
        inputType: 'text',
        autoComplete: 'off',
        requirement: 'required',
        validationKey: 'title',
        entrySection: 'account',
        autoFocusInEntry: true,
        getLabel: (t) => t.noteTitleLabel,
        getPlaceholder: (t) => t.noteTitlePlaceholder,
      },
      {
        id: 'content',
        target: 'content',
        entryInputId: 'entry-content-input',
        reviewInputIdPrefix: 'ai-cand-notes',
        inputType: 'textarea',
        autoComplete: 'off',
        reviewFullWidth: true,
        requirement: 'required',
        validationKey: 'content',
        entrySection: 'account',
        getLabel: (t) => t.noteContentLabel,
        getPlaceholder: (t) => t.noteContentPlaceholder,
      },
    ],
  },
};

export function getCategoryFieldConfig(categoryId: VaultCategoryId | string): CategoryFieldConfig {
  if (categoryId in CATEGORY_FIELD_CONFIG) {
    return CATEGORY_FIELD_CONFIG[categoryId as VaultCategoryId];
  }
  return CATEGORY_FIELD_CONFIG.note;
}

export function getVisibleFieldIds(categoryId: VaultCategoryId | string): readonly CategoryFieldId[] {
  return getCategoryFieldConfig(categoryId).fields.map((f) => f.id);
}

export function getAllowedVaultFieldKeys(
  categoryId: VaultCategoryId | string
): readonly (keyof VaultEntryFields)[] {
  return getCategoryFieldConfig(categoryId).allowedVaultFieldKeys;
}

export function getConflictFieldKeysForCategory(
  categoryId: VaultCategoryId | string
): readonly AiConflictField[] {
  return getCategoryFieldConfig(categoryId).conflictFieldKeys;
}

export function getSecretFieldKeyForCategory(
  categoryId: VaultCategoryId | string
): 'password' | 'pinOrPassword' | 'secretValue' | null {
  return getCategoryFieldConfig(categoryId).secretFieldKey;
}

/**
 * Builds the sanitized `VaultEntryFields` save payload strictly from the active category's
 * configured fields (never emitting empty or inapplicable fields for newly created entries
 * or when category changed).
 *
 * Backward compatibility: when editing an existing entry WITHOUT changing its category,
 * any previously stored non-empty hidden fields (e.g. legacy `website` or `recoveryInfo`)
 * are preserved untouched instead of silently deleted.
 */
export function buildCleanFieldsForCategory(
  categoryId: VaultCategoryId,
  draftFields: VaultEntryFields,
  options?: {
    existingEntry?: VaultEntry | null;
    preserveHiddenIfSameCategory?: boolean;
  }
): VaultEntryFields {
  const allowedKeys = getAllowedVaultFieldKeys(categoryId);
  const allowedSet = new Set<keyof VaultEntryFields>(allowedKeys);
  const cleaned: VaultEntryFields = {};

  const existing = options?.existingEntry;
  const shouldPreserveHidden = Boolean(
    options?.preserveHiddenIfSameCategory &&
      existing &&
      existing.categoryId === categoryId
  );

  if (shouldPreserveHidden && existing?.fields) {
    for (const [k, v] of Object.entries(existing.fields) as Array<
      [keyof VaultEntryFields, string | undefined]
    >) {
      if (!allowedSet.has(k) && typeof v === 'string' && v.trim().length > 0) {
        cleaned[k] = v;
      }
    }
  }

  for (const key of allowedKeys) {
    const rawVal = draftFields[key];
    if (typeof rawVal === 'string' && rawVal.trim().length > 0) {
      cleaned[key] = SECRET_VAULT_KEYS.has(key) ? rawVal : rawVal.trim();
    }
  }

  return cleaned;
}

/**
 * Derives the stored `title` consistently across EntryModal and Add Old Document save paths.
 */
export function deriveTitleForCategory(
  categoryId: VaultCategoryId,
  title: string,
  fields: VaultEntryFields,
  fallbackTitle = ''
): string {
  const cleanTitle = title.trim();
  if (categoryId === 'bank') {
    return fields.bankName?.trim() || cleanTitle || fallbackTitle;
  }
  if (categoryId === 'email') {
    return cleanTitle || fields.email?.trim() || fallbackTitle;
  }
  if (categoryId === 'social') {
    if (cleanTitle) return cleanTitle;
    const platformPart = fields.platform?.trim() ?? '';
    const contactPart = fields.registrationContact?.trim() ?? '';
    if (platformPart && contactPart) {
      return `${platformPart} — ${contactPart}`;
    }
    return platformPart || contactPart || fallbackTitle;
  }
  return cleanTitle || fallbackTitle;
}

/**
 * Transfers compatible values, conflicts, and field confidence cleanly when switching
 * between categories in either EntryModal or Add Old Document review.
 */
export function adaptDraftForCategorySwitch(
  prevCategory: VaultCategoryId,
  nextCategory: VaultCategoryId,
  draft: {
    title: string;
    content: string;
    fields: VaultEntryFields;
    fieldConflicts?: AiFieldConflict[];
    fieldConfidence?: Partial<Record<string, AiFieldConfidence>>;
  },
  options?: {
    defaultDiaryDate?: string;
    pruneToAllowedFields?: boolean;
  }
): {
  title: string;
  content: string;
  fields: VaultEntryFields;
  fieldConflicts: AiFieldConflict[];
  fieldConfidence: Partial<Record<string, AiFieldConfidence>>;
} {
  const nextFields: VaultEntryFields = { ...(draft.fields ?? {}) };
  let nextTitle = draft.title;
  const nextContent = draft.content;
  const nextConfidence: Partial<Record<string, AiFieldConfidence>> = {
    ...(draft.fieldConfidence ?? {}),
  };
  let nextConflicts: AiFieldConflict[] = (draft.fieldConflicts ?? []).map((c) => ({
    field: c.field,
    values: [...c.values],
  }));

  if (prevCategory !== nextCategory) {
    // 1) Transfer secret across password <-> pinOrPassword <-> secretValue
    const prevSecretKey = getSecretFieldKeyForCategory(prevCategory);
    const nextSecretKey = getSecretFieldKeyForCategory(nextCategory);
    if (prevSecretKey && nextSecretKey && prevSecretKey !== nextSecretKey) {
      const prevSecretVal = nextFields[prevSecretKey];
      if (prevSecretVal && !nextFields[nextSecretKey]) {
        nextFields[nextSecretKey] = prevSecretVal;
      }
      if (nextConfidence[prevSecretKey] && !nextConfidence[nextSecretKey]) {
        nextConfidence[nextSecretKey] = nextConfidence[prevSecretKey];
      }
      nextConflicts = nextConflicts.map((c) =>
        c.field === prevSecretKey ? { ...c, field: nextSecretKey } : c
      );
    }

    // 2) Transfer email <-> social registrationContact
    if (prevCategory === 'email' && nextCategory === 'social') {
      if (nextFields.email && !nextFields.registrationContact) {
        nextFields.registrationContact = nextFields.email;
      }
      if (nextConfidence.email && !nextConfidence.registrationContact) {
        nextConfidence.registrationContact = nextConfidence.email;
      }
      nextConflicts = nextConflicts.map((c) =>
        c.field === 'email' ? { ...c, field: 'registrationContact' } : c
      );
    } else if (prevCategory === 'social' && nextCategory === 'email') {
      if (nextFields.registrationContact && !nextFields.email) {
        nextFields.email = nextFields.registrationContact;
      }
      if (nextConfidence.registrationContact && !nextConfidence.email) {
        nextConfidence.email = nextConfidence.registrationContact;
      }
      nextConflicts = nextConflicts.map((c) =>
        c.field === 'registrationContact' ? { ...c, field: 'email' } : c
      );
    }

    // 3) Transfer title <-> bankName when entering/leaving Bank
    if (nextCategory === 'bank' && !nextFields.bankName && nextTitle.trim()) {
      nextFields.bankName = nextTitle.trim();
    } else if (prevCategory === 'bank' && !nextTitle.trim() && nextFields.bankName?.trim()) {
      nextTitle = nextFields.bankName.trim();
    }

    // 4) Default diary date when switching to diary
    if (nextCategory === 'diary' && options?.defaultDiaryDate && !nextFields.entryDate) {
      nextFields.entryDate = options.defaultDiaryDate;
    }
  }

  const finalFields = options?.pruneToAllowedFields
    ? buildCleanFieldsForCategory(nextCategory, nextFields)
    : nextFields;

  return {
    title: nextTitle,
    content: nextContent,
    fields: finalFields,
    fieldConflicts: nextConflicts,
    fieldConfidence: nextConfidence,
  };
}
