import { formatAppVersionLabel } from '../data/appInfo';
import type { CsvTargetField } from '../security/csvImport';
import type { EntryValidationErrorCode } from '../security/entryValidation';
import type {
  AppLanguage,
  CustomCategoryColorId,
  CustomCategoryIconId,
  VaultCategoryId,
} from '../types/vault';

export interface CategoryCopy {
  name: string;
  description: string;
}

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBanglaDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BANGLA_DIGITS[Number(d)] ?? d);
}

export function formatNumberForLanguage(value: number | string, language: AppLanguage): string {
  return language === 'bn' ? toBanglaDigits(value) : String(value);
}

export interface Translations {
  appName: string;
  offlineLocalLabel: string;
  skipToMainContent: string;
  introSkipAriaLabel: string;
  offlineShort: string;
  lockNow: string;
  unlockVault: string;
  unlocking: string;
  creatingVault: string;
  languageSwitchLabel: string;
  languageMenuTriggerAria: string;
  languageMenuLabel: string;
  trashBackToSettings: string;
  settingsTrashSubtitle: string;
  installApp: string;
  installOnIOS: string;
  iosInstallTitle: string;
  iosInstallStep1: string;
  iosInstallStep2: string;
  iosInstallStep3: string;
  close: string;
  cancel: string;
  save: string;
  delete: string;
  edit: string;
  done: string;
  back: string;
  copy: string;
  copied: string;
  copiedToast: string;
  copiedWithTimerToast: (seconds: number) => string;
  clipboardClearedToast: string;
  clipboardAutoClearFailedToast: string;
  copyFailedToast: string;
  revealValue: string;
  hideValue: string;
  showPassword: string;
  hidePassword: string;

  // Setup Screen
  setupOfflineBadge: string;
  setupTitle: string;
  setupSubtitle: string;
  setupShortSubtitle: string;
  setupNoCloudWarning: string;
  setupSecurityDetailsToggle: string;
  setupDetailsEncryptionTitle: string;
  setupDetailsRecoveryTitle: string;
  setupDetailsCryptoTitle: string;
  setupDetailsKdfLine: string;
  setupDetailsCipherLine: string;
  masterPasswordLabel: string;
  masterPasswordPlaceholder: string;
  confirmPasswordLabel: string;
  confirmPasswordPlaceholder: string;
  createVaultCta: string;
  strengthLabel: string;
  strengthLevels: {
    empty: string;
    weak: string;
    fair: string;
    good: string;
    strong: string;
  };
  strengthTipsTitle: string;
  tipMinLength: string;
  tipMixedCase: string;
  tipNumberOrSymbol: string;
  tipPassphrase: string;
  tipShortMinLength: string;
  tipShortMixedCase: string;
  tipShortNumberOrSymbol: string;
  tipShortPassphrase: string;
  errorPasswordTooShort: string;
  errorPasswordMismatch: string;
  errorCryptoUnavailable: string;
  setupStorageHeading: string;
  setupStorageNote: string;

  // Lock Screen & Recovery Reset
  lockTitle: string;
  lockSubtitle: string;
  enterMasterPasswordPlaceholder: string;
  wrongPasswordError: string;
  cooldownActiveTitle: string;
  cooldownWaitMessage: (seconds: number) => string;
  failedAttemptsNote: (count: number) => string;
  lockStorageNote: string;
  lockReasonInactivity: string;
  lockReasonHidden: string;
  lockReasonManual: string;
  useRecoveryKeyLink: string;
  backToPasswordUnlock: string;
  recoveryUnlockTitle: string;
  recoveryUnlockSubtitle: string;
  recoveryKeyInputLabel: string;
  recoveryKeyInputPlaceholder: string;
  newMasterPasswordLabel: string;
  confirmNewMasterPasswordLabel: string;
  recoveryUnlockCta: string;
  recoveringVault: string;
  recoveryInvalidFormatError: string;
  recoveryUnlockFailedError: string;
  recoveryNotConfiguredNote: string;
  recoveryResetSuccessToast: string;
  biometricUnlockCta: string;
  biometricUnlocking: string;
  biometricSessionExpiredNote: string;
  biometricFailedError: string;
  biometricCancelledError: string;
  biometricCredentialMismatchError: string;
  biometricOriginMismatchError: string;
  biometricChallengeMismatchError: string;
  biometricUserVerificationError: string;
  biometricAssertionInvalidError: string;

  // Navigation
  navPrimaryAria: string;
  navMobileAria: string;
  navNotes: string;
  navCategories: string;
  navTotp: string;
  navBackup: string;
  navSync: string;
  navTrash: string;
  navSettings: string;
  plannedLabel: string;
  step1ActiveLabel: string;

  // Categories
  categories: Record<VaultCategoryId, CategoryCopy>;
  allCategoriesLabel: string;
  categoriesViewTitle: string;
  categoriesViewSubtitle: string;
  addInCategory: string;
  browseCategory: string;
  entriesCount: (count: number) => string;

  // Vault Workspace
  workspaceTitle: string;
  notesCount: (count: number) => string;
  newNote: string;
  searchPlaceholder: string;
  searchPlaceholderShort: string;
  clearSearch: string;
  filterAll: string;
  filterFavorites: string;
  filterHealth: string;
  sortLabel: string;
  sortUpdatedDesc: string;
  sortUpdatedAsc: string;
  sortCreatedDesc: string;
  sortTitleAsc: string;
  cardDensityGroupLabel: string;
  cardDensityComfortable: string;
  cardDensityCompact: string;
  cardQuickCopyUserShort: string;
  cardQuickCopyPasswordShort: string;
  cardQuickCopyUserAria: (title: string) => string;
  cardQuickCopyPasswordAria: (title: string) => string;
  emptyVaultTitle: string;
  emptyVaultBody: string;
  emptyVaultBodyShort: string;
  emptyVaultCta: string;
  noSearchResultsTitle: string;
  noSearchResultsBody: string;
  resetFilters: string;
  untitledNote: string;
  emptyNotePreview: string;
  updatedPrefix: string;
  createdPrefix: string;
  favoriteAdd: string;
  favoriteRemove: string;
  favoriteLabel: string;
  encryptedSavedHint: string;

  // Entry Modal & Structured Fields
  newNoteTitle: string;
  editNoteTitle: string;
  viewNoteTitle: string;
  pickCategoryTitle: string;
  pickCategorySubtitle: string;
  categoryFieldLabel: string;
  noteTitleLabel: string;
  noteTitlePlaceholder: string;
  noteContentLabel: string;
  noteContentPlaceholder: string;
  diaryContentLabel: string;
  diaryContentPlaceholder: string;
  codeContentLabel: string;
  codeContentPlaceholder: string;
  extraNotesLabel: string;
  extraNotesPlaceholder: string;

  fieldPlatform: string;
  fieldPlatformCustomPlaceholder: string;
  fieldPlatformOther: string;
  platformChoosePlaceholder: string;
  platformPickerTitle: string;
  platformPickerSearchPlaceholder: string;
  platformPickerNoMatches: string;
  platformPickerCustomSubtitle: string;
  categoryPickerSheetTitle: string;
  fieldName: string;
  fieldEmailNamePlaceholder: string;
  fieldSocialNamePlaceholder: string;
  fieldPhoneOrEmail: string;
  fieldPhoneOrEmailPlaceholder: string;
  fieldRegistrationContact: string;
  fieldRegistrationContactPlaceholder: string;
  fieldSocialHandle: string;
  fieldSocialHandlePlaceholder: string;
  fieldUsername: string;
  fieldUsernamePlaceholder: string;
  fieldEmail: string;
  fieldEmailPlaceholder: string;
  fieldPassword: string;
  fieldPasswordPlaceholder: string;
  fieldWebsite: string;
  fieldWebsitePlaceholder: string;
  fieldProvider: string;
  fieldProviderPlaceholder: string;
  fieldRecoveryInfo: string;
  fieldRecoveryInfoPlaceholder: string;
  fieldPhoneNumber: string;
  fieldPhoneNumberPlaceholder: string;
  fieldBankName: string;
  fieldBankNamePlaceholder: string;
  fieldAccountHolder: string;
  fieldAccountHolderPlaceholder: string;
  fieldAccountNumber: string;
  fieldAccountNumberPlaceholder: string;
  fieldCardNumber: string;
  fieldCardNumberPlaceholder: string;
  fieldRoutingNumber: string;
  fieldRoutingNumberPlaceholder: string;
  fieldRoutingOrBranch: string;
  fieldRoutingOrBranchPlaceholder: string;
  fieldIban: string;
  fieldIbanPlaceholder: string;
  fieldSwiftBic: string;
  fieldSwiftBicPlaceholder: string;
  fieldPinOrPassword: string;
  fieldPinOrPasswordPlaceholder: string;
  fieldEntryDate: string;
  fieldMood: string;
  fieldMoodPlaceholder: string;
  fieldCodeTitlePlaceholder: string;
  fieldCodeLanguage: string;
  fieldCodeLanguagePlaceholder: string;
  fieldSecretValue: string;
  fieldSecretValuePlaceholder: string;
  copySnippet: string;

  fieldRequiredLabel: string;
  fieldRequiredEitherLabel: string;
  fieldOptionalLabel: string;
  formSectionAccount: string;
  formSectionBank: string;
  formSectionCode: string;
  formSectionDiary: string;
  formSectionNote: string;
  formSectionSecret: string;
  formSectionExtra: string;
  formSectionTags: string;
  validationFillRequiredHint: string;
  entryValidationErrors: Record<EntryValidationErrorCode, string>;

  saveNote: string;
  savingNote: string;
  deleteNote: string;
  confirmDeleteTitle: string;
  confirmDeleteBody: string;
  confirmDeleteAction: string;
  revisionLabel: (rev: number) => string;
  wordsCount: (count: number) => string;
  entryDetailGroupCredentials: string;
  entryDetailGroupRecovery: string;
  entryDetailGroupAccount: string;
  entryDetailGroupCardSecurity: string;
  entryDetailGroupCodeSecret: string;
  entryDetailGroupDiaryMeta: string;
  entryDetailGroupDetails: string;
  entryQuickCopyUsername: string;
  entryQuickCopyEmail: string;
  entryQuickCopyAccount: string;
  entryQuickCopyPassword: string;
  entryQuickCopyPin: string;
  entryQuickCopySecret: string;
  entryQuickOpenWebsite: string;
  entryQuickDuplicate: string;
  entryDuplicateSuffix: string;
  entryDuplicatedToast: string;
  entryPinnedLabel: string;
  entryPasswordAgeLabel: string;
  entryPasswordChangedLabel: string;
  entryPasswordAgeEstimatedTag: string;
  entryLastChangedLabel: string;
  entryPasswordOldHint: string;
  entryShowMore: string;
  entryShowLess: string;
  entryCopyContent: string;
  entryQuickActionsAria: string;

  // Password Generator & Health Check
  generatorOpen: string;
  generatorClose: string;
  generatorTitle: string;
  generatorModeLabel: string;
  generatorModePassword: string;
  generatorModePassphrase: string;
  generatorLength: string;
  generatorUppercase: string;
  generatorLowercase: string;
  generatorNumbers: string;
  generatorSymbols: string;
  generatorExcludeAmbiguous: string;
  generatorEntropyBits: (bits: number) => string;
  generatorWordCount: string;
  generatorSeparator: string;
  generatorSepHyphen: string;
  generatorSepDot: string;
  generatorSepUnderscore: string;
  generatorSepSpace: string;
  generatorCapitalizeWords: string;
  generatorIncludeNumber: string;
  generatorRegenerate: string;
  generatorUsePassword: string;
  generatorUsePassphrase: string;
  generatorShowPreview: string;
  generatorHidePreview: string;
  generatorMaskedNotice: string;
  healthTitle: string;
  healthSubtitle: string;
  healthProtectedLabel: string;
  healthStrongLabel: string;
  healthWeakLabel: string;
  healthReusedLabel: string;
  healthAllGood: string;
  healthNoPasswordsYet: string;
  healthReviewIssues: string;
  healthWeakBadge: string;
  healthReusedBadge: string;
  healthStrongBadge: string;
  healthWeakNotice: string;
  healthReusedNotice: (count: number) => string;
  healthReusedLiveWarning: (otherCount: number) => string;
  healthStrengthenCta: string;
  healthScoreLabel: string;
  healthScoreOutOf: string;
  healthScoreGrades: {
    empty: string;
    excellent: string;
    good: string;
    fair: string;
    needsAttention: string;
  };
  healthOfflineOnlyBadge: string;
  healthSecretsHiddenNote: string;
  healthOldLabel: string;
  healthMissing2faLabel: string;
  healthMissingInfoLabel: string;
  healthDuplicateLabel: string;
  healthFindingsCount: (count: number) => string;
  healthFilterAll: string;
  healthFilterWeak: string;
  healthFilterReused: string;
  healthFilterOld: string;
  healthFilterMissing2fa: string;
  healthFilterMissingInfo: string;
  healthFilterDuplicate: string;
  healthSeverityHigh: string;
  healthSeverityMedium: string;
  healthSeverityLow: string;
  healthReusedGroupTitle: (groupNumber: number, count: number) => string;
  healthDuplicateGroupTitle: (groupNumber: number, count: number) => string;
  healthFindingWeakTitle: string;
  healthFindingShortTitle: string;
  healthFindingWeakDesc: string;
  healthFindingWeakFix: string;
  healthFindingReusedTitle: (count: number) => string;
  healthFindingReusedDesc: (groupNumber: number, count: number) => string;
  healthFindingReusedFix: string;
  healthFindingOldTitle: (days: number) => string;
  healthFindingOldDesc: (days: number) => string;
  healthFindingOldTrackedDesc: (days: number, changedDate: string) => string;
  healthFindingOldEstimatedTitle: (days: number) => string;
  healthFindingOldEstimatedDesc: (days: number) => string;
  healthFindingOldFix: string;
  healthFindingMissing2faTitle: string;
  healthFindingMissing2faDesc: string;
  healthFindingMissing2faFix: string;
  healthFindingMissingInfoTitle: string;
  healthFindingMissingInfoDesc: (missingText: string) => string;
  healthFindingMissingInfoFix: string;
  healthMissingFieldUsername: string;
  healthMissingFieldWebsite: string;
  healthFindingDuplicateTitle: (count: number) => string;
  healthFindingDuplicateDesc: (groupNumber: number, count: number) => string;
  healthFindingDuplicateFix: string;
  healthActionGeneratePassword: string;
  healthActionUpdatePassword: string;
  healthActionAdd2fa: string;
  healthActionEditEntry: string;
  healthActionOpenDetail: string;
  healthOpenInVaultCta: string;
  healthAllClearTitle: string;
  healthAllClearBody: string;
  healthCategoryClearMessage: string;
  healthSuggestedFixLabel: string;

  // Step 3: Backup, Recovery Key & 30-Day Reminder
  backupViewTitle: string;
  backupViewSubtitle: string;
  reminderBannerNeverTitle: string;
  reminderBannerNeverBody: string;
  reminderBannerOverdueTitle: (days: number) => string;
  reminderBannerOverdueBody: string;
  reminderExportNow: string;
  reminderLater: string;
  reminderSnoozedToast: string;
  backupStatusTitle: string;
  lastBackupLabel: string;
  lastBackupNever: string;
  lastBackupNeverShort: string;
  lastBackupDaysAgo: (days: number) => string;
  lastBackupJustNow: string;
  lastBackupHoursAgo: (hours: number) => string;
  lastBackupYesterday: string;
  lastBackupOverdueTag: string;
  lastBackupFreshTag: string;
  lastBackupTimestampLine: (formattedDate: string, relativeAge: string) => string;
  recoveryStatusLabel: string;
  recoveryStatusVerified: string;
  recoveryStatusNotSet: string;

  // Phase-1 Batch 7: First-Run Onboarding & Security Checklist
  onboardingBadge: string;
  onboardingTitle: string;
  onboardingStepCounter: (current: number, total: number) => string;
  onboardingStepShort: (current: number, total: number) => string;
  onboardingSkipCta: string;
  onboardingPrevCta: string;
  onboardingNextCta: string;
  onboardingFinishCta: string;
  onboardingResumeCta: string;
  onboardingNeverBlocksNote: string;
  onboardingSteps: {
    offline: { title: string; body: string };
    masterPassword: { title: string; body: string };
    recoveryAndBackup: { title: string; body: string; cta: string };
    browserData: { title: string; body: string; cta: string };
  };
  checklistTitle: string;
  securityCenterTitle: string;
  securityCenterSubtitle: string;
  securityCenterQuickStartTitle: string;
  securityCenterQuickStartDone: string;
  securityCenterQuickStartSkipped: string;
  securityCenterHideQuickStartCta: string;
  homeSecurityReminderText: string;
  homeSecurityReminderCta: string;
  homeSecurityReminderDismissAria: string;
  checklistHomeSubtitle: string;
  checklistSettingsSubtitle: string;
  checklistProgressLabel: (completed: number, total: number) => string;
  checklistAllCoreDone: string;
  checklistSnoozeCta: string;
  checklistSnoozedToast: string;
  checklistAlwaysInSettingsHint: string;
  checklistShowAllCta: (count: number) => string;
  checklistShowPendingCta: string;
  checklistOptionalTag: string;
  checklistDoneTag: string;
  checklistItems: {
    recoveryKey: { title: string; doneDesc: string; pendingDesc: string; cta: string };
    encryptedBackup: { title: string; neverDesc: string; overdueDesc: (age: string) => string; freshDesc: (dateText: string, age: string) => string; cta: string };
    persistentStorage: { title: string; doneDesc: string; pendingDesc: string; unsupportedDesc: string; cta: string };
    biometricUnlock: { title: string; doneDesc: string; pendingDesc: string; cta: string };
    autoLock: { title: string; doneDesc: (minutes: number) => string; pendingDesc: string; cta: string };
    lockOnHide: { title: string; enabledDesc: string; reviewedOffDesc: string; pendingDesc: string; cta: string };
    passwordHealth: { title: string; doneDesc: string; attentionDesc: (criticalCount: number) => string; emptyDesc: string; cta: string };
    firstEntryAnd2fa: { title: string; doneDesc: string; needBothDesc: string; need2faDesc: string; needEntryDesc: string; ctaEntry: string; cta2fa: string };
  };

  // Recovery Key Flow
  recoverySectionTitle: string;
  recoverySectionSubtitle: string;
  recoveryGenerateCta: string;
  recoveryRegenerateCta: string;
  recoveryReverifyCta: string;
  recoveryWarningTitle: string;
  recoveryWarningBody: string;
  recoveryPrintCta: string;
  recoveryCopyKeyCta: string;
  recoveryStepSaveHint: string;
  recoveryVerifyHeading: string;
  recoveryVerifyHint: (g1: number, g2: number) => string;
  recoveryGroupLabel: (groupNumber: number) => string;
  recoveryVerifySubmitCta: string;
  recoverySavingKey: string;
  recoveryVerifyMismatchError: string;
  recoveryConfiguredNotice: string;
  recoveryVerifiedAtPrefix: string;
  recoverySavedToast: string;
  recoveryReverifyTitle: string;
  recoveryReverifySubtitle: string;
  recoveryReverifyButton: string;
  recoveryReverifyChecking: string;
  recoveryReverifySuccess: string;
  recoveryReverifyFailure: string;
  recoveryReplaceConfirmTitle: string;
  recoveryReplaceConfirmBody: string;
  recoveryReplaceKeyword: string;

  // Encrypted Backup Export
  exportSectionTitle: string;
  exportSectionSubtitle: string;
  exportPassphraseLabel: string;
  exportPassphrasePlaceholder: string;
  exportConfirmLabel: string;
  exportConfirmPlaceholder: string;
  exportCta: string;
  exportingCta: string;
  exportPassphraseShortError: string;
  exportPassphraseMismatchError: string;
  exportSuccessToast: string;

  // Encrypted Backup Restore
  restoreSectionTitle: string;
  restoreSectionSubtitle: string;
  restorePickFileCta: string;
  restoreSelectedFileLabel: string;
  restoreFileMeta: (schemaVersion: number, dateStr: string) => string;
  restorePassphraseLabel: string;
  restorePassphrasePlaceholder: string;
  restoreDecryptPreviewCta: string;
  restoreDecryptingCta: string;
  restoreErrorFileTooLarge: string;
  restoreErrorInvalidJson: string;
  restoreErrorInvalidFormat: string;
  restoreErrorUnsupportedSchema: (version?: number) => string;
  restoreErrorInvalidKdf: string;
  restoreErrorInvalidCipher: string;
  restoreErrorInvalidIvOrSalt: string;
  restoreErrorCorrupted: string;
  restoreErrorWrongPassphrase: string;
  restorePreviewTitle: string;
  restorePreviewSummary: (total: number, favorites: number) => string;
  restoreModeLabel: string;
  restoreModeMergeTitle: string;
  restoreModeMergeDesc: string;
  restoreModeOverwriteTitle: string;
  restoreModeOverwriteDesc: string;
  restoreConfirmMergeCta: string;
  restoreConfirmOverwriteCta: string;
  restoreOverwriteConfirmPrompt: string;
  restoreOverwriteKeyword: string;
  restoreApplyingCta: string;
  restoreSuccessMergeToast: (added: number, updated: number) => string;
  restoreSuccessOverwriteToast: (total: number) => string;
  restoreClearSelection: string;

  // Step 4: In-App TOTP Authenticator (2FA)
  totpViewTitle: string;
  totpViewSubtitle: string;
  totpAccountsCount: (count: number) => string;
  totpAddCta: string;
  totpSearchPlaceholder: string;
  totpEmptyTitle: string;
  totpEmptyBody: string;
  totpAddTitle: string;
  totpEditTitle: string;
  totpIssuerLabel: string;
  totpIssuerPlaceholder: string;
  totpAccountLabel: string;
  totpAccountPlaceholder: string;
  totpSecretLabel: string;
  totpSecretPlaceholder: string;
  totpSecretHint: string;
  totpAlgorithmLabel: string;
  totpDigitsLabel: string;
  totpPeriodLabel: string;
  totpSaveCta: string;
  totpIssuerRequiredError: string;
  totpSecretRequiredError: string;
  totpSecretInvalidCharsError: string;
  totpSecretTooShortError: string;
  totpConfirmDeleteTitle: string;
  totpCopiedToast: string;
  totpScanQrCta: string;
  totpUploadQrCta: string;
  totpScanQrModalTitle: string;
  totpScanQrModalHint: string;
  totpScanQrManualFallbackCta: string;
  totpQrPrefilledNotice: string;
  totpQrErrorNotFound: string;
  totpQrErrorTooLarge: string;
  totpQrErrorInvalidUri: string;
  totpQrErrorUnsupportedType: (type: string) => string;
  totpQrErrorUnsupportedAlgorithm: (algo: string) => string;
  totpQrErrorUnsupportedDigits: (digits: string) => string;
  totpQrErrorUnsupportedPeriod: (period: string) => string;
  totpDuplicateWarningTitle: string;
  totpDuplicateWarningSecret: (name: string) => string;
  totpDuplicateWarningIdentity: (name: string) => string;
  totpDuplicateWarningBoth: (name: string) => string;
  totpDuplicateSaveAnywayCta: string;
  totpLinkedEntryLabel: string;
  totpLinkedEntryNone: string;
  totpLinkedEntryHint: string;
  totpLinkedEntryBadge: string;
  totpLinkedEntryInTrash: string;
  totpLinkedEntryRemoved: string;
  totpUnlinkCta: string;
  totpOpenLinkedEntryAria: (title: string) => string;
  entryLinkedTotpTitle: string;
  entryLinkedTotpCountBadge: (count: number) => string;
  entryLinkedTotpMoreBadge: (extraCount: number) => string;
  entryLinkedTotpOpenAllAria: (totalCount: number) => string;
  entryLinkedTotpInvalidSecret: string;
  entryLinkedTotpManageCta: string;
  entryLinkedTotpCopyAria: (name: string) => string;
  entryLinkedTotpManageAria: (name: string) => string;
  entryLinkedTotpUnlinkAria: (name: string) => string;
  entryLinkExistingTotpCta: string;
  entryAddNewTotpCta: string;
  entrySelectTotpPlaceholder: string;
  entryNoLinkedTotpHint: string;
  entryLinkedTotpInUseNote: (entryTitle: string) => string;
  totpLinkedToast: string;
  totpUnlinkedToast: string;
  totpPeriodCustomOption: (seconds: number) => string;
  totpShortBadge: string;
  totpSecondsShort: (seconds: number) => string;
  totpSecondsLeftAria: (seconds: number) => string;
  totpAccountMeta: (algorithm: string, digits: number, period: number) => string;

  // Step 4: Local Wi-Fi / Hotspot Sync & Conflict Log
  syncViewTitle: string;
  syncViewSubtitle: string;
  syncDeviceNameLabel: string;
  syncZeroCloudNote: string;
  syncPendingConflictsTitle: (count: number) => string;
  syncPendingConflictsSubtitle: string;
  syncLocalVersion: string;
  syncIncomingVersion: string;
  syncKeepLocal: string;
  syncAcceptIncoming: string;
  syncKeepBoth: string;
  syncModeLanTab: string;
  syncModePackageTab: string;
  syncPasskeyLabel: string;
  syncLanDescription: string;
  syncHostTitle: string;
  syncHostDesc: string;
  syncStartHostCta: string;
  syncJoinTitle: string;
  syncJoinDesc: string;
  syncPasteOfferPlaceholder: string;
  syncGenerateAnswerCta: string;
  syncGatheringLan: string;
  syncOfferReadyLabel: string;
  syncCopyOfferCta: string;
  syncPasteAnswerLabel: string;
  syncPasteAnswerPlaceholder: string;
  syncConnectPeerCta: string;
  syncAnswerReadyLabel: string;
  syncCopyAnswerCta: string;
  syncWaitingHostComplete: string;
  syncConnectedPeer: (peerName: string) => string;
  syncConnectedHint: string;
  syncNowCta: string;
  syncingNowLabel: string;
  syncDisconnectCta: string;
  syncLanConnectionError: string;
  syncWebRtcUnavailable: string;
  syncInvalidTokenError: string;
  syncPasskeyTooShortError: string;
  syncInvalidPackageError: string;
  syncErrorFileTooLarge: string;
  syncErrorInvalidKdf: string;
  syncErrorInvalidCipher: string;
  syncErrorInvalidIvOrSalt: string;
  syncWrongPasskeyError: string;
  syncPkgExportTitle: string;
  syncPkgExportDesc: string;
  syncPkgExportCta: string;
  syncPkgImportTitle: string;
  syncPkgImportDesc: string;
  syncPkgPickCta: string;
  syncPkgEnterPasskeyPlaceholder: string;
  syncHistoryTitle: string;
  syncHistoryEmpty: string;
  syncStatusSuccess: string;
  syncStatusConflict: string;
  syncStatusCancelled: string;
  syncHistorySummary: (added: number, updated: number, totp: number, conflicts: number) => string;
  syncResolvedConflictsTitle: string;
  syncCopySuffix: string;
  syncCompletedToast: (added: number, updated: number, totp: number) => string;
  syncConflictDetectedToast: (count: number) => string;
  syncConflictResolvedToast: string;
  syncDeviceNameSavedToast: string;
  syncShowQrTitle: string;
  syncShowQrHint: string;
  syncAnswerQrTitle: string;
  syncAnswerQrHint: string;
  syncScanHostQrCta: string;
  syncScanAnswerQrCta: string;
  syncQrModalTitleHost: string;
  syncQrModalTitleAnswer: string;
  syncQrModalHint: string;
  syncQrStartingCamera: string;
  syncQrCameraDeniedTitle: string;
  syncQrCameraDeniedBody: string;
  syncQrCameraUnavailableTitle: string;
  syncQrCameraUnavailableBody: string;
  syncQrFallbackManualCta: string;
  syncQrFallbackFileCta: string;
  syncQrScanFromImageCta: string;
  syncQrImageNotFoundError: string;
  syncQrImageTooLargeError: string;
  syncQrInvalidCode: string;
  syncQrWrongTypeOfferError: string;
  syncQrWrongTypeAnswerError: string;
  syncQrOfferFilledNotice: string;
  syncQrOfferOnlyFilledNotice: string;
  syncQrAnswerFilledNotice: string;
  syncQrScannedToast: string;
  syncHostConfirmTitle: string;
  syncHostConfirmBody: string;
  syncHostConfirmCta: string;
  syncPasskeyShowCta: string;
  syncPasskeyHideCta: string;
  syncPasskeyMaskedHint: string;
  syncPasskeyAutoHideCountdown: (seconds: number) => string;
  syncJoinPasskeyPlaceholder: string;
  syncPkgPreparePasskeyCta: string;

  // Step 5: 30-Day Trash Retention
  trashViewTitle: string;
  trashViewSubtitle: string;
  trashItemsCount: (count: number) => string;
  trashRetentionShort: string;
  trashEmptyCta: string;
  trashEmptyConfirmTitle: string;
  trashEmptyConfirmBody: string;
  trashEmptyConfirmAction: string;
  trashEmptyTitle: string;
  trashEmptyBody: string;
  trashDaysRemaining: (days: number) => string;
  trashDeletedPrefix: string;
  trashRestoreCta: string;
  trashPermanentDeleteCta: string;
  trashPermanentDeleteConfirm: string;
  trashMovedToast: string;
  trashRestoredToast: string;
  trashPermanentDeletedToast: string;
  trashEmptiedToast: string;
  trashAutoPurgedToast: (count: number) => string;

  // Step 5: Client-Side CSV Import Wizard
  csvTitle: string;
  csvSubtitle: string;
  csvPrivacyNote: string;
  csvPickHeading: string;
  csvPickHint: string;
  csvPickCta: string;
  csvErrorEmpty: string;
  csvErrorNoRows: string;
  csvErrorMalformed: string;
  csvErrorTooLarge: string;
  csvErrorNoMappedColumns: string;
  csvImportFailedError: string;
  csvDetectedSummary: (cols: number, rows: number) => string;
  csvDefaultCategoryLabel: string;
  csvDefaultCategoryHint: string;
  csvColumnMappingTitle: string;
  csvRevealSamplesCta: string;
  csvHideSamplesCta: string;
  csvFieldLabels: Record<CsvTargetField, string>;
  csvContinueReviewCta: string;
  csvStatReady: string;
  csvStatDuplicates: string;
  csvStatWeak: string;
  csvStatBlank: string;
  csvDuplicatesDetectedTitle: (count: number) => string;
  csvDuplicatesDetectedHint: string;
  csvPolicySkipDuplicates: string;
  csvPolicyImportAll: string;
  csvPreviewSampleTitle: (shown: number, total: number) => string;
  csvDuplicateBadge: string;
  csvWillImportBadge: string;
  csvConfirmImportCta: (count: number) => string;
  csvImportingCta: string;
  csvImportedToast: (count: number) => string;

  // Phase-1 Batch 8: Safe Import Warnings, Duplicate Detection & Post-Import Summary
  importSafetyPlaintextTitle: string;
  importSafetyPlaintextBody: string;
  importSafetyTrustedSourceNote: string;
  importSafetyBackupFirstCta: string;
  importSafetySecretsMaskedNote: string;
  importSafetyNoUndoNote: string;
  importDupReasonTitleIdentity: string;
  importDupReasonWebsiteIdentity: string;
  importDupReasonSameSecret: string;
  importDupReasonSameIdUnchanged: string;
  importStatToAdd: string;
  importStatToUpdate: string;
  importStatMissingInfo: string;
  importStatInvalidSkipped: string;
  importStatTotpCount: string;
  importBadgeMissingTitle: string;
  importBadgeMissingUsername: string;
  importBadgeInvalidBlank: string;
  importBadgeInvalidOversized: string;
  importBadgeTotpHint: string;
  importBadgeUpdateNewer: string;
  importBadgeNew: string;
  importBadgeSkipped: string;
  importRowDecisionImport: string;
  importRowDecisionSkip: string;
  importShowAllRowsCta: (total: number) => string;
  importShowFewerRowsCta: string;
  importMetaNewTags: (tags: string) => string;
  importMetaNewCategories: (names: string) => string;
  importMetaTotpHints: (count: number) => string;
  importMetaCategoriesUsed: (count: number) => string;
  importSummaryTitle: string;
  importSummaryAdded: string;
  importSummaryUpdated: string;
  importSummarySkipped: string;
  importSummaryFailed: string;
  importSummaryTotpAdded: string;
  importSummaryDeleteCsvReminder: string;
  importSummaryDismissCta: string;
  restoreMergePolicySkipDuplicates: string;
  restoreMergePolicyImportAll: string;
  restoreMergePreviewListTitle: (shown: number, total: number) => string;
  restoreFailedError: string;

  // Step 5: Expanded Settings & Maintenance
  settingsTitle: string;
  settingsSubtitle: string;
  settingsBackToList: string;
  settingsCategoriesListAria: string;
  settingsCategoryOpenAria: (title: string, status: string) => string;
  settingsCatSecurityTitle: string;
  settingsCatSecurityDesc: string;
  settingsCatAppearanceTitle: string;
  settingsCatAppearanceDesc: string;
  settingsCatVaultDataTitle: string;
  settingsCatVaultDataDesc: string;
  settingsCatBackupSyncTitle: string;
  settingsCatBackupSyncDesc: string;
  settingsCatCloudSyncTitle: string;
  settingsCatCloudSyncDesc: string;
  settingsCloudSyncOffShort: string;
  settingsCloudSyncOnShort: string;
  settingsCloudSyncLockedShort: string;
  settingsCloudSyncConflictShort: string;
  settingsSecurityCloudSyncEntryTitle: string;
  settingsSecurityCloudSyncEntryDescGoogle: string;
  settingsSecurityCloudSyncEntryDescOffline: string;
  settingsCatSupportAboutTitle: string;
  settingsCatSupportAboutDesc: string;
  settingsSoundOnShort: string;
  settingsSoundOffShort: string;
  settingsRecoveryConfiguredShort: string;
  settingsRecoveryNotSetShort: string;
  settingsSyncConflictsShort: (count: number) => string;
  settingsSyncReadyShort: string;
  settingsVaultDataSummary: (entries: number, trash: number) => string;
  settingsSecurityIssuesShort: (issues: number) => string;
  settingsSecurityAllGoodShort: string;
  settingsChecklistProgressShort: (completed: number, total: number) => string;
  settingsBackupCardTitle: string;
  settingsBackupCardDesc: string;
  settingsBackupOpenCta: string;
  settingsSyncCardTitle: string;
  settingsSyncCardDesc: string;
  settingsSyncOpenCta: string;
  settingsSyncDeviceLabel: string;
  settingsSyncHistoryCount: (count: number) => string;
  settingsRecoveryKeyStatusLabel: string;
  settingsSectionSecurity: string;
  settingsSectionHealthStorage: string;
  settingsSectionSchemaInfo: string;
  settingsLanguageLabel: string;
  settingsLanguageHint: string;
  settingsOpeningSoundLabel: string;
  settingsOpeningSoundHint: string;
  themeLabel: string;
  themeHint: string;
  themeLight: string;
  themeDark: string;
  switchToDark: string;
  switchToLight: string;
  settingsAutoLockLabel: string;
  settingsAutoLockHint: string;
  autoLockOptions: {
    1: string;
    5: string;
    10: string;
    15: string;
    30: string;
    0: string;
  };
  settingsCustomAutoLockOption: string;
  settingsCustomAutoLockLabel: string;
  settingsCustomAutoLockError: string;
  settingsLockOnHideLabel: string;
  settingsLockOnHideHint: string;
  settingsCooldownTitle: string;
  settingsCooldownActiveBadge: string;
  settingsCooldownDesc: string;
  settingsCooldownStatus: (failedAttempts: number) => string;
  settingsChangePasswordTitle: string;
  settingsChangePasswordSubtitle: string;
  settingsChangePasswordCta: string;
  settingsCurrentPasswordLabel: string;
  settingsCurrentPasswordRequired: string;
  settingsChangePasswordWrongCurrent: string;
  settingsChangePasswordSubmit: string;
  settingsChangingPasswordCta: string;
  settingsChangePasswordSuccess: string;
  settingsRecoveryPreservedNote: string;
  settingsOpenTrashCta: string;
  settingsBackupCsvTitle: string;
  settingsBackupCsvSubtitle: string;
  settingsStorageUsageLabel: string;
  settingsPwaStatusLabel: string;
  settingsPwaInstalledStatus: string;
  settingsPwaOfflineReadyStatus: string;
  settingsVaultContentsLabel: string;
  settingsVaultContentsSummary: (entries: number, totp: number, trash: number) => string;
  settingsVaultDetailsTitle: string;
  schemaVersionLabel: string;
  encryptionSpecLabel: string;
  encryptionSpecValue: string;
  kdfSpecLabel: string;
  storagePersistenceLabel: string;
  storagePersistedYes: string;
  storagePersistedNo: string;
  storagePersistedUnknown: string;
  storageRequestPersistCta: string;
  storageRequestingPersistCta: string;
  storagePersistGrantedNotice: string;
  storagePersistDeniedNotice: string;
  storagePersistUnsupportedNotice: string;
  multiTabConflictTitle: string;
  multiTabConflictBody: string;
  multiTabReloadCta: string;
  storageQuotaExceededTitle: string;
  storageQuotaExceededGuidance: string;
  storageOpenBackupCta: string;
  storageSaveFailedNotice: string;
  storageCaveatTitle: string;
  storageCaveatBody: string;
  settingsClipboardLabel: string;
  settingsClipboardHint: string;
  clipboardClearOptions: {
    15: string;
    30: string;
    60: string;
    0: string;
  };
  settingsBiometricTitle: string;
  settingsBiometricSubtitle: string;
  settingsBiometricEnableCta: string;
  settingsBiometricDisableCta: string;
  settingsBiometricEnabledBadge: string;
  settingsBiometricPrfHint: string;
  settingsBiometricSessionHint: string;
  settingsBiometricUnavailable: string;
  biometricEnabledToast: string;
  biometricDisabledToast: string;
  aboutSectionTitle: string;
  aboutVersionLabel: string;
  appVersionLabel: string;
  aboutDocsHubTitle: string;
  aboutDocsHubSubtitle: string;
  settingsRoadmapHubTitle: string;
  settingsRoadmapHubSubtitle: string;
  settingsRoadmapCloudSyncTitle: string;
  settingsRoadmapCloudSyncSub: string;
  settingsRoadmapPhotoKeyTitle: string;
  settingsRoadmapPhotoKeySub: string;
  settingsRoadmapAutofillTitle: string;
  settingsRoadmapAutofillSub: string;
  settingsRoadmapPreviewTag: string;
  aboutTagline: string;
  aboutByLine: string;
  aboutNameMeaningTitle: string;
  aboutMsiMeaning: string;
  aboutLockMeaning: string;
  aboutDescription: string;
  aboutOrganizationLine: string;
  aboutDeveloperLine: string;
  aboutProfessionLine: string;
  aboutLocationLine: string;
  aboutPrivacyFooter: string;
  dangerZoneTitle: string;
  resetVaultButton: string;
  resetVaultConfirmTitle: string;
  resetVaultConfirmBody: string;
  resetVaultTypePrompt: string;
  resetVaultKeyword: string;
  resetVaultConfirmAction: string;
  offlineToast: string;

  // Phase 1 Batch 3: Tags & Improved Search
  tagsFieldLabel: string;
  tagsFieldPlaceholder: string;
  tagsFieldHint: (maxTags: number) => string;
  tagsAddCta: string;
  tagsRemoveAria: (tag: string) => string;
  tagsMaxReachedHint: (maxTags: number) => string;
  tagsSuggestionsLabel: string;
  tagsFilterRegionLabel: string;
  tagsAllChip: string;
  tagsClickToFilterAria: (tag: string) => string;
  tagsActiveFilterBadge: (tag: string) => string;
  searchResultsCount: (shown: number, total: number) => string;
  totpResultsCount: (shown: number, total: number) => string;
  clearAllFiltersCta: string;
  searchEmptyFilteredTitle: string;
  searchEmptyFilteredHint: string;
  searchLocalNonSecretNote: string;

  // Phase 1 Batch 4: Custom Categories (Curated Icon & Color)
  customCategoriesSectionTitle: string;
  customCategoriesSectionSubtitle: string;
  customCategoryNewCta: string;
  customCategoryEmptyHint: string;
  customCategoryCreateTitle: string;
  customCategoryEditTitle: string;
  customCategoryNameLabel: string;
  customCategoryNamePlaceholder: string;
  customCategoryDescLabel: string;
  customCategoryDescPlaceholder: string;
  customCategoryIconLabel: string;
  customCategoryColorLabel: string;
  customCategoryPreviewLabel: string;
  customCategoryPreviewFallbackName: string;
  customCategorySaveCta: string;
  customCategoryNameRequiredError: string;
  customCategoryNameDuplicateError: string;
  customCategoryMaxReachedHint: (max: number) => string;
  customCategoryDeleteTitle: string;
  customCategoryDeleteBody: (affectedEntries: number) => string;
  customCategoryCreatedToast: string;
  customCategoryUpdatedToast: string;
  customCategoryDeletedToast: string;
  customCategoryDefaultDescription: string;
  customCategoryIconLabels: Record<CustomCategoryIconId, string>;
  customCategoryColorLabels: Record<CustomCategoryColorId, string>;

  // Item 6: Bounded Bulk Import / Backup Merge Undo
  bulkUndoBannerRegionLabel: string;
  bulkUndoCsvTitle: string;
  bulkUndoBackupMergeTitle: string;
  bulkUndoSummaryEntriesAdded: (count: number) => string;
  bulkUndoSummaryEntriesChanged: (count: number) => string;
  bulkUndoSummaryTotpAdded: (count: number) => string;
  bulkUndoSummaryTotpChanged: (count: number) => string;
  bulkUndoSummaryCategoriesAdded: (count: number) => string;
  bulkUndoSummaryCategoriesChanged: (count: number) => string;
  bulkUndoExpiryMinutes: (minutes: number) => string;
  bulkUndoExpiryUnderOneMinute: string;
  bulkUndoCta: string;
  bulkUndoDismissAria: string;
  bulkUndoModalTitleCsv: string;
  bulkUndoModalTitleBackupMerge: string;
  bulkUndoModalSubtitle: string;
  bulkUndoEffectHeading: string;
  bulkUndoEffectEntriesRemove: (count: number) => string;
  bulkUndoEffectEntriesRestore: (count: number) => string;
  bulkUndoEffectTotpRemove: (count: number) => string;
  bulkUndoEffectTotpRestore: (count: number) => string;
  bulkUndoEffectCategoriesRemove: (count: number) => string;
  bulkUndoEffectCategoriesRestore: (count: number) => string;
  bulkUndoEffectCategoriesKeptInUse: (count: number) => string;
  bulkUndoUnrelatedSafeNote: string;
  bulkUndoLaterEditsTitle: string;
  bulkUndoLaterEditsBody: string;
  bulkUndoConflictEditedEntries: (count: number) => string;
  bulkUndoConflictDeletedEntries: (count: number) => string;
  bulkUndoConflictEditedTotp: (count: number) => string;
  bulkUndoConflictDeletedTotp: (count: number) => string;
  bulkUndoConflictEditedCategories: (count: number) => string;
  bulkUndoConflictDeletedCategories: (count: number) => string;
  bulkUndoConflictInUseCategories: (count: number) => string;
  bulkUndoOverwriteAcknowledgeLabel: string;
  bulkUndoConfirmCta: string;
  bulkUndoConfirmOverwriteCta: string;
  bulkUndoUndoingCta: string;
  bulkUndoExpiredNotice: string;
  bulkUndoSuccessToast: (removedCount: number, restoredCount: number) => string;
  bulkUndoFailedError: string;

  // Login Choice & Google-Mode Isolation
  loginChoiceSectionLabel: string;
  continueWithGoogleCta: string;
  continueOfflineCta: string;
  googleModeBadgeLabel: string;
  googleGateTitle: string;
  googleGatePreviewNotice: string;
  googleGateNoPasswordNote: string;
  googleGateOfflineSafeNote: string;
  googleGateBackOfflineCta: string;
  googleSignOutCta: string;
  googleSwitchOfflineCta: string;
  googleAccountSectionTitle: string;
  googleAccountIsolationNote: string;
  googleSignOutToast: string;

  // Offline AI Import
  aiImportSectionTitle: string;
  aiImportSectionSubtitle: string;
  aiImportBadgeLocalFallback: string;
  aiImportPrivacyWarningTitle: string;
  aiImportPrivacyWarningBody: string;
  aiImportPreviewEngineNotice: string;
  aiImportTabListAria: string;
  aiImportTabPaste: string;
  aiImportTabFile: string;
  aiImportTabPhoto: string;
  aiImportPasteLabel: string;
  aiImportPastePlaceholder: string;
  aiImportAnalyzeCta: string;
  aiImportAnalyzingCta: string;
  aiImportFileLabel: string;
  aiImportFileHint: string;
  aiImportChooseFileCta: string;
  aiImportPhotoLabel: string;
  aiImportPhotoHint: string;
  aiImportChoosePhotoCta: string;
  aiImportTakePhotoCta: string;
  aiImportPhotoPreviewNoticeTitle: string;
  aiImportPhotoPreviewNoticeBody: string;
  aiImportErrorEmpty: string;
  aiImportErrorTooLarge: string;
  aiImportErrorUnsupportedFile: string;
  aiImportErrorInvalidJson: string;
  aiImportErrorNoEntries: string;
  aiImportErrorImageTooLarge: string;
  aiImportErrorUnsupportedImage: string;
  aiImportPreviewTitle: string;
  aiImportPreviewSubtitle: (count: number) => string;
  aiImportPreviewSummary: (ready: number, duplicates: number, uncertain: number) => string;
  aiImportTruncatedNotice: (maxCount: number) => string;
  aiImportDuplicateBadge: string;
  aiImportUncertainBadge: string;
  aiImportCategoryLabel: string;
  aiImportTitleFieldLabel: string;
  aiImportIdentityFieldLabel: string;
  aiImportSecretFieldLabel: string;
  aiImportWebsiteFieldLabel: string;
  aiImportNotesFieldLabel: string;
  aiImportRemoveItemCta: string;
  aiImportRemoveItemAria: (title: string) => string;
  aiImportNothingSavedYetNote: string;
  aiImportCancelCta: string;
  aiImportConfirmSaveCta: (count: number) => string;
  aiImportSavingCta: string;
  aiImportSuccessTitle: string;
  aiImportSuccessSummary: (count: number) => string;
  aiImportImportedToast: (count: number) => string;
  aiImportFailedError: string;
  googleSigningInCta: string;
  googleSignedInToast: (accountLabel: string) => string;
  googleErrorPopupClosed: string;
  googleErrorPopupBlocked: string;
  googleErrorUnauthorizedDomain: string;
  googleErrorNetwork: string;
  googleErrorProviderNotEnabled: string;
  googleErrorUnknown: string;
  googleErrorTimeout: string;
  googleDeviceLocalBadge: string;
  googleLocalLabel: string;
  googleDeviceLocalStorageNote: string;
  settingsCatSecurityDescGoogle: string;
  onboardingBadgeGoogle: string;
  onboardingGoogleSteps: {
    deviceLocal: { title: string; body: string };
    browserData: { title: string; body: string };
  };
  checklistHomeSubtitleGoogle: string;
  checklistSettingsSubtitleGoogle: string;
  checklistAllCoreDoneGoogle: string;
  checklistGooglePersistentUnsupportedDesc: string;
  checklistGoogleFirstEntryDoneDesc: string;
  checklistGoogleFirstEntryNeedBothDesc: string;
  checklistGoogleFirstEntryNeed2faDesc: string;
  storageCaveatBodyGoogle: string;
  storagePersistDeniedNoticeGoogle: string;
  storagePersistUnsupportedNoticeGoogle: string;
  aiImportBadgeReady: string;
  aiImportEngineNoticeReady: string;
  aiImportPhotoReadyNote: string;
  aiImportAnalyzePhotoCta: string;
  aiImportPhotoErrorNotConfigured: string;
  aiImportPhotoErrorQuotaExceeded: string;
  aiImportPhotoErrorBillingOrKey: string;
  aiImportPhotoErrorRateLimited: string;
  aiImportPhotoErrorFailed: string;
  aiImportStartAnotherCta: string;
  settingsCatAiImportTitle: string;
  settingsCatAiImportDesc: string;
  settingsCatAiImportSummary: string;
  bulkUndoAiTitle: string;
  bulkUndoModalTitleAi: string;
  googleProfileMenuTriggerAria: (accountLabel: string) => string;
  googleProfileMenuLabel: string;
  googleLogOutCta: string;
  aiImportConflictBadge: string;
  aiImportConflictPickPrompt: string;
  aiImportConflictOptionAria: (index: number) => string;
  aiImportFieldNeedsReviewBadge: string;
  aiImportNotesEmptyPlaceholder: string;
  aiImportEnhanceWithAiCta: string;
  aiImportEnhancingWithAiCta: string;
  aiImportEnhanceWithAiHint: string;
  aiImportSmartAppliedNote: string;
  aiImportSmartErrorFailed: string;
  aiImportFieldEmailLabel: string;
  aiImportFieldUsernameLabel: string;
  aiImportFieldPhoneLabel: string;
  aiImportFieldAccountHolderLabel: string;
  aiImportFieldAccountNumberLabel: string;
  aiImportFieldRoutingNumberLabel: string;
  aiImportFieldBranchLabel: string;
  aiImportFieldIbanLabel: string;
  aiImportFieldSwiftLabel: string;
  aiImportFieldCardNumberLabel: string;
  aiImportValidationFixHint: string;
}

const en: Translations = {
  appName: 'MSI LOCK',
  offlineLocalLabel: 'Offline · Local Vault',
  skipToMainContent: 'Skip to main content',
  introSkipAriaLabel: 'MSI LOCK opening animation. Tap, click, or press any key to skip.',
  offlineShort: 'Offline · Local',
  lockNow: 'Lock Now',
  unlockVault: 'Unlock Vault',
  unlocking: 'Decrypting…',
  creatingVault: 'Encrypting Vault…',
  languageSwitchLabel: 'বাংলা',
  languageMenuTriggerAria: 'Change language',
  languageMenuLabel: 'Select language',
  trashBackToSettings: 'Back to Settings',
  settingsTrashSubtitle: 'Restore recently deleted entries & 2FA or delete permanently.',
  installApp: 'Install App',
  installOnIOS: 'Install on iPhone',
  iosInstallTitle: 'Install MSI LOCK on iPhone / iPad',
  iosInstallStep1: '1. Tap the Share icon in Safari’s bottom or top toolbar.',
  iosInstallStep2: '2. Scroll down and choose “Add to Home Screen”.',
  iosInstallStep3: '3. Tap “Add” to launch MSI LOCK offline like a native app.',
  close: 'Close',
  cancel: 'Cancel',
  save: 'Save',
  delete: 'Delete',
  edit: 'Edit',
  done: 'Done',
  back: 'Back',
  copy: 'Copy',
  copied: 'Copied',
  copiedToast: 'Copied to clipboard',
  copiedWithTimerToast: (seconds: number) => `Copied · Clipboard clears in ${seconds}s`,
  clipboardClearedToast: 'Clipboard cleared automatically',
  clipboardAutoClearFailedToast: 'Could not auto-clear clipboard — clear it manually if needed',
  copyFailedToast: 'Could not copy to clipboard',
  revealValue: 'Reveal value',
  hideValue: 'Hide value',
  showPassword: 'Show password',
  hidePassword: 'Hide password',

  setupOfflineBadge: 'Offline · Local Vault',
  setupTitle: 'Create your local vault',
  setupSubtitle:
    'Set a strong Master Password. It derives your AES-256-GCM encryption key locally on this device and is never stored anywhere.',
  setupShortSubtitle: 'Your password never leaves this device.',
  setupNoCloudWarning:
    'No cloud recovery. Keep your Recovery Key and encrypted backups safe.',
  setupSecurityDetailsToggle: 'Security details',
  setupDetailsEncryptionTitle: 'Local AES-256-GCM encryption',
  setupDetailsRecoveryTitle: 'No servers or cloud recovery',
  setupDetailsCryptoTitle: 'Cryptographic specification',
  setupDetailsKdfLine: 'PBKDF2-SHA256 · 310,000 iterations · 128-bit random salt',
  setupDetailsCipherLine: 'AES-256-GCM · Fresh 96-bit IV per save · Schema v5',
  masterPasswordLabel: 'Master Password',
  masterPasswordPlaceholder: 'Use a memorable passphrase (10+ characters)',
  confirmPasswordLabel: 'Confirm Master Password',
  confirmPasswordPlaceholder: 'Re-enter your Master Password',
  createVaultCta: 'Create Encrypted Vault',
  strengthLabel: 'Password strength',
  strengthLevels: {
    empty: 'Not set',
    weak: 'Weak',
    fair: 'Fair',
    good: 'Good',
    strong: 'Strong',
  },
  strengthTipsTitle: 'Practical tips',
  tipMinLength: 'At least 10 characters (8 minimum)',
  tipMixedCase: 'Mix uppercase and lowercase letters (or Bengali script)',
  tipNumberOrSymbol: 'Include a number or symbol',
  tipPassphrase: 'Longer 3–4 word passphrases (16+ chars) are strongest',
  tipShortMinLength: '8+ chars (10+ better)',
  tipShortMixedCase: 'Upper & lowercase',
  tipShortNumberOrSymbol: 'Number or symbol',
  tipShortPassphrase: '16+ char passphrase',
  errorPasswordTooShort: 'Please use at least 8 characters for your Master Password.',
  errorPasswordMismatch: 'Master Password and confirmation do not match.',
  errorCryptoUnavailable:
    'Web Crypto API requires HTTPS or localhost. Please open MSI LOCK in a secure browser context.',
  setupStorageHeading: 'Honest local storage notice',
  setupStorageNote:
    'MSI LOCK has zero servers and zero cloud recovery. Once unlocked, set up your 24-character Recovery Key and export periodic encrypted backups in the Backup tab so you stay protected if you forget your password or clear browser data.',

  lockTitle: 'Vault is locked',
  lockSubtitle: 'Enter your Master Password to decrypt your vault in memory.',
  enterMasterPasswordPlaceholder: 'Master Password',
  wrongPasswordError: 'Unable to unlock vault. Check your Master Password and try again.',
  cooldownActiveTitle: 'Unlock temporarily paused',
  cooldownWaitMessage: (seconds: number) => `Wait ${seconds}s before trying again.`,
  failedAttemptsNote: (count: number) => `${count} failed attempt${count === 1 ? '' : 's'}`,
  lockStorageNote:
    'Stored locally in this browser’s encrypted IndexedDB. Clearing browser site data removes this vault.',
  lockReasonInactivity: 'Locked automatically after inactivity.',
  lockReasonHidden: 'Locked automatically when you left the app.',
  lockReasonManual: 'Vault locked and memory cleared.',
  useRecoveryKeyLink: 'Forgot password? Unlock with 24-character Recovery Key',
  backToPasswordUnlock: 'Back to Master Password',
  recoveryUnlockTitle: 'Recover vault locally',
  recoveryUnlockSubtitle:
    'Enter your verified 24-character Recovery Key to unlock and re-encrypt your local vault with a new Master Password.',
  recoveryKeyInputLabel: '24-Character Recovery Key',
  recoveryKeyInputPlaceholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX',
  newMasterPasswordLabel: 'New Master Password',
  confirmNewMasterPasswordLabel: 'Confirm New Master Password',
  recoveryUnlockCta: 'Unlock & Set New Password',
  recoveringVault: 'Verifying & Re-encrypting…',
  recoveryInvalidFormatError: 'Enter all 24 characters of your Recovery Key (6 groups of 4).',
  recoveryUnlockFailedError:
    'Recovery Key could not unlock this vault. Check every character and try again.',
  recoveryNotConfiguredNote:
    'No Recovery Key has been set up for this vault yet. Unlock with your Master Password and configure one in the Backup tab.',
  recoveryResetSuccessToast: 'Vault unlocked and re-encrypted with your new Master Password',
  biometricUnlockCta: 'Unlock with Biometrics (Fingerprint / Face)',
  biometricUnlocking: 'Verifying device biometrics…',
  biometricSessionExpiredNote:
    'Enter your Master Password once after restarting the app to re-arm quick biometric unlock for this session.',
  biometricFailedError: 'Biometric verification failed. Use your Master Password to unlock.',
  biometricCancelledError: 'Biometric prompt was cancelled.',
  biometricCredentialMismatchError:
    'Biometric passkey did not match this vault’s registered credential. Use your Master Password to unlock.',
  biometricOriginMismatchError:
    'Biometric verification failed an origin check for this app address. Use your Master Password to unlock.',
  biometricChallengeMismatchError:
    'Biometric verification failed challenge validation. Please try again or use your Master Password.',
  biometricUserVerificationError:
    'Device did not confirm biometric user verification (fingerprint/face/PIN). Use your Master Password to unlock.',
  biometricAssertionInvalidError:
    'Biometric verification returned an invalid response. Use your Master Password to unlock.',

  navPrimaryAria: 'Primary navigation',
  navMobileAria: 'Mobile navigation',
  navNotes: 'Vault',
  navCategories: 'Categories',
  navTotp: '2FA',
  navBackup: 'Backup',
  navSync: 'Sync',
  navTrash: 'Trash',
  navSettings: 'Settings',
  plannedLabel: 'Planned',
  step1ActiveLabel: 'Active',

  categories: {
    social: {
      name: 'Social Media',
      description: 'Handles, logins, profile URLs, and recovery notes.',
    },
    email: {
      name: 'Email',
      description: 'Inbox accounts, providers, passwords, and recovery details.',
    },
    bank: {
      name: 'Bank',
      description: 'Account numbers, branches, PINs, and banking credentials.',
    },
    diary: {
      name: 'Diary',
      description: 'Dated private journal entries and personal reflections.',
    },
    code: {
      name: 'Code',
      description: 'Snippets, environment secrets, API tokens, and commands.',
    },
    note: {
      name: 'Note',
      description: 'General private notes, checklists, and reference text.',
    },
  },
  allCategoriesLabel: 'All',
  categoriesViewTitle: 'Categories & Health',
  categoriesViewSubtitle: 'Browse encrypted entries by category and review password security locally.',
  addInCategory: 'Add Entry',
  browseCategory: 'View Entries',
  entriesCount: (count: number) => `${count} ${count === 1 ? 'entry' : 'entries'}`,

  workspaceTitle: 'Vault Entries',
  notesCount: (count: number) => `${count} ${count === 1 ? 'entry' : 'entries'}`,
  newNote: 'New Entry',
  searchPlaceholder: 'Search titles, accounts, tags, websites, or notes…',
  searchPlaceholderShort: 'Search vault…',
  clearSearch: 'Clear search',
  filterAll: 'All',
  filterFavorites: 'Favorites',
  filterHealth: 'Needs attention',
  sortLabel: 'Sort',
  sortUpdatedDesc: 'Recently updated',
  sortUpdatedAsc: 'Oldest updated',
  sortCreatedDesc: 'Newest created',
  sortTitleAsc: 'Title A–Z',
  cardDensityGroupLabel: 'Card view density',
  cardDensityComfortable: 'Comfortable',
  cardDensityCompact: 'Compact',
  cardQuickCopyUserShort: 'User',
  cardQuickCopyPasswordShort: 'Pass',
  cardQuickCopyUserAria: (title: string) => `Copy username or email for ${title}`,
  cardQuickCopyPasswordAria: (title: string) => `Copy password or secret for ${title}`,
  emptyVaultTitle: 'Your vault is empty',
  emptyVaultBody:
    'Store logins, banking details, private diary pages, code snippets, or notes—all encrypted with AES-256-GCM before touching IndexedDB.',
  emptyVaultBodyShort: 'Save logins, bank details, codes, and private notes securely on this device.',
  emptyVaultCta: 'Create First Entry',
  noSearchResultsTitle: 'No matching entries',
  noSearchResultsBody: 'Try a different keyword or clear the active category and filter.',
  resetFilters: 'Reset filters',
  untitledNote: 'Untitled entry',
  emptyNotePreview: 'No additional details yet',
  updatedPrefix: 'Updated',
  createdPrefix: 'Created',
  favoriteAdd: 'Add to favorites',
  favoriteRemove: 'Remove from favorites',
  favoriteLabel: 'Favorite',
  encryptedSavedHint: 'Encrypted locally · AES-256-GCM',

  newNoteTitle: 'New Vault Entry',
  editNoteTitle: 'Edit Entry',
  viewNoteTitle: 'Encrypted Entry',
  pickCategoryTitle: 'What would you like to add?',
  pickCategorySubtitle: 'Choose a category for your new encrypted entry.',
  categoryFieldLabel: 'Category',
  noteTitleLabel: 'Title',
  noteTitlePlaceholder: 'Enter a clear title (e.g. Router Wi-Fi, Passport notes)',
  noteContentLabel: 'Details / Body',
  noteContentPlaceholder: 'Write privately… everything stays encrypted on this device.',
  diaryContentLabel: 'Diary Entry',
  diaryContentPlaceholder: 'Write your thoughts for today…',
  codeContentLabel: 'Code / Snippet',
  codeContentPlaceholder: 'Paste code, commands, or config blocks…',
  extraNotesLabel: 'Additional Notes',
  extraNotesPlaceholder: 'Optional notes or extra context…',

  fieldPlatform: 'Platform',
  fieldPlatformCustomPlaceholder: 'Enter custom platform name',
  fieldPlatformOther: 'Other',
  platformChoosePlaceholder: 'Choose Platform',
  platformPickerTitle: 'Choose Platform',
  platformPickerSearchPlaceholder: 'Filter platforms…',
  platformPickerNoMatches: 'No matching preset — choose Other below',
  platformPickerCustomSubtitle: 'Enter any custom platform name',
  categoryPickerSheetTitle: 'Choose Category',
  fieldName: 'Name',
  fieldEmailNamePlaceholder: 'e.g. Personal Gmail, Work Email',
  fieldSocialNamePlaceholder: 'e.g. Personal Facebook, Business Page',
  fieldPhoneOrEmail: 'Phone or email',
  fieldPhoneOrEmailPlaceholder: 'Phone number or email address',
  fieldRegistrationContact: 'Phone or email',
  fieldRegistrationContactPlaceholder: 'Phone number or email address',
  fieldSocialHandle: 'Name / Username or @handle',
  fieldSocialHandlePlaceholder: 'Profile name, username, or @handle',
  fieldUsername: 'Username / Handle',
  fieldUsernamePlaceholder: 'Username or @handle',
  fieldEmail: 'Email Address',
  fieldEmailPlaceholder: 'name@example.com',
  fieldPassword: 'Password',
  fieldPasswordPlaceholder: 'Enter or generate a strong password',
  fieldWebsite: 'Website / Profile URL (optional)',
  fieldWebsitePlaceholder: 'https://',
  fieldProvider: 'Provider / Mail Server',
  fieldProviderPlaceholder: 'Mail provider name',
  fieldRecoveryInfo: 'Recovery Email',
  fieldRecoveryInfoPlaceholder: 'Backup recovery email address',
  fieldPhoneNumber: 'Phone Number',
  fieldPhoneNumberPlaceholder: 'Phone number linked to account',
  fieldBankName: 'Bank Name',
  fieldBankNamePlaceholder: 'Enter bank or institution name',
  fieldAccountHolder: 'Account Holder Name',
  fieldAccountHolderPlaceholder: 'Full name on account',
  fieldAccountNumber: 'Account Number',
  fieldAccountNumberPlaceholder: 'Enter account number',
  fieldCardNumber: 'Card Number',
  fieldCardNumberPlaceholder: 'Debit or credit card number',
  fieldRoutingNumber: 'Routing Number',
  fieldRoutingNumberPlaceholder: 'e.g. 021000021',
  fieldRoutingOrBranch: 'Branch / Routing Info',
  fieldRoutingOrBranchPlaceholder: 'Branch name or routing info',
  fieldIban: 'IBAN',
  fieldIbanPlaceholder: 'International Bank Account Number',
  fieldSwiftBic: 'SWIFT / BIC',
  fieldSwiftBicPlaceholder: 'Bank SWIFT or BIC code',
  fieldPinOrPassword: 'PIN / Banking Password',
  fieldPinOrPasswordPlaceholder: 'Banking PIN or online password',
  fieldEntryDate: 'Date',
  fieldMood: 'Mood / Feeling',
  fieldMoodPlaceholder: 'e.g. Calm, Grateful, Focused',
  fieldCodeTitlePlaceholder: 'Snippet or secret title',
  fieldCodeLanguage: 'Language / Format',
  fieldCodeLanguagePlaceholder: 'TypeScript, SQL, Shell, JSON',
  fieldSecretValue: 'API Key / Secret Token',
  fieldSecretValuePlaceholder: 'Optional masked token or API key',
  copySnippet: 'Copy snippet',

  fieldRequiredLabel: 'Required',
  fieldRequiredEitherLabel: 'Required (either)',
  fieldOptionalLabel: 'Optional',
  formSectionAccount: 'Account Details',
  formSectionBank: 'Bank & Account',
  formSectionCode: 'Code Details',
  formSectionDiary: 'Diary Entry',
  formSectionNote: 'Note Details',
  formSectionSecret: 'Security & Secret',
  formSectionExtra: 'Notes & Tags',
  formSectionTags: 'Tags',
  validationFillRequiredHint: 'Fill required fields to save',
  entryValidationErrors: {
    socialPlatformRequired: 'Select a platform or enter a custom platform name.',
    socialAccountRequired: 'Enter a phone number or email address.',
    emailAddressRequired: 'Enter an email address.',
    emailAddressInvalid: 'Enter a valid email address (e.g. name@example.com).',
    emailPasswordRequired: 'Enter the password for this email account.',
    bankNameRequired: 'Enter the bank or institution name.',
    bankNumberRequired: 'Enter an account number or card number.',
    diaryTitleRequired: 'Enter a title for this diary entry.',
    diaryContentRequired: 'Write your diary entry before saving.',
    codeTitleRequired: 'Enter a title for this code or secret.',
    codeContentOrSecretRequired: 'Enter an API key/secret or paste a code snippet.',
    noteTitleRequired: 'Enter a title for this note.',
    noteContentRequired: 'Enter note details before saving.',
    customTitleRequired: 'Enter a title for this entry.',
    customContentRequired: 'Enter details before saving.',
  },

  saveNote: 'Save Entry',
  savingNote: 'Encrypting…',
  deleteNote: 'Move to Trash',
  confirmDeleteTitle: 'Move this entry to Trash?',
  confirmDeleteBody: 'It will remain in Trash for 30 days so you can restore it anytime before permanent removal.',
  confirmDeleteAction: 'Move to Trash',
  revisionLabel: (rev: number) => `Rev ${rev}`,
  wordsCount: (count: number) => `${count} ${count === 1 ? 'word' : 'words'}`,
  entryDetailGroupCredentials: 'Login & Credentials',
  entryDetailGroupRecovery: 'Recovery & Contact',
  entryDetailGroupAccount: 'Bank Account',
  entryDetailGroupCardSecurity: 'Card & Security',
  entryDetailGroupCodeSecret: 'Code & Secret',
  entryDetailGroupDiaryMeta: 'Diary Details',
  entryDetailGroupDetails: 'Details',
  entryQuickCopyUsername: 'Copy Username',
  entryQuickCopyEmail: 'Copy Email',
  entryQuickCopyAccount: 'Copy Account',
  entryQuickCopyPassword: 'Copy Password',
  entryQuickCopyPin: 'Copy PIN',
  entryQuickCopySecret: 'Copy Secret',
  entryQuickOpenWebsite: 'Open Website',
  entryQuickDuplicate: 'Duplicate',
  entryDuplicateSuffix: '(Copy)',
  entryDuplicatedToast: 'Entry duplicated in vault',
  entryPinnedLabel: 'Favorite',
  entryPasswordAgeLabel: 'Password age',
  entryPasswordChangedLabel: 'Password changed',
  entryPasswordAgeEstimatedTag: 'estimated · change date unknown',
  entryLastChangedLabel: 'Last updated',
  entryPasswordOldHint: 'Consider rotating',
  entryShowMore: 'Show more',
  entryShowLess: 'Show less',
  entryCopyContent: 'Copy text',
  entryQuickActionsAria: 'Entry quick actions',

  generatorOpen: 'Generate Password',
  generatorClose: 'Hide Generator',
  generatorTitle: 'Local Password Generator',
  generatorModeLabel: 'Generator mode',
  generatorModePassword: 'Password',
  generatorModePassphrase: 'Passphrase',
  generatorLength: 'Length',
  generatorUppercase: 'A–Z',
  generatorLowercase: 'a–z',
  generatorNumbers: '0–9',
  generatorSymbols: '!@#',
  generatorExcludeAmbiguous: 'Exclude ambiguous (0, O, 1, l, I)',
  generatorEntropyBits: (bits: number) => `~${bits} bits`,
  generatorWordCount: 'Words',
  generatorSeparator: 'Separator',
  generatorSepHyphen: 'Hyphen (-)',
  generatorSepDot: 'Dot (.)',
  generatorSepUnderscore: 'Underscore (_)',
  generatorSepSpace: 'Space',
  generatorCapitalizeWords: 'Capitalize words',
  generatorIncludeNumber: 'Include number',
  generatorRegenerate: 'Regenerate',
  generatorUsePassword: 'Use Password',
  generatorUsePassphrase: 'Use Passphrase',
  generatorShowPreview: 'Show generated value',
  generatorHidePreview: 'Hide generated value',
  generatorMaskedNotice: 'Hidden by default for privacy',

  healthTitle: 'Password Health Check',
  healthSubtitle: 'Computed strictly in memory across your unlocked vault entries.',
  healthProtectedLabel: 'Credentials',
  healthStrongLabel: 'Strong',
  healthWeakLabel: 'Weak',
  healthReusedLabel: 'Reused',
  healthAllGood: 'All stored passwords look strong and unique.',
  healthNoPasswordsYet: 'Add Social, Email, Bank, or Code entries with passwords to check health.',
  healthReviewIssues: 'Review entries needing attention',
  healthWeakBadge: 'Weak',
  healthReusedBadge: 'Reused',
  healthStrongBadge: 'Strong',
  healthWeakNotice: 'This password is short or weak. Consider generating a longer unique password.',
  healthReusedNotice: (count: number) =>
    `This password is reused across ${count} vault ${count === 1 ? 'entry' : 'entries'}. Use a unique password per account.`,
  healthReusedLiveWarning: (otherCount: number) =>
    `Matches ${otherCount} other ${otherCount === 1 ? 'entry' : 'entries'} in your vault.`,
  healthStrengthenCta: 'Edit & Strengthen',
  healthScoreLabel: 'Vault Health Score',
  healthScoreOutOf: '/ 100',
  healthScoreGrades: {
    empty: 'Not rated yet',
    excellent: 'Excellent',
    good: 'Good',
    fair: 'Fair',
    needsAttention: 'Needs Attention',
  },
  healthOfflineOnlyBadge: 'Local only · No network checks',
  healthSecretsHiddenNote:
    'Passwords are never shown or logged here. Trashed entries are excluded automatically.',
  healthOldLabel: 'Old (180d+)',
  healthMissing2faLabel: 'Missing 2FA',
  healthMissingInfoLabel: 'Missing Info',
  healthDuplicateLabel: 'Duplicates',
  healthFindingsCount: (count: number) => `${count} ${count === 1 ? 'finding' : 'findings'}`,
  healthFilterAll: 'All',
  healthFilterWeak: 'Weak',
  healthFilterReused: 'Reused',
  healthFilterOld: 'Old',
  healthFilterMissing2fa: 'Missing 2FA',
  healthFilterMissingInfo: 'Missing Info',
  healthFilterDuplicate: 'Duplicates',
  healthSeverityHigh: 'High',
  healthSeverityMedium: 'Medium',
  healthSeverityLow: 'Low',
  healthReusedGroupTitle: (groupNumber: number, count: number) =>
    `Shared password group #${groupNumber} · ${count} ${count === 1 ? 'entry' : 'entries'}`,
  healthDuplicateGroupTitle: (groupNumber: number, count: number) =>
    `Possible duplicate group #${groupNumber} · ${count} ${count === 1 ? 'entry' : 'entries'}`,
  healthFindingWeakTitle: 'Weak password',
  healthFindingShortTitle: 'Short or weak password',
  healthFindingWeakDesc:
    'This password has low estimated strength and is easier to guess or crack.',
  healthFindingWeakFix:
    'Open the entry and generate a strong unique password or passphrase.',
  healthFindingReusedTitle: (count: number) => `Reused across ${count} entries`,
  healthFindingReusedDesc: (groupNumber: number, count: number) =>
    `Matches the exact password used in ${count} entries (Group #${groupNumber}). Compromising one exposes all of them.`,
  healthFindingReusedFix:
    'Replace this with a unique generated password so accounts stay isolated.',
  healthFindingOldTitle: (days: number) => `Password unchanged for ${days} days`,
  healthFindingOldDesc: (days: number) =>
    `This password has not been changed for ${days} days (over 180 days). Rotating important credentials reduces long-term risk.`,
  healthFindingOldTrackedDesc: (days: number, changedDate: string) =>
    `Password last changed on ${changedDate} (${days} days ago, over 180 days). Rotating important credentials reduces long-term risk.`,
  healthFindingOldEstimatedTitle: (days: number) =>
    `Estimated ${days} days old (change date unknown)`,
  healthFindingOldEstimatedDesc: (days: number) =>
    `No password-change date was recorded for this older entry; estimated age is ${days} days based on entry creation. Updating the password starts accurate tracking.`,
  healthFindingOldFix:
    'Update the password on the service, then generate and save the new one here.',
  healthFindingMissing2faTitle: 'No linked 2FA authenticator',
  healthFindingMissing2faDesc:
    'This login has a stored password but no linked 2FA code in MSI LOCK.',
  healthFindingMissing2faFix:
    'Enable 2FA on the account and link or scan its QR code into MSI LOCK.',
  healthFindingMissingInfoTitle: 'Incomplete login details',
  healthFindingMissingInfoDesc: (missingText: string) =>
    `Missing ${missingText}. Adding complete non-secret metadata makes logins easier to identify and search.`,
  healthFindingMissingInfoFix:
    'Edit this entry to fill in the missing username/email or platform/website.',
  healthMissingFieldUsername: 'username / email',
  healthMissingFieldWebsite: 'platform / website',
  healthFindingDuplicateTitle: (count: number) => `Possible duplicate (${count} entries)`,
  healthFindingDuplicateDesc: (groupNumber: number, count: number) =>
    `Shares the same category, service, and account identifier as ${count - 1} other ${count - 1 === 1 ? 'entry' : 'entries'} (Group #${groupNumber}).`,
  healthFindingDuplicateFix:
    'Review the matching entries and merge or move any redundant copy to Trash.',
  healthActionGeneratePassword: 'Generate Password',
  healthActionUpdatePassword: 'Update Password',
  healthActionAdd2fa: 'Add 2FA',
  healthActionEditEntry: 'Edit Entry',
  healthActionOpenDetail: 'View Entry',
  healthOpenInVaultCta: 'Filter in Vault',
  healthAllClearTitle: 'Your vault health looks great',
  healthAllClearBody:
    'No weak, reused, old, missing-2FA, incomplete, or duplicate issues were detected across your active entries.',
  healthCategoryClearMessage: 'No findings in this category.',
  healthSuggestedFixLabel: 'Suggested fix:',

  // Step 3: Backup, Recovery Key & 30-Day Reminder
  backupViewTitle: 'Recovery & Encrypted Backup',
  backupViewSubtitle:
    'Protect your offline vault against forgotten passwords or browser storage resets with a local 24-character Recovery Key and encrypted backup archives.',
  reminderBannerNeverTitle: 'Create your first encrypted backup',
  reminderBannerNeverBody:
    'Your entries only exist in this browser’s IndexedDB. Export an encrypted backup file so you never lose access.',
  reminderBannerOverdueTitle: (days: number) =>
    `Backup reminder · ${days} ${days === 1 ? 'day' : 'days'} since last backup`,
  reminderBannerOverdueBody:
    'It has been over 30 days since your last encrypted backup export. Save a fresh offline copy.',
  reminderExportNow: 'Export Backup Now',
  reminderLater: 'Remind Later',
  reminderSnoozedToast: 'Backup reminder snoozed for 7 days',
  backupStatusTitle: 'Local Protection Status',
  lastBackupLabel: 'Last Encrypted Backup',
  lastBackupNever: 'Never backed up',
  lastBackupNeverShort: 'Never',
  lastBackupDaysAgo: (days: number) =>
    days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`,
  lastBackupJustNow: 'Just now',
  lastBackupHoursAgo: (hours: number) => `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`,
  lastBackupYesterday: 'Yesterday',
  lastBackupOverdueTag: 'Overdue (30d+)',
  lastBackupFreshTag: 'Up to date',
  lastBackupTimestampLine: (formattedDate: string, relativeAge: string) =>
    `${formattedDate} · ${relativeAge}`,
  recoveryStatusLabel: '24-Char Recovery Key',
  recoveryStatusVerified: 'Verified & Active',
  recoveryStatusNotSet: 'Not configured',

  onboardingBadge: 'Quick Start · Offline',
  onboardingTitle: 'How MSI LOCK protects your private vault',
  onboardingStepCounter: (current: number, total: number) => `Step ${current} of ${total}`,
  onboardingStepShort: (current: number, total: number) => `${current} / ${total}`,
  onboardingSkipCta: 'Skip for now',
  onboardingPrevCta: 'Back',
  onboardingNextCta: 'Next',
  onboardingFinishCta: 'Got it, start using vault',
  onboardingResumeCta: 'Review Setup Guide',
  onboardingNeverBlocksNote: 'You can skip anytime and reopen this guide later in Settings.',
  onboardingSteps: {
    offline: {
      title: '1. Strictly offline local vault',
      body: 'Everything you save is encrypted on this device with AES-256-GCM inside your browser. MSI LOCK has no cloud account, no remote sync server, no ads, and no trackers.',
    },
    masterPassword: {
      title: '2. Master Password cannot be recovered',
      body: 'MSI LOCK never sees or stores your Master Password anywhere. Nobody—not even MSI LOCK—can reset it if you forget it without a Recovery Key.',
    },
    recoveryAndBackup: {
      title: '3. Save your Recovery Key & encrypted backup',
      body: 'Activate your local 24-character Recovery Key and export an encrypted .msi-lock.json backup file stored safely offline so you can always regain access.',
      cta: 'Open Backup & Recovery',
    },
    browserData: {
      title: '4. Clearing browser site data deletes the vault',
      body: 'Because your vault lives in this browser’s IndexedDB, clearing site data or uninstalling the browser erases it. Enable persistent storage and keep a recent encrypted backup.',
      cta: 'Check Storage Health',
    },
  },
  checklistTitle: 'Security Checklist',
  securityCenterTitle: 'Security Center',
  securityCenterSubtitle:
    'Quick Start guide, security checklist, and vault protection steps in one place.',
  securityCenterQuickStartTitle: 'Quick Start Guide',
  securityCenterQuickStartDone: 'Completed',
  securityCenterQuickStartSkipped: 'Skipped',
  securityCenterHideQuickStartCta: 'Hide Quick Start',
  homeSecurityReminderText: 'Security setup incomplete',
  homeSecurityReminderCta: 'Open Security Center',
  homeSecurityReminderDismissAria: 'Dismiss security setup reminder',
  checklistHomeSubtitle: 'Complete these local protection steps to keep your offline vault safe.',
  checklistSettingsSubtitle:
    'Live status derived strictly from your local vault settings and timestamps—no secrets stored.',
  checklistProgressLabel: (completed: number, total: number) => `${completed} / ${total} completed`,
  checklistAllCoreDone: 'All core local protections are active.',
  checklistSnoozeCta: 'Hide for 7 days',
  checklistSnoozedToast: 'Security checklist hidden on home for 7 days (still in Settings)',
  checklistAlwaysInSettingsHint: 'Always available in Settings.',
  checklistShowAllCta: (count: number) => `Show all (${count})`,
  checklistShowPendingCta: 'Show remaining only',
  checklistOptionalTag: 'Optional',
  checklistDoneTag: 'Done',
  checklistItems: {
    recoveryKey: {
      title: 'Activate 24-character Recovery Key',
      doneDesc: 'Verified and ready for offline Master Password recovery.',
      pendingDesc: 'Protects access if you ever forget your Master Password.',
      cta: 'Set Up Key',
    },
    encryptedBackup: {
      title: 'Export an encrypted backup',
      neverDesc: 'Never backed up — export an encrypted .msi-lock.json file offline.',
      overdueDesc: (age: string) => `Last backup was ${age} (overdue · 30+ days). Export a fresh copy.`,
      freshDesc: (dateText: string, age: string) => `Last backup: ${dateText} (${age}).`,
      cta: 'Open Backup',
    },
    persistentStorage: {
      title: 'Request persistent browser storage',
      doneDesc: 'Browser granted persistent storage to reduce automatic eviction risk.',
      pendingDesc: 'Ask the browser not to automatically evict your local vault database.',
      unsupportedDesc: 'Your browser does not expose persistent storage requests; rely on backups.',
      cta: 'Request Storage',
    },
    biometricUnlock: {
      title: 'Enable biometric unlock',
      doneDesc: 'Local WebAuthn biometric unlock is active on this device.',
      pendingDesc: 'Unlock faster with fingerprint, Face ID, or device passkey.',
      cta: 'Configure',
    },
    autoLock: {
      title: 'Configure inactivity auto-lock',
      doneDesc: (minutes: number) => `Automatically locks after ${minutes} min of inactivity.`,
      pendingDesc: 'Auto-lock is currently off. Set an inactivity timer in Settings.',
      cta: 'Set Timer',
    },
    lockOnHide: {
      title: 'Review lock-on-hide preference',
      enabledDesc: 'Vault locks immediately when switching tabs or hiding the app.',
      reviewedOffDesc: 'Reviewed (kept off — vault relies on inactivity auto-lock and pagehide lock).',
      pendingDesc: 'Choose whether switching tabs should immediately lock the vault.',
      cta: 'Review Setting',
    },
    passwordHealth: {
      title: 'Check Password Health',
      doneDesc: 'No weak or reused passwords detected across active entries.',
      attentionDesc: (criticalCount: number) =>
        `${criticalCount} weak or reused password ${criticalCount === 1 ? 'finding' : 'findings'} need attention.`,
      emptyDesc: 'Add logins with passwords to run local strength and reuse checks.',
      cta: 'Open Health',
    },
    firstEntryAnd2fa: {
      title: 'Add your first entry & 2FA code',
      doneDesc: 'You have both vault entries and offline 2FA codes saved.',
      needBothDesc: 'Save a login or note and add an offline 2FA authenticator.',
      need2faDesc: 'Entry saved — add an offline TOTP 2FA code whenever you are ready.',
      needEntryDesc: '2FA saved — add your first vault entry.',
      ctaEntry: 'Add Entry',
      cta2fa: 'Open 2FA',
    },
  },

  recoverySectionTitle: '24-Character Recovery Key',
  recoverySectionSubtitle:
    'Unlocks and re-encrypts your local vault if you ever forget your Master Password. Never stored in plaintext.',
  recoveryGenerateCta: 'Generate 24-Character Key',
  recoveryRegenerateCta: 'Regenerate New Key',
  recoveryReverifyCta: 'Test / Re-verify Key',
  recoveryWarningTitle: 'Critical zero-knowledge warning',
  recoveryWarningBody:
    'MSI LOCK never stores your Master Password or Recovery Key on any server or in plaintext storage. If you lose both, recovering your encrypted vault is mathematically impossible.',
  recoveryPrintCta: 'Print Key',
  recoveryCopyKeyCta: 'Copy Key',
  recoveryStepSaveHint:
    'Write this key on paper or store it offline in a safe place before verifying below. Once saved, it cannot be displayed again.',
  recoveryVerifyHeading: 'Verify you saved your key',
  recoveryVerifyHint: (g1: number, g2: number) =>
    `Confirm Group ${g1} and Group ${g2} (4 characters each) to activate local recovery.`,
  recoveryGroupLabel: (groupNumber: number) => `Group ${groupNumber}`,
  recoveryVerifySubmitCta: 'Verify & Activate Recovery Key',
  recoverySavingKey: 'Wrapping Vault Key…',
  recoveryVerifyMismatchError:
    'Those characters do not match the generated Recovery Key. Double-check and try again.',
  recoveryConfiguredNotice:
    'Your 24-character Recovery Key is active. Regenerating creates a brand-new key and immediately invalidates the previous one.',
  recoveryVerifiedAtPrefix: 'Verified',
  recoverySavedToast: '24-character Recovery Key verified and activated',
  recoveryReverifyTitle: 'Verify your saved Recovery Key',
  recoveryReverifySubtitle:
    'Enter your 24-character Recovery Key to confirm it can genuinely unwrap your local vault.',
  recoveryReverifyButton: 'Verify Key',
  recoveryReverifyChecking: 'Checking…',
  recoveryReverifySuccess: 'Recovery Key matches and can unlock this vault.',
  recoveryReverifyFailure: 'That key does not match this vault’s active Recovery Key.',
  recoveryReplaceConfirmTitle: 'Confirm replacing your active Recovery Key',
  recoveryReplaceConfirmBody:
    'Activating this new key immediately invalidates your previous 24-character Recovery Key. Type REPLACE to confirm:',
  recoveryReplaceKeyword: 'REPLACE',

  exportSectionTitle: 'Export Encrypted Backup',
  exportSectionSubtitle:
    'Downloads a self-contained .msi-lock.json file encrypted locally with PBKDF2-SHA256 + AES-256-GCM. No plaintext ever leaves memory.',
  exportPassphraseLabel: 'Backup Passphrase',
  exportPassphrasePlaceholder: 'Choose a strong passphrase for this backup file',
  exportConfirmLabel: 'Confirm Backup Passphrase',
  exportConfirmPlaceholder: 'Re-enter backup passphrase',
  exportCta: 'Export Encrypted Backup',
  exportingCta: 'Encrypting Backup…',
  exportPassphraseShortError: 'Backup passphrase must be at least 8 characters.',
  exportPassphraseMismatchError: 'Backup passphrase and confirmation do not match.',
  exportSuccessToast: 'Encrypted backup downloaded',

  restoreSectionTitle: 'Restore from Encrypted Backup',
  restoreSectionSubtitle:
    'Validate and decrypt an encrypted backup .json archive locally, preview entry counts, and choose whether to merge safely or overwrite.',
  restorePickFileCta: 'Choose Backup File (.json)',
  restoreSelectedFileLabel: 'Selected archive',
  restoreFileMeta: (schemaVersion: number, dateStr: string) =>
    `MSI LOCK Backup · Schema v${schemaVersion} · Exported ${dateStr}`,
  restorePassphraseLabel: 'Backup Passphrase',
  restorePassphrasePlaceholder: 'Enter the passphrase used when exporting this file',
  restoreDecryptPreviewCta: 'Decrypt & Preview Backup',
  restoreDecryptingCta: 'Decrypting…',
  restoreErrorFileTooLarge: 'Backup file exceeds the 15 MB safety limit and was not loaded.',
  restoreErrorInvalidJson: 'This file is not valid JSON. Choose an unmodified MSI LOCK backup file.',
  restoreErrorInvalidFormat: 'This file is not a recognized MSI LOCK encrypted backup archive.',
  restoreErrorUnsupportedSchema: (version?: number) =>
    version
      ? `Backup uses unsupported Schema v${version}. Update MSI LOCK before restoring.`
      : 'Backup has an invalid or unsupported schema version.',
  restoreErrorInvalidKdf:
    'Backup KDF iteration count is invalid or out of the safe range (100,000–2,000,000).',
  restoreErrorInvalidCipher:
    'Backup cipher parameters are unsupported. Only AES-256-GCM with PBKDF2-SHA-256 is accepted.',
  restoreErrorInvalidIvOrSalt:
    'Backup IV or salt metadata is malformed or has an invalid length.',
  restoreErrorCorrupted: 'Backup encryption metadata is missing or corrupted.',
  restoreErrorWrongPassphrase:
    'Could not decrypt backup. Check the backup passphrase or ensure the file was not altered.',
  restorePreviewTitle: 'Decrypted Backup Preview',
  restorePreviewSummary: (total: number, favorites: number) =>
    `${total} ${total === 1 ? 'entry' : 'entries'} · ${favorites} ${
      favorites === 1 ? 'favorite' : 'favorites'
    }`,
  restoreModeLabel: 'Restore mode',
  restoreModeMergeTitle: 'Merge safely (Recommended)',
  restoreModeMergeDesc:
    'Adds missing entries and keeps the newest revision when the same entry ID exists.',
  restoreModeOverwriteTitle: 'Overwrite current vault',
  restoreModeOverwriteDesc:
    'Replaces all current local entries with the exact contents of this backup file.',
  restoreConfirmMergeCta: 'Confirm Safe Merge',
  restoreConfirmOverwriteCta: 'Confirm Overwrite Vault',
  restoreOverwriteConfirmPrompt:
    'Type OVERWRITE to permanently replace all current entries with this backup:',
  restoreOverwriteKeyword: 'OVERWRITE',
  restoreApplyingCta: 'Re-encrypting Vault…',
  restoreSuccessMergeToast: (added: number, updated: number) =>
    `Backup merged: ${added} added, ${updated} updated`,
  restoreSuccessOverwriteToast: (total: number) =>
    `Vault restored with ${total} ${total === 1 ? 'entry' : 'entries'}`,
  restoreClearSelection: 'Choose another file',

  // Step 4: In-App TOTP Authenticator (2FA)
  totpViewTitle: '2FA Authenticator',
  totpViewSubtitle:
    'Generate time-based verification codes locally via Web Crypto. Secrets stay encrypted inside your vault.',
  totpAccountsCount: (count: number) => `${count} ${count === 1 ? 'account' : 'accounts'}`,
  totpAddCta: 'Add 2FA Account',
  totpSearchPlaceholder: 'Search service or account label…',
  totpEmptyTitle: 'No 2FA accounts yet',
  totpEmptyBody:
    'Add your Base32 TOTP secret keys (or paste an otpauth:// link) to generate offline 6-digit verification codes locally.',
  totpAddTitle: 'Add 2FA Account',
  totpEditTitle: 'Edit 2FA Account',
  totpIssuerLabel: 'Service / Issuer',
  totpIssuerPlaceholder: 'e.g. GitHub, Gmail, Cloudflare',
  totpAccountLabel: 'Account Label (optional)',
  totpAccountPlaceholder: 'e.g. name@example.com or @handle',
  totpSecretLabel: 'Base32 Secret Key (or otpauth:// URI)',
  totpSecretPlaceholder: 'JBSWY3DPEHPK3PXP…',
  totpSecretHint: 'Spaces and hyphens are stripped automatically. Stored strictly inside your encrypted vault.',
  totpAlgorithmLabel: 'Algorithm',
  totpDigitsLabel: 'Digits',
  totpPeriodLabel: 'Period',
  totpSaveCta: 'Save 2FA Account',
  totpIssuerRequiredError: 'Please enter a service or issuer name.',
  totpSecretRequiredError: 'Please enter a Base32 TOTP secret key.',
  totpSecretInvalidCharsError: 'Secret must contain only valid Base32 characters (A–Z and 2–7).',
  totpSecretTooShortError: 'Secret key looks too short (at least 16 Base32 characters required).',
  totpConfirmDeleteTitle: 'Move this 2FA account to Trash (kept 30 days)?',
  totpCopiedToast: '2FA code copied to clipboard',
  totpScanQrCta: 'Scan QR Code',
  totpUploadQrCta: 'Upload QR Image',
  totpScanQrModalTitle: 'Scan 2FA QR Code',
  totpScanQrModalHint:
    'Point your camera at the 2FA setup QR code. Decoded locally—review details before saving.',
  totpScanQrManualFallbackCta: 'Enter Key Manually',
  totpQrPrefilledNotice:
    'QR details loaded below. Review everything and tap Save when ready.',
  totpQrErrorNotFound:
    'No readable QR code was found in that image. Try a clearer image or enter the key manually.',
  totpQrErrorTooLarge: 'Image is too large (max 10 MB). Choose a smaller QR image.',
  totpQrErrorInvalidUri: 'QR code is not a valid otpauth:// 2FA link.',
  totpQrErrorUnsupportedType: (type: string) =>
    `Unsupported 2FA type "${type}". Only time-based TOTP (otpauth://totp/) is supported.`,
  totpQrErrorUnsupportedAlgorithm: (algo: string) =>
    `Unsupported algorithm "${algo}". Only SHA-1 and SHA-256 are supported.`,
  totpQrErrorUnsupportedDigits: (digits: string) =>
    `Unsupported digit count "${digits}". Only 6 or 8 digits are supported.`,
  totpQrErrorUnsupportedPeriod: (period: string) =>
    `Unsupported refresh period "${period}". Period must be a whole number between 15 and 120 seconds.`,
  totpDuplicateWarningTitle: 'Possible duplicate 2FA account',
  totpDuplicateWarningSecret: (name: string) =>
    `This secret key already matches "${name}". Tap Save Anyway if you intentionally want a duplicate.`,
  totpDuplicateWarningIdentity: (name: string) =>
    `An account named "${name}" already exists. Review your details or tap Save Anyway.`,
  totpDuplicateWarningBoth: (name: string) =>
    `An account with the same name and secret key ("${name}") already exists.`,
  totpDuplicateSaveAnywayCta: 'Save Anyway',
  totpLinkedEntryLabel: 'Link to Login Entry (optional)',
  totpLinkedEntryNone: 'Not linked',
  totpLinkedEntryHint: 'Show this live 2FA code directly inside the linked login entry.',
  totpLinkedEntryBadge: 'Linked',
  totpLinkedEntryInTrash: 'Linked entry is in Trash',
  totpLinkedEntryRemoved: 'Linked entry was removed',
  totpUnlinkCta: 'Unlink',
  totpOpenLinkedEntryAria: (title: string) => `Open linked entry ${title}`,
  entryLinkedTotpTitle: '2FA Authenticator',
  entryLinkedTotpCountBadge: (count: number) => (count === 1 ? '1 linked' : `${count} linked`),
  entryLinkedTotpMoreBadge: (extraCount: number) => `+${extraCount} more`,
  entryLinkedTotpOpenAllAria: (totalCount: number) =>
    `View all ${totalCount} linked 2FA codes in entry details`,
  entryLinkedTotpInvalidSecret: 'Invalid 2FA secret — manage to fix',
  entryLinkedTotpManageCta: 'Manage',
  entryLinkedTotpCopyAria: (name: string) => `Copy 2FA code for ${name}`,
  entryLinkedTotpManageAria: (name: string) => `Manage 2FA account ${name}`,
  entryLinkedTotpUnlinkAria: (name: string) => `Unlink 2FA account ${name}`,
  entryLinkExistingTotpCta: 'Link existing 2FA',
  entryAddNewTotpCta: 'Add & Link 2FA',
  entrySelectTotpPlaceholder: 'Choose a 2FA account to link…',
  entryNoLinkedTotpHint:
    'Link a 2FA account to view and copy its live verification code directly here.',
  entryLinkedTotpInUseNote: (entryTitle: string) => `linked to ${entryTitle}`,
  totpLinkedToast: '2FA account linked to entry',
  totpUnlinkedToast: '2FA link removed',
  totpPeriodCustomOption: (seconds: number) => `${seconds} seconds`,
  totpShortBadge: '2FA',
  totpSecondsShort: (seconds: number) => `${seconds}s`,
  totpSecondsLeftAria: (seconds: number) =>
    `${seconds} ${seconds === 1 ? 'second' : 'seconds'} remaining`,
  totpAccountMeta: (algorithm: string, digits: number, period: number) =>
    `${algorithm} · ${digits}d · ${period}s`,

  // Step 4: Local Wi-Fi / Hotspot Sync & Conflict Log
  syncViewTitle: 'Local Wi-Fi / Hotspot Sync',
  syncViewSubtitle:
    'Sync encrypted vault entries and 2FA accounts directly between your devices on the same Wi-Fi or mobile hotspot—zero cloud relay.',
  syncDeviceNameLabel: 'This Device Label',
  syncZeroCloudNote: 'Direct LAN peer-to-peer & encrypted local transfer · Zero cloud server',
  syncPendingConflictsTitle: (count: number) =>
    `${count} Sync ${count === 1 ? 'Conflict Needs' : 'Conflicts Need'} Review`,
  syncPendingConflictsSubtitle:
    'Both devices edited these items since the last sync. Choose which version to keep for each item.',
  syncLocalVersion: 'This Device (Local)',
  syncIncomingVersion: 'Incoming Device',
  syncKeepLocal: 'Keep Local',
  syncAcceptIncoming: 'Accept Incoming',
  syncKeepBoth: 'Keep Both',
  syncModeLanTab: 'Live Wi-Fi / Hotspot',
  syncModePackageTab: 'Encrypted Local File',
  syncPasskeyLabel: 'Session Pairing Passkey',
  syncLanDescription:
    'Connect both devices to the same Wi-Fi or hotspot. One device starts a Host offer and shares the pairing passkey + local offer token; the second device pastes it to generate an answer token.',
  syncHostTitle: '1. Host Local Sync Session',
  syncHostDesc: 'Create a local LAN pairing offer for another MSI LOCK device on this Wi-Fi/hotspot.',
  syncStartHostCta: 'Start Local Host Offer',
  syncJoinTitle: '2. Join Host Session',
  syncJoinDesc: 'Enter the Host’s pairing passkey above, paste their local Offer Token, and generate an Answer.',
  syncPasteOfferPlaceholder: 'Paste Local Offer Token from Host device…',
  syncGenerateAnswerCta: 'Generate Answer Token',
  syncGatheringLan: 'Preparing local Wi-Fi / hotspot candidates…',
  syncOfferReadyLabel: 'Step 1 · Share this Offer Token + Passkey with your second device',
  syncCopyOfferCta: 'Copy Offer Token',
  syncPasteAnswerLabel: 'Step 2 · Paste the Answer Token returned by your second device',
  syncPasteAnswerPlaceholder: 'Paste Answer Token from Peer device…',
  syncConnectPeerCta: 'Complete Local Pairing',
  syncAnswerReadyLabel: 'Share this Answer Token back to the Host device',
  syncCopyAnswerCta: 'Copy Answer Token',
  syncWaitingHostComplete: 'Waiting for Host device to apply Answer Token over local network…',
  syncConnectedPeer: (peerName: string) => `Paired over Local Network with ${peerName}`,
  syncConnectedHint: 'Payloads are encrypted end-to-end with your session passkey before leaving this browser.',
  syncNowCta: 'Sync Now',
  syncingNowLabel: 'Syncing Encrypted Vault…',
  syncDisconnectCta: 'Disconnect',
  syncLanConnectionError:
    'Could not establish a direct local connection. Confirm both devices are on the same Wi-Fi/hotspot, or use Encrypted Local File sync.',
  syncWebRtcUnavailable:
    'Direct peer networking is unavailable in this browser. Switch to Encrypted Local File sync.',
  syncInvalidTokenError: 'That pairing token is invalid or incomplete. Copy the full token and try again.',
  syncPasskeyTooShortError: 'Session pairing passkey must be at least 6 characters.',
  syncInvalidPackageError: 'This file is not a valid MSI LOCK encrypted sync package.',
  syncErrorFileTooLarge: 'Sync package exceeds the 15 MB safety limit and was not loaded.',
  syncErrorInvalidKdf:
    'Sync package KDF iteration count is invalid or out of the safe range (100,000–2,000,000).',
  syncErrorInvalidCipher:
    'Sync package cipher parameters are unsupported. Only AES-256-GCM with PBKDF2-SHA-256 is accepted.',
  syncErrorInvalidIvOrSalt:
    'Sync package IV or salt metadata is malformed or has an invalid length.',
  syncWrongPasskeyError: 'Could not decrypt incoming sync payload. Confirm both devices use the exact same passkey.',
  syncPkgExportTitle: 'Export Encrypted Sync Package',
  syncPkgExportDesc:
    'Encrypts your current entries and 2FA accounts with the pairing passkey above so you can transfer the file via AirDrop, Nearby Share, USB, or local Wi-Fi.',
  syncPkgExportCta: 'Create Sync Package',
  syncPkgImportTitle: 'Import & Reconcile Sync Package',
  syncPkgImportDesc:
    'Select an encrypted sync .json package from another device to merge entries and detect conflicts locally.',
  syncPkgPickCta: 'Choose Sync Package (.json)',
  syncPkgEnterPasskeyPlaceholder: 'Enter the pairing passkey from the sending device',
  syncHistoryTitle: 'Sync History',
  syncHistoryEmpty: 'No local sync sessions recorded yet.',
  syncStatusSuccess: 'Synced',
  syncStatusConflict: 'Conflicts',
  syncStatusCancelled: 'Cancelled',
  syncHistorySummary: (added: number, updated: number, totp: number, conflicts: number) =>
    `${added} added · ${updated} updated · ${totp} 2FA merged${
      conflicts > 0 ? ` · ${conflicts} conflict${conflicts === 1 ? '' : 's'}` : ''
    }`,
  syncResolvedConflictsTitle: 'Resolved Conflicts Log',
  syncCopySuffix: 'Synced copy',
  syncCompletedToast: (added: number, updated: number, totp: number) =>
    `Local sync complete: ${added} added, ${updated} updated, ${totp} 2FA synced`,
  syncConflictDetectedToast: (count: number) =>
    `Sync merged with ${count} ${count === 1 ? 'conflict' : 'conflicts'} to review`,
  syncConflictResolvedToast: 'Conflict resolved and saved locally',
  syncDeviceNameSavedToast: 'Device label updated',
  syncShowQrTitle: 'Scan this QR code from your second device',
  syncShowQrHint: 'Includes both the pairing passkey and local Offer Token for instant LAN setup.',
  syncAnswerQrTitle: 'Show this Answer QR to the Host device',
  syncAnswerQrHint: 'Scan this from the Host device (or copy the Answer Token below) to complete pairing.',
  syncScanHostQrCta: 'Scan Host QR Code',
  syncScanAnswerQrCta: 'Scan Peer Answer QR',
  syncQrModalTitleHost: 'Scan Host Pairing QR',
  syncQrModalTitleAnswer: 'Scan Peer Answer QR',
  syncQrModalHint: 'Point your camera at the MSI LOCK QR code on the other device. All scanning runs locally.',
  syncQrStartingCamera: 'Requesting camera access…',
  syncQrCameraDeniedTitle: 'Camera permission was denied',
  syncQrCameraDeniedBody:
    'Allow camera access in your browser site settings to scan QR codes, or use manual token paste / Encrypted Local File sync below.',
  syncQrCameraUnavailableTitle: 'Camera unavailable on this device',
  syncQrCameraUnavailableBody:
    'No usable camera was found in this browser context. You can still pair by pasting the token manually or transferring an Encrypted Local File.',
  syncQrFallbackManualCta: 'Use Manual Token Paste',
  syncQrFallbackFileCta: 'Switch to Encrypted File Sync',
  syncQrScanFromImageCta: 'Scan QR from Photo / Image',
  syncQrImageNotFoundError:
    'No QR code was detected in that image. Try a clearer photo or paste the token manually.',
  syncQrImageTooLargeError:
    'Selected image exceeds the 10 MB safety limit. Choose a smaller photo or scan with the camera.',
  syncQrInvalidCode: 'That QR code is not a valid MSI LOCK sync token.',
  syncQrWrongTypeOfferError:
    'That QR code is an Answer token, not a Host Offer. Scan the Host device’s Offer QR instead.',
  syncQrWrongTypeAnswerError:
    'That QR code is a Host Offer, not a Peer Answer. Scan the second device’s Answer QR instead.',
  syncQrOfferFilledNotice:
    'Host QR scanned! Passkey & Offer Token auto-filled — tap “Generate Answer Token” below to continue.',
  syncQrOfferOnlyFilledNotice:
    'Offer Token auto-filled from QR. Confirm the Host passkey above and tap “Generate Answer Token”.',
  syncQrAnswerFilledNotice:
    'Answer QR scanned! Token auto-filled — tap “Complete Local Pairing” below to connect.',
  syncQrScannedToast: 'Sync QR scanned & auto-filled locally',
  syncHostConfirmTitle: 'Ready to start pairing?',
  syncHostConfirmBody:
    'This creates a temporary pairing passkey and local QR offer for your second device. Make sure no one else can see your screen.',
  syncHostConfirmCta: 'Confirm & Start Pairing',
  syncPasskeyShowCta: 'Show',
  syncPasskeyHideCta: 'Hide',
  syncPasskeyMaskedHint: 'Hidden by default for privacy. Tap Show to view briefly.',
  syncPasskeyAutoHideCountdown: (seconds: number) => `Auto-hides in ${seconds}s`,
  syncJoinPasskeyPlaceholder: 'Enter Host pairing passkey…',
  syncPkgPreparePasskeyCta: 'Prepare Pairing Passkey',

  // Step 5: 30-Day Trash Retention
  trashViewTitle: 'Trash',
  trashViewSubtitle:
    'Deleted entries and 2FA accounts stay encrypted here for 30 days before automatic permanent removal.',
  trashItemsCount: (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`,
  trashRetentionShort: '30d',
  trashEmptyCta: 'Empty Trash',
  trashEmptyConfirmTitle: 'Empty Trash permanently?',
  trashEmptyConfirmBody:
    'All items currently in Trash will be erased immediately and cannot be recovered.',
  trashEmptyConfirmAction: 'Empty permanently',
  trashEmptyTitle: 'Trash is empty',
  trashEmptyBody:
    'When you delete an entry or 2FA account, it stays safely in Trash for 30 days so you can restore it if needed.',
  trashDaysRemaining: (days: number) => (days <= 1 ? '1 day left' : `${days} days left`),
  trashDeletedPrefix: 'Deleted',
  trashRestoreCta: 'Restore',
  trashPermanentDeleteCta: 'Delete Permanently',
  trashPermanentDeleteConfirm: 'Erase this item permanently? This cannot be undone.',
  trashMovedToast: 'Moved to Trash (kept for 30 days)',
  trashRestoredToast: 'Item restored to active vault',
  trashPermanentDeletedToast: 'Item permanently erased',
  trashEmptiedToast: 'Trash emptied permanently',
  trashAutoPurgedToast: (count: number) =>
    `${count} expired Trash ${count === 1 ? 'item' : 'items'} (>30 days) removed`,

  // Step 5: Client-Side CSV Import Wizard
  csvTitle: 'CSV Import Wizard',
  csvSubtitle:
    'Import credentials or notes from a local .csv file (Chrome, Bitwarden, 1Password, or spreadsheets). Parsed strictly in your browser—never uploaded.',
  csvPrivacyNote:
    'Zero-server import: CSV parsing, duplicate checking, and AES-256-GCM encryption happen locally in browser memory.',
  csvPickHeading: 'Choose a local CSV file to preview',
  csvPickHint: 'Supports quoted fields, commas, multi-line notes, and UTF-8 Bengali or English text.',
  csvPickCta: 'Select CSV File',
  csvErrorEmpty: 'This CSV file is empty. Please choose a file with a header row and data rows.',
  csvErrorNoRows: 'Only a header row was found with no data entries to import.',
  csvErrorMalformed: 'Could not parse CSV (unclosed quote or invalid formatting). Check the file and try again.',
  csvErrorTooLarge: 'CSV file exceeds the safe in-browser limit (5 MB or 5,000 rows). Split into smaller files.',
  csvErrorNoMappedColumns: 'Map at least one column to an MSI LOCK field before continuing.',
  csvImportFailedError: 'Could not save imported entries to local vault. Please try again.',
  csvDetectedSummary: (cols: number, rows: number) =>
    `${cols} ${cols === 1 ? 'column' : 'columns'} · ${rows} ${rows === 1 ? 'row' : 'rows'} detected`,
  csvDefaultCategoryLabel: 'Default Target Category',
  csvDefaultCategoryHint: 'Used whenever a row does not specify a recognized category column.',
  csvColumnMappingTitle: 'Map CSV Columns to Vault Fields',
  csvRevealSamplesCta: 'Show sensitive samples',
  csvHideSamplesCta: 'Mask sensitive samples',
  csvFieldLabels: {
    ignore: 'Ignore column',
    title: 'Title',
    username: 'Username / Handle',
    email: 'Email Address',
    password: 'Password / Secret',
    website: 'Website / URL',
    notes: 'Notes / Content',
    category: 'Category',
    tags: 'Tags',
    bankName: 'Bank / Institution',
    accountNumber: 'Account / Card Number',
  },
  csvContinueReviewCta: 'Review & Check Duplicates',
  csvStatReady: 'Ready to import',
  csvStatDuplicates: 'Duplicates',
  csvStatWeak: 'Short passwords',
  csvStatBlank: 'Blank rows',
  csvDuplicatesDetectedTitle: (count: number) =>
    `${count} potential ${count === 1 ? 'duplicate' : 'duplicates'} detected`,
  csvDuplicatesDetectedHint:
    'Matched against existing vault entries or repeated rows inside this CSV file.',
  csvPolicySkipDuplicates: 'Skip duplicates (Recommended)',
  csvPolicyImportAll: 'Import all as new entries',
  csvPreviewSampleTitle: (shown: number, total: number) =>
    `Previewing first ${shown} of ${total} ${total === 1 ? 'row' : 'rows'}`,
  csvDuplicateBadge: 'Duplicate',
  csvWillImportBadge: 'Will import',
  csvConfirmImportCta: (count: number) =>
    `Import ${count} Encrypted ${count === 1 ? 'Entry' : 'Entries'}`,
  csvImportingCta: 'Encrypting & Importing…',
  csvImportedToast: (count: number) =>
    `Imported ${count} encrypted ${count === 1 ? 'entry' : 'entries'} into vault`,

  // Phase-1 Batch 8: Safe Import Warnings, Duplicate Detection & Post-Import Summary
  importSafetyPlaintextTitle: 'Plaintext CSV contains unencrypted secrets',
  importSafetyPlaintextBody:
    'Import only from a source you trust. After importing, permanently delete the plaintext CSV file from your device and Downloads folder.',
  importSafetyTrustedSourceNote:
    'Import or restore only from a trusted backup you created. Make a fresh encrypted backup of your current vault first so you can return to it anytime.',
  importSafetyBackupFirstCta: 'Make an encrypted backup first',
  importSafetySecretsMaskedNote:
    'All passwords, PINs, account numbers, and 2FA secrets stay masked in this preview.',
  importSafetyNoUndoNote:
    'MSI LOCK does not support automatic one-click undo for bulk imports. Export an encrypted backup before large changes.',
  importDupReasonTitleIdentity: 'Same title & account',
  importDupReasonWebsiteIdentity: 'Same website & account',
  importDupReasonSameSecret: 'Matching secret',
  importDupReasonSameIdUnchanged: 'Already up to date',
  importStatToAdd: 'To add',
  importStatToUpdate: 'To update',
  importStatMissingInfo: 'Missing title/user',
  importStatInvalidSkipped: 'Invalid / skipped',
  importStatTotpCount: '2FA accounts',
  importBadgeMissingTitle: 'Missing title',
  importBadgeMissingUsername: 'Missing username',
  importBadgeInvalidBlank: 'Blank row',
  importBadgeInvalidOversized: 'Cell too large',
  importBadgeTotpHint: '2FA URI noted',
  importBadgeUpdateNewer: 'Update (newer)',
  importBadgeNew: 'New',
  importBadgeSkipped: 'Skipped',
  importRowDecisionImport: 'Import',
  importRowDecisionSkip: 'Skip',
  importShowAllRowsCta: (total: number) => `Show all ${total} rows`,
  importShowFewerRowsCta: 'Show first 25 rows',
  importMetaNewTags: (tags: string) => `New tags: ${tags}`,
  importMetaNewCategories: (names: string) => `New custom categories: ${names}`,
  importMetaTotpHints: (count: number) =>
    `${count} ${count === 1 ? 'row includes' : 'rows include'} an otpauth:// 2FA hint`,
  importMetaCategoriesUsed: (count: number) =>
    `${count} ${count === 1 ? 'category' : 'categories'} matched`,
  importSummaryTitle: 'Import complete',
  importSummaryAdded: 'Added',
  importSummaryUpdated: 'Updated',
  importSummarySkipped: 'Skipped',
  importSummaryFailed: 'Failed',
  importSummaryTotpAdded: '2FA added',
  importSummaryDeleteCsvReminder:
    'Reminder: Permanently delete the plaintext CSV file from your device / Downloads folder now.',
  importSummaryDismissCta: 'Done',
  restoreMergePolicySkipDuplicates: 'Skip likely duplicates (Recommended)',
  restoreMergePolicyImportAll: 'Import duplicates anyway',
  restoreMergePreviewListTitle: (shown: number, total: number) =>
    `Masked entry preview (${shown} of ${total})`,
  restoreFailedError: 'Could not save restored vault changes locally. Your existing vault was left unchanged.',

  // Step 5: Expanded Settings & Maintenance
  settingsTitle: 'Security & Vault Settings',
  settingsSubtitle: 'All security controls, auto-lock preferences, and maintenance stay strictly on this device.',
  settingsBackToList: 'Back to Settings',
  settingsCategoriesListAria: 'Settings categories',
  settingsCategoryOpenAria: (title: string, status: string) => `${title} — ${status}`,
  settingsCatSecurityTitle: 'Security Center',
  settingsCatSecurityDesc: 'Checklist, auto-lock, biometrics, clipboard, and Master Password',
  settingsCatAppearanceTitle: 'Appearance & Language',
  settingsCatAppearanceDesc: 'Theme, English / Bangla language, and opening sound',
  settingsCatVaultDataTitle: 'Vault & Data',
  settingsCatVaultDataDesc: 'Trash, local storage health, PWA install, and vault reset',
  settingsCatBackupSyncTitle: 'Backup & Sync',
  settingsCatBackupSyncDesc: 'Encrypted backup status, Recovery Key, and local device sync',
  settingsCatCloudSyncTitle: 'Cloud Sync',
  settingsCatCloudSyncDesc: 'Optional end-to-end encrypted Firebase sync (OFF by default)',
  settingsCloudSyncOffShort: 'OFF (Opt-In)',
  settingsCloudSyncOnShort: 'Encrypted Sync ON',
  settingsCloudSyncLockedShort: 'Unlock on this device',
  settingsCloudSyncConflictShort: 'Sync conflict pending',
  settingsSecurityCloudSyncEntryTitle: 'Encrypted Cloud Sync',
  settingsSecurityCloudSyncEntryDescGoogle: 'Opt-in zero-knowledge Firebase sync (OFF by default)',
  settingsSecurityCloudSyncEntryDescOffline: 'Local-only in Offline Mode · requires Google sign-in',
  settingsCatSupportAboutTitle: 'Support & About',
  settingsCatSupportAboutDesc: 'About MSI LOCK, offline legal docs, FAQs, and technical specs',
  settingsSoundOnShort: 'Sound On',
  settingsSoundOffShort: 'Sound Off',
  settingsRecoveryConfiguredShort: 'Recovery Key ready',
  settingsRecoveryNotSetShort: 'No Recovery Key',
  settingsSyncConflictsShort: (count: number) =>
    `${count} sync ${count === 1 ? 'conflict' : 'conflicts'}`,
  settingsSyncReadyShort: 'Local sync ready',
  settingsVaultDataSummary: (entries: number, trash: number) =>
    `${entries} ${entries === 1 ? 'entry' : 'entries'} · ${trash} in Trash`,
  settingsSecurityIssuesShort: (issues: number) =>
    `${issues} ${issues === 1 ? 'issue' : 'issues'}`,
  settingsSecurityAllGoodShort: 'Checks clear',
  settingsChecklistProgressShort: (completed: number, total: number) =>
    `${completed}/${total} checks done`,
  settingsBackupCardTitle: 'Encrypted Backup & Recovery',
  settingsBackupCardDesc:
    'Export encrypted vault backups, restore files, import CSV, or manage your 24-character Recovery Key.',
  settingsBackupOpenCta: 'Open Backup & Recovery',
  settingsSyncCardTitle: 'Local Device Sync',
  settingsSyncCardDesc:
    'Sync your encrypted vault between your own devices over a local connection without cloud servers.',
  settingsSyncOpenCta: 'Open Local Sync',
  settingsSyncDeviceLabel: 'This Device',
  settingsSyncHistoryCount: (count: number) =>
    `${count} ${count === 1 ? 'past sync' : 'past syncs'}`,
  settingsRecoveryKeyStatusLabel: 'Recovery Key',
  settingsSectionSecurity: 'Security & Auto-Lock',
  settingsSectionHealthStorage: 'Vault Health & Local Storage',
  settingsSectionSchemaInfo: 'Schema & App Information',
  settingsLanguageLabel: 'Interface Language',
  settingsLanguageHint: 'Switch immediately between English and Bengali.',
  settingsOpeningSoundLabel: 'Opening Sound',
  settingsOpeningSoundHint:
    'Play a subtle synthesized sound during the launch animation when allowed by your browser and device sound mode.',
  themeLabel: 'Appearance Theme',
  themeHint: 'Choose Light Glass or Dark Glass surfaces.',
  themeLight: 'Light Glass',
  themeDark: 'Dark Glass',
  switchToDark: 'Switch to Dark Glass theme',
  switchToLight: 'Switch to Light Glass theme',
  settingsAutoLockLabel: 'Inactivity Auto-Lock',
  settingsAutoLockHint: 'Wipes decrypted entries from memory after idle time.',
  autoLockOptions: {
    1: '1 minute',
    5: '5 minutes',
    10: '10 minutes',
    15: '15 minutes',
    30: '30 minutes',
    0: 'Off (manual lock only)',
  },
  settingsCustomAutoLockOption: 'Custom minutes…',
  settingsCustomAutoLockLabel: 'Custom idle minutes (1–240)',
  settingsCustomAutoLockError: 'Enter a whole number between 1 and 240 minutes.',
  settingsLockOnHideLabel: 'Lock when app goes to background',
  settingsLockOnHideHint: 'Immediately lock when switching tabs or minimizing the app.',
  settingsCooldownTitle: 'Progressive Failed-Unlock Cooldown',
  settingsCooldownActiveBadge: 'Active',
  settingsCooldownDesc:
    'Automatic local lockout delays activate after repeated wrong passwords (5s -> 15s -> 30s -> 60s -> 120s).',
  settingsCooldownStatus: (failedAttempts: number) =>
    `Current consecutive failed unlock attempts: ${failedAttempts}`,
  settingsChangePasswordTitle: 'Change Master Password',
  settingsChangePasswordSubtitle:
    'Verify your current Master Password and re-encrypt your local vault with a fresh PBKDF2 salt.',
  settingsChangePasswordCta: 'Change Password',
  settingsCurrentPasswordLabel: 'Current Master Password',
  settingsCurrentPasswordRequired: 'Enter your current Master Password first.',
  settingsChangePasswordWrongCurrent: 'Current Master Password is incorrect. No changes were made.',
  settingsChangePasswordSubmit: 'Verify & Re-encrypt Vault',
  settingsChangingPasswordCta: 'Verifying & Re-encrypting…',
  settingsChangePasswordSuccess: 'Master Password updated and vault re-encrypted locally.',
  settingsRecoveryPreservedNote:
    'Your verified 24-character Recovery Key stays active and compatible after changing your Master Password.',
  settingsOpenTrashCta: 'Open Trash',
  settingsBackupCsvTitle: 'Encrypted Backup & CSV',
  settingsBackupCsvSubtitle: 'Export, restore, or import CSV',
  settingsStorageUsageLabel: 'Local Storage Usage Estimate',
  settingsPwaStatusLabel: 'Offline PWA Status',
  settingsPwaInstalledStatus: 'Installed Standalone PWA',
  settingsPwaOfflineReadyStatus: 'Offline-ready Web App',
  settingsVaultContentsLabel: 'Encrypted Vault Contents',
  settingsVaultContentsSummary: (entries: number, totp: number, trash: number) =>
    `${entries} ${entries === 1 ? 'entry' : 'entries'} · ${totp} 2FA · ${trash} in Trash`,
  settingsVaultDetailsTitle: 'Vault Cryptography & Storage',
  schemaVersionLabel: 'Schema Version',
  encryptionSpecLabel: 'Cipher',
  encryptionSpecValue: 'AES-256-GCM (fresh 12-byte IV per save)',
  kdfSpecLabel: 'Key Derivation',
  storagePersistenceLabel: 'Browser Storage Status',
  storagePersistedYes: 'Persistent storage granted',
  storagePersistedNo: 'Best-effort browser storage',
  storagePersistedUnknown: 'Browser managed',
  storageRequestPersistCta: 'Request Persistent Storage',
  storageRequestingPersistCta: 'Requesting…',
  storagePersistGrantedNotice:
    'Persistent storage is granted. Your browser is much less likely to clear local vault data automatically.',
  storagePersistDeniedNotice:
    'Browser kept best-effort storage for now. Installing MSI LOCK as a PWA and keeping regular encrypted backups protects your vault.',
  storagePersistUnsupportedNotice:
    'Persistent storage requests are not supported by this browser. Keep regular encrypted backups to protect your vault.',
  multiTabConflictTitle: 'Vault updated in another tab',
  multiTabConflictBody:
    'A newer version of your vault was saved in another tab or window. Saving in this tab is blocked to prevent overwriting newer data. Lock and unlock again to load the latest vault.',
  multiTabReloadCta: 'Lock & Reload Latest',
  storageQuotaExceededTitle: 'Device storage is full — changes could not be saved',
  storageQuotaExceededGuidance:
    'Your browser ran out of local storage space. Export an encrypted backup right away, free up device or browser storage, and do NOT clear MSI LOCK site data or your local vault will be deleted.',
  storageOpenBackupCta: 'Export Backup Now',
  storageSaveFailedNotice:
    'Could not save changes to local browser storage. Please try again or export an encrypted backup.',
  storageCaveatTitle: 'Important PWA & browser storage caveats',
  storageCaveatBody:
    'Local IndexedDB data is isolated to this browser and domain. Clearing site data, uninstalling the browser, or Safari’s 7-day unused-origin eviction (when not installed to the Home Screen) can delete local storage. Installing MSI LOCK as a PWA and keeping periodic encrypted backups protects your data.',
  settingsClipboardLabel: 'Auto-Clear Clipboard Timer',
  settingsClipboardHint: 'Automatically wipes copied passwords, PINs, and 2FA codes after a short delay.',
  clipboardClearOptions: {
    15: '15 seconds',
    30: '30 seconds',
    60: '60 seconds',
    0: 'Off (manual)',
  },
  settingsBiometricTitle: 'Biometric Lock (Fingerprint / Face)',
  settingsBiometricSubtitle:
    'Optional local WebAuthn/Passkey unlock gate. Master Password and 24-character Recovery Key always stay available as fallbacks.',
  settingsBiometricEnableCta: 'Enable Biometric Lock',
  settingsBiometricDisableCta: 'Disable Biometrics',
  settingsBiometricEnabledBadge: 'Enabled',
  settingsBiometricPrfHint:
    'Hardware-backed WebAuthn PRF key protection active. Raw Master Password is never stored.',
  settingsBiometricSessionHint:
    'Local device passkey verification active. Re-arms automatically after your Master Password unlock without storing raw secrets.',
  settingsBiometricUnavailable:
    'Platform biometrics (Touch ID / Face ID / Windows Hello / Android Biometrics) are not available in this browser.',
  biometricEnabledToast: 'Local biometric unlock enabled',
  biometricDisabledToast: 'Biometric unlock disabled',
  aboutSectionTitle: 'About',
  aboutVersionLabel: formatAppVersionLabel('en'),
  appVersionLabel: 'App Version',
  aboutDocsHubTitle: 'Legal, Security & Help',
  aboutDocsHubSubtitle:
    'Privacy Policy, Terms of Use, offline FAQs, Security Overview, and What’s New are bundled locally inside MSI LOCK.',
  settingsRoadmapHubTitle: 'Roadmap & Security Previews',
  settingsRoadmapHubSubtitle:
    'Preview-only guides and architecture prep — no live cloud sync or billing enabled.',
  settingsRoadmapCloudSyncTitle: 'Google Cloud Sync Decision Prep',
  settingsRoadmapCloudSyncSub:
    'Compare Firestore, Drive appDataFolder & local-only + dummy AES-256-GCM simulator',
  settingsRoadmapPhotoKeyTitle: 'Photo Key Setup Guide',
  settingsRoadmapPhotoKeySub:
    'Step-by-step exact-byte rules, compression warnings & lockout prevention',
  settingsRoadmapAutofillTitle: 'Autofill Save-Prompt Feasibility',
  settingsRoadmapAutofillSub:
    'Android, iOS & Web PWA capability audit + simulated save-prompt preview',
  settingsRoadmapPreviewTag: 'Preview',
  aboutTagline: 'MSI LOCK — Your information, protected in your custody.',
  aboutByLine: 'by MSI Vertex',
  aboutNameMeaningTitle: 'The Meaning Behind MSI LOCK',
  aboutMsiMeaning: 'MSI stands for Mohammed Shariful Islam, founder of MSI Vertex.',
  aboutLockMeaning:
    'LOCK represents private, on-device local encryption and custody that keeps your personal vault sealed under your control.',
  aboutDescription:
    'MSI LOCK is an offline local vault for your passwords, banking details, diary, code, notes, and 2FA records. Your data is encrypted and stored locally on your device—never sent to MSI Vertex and never stored on MSI Vertex servers. You control your vault, Master Password, Recovery Key, and encrypted backups.',
  aboutOrganizationLine: 'MSI Vertex — Founder/Owner: MD Shariful Islam',
  aboutDeveloperLine: 'Developer: MD Shariful Islam',
  aboutProfessionLine: 'Profession: Technologist',
  aboutLocationLine: 'Paikgacha, Khulna',
  aboutPrivacyFooter:
    'All encryption, decryption, backups, and local sync happen strictly inside your device browser. Your private data never leaves your control.',
  dangerZoneTitle: 'Reset local vault',
  resetVaultButton: 'Wipe Vault & Start Over',
  resetVaultConfirmTitle: 'Erase entire local vault?',
  resetVaultConfirmBody:
    'This permanently deletes all encrypted entries and metadata on this device. There is no server copy or undo.',
  resetVaultTypePrompt: 'Type RESET to permanently wipe this local vault:',
  resetVaultKeyword: 'RESET',
  resetVaultConfirmAction: 'Erase everything',
  offlineToast: 'Working offline · All entries stay available locally',

  // Phase 1 Batch 3: Tags & Improved Search
  tagsFieldLabel: 'Tags (optional)',
  tagsFieldPlaceholder: 'Add a tag and press Enter (e.g. work, bank, জরুরি)',
  tagsFieldHint: (maxTags: number) =>
    `Up to ${maxTags} tags · Press Enter or comma to add`,
  tagsAddCta: 'Add',
  tagsRemoveAria: (tag: string) => `Remove tag ${tag}`,
  tagsMaxReachedHint: (maxTags: number) => `Maximum of ${maxTags} tags reached`,
  tagsSuggestionsLabel: 'Existing vault tags',
  tagsFilterRegionLabel: 'Filter by tag',
  tagsAllChip: 'All tags',
  tagsClickToFilterAria: (tag: string) => `Filter vault by tag #${tag}`,
  tagsActiveFilterBadge: (tag: string) => `Tag: #${tag}`,
  searchResultsCount: (shown: number, total: number) =>
    `Showing ${shown} of ${total} ${total === 1 ? 'entry' : 'entries'}`,
  totpResultsCount: (shown: number, total: number) =>
    `Showing ${shown} of ${total} 2FA ${total === 1 ? 'account' : 'accounts'}`,
  clearAllFiltersCta: 'Clear all filters',
  searchEmptyFilteredTitle: 'No matching entries found',
  searchEmptyFilteredHint:
    'Try fewer words, check spelling, or clear your active search, category, and tag filters. Secrets and passwords are never searched.',
  searchLocalNonSecretNote: 'Local search · Secrets are never matched',

  // Phase 1 Batch 4: Custom Categories (Curated Icon & Color)
  customCategoriesSectionTitle: 'Custom Categories',
  customCategoriesSectionSubtitle:
    'Create your own encrypted categories with local icons and accessible colors.',
  customCategoryNewCta: 'New Category',
  customCategoryEmptyHint:
    'No custom categories yet. Create one for things like Travel, Health, Licenses, or Projects.',
  customCategoryCreateTitle: 'Create Custom Category',
  customCategoryEditTitle: 'Edit Custom Category',
  customCategoryNameLabel: 'Category Name',
  customCategoryNamePlaceholder: 'e.g. Travel, Health, Software Licenses',
  customCategoryDescLabel: 'Short description (optional)',
  customCategoryDescPlaceholder: 'Optional note about what belongs here',
  customCategoryIconLabel: 'Choose Icon',
  customCategoryColorLabel: 'Choose Color',
  customCategoryPreviewLabel: 'Live Preview',
  customCategoryPreviewFallbackName: 'Custom Category',
  customCategorySaveCta: 'Save Category',
  customCategoryNameRequiredError: 'Enter a category name.',
  customCategoryNameDuplicateError: 'A custom category with this name already exists.',
  customCategoryMaxReachedHint: (max: number) => `Maximum of ${max} custom categories reached.`,
  customCategoryDeleteTitle: 'Delete this custom category?',
  customCategoryDeleteBody: (affectedEntries: number) =>
    affectedEntries > 0
      ? `${affectedEntries} ${affectedEntries === 1 ? 'entry' : 'entries'} in this category will move safely to Note (nothing is deleted).`
      : 'This custom category will be removed from your local vault.',
  customCategoryCreatedToast: 'Custom category created',
  customCategoryUpdatedToast: 'Custom category updated',
  customCategoryDeletedToast: 'Custom category removed',
  customCategoryDefaultDescription: 'Custom encrypted category',
  customCategoryIconLabels: {
    folder: 'Folder',
    briefcase: 'Work & Briefcase',
    home: 'Home & Family',
    wallet: 'Wallet & Bills',
    key: 'Keys & Licenses',
    shield: 'Security & ID',
    globe: 'Web & Global',
    heart: 'Health & Wellness',
    'graduation-cap': 'Education & Study',
    plane: 'Travel & Flights',
    'shopping-bag': 'Shopping & Receipts',
    wrench: 'Tools & Tech',
    music: 'Music & Media',
    gamepad: 'Gaming',
    bookmark: 'Bookmarks & Saved',
    sparkles: 'Ideas & Misc',
  },
  customCategoryColorLabels: {
    teal: 'Teal',
    indigo: 'Indigo',
    rose: 'Rose',
    emerald: 'Emerald',
    amber: 'Amber',
    sky: 'Sky Blue',
    violet: 'Violet',
    slate: 'Slate',
  },

  bulkUndoBannerRegionLabel: 'Recent bulk import undo',
  bulkUndoCsvTitle: 'Recent CSV import can be undone',
  bulkUndoBackupMergeTitle: 'Recent backup merge can be undone',
  bulkUndoSummaryEntriesAdded: (count: number) =>
    `${count} ${count === 1 ? 'entry' : 'entries'} added`,
  bulkUndoSummaryEntriesChanged: (count: number) =>
    `${count} ${count === 1 ? 'entry' : 'entries'} updated`,
  bulkUndoSummaryTotpAdded: (count: number) =>
    `${count} 2FA ${count === 1 ? 'account' : 'accounts'} added`,
  bulkUndoSummaryTotpChanged: (count: number) =>
    `${count} 2FA ${count === 1 ? 'account' : 'accounts'} updated`,
  bulkUndoSummaryCategoriesAdded: (count: number) =>
    `${count} ${count === 1 ? 'category' : 'categories'} added`,
  bulkUndoSummaryCategoriesChanged: (count: number) =>
    `${count} ${count === 1 ? 'category' : 'categories'} updated`,
  bulkUndoExpiryMinutes: (minutes: number) =>
    `Memory-only undo · expires in ~${minutes} min or on lock`,
  bulkUndoExpiryUnderOneMinute: 'Memory-only undo · expires in <1 min or on lock',
  bulkUndoCta: 'Undo',
  bulkUndoDismissAria: 'Dismiss undo banner',
  bulkUndoModalTitleCsv: 'Undo recent CSV import?',
  bulkUndoModalTitleBackupMerge: 'Undo recent backup merge?',
  bulkUndoModalSubtitle:
    'This reverts only the exact records added or updated by the most recent bulk operation in one encrypted save.',
  bulkUndoEffectHeading: 'What will happen',
  bulkUndoEffectEntriesRemove: (count: number) =>
    `Remove ${count} imported ${count === 1 ? 'entry' : 'entries'}`,
  bulkUndoEffectEntriesRestore: (count: number) =>
    `Restore prior version of ${count} updated ${count === 1 ? 'entry' : 'entries'}`,
  bulkUndoEffectTotpRemove: (count: number) =>
    `Remove ${count} added 2FA ${count === 1 ? 'account' : 'accounts'}`,
  bulkUndoEffectTotpRestore: (count: number) =>
    `Restore prior version of ${count} updated 2FA ${count === 1 ? 'account' : 'accounts'}`,
  bulkUndoEffectCategoriesRemove: (count: number) =>
    `Remove ${count} added custom ${count === 1 ? 'category' : 'categories'}`,
  bulkUndoEffectCategoriesRestore: (count: number) =>
    `Restore prior version of ${count} updated custom ${count === 1 ? 'category' : 'categories'}`,
  bulkUndoEffectCategoriesKeptInUse: (count: number) =>
    `Keep ${count} added custom ${count === 1 ? 'category' : 'categories'} now used by other entries`,
  bulkUndoUnrelatedSafeNote:
    'Unrelated entries, edits made to other items, and Trash items are left untouched. Canceling changes nothing.',
  bulkUndoLaterEditsTitle: 'Later edits detected on affected records',
  bulkUndoLaterEditsBody:
    'One or more records from this bulk operation were edited or deleted afterward. Review the counts below before deciding whether to overwrite those later changes.',
  bulkUndoConflictEditedEntries: (count: number) =>
    `${count} affected ${count === 1 ? 'entry' : 'entries'} edited after import`,
  bulkUndoConflictDeletedEntries: (count: number) =>
    `${count} affected ${count === 1 ? 'entry' : 'entries'} deleted or moved to Trash after import`,
  bulkUndoConflictEditedTotp: (count: number) =>
    `${count} affected 2FA ${count === 1 ? 'account' : 'accounts'} edited after merge`,
  bulkUndoConflictDeletedTotp: (count: number) =>
    `${count} affected 2FA ${count === 1 ? 'account' : 'accounts'} deleted or moved to Trash after merge`,
  bulkUndoConflictEditedCategories: (count: number) =>
    `${count} affected custom ${count === 1 ? 'category' : 'categories'} edited after merge`,
  bulkUndoConflictDeletedCategories: (count: number) =>
    `${count} affected custom ${count === 1 ? 'category' : 'categories'} deleted after merge`,
  bulkUndoConflictInUseCategories: (count: number) =>
    `${count} added custom ${count === 1 ? 'category is' : 'categories are'} now linked to other entries (will be kept)`,
  bulkUndoOverwriteAcknowledgeLabel:
    'I understand this will revert my later edits on the affected records listed above.',
  bulkUndoConfirmCta: 'Confirm Undo',
  bulkUndoConfirmOverwriteCta: 'Undo & Overwrite Later Edits',
  bulkUndoUndoingCta: 'Undoing…',
  bulkUndoExpiredNotice: 'Undo window expired. No changes were made.',
  bulkUndoSuccessToast: (removedCount: number, restoredCount: number) =>
    `Bulk change undone: ${removedCount} removed, ${restoredCount} restored.`,
  bulkUndoFailedError: 'Could not undo the bulk change. Your vault remains unchanged.',

  // Login Choice & Google-Mode Isolation
  loginChoiceSectionLabel: 'Choose how to continue',
  continueWithGoogleCta: 'Continue with Google',
  continueOfflineCta: 'Continue Offline',
  googleModeBadgeLabel: 'Google Account Mode',
  googleGateTitle: 'Google Sign-In is unavailable in Preview',
  googleGatePreviewNotice:
    'Google or Firebase authentication is not configured in this AI Studio Preview environment. Real Google sign-in requires external OAuth/Firebase credentials outside Preview.',
  googleGateNoPasswordNote:
    'MSI LOCK will never ask for or store your Google password.',
  googleGateOfflineSafeNote:
    'Your existing Offline local vault stays completely separate and untouched.',
  googleGateBackOfflineCta: 'Continue Offline',
  googleSignOutCta: 'Sign Out',
  googleSwitchOfflineCta: 'Switch to Offline',
  googleAccountSectionTitle: 'Google Session',
  googleAccountIsolationNote:
    'Google mode stays isolated from your Offline local vault. Signing out or switching back never deletes or changes your offline vault.',
  googleSignOutToast: 'Signed out of Google mode. Your Offline vault is untouched.',

  // Add Old Document (Offline & Google modes)
  aiImportSectionTitle: 'Add Old Document',
  aiImportSectionSubtitle:
    'Extract candidate entries from pasted text, a text/CSV/JSON file, or a photo—review and edit every item before saving.',
  aiImportBadgeLocalFallback: 'Local Parser · Preview',
  aiImportPrivacyWarningTitle: 'Sensitive data notice',
  aiImportPrivacyWarningBody:
    'Pasted text, uploaded files, or photos may contain passwords, PINs, or private account details. Review carefully before saving.',
  aiImportPreviewEngineNotice:
    'Cloud Gemini AI is not configured in this Preview. Paste and text/CSV/JSON files are parsed locally on your device without sending data anywhere.',
  aiImportTabListAria: 'Add Old Document input source',
  aiImportTabPaste: 'Paste Text',
  aiImportTabFile: 'Upload File',
  aiImportTabPhoto: 'Photo / Camera',
  aiImportPasteLabel: 'Paste accounts, notes, CSV, or JSON',
  aiImportPastePlaceholder:
    'Example:\nPlatform: GitHub\nUsername: demo-user\nURL: https://github.com\nNotes: Work repo',
  aiImportAnalyzeCta: 'Extract & Review',
  aiImportAnalyzingCta: 'Analyzing…',
  aiImportFileLabel: 'Choose a .txt, .csv, or .json file (max 2 MB)',
  aiImportFileHint: 'Only plain text (.txt), CSV (.csv), and JSON (.json) files up to 2 MB are supported.',
  aiImportChooseFileCta: 'Choose File',
  aiImportPhotoLabel: 'Upload a photo or capture with camera (max 5 MB)',
  aiImportPhotoHint: 'Supports JPG, PNG, WebP, GIF, or HEIC images up to 5 MB.',
  aiImportChoosePhotoCta: 'Choose Photo',
  aiImportTakePhotoCta: 'Take Photo',
  aiImportPhotoPreviewNoticeTitle: 'Photo extraction requires configured Gemini AI',
  aiImportPhotoPreviewNoticeBody:
    'Photo/OCR extraction is unavailable in this Preview because no Gemini AI service is configured. MSI LOCK will never fake photo extraction or invent credentials—use Paste Text or Upload File instead.',
  aiImportErrorEmpty: 'Add text or choose a non-empty file before analyzing.',
  aiImportErrorTooLarge: 'Input is too large. Keep files under 2 MB and pasted text under 200,000 characters.',
  aiImportErrorUnsupportedFile: 'Unsupported file format. Please choose a .txt, .csv, or .json file.',
  aiImportErrorInvalidJson: 'Could not read that JSON file. Check its syntax and try again.',
  aiImportErrorNoEntries: 'No candidate entries could be detected from that input.',
  aiImportErrorImageTooLarge: 'Photo is too large. Choose an image smaller than 5 MB.',
  aiImportErrorUnsupportedImage: 'Unsupported image format. Choose a JPG, PNG, WebP, GIF, or HEIC photo.',
  aiImportPreviewTitle: 'Review & Edit Before Saving',
  aiImportPreviewSubtitle: (count: number) =>
    `${count} candidate ${count === 1 ? 'entry' : 'entries'} extracted. Edit categories or fields, or remove items below.`,
  aiImportPreviewSummary: (ready: number, duplicates: number, uncertain: number) =>
    `${ready} ready · ${duplicates} duplicate · ${uncertain} uncertain`,
  aiImportTruncatedNotice: (maxCount: number) =>
    `Showing the first ${maxCount} extracted entries for safe review.`,
  aiImportDuplicateBadge: 'Possible duplicate',
  aiImportUncertainBadge: 'Needs review',
  aiImportCategoryLabel: 'Category',
  aiImportTitleFieldLabel: 'Title',
  aiImportIdentityFieldLabel: 'Email / Username / Account',
  aiImportSecretFieldLabel: 'Password / PIN / Secret',
  aiImportWebsiteFieldLabel: 'Website URL',
  aiImportNotesFieldLabel: 'Notes',
  aiImportRemoveItemCta: 'Remove',
  aiImportRemoveItemAria: (title: string) => `Remove ${title} from import preview`,
  aiImportNothingSavedYetNote:
    'Nothing is saved to your vault until you tap Confirm & Save. Cancel discards this preview.',
  aiImportCancelCta: 'Cancel',
  aiImportConfirmSaveCta: (count: number) =>
    `Confirm & Save (${count})`,
  aiImportSavingCta: 'Saving…',
  aiImportSuccessTitle: 'Old Document Added',
  aiImportSuccessSummary: (count: number) =>
    `Saved ${count} ${count === 1 ? 'entry' : 'entries'} to your encrypted local vault.`,
  aiImportImportedToast: (count: number) =>
    `Added ${count} ${count === 1 ? 'entry' : 'entries'} from old document`,
  aiImportFailedError: 'Could not save extracted entries. Your vault remains unchanged.',
  googleSigningInCta: 'Signing in with Google…',
  googleSignedInToast: (accountLabel: string) => `Signed in with Google (${accountLabel})`,
  googleErrorPopupClosed: 'Google sign-in popup was closed before completing. You can try again or continue offline.',
  googleErrorPopupBlocked: 'Popup was blocked by the browser. Allow popups for this site or try again to continue with redirect.',
  googleErrorUnauthorizedDomain: 'This domain is not yet authorized in Firebase Auth. Contact the owner or continue offline.',
  googleErrorNetwork: 'Network error during Google sign-in. Check your connection or continue offline.',
  googleErrorProviderNotEnabled: 'Google sign-in provider is not enabled on this Firebase project.',
  googleErrorUnknown: 'Could not complete Google sign-in right now. Try again or continue offline.',
  googleErrorTimeout:
    'Google sign-in did not confirm completion in time. Tap Continue with Google to retry or continue offline.',
  googleDeviceLocalBadge: 'Device-Local Encrypted',
  googleLocalLabel: 'Google Account · Device-Local Encrypted',
  googleDeviceLocalStorageNote:
    'Entries saved in Google mode are encrypted on this device with a non-extractable WebCrypto AES-256-GCM key in an isolated database. Plaintext passwords are never stored in Firestore or cloud-synced.',
  settingsCatSecurityDescGoogle: 'Checklist, password health, and clipboard auto-clear',
  onboardingBadgeGoogle: 'Quick Start · Google Mode',
  onboardingGoogleSteps: {
    deviceLocal: {
      title: '1. Device-local encrypted Google session',
      body: 'Entries saved while signed in with Google are encrypted on this device with a non-extractable AES-256-GCM key in a separate database. Plaintext passwords are never uploaded to Firestore or cloud-synced.',
    },
    browserData: {
      title: '2. Clearing browser site data deletes device-local entries',
      body: 'Because your Google-mode vault stays encrypted inside this browser’s IndexedDB, clearing site data or uninstalling the browser removes it. Enabling persistent storage helps protect local data.',
    },
  },
  checklistHomeSubtitleGoogle:
    'Complete these device-local protection steps for your Google-mode vault.',
  checklistSettingsSubtitleGoogle:
    'Live status derived strictly from your device-local Google session settings—no secrets stored.',
  checklistAllCoreDoneGoogle: 'All active device-local protections are complete.',
  checklistGooglePersistentUnsupportedDesc:
    'Your browser does not expose persistent storage requests; avoid clearing browser site data.',
  checklistGoogleFirstEntryDoneDesc:
    'You have both vault entries and 2FA codes saved in this device-local session.',
  checklistGoogleFirstEntryNeedBothDesc:
    'Save a login or note and add a 2FA authenticator to this device-local session.',
  checklistGoogleFirstEntryNeed2faDesc:
    'Entry saved — add a TOTP 2FA code whenever you are ready.',
  storageCaveatBodyGoogle:
    'Device-local IndexedDB data is isolated to this browser and domain. Clearing site data, uninstalling the browser, or Safari’s 7-day unused-origin eviction (when not installed to the Home Screen) can remove local storage. Installing MSI LOCK as a PWA and granting persistent storage helps protect your data.',
  storagePersistDeniedNoticeGoogle:
    'Browser kept best-effort storage for now. Installing MSI LOCK as a PWA helps protect your device-local encrypted vault.',
  storagePersistUnsupportedNoticeGoogle:
    'Persistent storage requests are not supported by this browser. Avoid clearing browser site data for MSI LOCK.',
  aiImportBadgeReady: 'Local Parser · Gemini Photo',
  aiImportEngineNoticeReady:
    'Pasted text and .txt/.csv/.json files are parsed locally on your device. Photo extraction uses server-side Gemini vision only after you tap Extract from Photo (images are never stored).',
  aiImportPhotoReadyNote:
    'Nothing is uploaded when you select a photo. Tap Extract from Photo to analyze it with Gemini vision and review every item before saving.',
  aiImportAnalyzePhotoCta: 'Extract from Photo',
  aiImportPhotoErrorNotConfigured:
    'Server-side Gemini photo extraction is not configured in this environment. Use Paste Text or Upload File instead.',
  aiImportPhotoErrorQuotaExceeded:
    'Free-tier Gemini quota has been reached for now. Wait a moment and try again, or use Paste Text / Upload File.',
  aiImportPhotoErrorBillingOrKey:
    'Gemini API key or free-tier access is unavailable right now. No billing was enabled; use Paste Text or Upload File instead.',
  aiImportPhotoErrorRateLimited:
    'Too many photo extraction requests in a short time. Please wait a minute and try again.',
  aiImportPhotoErrorFailed:
    'Could not analyze that photo right now. Try a clearer image or use Paste Text / Upload File.',
  aiImportStartAnotherCta: 'Add Another Document',
  settingsCatAiImportTitle: 'Add Old Document',
  settingsCatAiImportDesc: 'Paste text, upload .txt/.csv/.json, or scan a photo with review before saving',
  settingsCatAiImportSummary: 'Paste · File · Photo',
  bulkUndoAiTitle: 'Old document added — Undo available',
  bulkUndoModalTitleAi: 'Undo recently added old document?',
  googleProfileMenuTriggerAria: (accountLabel: string) => `Google account menu (${accountLabel})`,
  googleProfileMenuLabel: 'Google account',
  googleLogOutCta: 'Log Out',
  aiImportConflictBadge: 'Multiple values found',
  aiImportConflictPickPrompt: 'Different values were detected — choose one to keep or edit directly:',
  aiImportConflictOptionAria: (index: number) => `Use detected option ${index}`,
  aiImportFieldNeedsReviewBadge: 'Check',
  aiImportNotesEmptyPlaceholder: 'No extra notes (all detected fields mapped cleanly)',
  aiImportEnhanceWithAiCta: 'Refine Unclear Entries with Gemini',
  aiImportEnhancingWithAiCta: 'Refining with Gemini…',
  aiImportEnhanceWithAiHint:
    'Some messy lines still need review. Optionally send this pasted/file text to server-side Gemini for structured field cleanup (never auto-saved or stored).',
  aiImportSmartAppliedNote: 'Refined with smart normalization — review every field before saving.',
  aiImportSmartErrorFailed:
    'Could not refine text with Gemini right now. You can edit the detected fields below directly.',
  aiImportFieldEmailLabel: 'Email',
  aiImportFieldUsernameLabel: 'Username / Handle',
  aiImportFieldPhoneLabel: 'Phone',
  aiImportFieldAccountHolderLabel: 'Account Holder / Name',
  aiImportFieldAccountNumberLabel: 'Account Number',
  aiImportFieldRoutingNumberLabel: 'Routing Number',
  aiImportFieldBranchLabel: 'Branch',
  aiImportFieldIbanLabel: 'IBAN',
  aiImportFieldSwiftLabel: 'SWIFT / BIC',
  aiImportFieldCardNumberLabel: 'Card Number',
  aiImportValidationFixHint: 'Please complete the highlighted required fields before saving.',
};

const bn: Translations = {
  appName: 'MSI LOCK',
  offlineLocalLabel: 'অফলাইন · লোকাল ভল্ট',
  skipToMainContent: 'মূল অংশে যান',
  introSkipAriaLabel: 'MSI LOCK উদ্বোধনী অ্যানিমেশন। স্কিপ করতে যেকোনো স্থানে ট্যাপ, ক্লিক বা যেকোনো কী চাপুন।',
  offlineShort: 'অফলাইন · লোকাল',
  lockNow: 'এখনই লক',
  unlockVault: 'ভল্ট আনলক করুন',
  unlocking: 'ডিক্রিপ্ট হচ্ছে…',
  creatingVault: 'ভল্ট এনক্রিপ্ট হচ্ছে…',
  languageSwitchLabel: 'EN',
  languageMenuTriggerAria: 'ভাষা পরিবর্তন করুন',
  languageMenuLabel: 'ভাষা নির্বাচন করুন',
  trashBackToSettings: 'সেটিংসে ফিরুন',
  settingsTrashSubtitle: 'সম্প্রতি মুছে ফেলা এন্ট্রি ও ২এফএ ফিরিয়ে আনুন অথবা স্থায়ীভাবে মুছুন।',
  installApp: 'অ্যাপ ইনস্টল',
  installOnIOS: 'আইফোনে ইনস্টল',
  iosInstallTitle: 'আইফোন / আইপ্যাডে MSI LOCK ইনস্টল করুন',
  iosInstallStep1: '১. Safari টুলবারের Share আইকনে ট্যাপ করুন।',
  iosInstallStep2: '২. নিচে স্ক্রল করে “Add to Home Screen” বেছে নিন।',
  iosInstallStep3: '৩. “Add” ট্যাপ করলে অ্যাপটি অফলাইনে নেটিভ অ্যাপের মতো চলবে।',
  close: 'বন্ধ করুন',
  cancel: 'বাতিল',
  save: 'সংরক্ষণ',
  delete: 'মুছুন',
  edit: 'সম্পাদনা',
  done: 'সম্পন্ন',
  back: 'পেছনে',
  copy: 'কপি',
  copied: 'কপি হয়েছে',
  copiedToast: 'ক্লিপবোর্ডে কপি হয়েছে',
  copiedWithTimerToast: (seconds: number) =>
    `কপি হয়েছে · ${toBanglaDigits(seconds)} সেকেন্ড পর ক্লিপবোর্ড মুছবে`,
  clipboardClearedToast: 'ক্লিপবোর্ড স্বয়ংক্রিয়ভাবে পরিষ্কার করা হয়েছে',
  clipboardAutoClearFailedToast: 'ক্লিপবোর্ড স্বয়ংক্রিয়ভাবে মুছা যায়নি — প্রয়োজনে নিজে মুছে নিন',
  copyFailedToast: 'কপি করা যায়নি',
  revealValue: 'দেখুন',
  hideValue: 'লুকান',
  showPassword: 'পাসওয়ার্ড দেখুন',
  hidePassword: 'পাসওয়ার্ড লুকান',

  setupOfflineBadge: 'অফলাইন · লোকাল ভল্ট',
  setupTitle: 'আপনার লোকাল ভল্ট তৈরি করুন',
  setupSubtitle:
    'একটি শক্তিশালী মাস্টার পাসওয়ার্ড দিন। এটি এই ডিভাইসেই আপনার AES-256-GCM এনক্রিপশন কী তৈরি করবে এবং কখনো কোথাও সংরক্ষণ হবে না।',
  setupShortSubtitle: 'আপনার পাসওয়ার্ড কখনো এই ডিভাইসের বাইরে যায় না।',
  setupNoCloudWarning:
    'কোনো ক্লাউড রিকভারি নেই। আপনার রিকভারি কী ও এনক্রিপ্টেড ব্যাকআপ নিরাপদে রাখুন।',
  setupSecurityDetailsToggle: 'নিরাপত্তার বিবরণ',
  setupDetailsEncryptionTitle: 'লোকাল AES-256-GCM এনক্রিপশন',
  setupDetailsRecoveryTitle: 'সার্ভার বা ক্লাউড রিকভারি নেই',
  setupDetailsCryptoTitle: 'এনক্রিপশন স্পেসিফিকেশন',
  setupDetailsKdfLine: 'PBKDF2-SHA256 · ৩,১০,০০০ ইটারেশন · ১২৮-বিট র‍্যান্ডম সল্ট',
  setupDetailsCipherLine: 'AES-256-GCM · প্রতি সংরক্ষণে নতুন ৯৬-বিট IV · স্কিমা v5',
  masterPasswordLabel: 'মাস্টার পাসওয়ার্ড',
  masterPasswordPlaceholder: 'মনে রাখার মতো পাসফ্রেজ দিন (কমপক্ষে ১০ অক্ষর)',
  confirmPasswordLabel: 'মাস্টার পাসওয়ার্ড নিশ্চিত করুন',
  confirmPasswordPlaceholder: 'আবার মাস্টার পাসওয়ার্ড লিখুন',
  createVaultCta: 'এনক্রিপ্টেড ভল্ট তৈরি করুন',
  strengthLabel: 'পাসওয়ার্ডের শক্তি',
  strengthLevels: {
    empty: 'দেওয়া হয়নি',
    weak: 'দুর্বল',
    fair: 'মোটামুটি',
    good: 'ভালো',
    strong: 'শক্তিশালী',
  },
  strengthTipsTitle: 'কার্যকর পরামর্শ',
  tipMinLength: 'কমপক্ষে ১০টি অক্ষর ব্যবহার করুন (ন্যূনতম ৮)',
  tipMixedCase: 'বড় ও ছোট হাতের অক্ষর (অথবা বাংলা শব্দ) মেশান',
  tipNumberOrSymbol: 'অন্তত একটি সংখ্যা বা বিশেষ চিহ্ন রাখুন',
  tipPassphrase: '৩–৪ শব্দের বড় পাসফ্রেজ (১৬+ অক্ষর) সবচেয়ে নিরাপদ',
  tipShortMinLength: 'ন্যূনতম ৮ অক্ষর (১০+ ভালো)',
  tipShortMixedCase: 'বড় ও ছোট অক্ষর',
  tipShortNumberOrSymbol: 'সংখ্যা বা বিশেষ চিহ্ন',
  tipShortPassphrase: '১৬+ অক্ষরের পাসফ্রেজ',
  errorPasswordTooShort: 'মাস্টার পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।',
  errorPasswordMismatch: 'দুটি মাস্টার পাসওয়ার্ড মেলেনি।',
  errorCryptoUnavailable:
    'Web Crypto API ব্যবহারের জন্য HTTPS বা localhost প্রয়োজন। নিরাপদ ব্রাউজার কনটেক্সটে খুলুন।',
  setupStorageHeading: 'লোকাল স্টোরেজ সম্পর্কে স্পষ্ট তথ্য',
  setupStorageNote:
    'MSI LOCK-এ কোনো সার্ভার বা ক্লাউড রিকভারি নেই। ভল্ট খোলার পর ব্যাকআপ ট্যাব থেকে ২৪-অক্ষরের রিকভারি কী সেটআপ করুন এবং নিয়মিত এনক্রিপ্টেড ব্যাকআপ এক্সপোর্ট করুন।',

  lockTitle: 'ভল্ট লক করা আছে',
  lockSubtitle: 'তথ্যগুলো মেমোরিতে ডিক্রিপ্ট করতে আপনার মাস্টার পাসওয়ার্ড দিন।',
  enterMasterPasswordPlaceholder: 'মাস্টার পাসওয়ার্ড',
  wrongPasswordError: 'ভল্ট আনলক করা যায়নি। মাস্টার পাসওয়ার্ড যাচাই করে আবার চেষ্টা করুন।',
  cooldownActiveTitle: 'আনলক সাময়িকভাবে স্থগিত',
  cooldownWaitMessage: (seconds: number) =>
    `আবার চেষ্টা করতে ${toBanglaDigits(seconds)} সেকেন্ড অপেক্ষা করুন।`,
  failedAttemptsNote: (count: number) => `${toBanglaDigits(count)} বার ব্যর্থ চেষ্টা`,
  lockStorageNote:
    'ডেটা এই ব্রাউজারের এনক্রিপ্টেড IndexedDB-তে সংরক্ষিত। ব্রাউজারের সাইট ডেটা মুছলে ভল্টটি মুছে যাবে।',
  lockReasonInactivity: 'নিষ্ক্রিয় থাকার কারণে স্বয়ংক্রিয়ভাবে লক হয়েছে।',
  lockReasonHidden: 'অ্যাপ ব্যাকগ্রাউন্ডে যাওয়ায় স্বয়ংক্রিয়ভাবে লক হয়েছে।',
  lockReasonManual: 'ভল্ট লক করা হয়েছে এবং মেমোরি মুছে ফেলা হয়েছে।',
  useRecoveryKeyLink: 'পাসওয়ার্ড ভুলে গেছেন? ২৪-অক্ষরের রিকভারি কী ব্যবহার করুন',
  backToPasswordUnlock: 'মাস্টার পাসওয়ার্ডে ফিরে যান',
  recoveryUnlockTitle: 'লোকালি ভল্ট রিকভার করুন',
  recoveryUnlockSubtitle:
    'আপনার যাচাইকৃত ২৪-অক্ষরের রিকভারি কী দিয়ে ভল্ট আনলক করুন এবং নতুন মাস্টার পাসওয়ার্ড দিয়ে পুনরায় এনক্রিপ্ট করুন।',
  recoveryKeyInputLabel: '২৪-অক্ষরের রিকভারি কী',
  recoveryKeyInputPlaceholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX',
  newMasterPasswordLabel: 'নতুন মাস্টার পাসওয়ার্ড',
  confirmNewMasterPasswordLabel: 'নতুন মাস্টার পাসওয়ার্ড নিশ্চিত করুন',
  recoveryUnlockCta: 'আনলক ও নতুন পাসওয়ার্ড সেট করুন',
  recoveringVault: 'যাচাই ও এনক্রিপ্ট হচ্ছে…',
  recoveryInvalidFormatError: 'আপনার ২৪-অক্ষরের রিকভারি কী সম্পূর্ণ লিখুন (৪ অক্ষরের ৬টি গ্রুপ)।',
  recoveryUnlockFailedError:
    'এই রিকভারি কী দিয়ে ভল্ট আনলক করা যায়নি। প্রতিটি অক্ষর মিলিয়ে আবার চেষ্টা করুন।',
  recoveryNotConfiguredNote:
    'এই ভল্টে এখনো কোনো রিকভারি কী সেট করা হয়নি। মাস্টার পাসওয়ার্ড দিয়ে আনলক করে ব্যাকআপ ট্যাবে রিকভারি কী তৈরি করুন।',
  recoveryResetSuccessToast: 'ভল্ট আনলক হয়েছে এবং নতুন মাস্টার পাসওয়ার্ডে এনক্রিপ্ট হয়েছে',
  biometricUnlockCta: 'বায়োমেট্রিক দিয়ে আনলক (ফিঙ্গারপ্রিন্ট / ফেস)',
  biometricUnlocking: 'ডিভাইস বায়োমেট্রিক যাচাই হচ্ছে…',
  biometricSessionExpiredNote:
    'অ্যাপ রিস্টার্ট হওয়ার পর দ্রুত বায়োমেট্রিক আনলক পুনরায় চালু করতে একবার মাস্টার পাসওয়ার্ড দিন।',
  biometricFailedError: 'বায়োমেট্রিক যাচাই সফল হয়নি। আনলক করতে মাস্টার পাসওয়ার্ড ব্যবহার করুন।',
  biometricCancelledError: 'বায়োমেট্রিক যাচাই বাতিল করা হয়েছে।',
  biometricCredentialMismatchError:
    'বায়োমেট্রিক পাসকি এই ভল্টের নিবন্ধিত ক্রেডেনশিয়ালের সাথে মেলেনি। মাস্টার পাসওয়ার্ড দিয়ে আনলক করুন।',
  biometricOriginMismatchError:
    'এই অ্যাপ ঠিকানার জন্য বায়োমেট্রিক অরিজিন যাচাই ব্যর্থ হয়েছে। মাস্টার পাসওয়ার্ড দিয়ে আনলক করুন।',
  biometricChallengeMismatchError:
    'বায়োমেট্রিক চ্যালেঞ্জ যাচাই ব্যর্থ হয়েছে। আবার চেষ্টা করুন অথবা মাস্টার পাসওয়ার্ড ব্যবহার করুন।',
  biometricUserVerificationError:
    'ডিভাইস বায়োমেট্রিক ব্যবহারকারী যাচাই (ফিঙ্গারপ্রিন্ট/ফেস/পিন) নিশ্চিত করেনি। মাস্টার পাসওয়ার্ড দিয়ে আনলক করুন।',
  biometricAssertionInvalidError:
    'বায়োমেট্রিক যাচাই থেকে অবৈধ উত্তর পাওয়া গেছে। আনলক করতে মাস্টার পাসওয়ার্ড ব্যবহার করুন।',

  navPrimaryAria: 'মূল নেভিগেশন',
  navMobileAria: 'মোবাইল নেভিগেশন',
  navNotes: 'ভল্ট',
  navCategories: 'ক্যাটাগরি',
  navTotp: '২এফএ',
  navBackup: 'ব্যাকআপ',
  navSync: 'সিঙ্ক',
  navTrash: 'ট্র্যাশ',
  navSettings: 'সেটিংস',
  plannedLabel: 'আসন্ন',
  step1ActiveLabel: 'সক্রিয়',

  categories: {
    social: {
      name: 'সোশ্যাল মিডিয়া',
      description: 'ইউজারনেম, লগইন পাসওয়ার্ড, প্রোফাইল লিংক ও রিকভারি নোট।',
    },
    email: {
      name: 'ইমেইল',
      description: 'ইমেইল অ্যাকাউন্ট, প্রোভাইডার, পাসওয়ার্ড ও রিকভারি তথ্য।',
    },
    bank: {
      name: 'ব্যাংক',
      description: 'অ্যাকাউন্ট নম্বর, ব্রাঞ্চ, পিন ও ব্যাংকিং লগইন তথ্য।',
    },
    diary: {
      name: 'ডায়েরি',
      description: 'তারিখসহ ব্যক্তিগত ডায়েরি ও দৈনন্দিন অনুভূতি।',
    },
    code: {
      name: 'কোড',
      description: 'কোড স্নিপেট, এপিআই টোকেন, এনভায়রনমেন্ট কী ও কমান্ড।',
    },
    note: {
      name: 'নোট',
      description: 'সাধারণ ব্যক্তিগত নোট, তালিকা ও প্রয়োজনীয় তথ্য।',
    },
  },
  allCategoriesLabel: 'সবগুলো',
  categoriesViewTitle: 'ক্যাটাগরি ও পাসওয়ার্ড হেলথ',
  categoriesViewSubtitle:
    'ক্যাটাগরি অনুযায়ী এনক্রিপ্টেড তথ্য দেখুন এবং লোকালি পাসওয়ার্ডের নিরাপত্তা যাচাই করুন।',
  addInCategory: 'যোগ করুন',
  browseCategory: 'তথ্য দেখুন',
  entriesCount: (count: number) => `${toBanglaDigits(count)}টি এন্ট্রি`,

  workspaceTitle: 'ভল্ট এন্ট্রি',
  notesCount: (count: number) => `${toBanglaDigits(count)}টি এন্ট্রি`,
  newNote: 'নতুন এন্ট্রি',
  searchPlaceholder: 'শিরোনাম, অ্যাকাউন্ট, ট্যাগ, ওয়েবসাইট বা নোট খুঁজুন…',
  searchPlaceholderShort: 'ভল্টে খুঁজুন…',
  clearSearch: 'অনুসন্ধান মুছুন',
  filterAll: 'সবগুলো',
  filterFavorites: 'প্রিয়',
  filterHealth: 'সতর্কতা',
  sortLabel: 'সাজান',
  sortUpdatedDesc: 'সাম্প্রতিক হালনাগাদ',
  sortUpdatedAsc: 'পুরোনো হালনাগাদ',
  sortCreatedDesc: 'নতুন তৈরি',
  sortTitleAsc: 'শিরোনাম ক্রম',
  cardDensityGroupLabel: 'কার্ড ভিউ ঘনত্ব',
  cardDensityComfortable: 'বিস্তারিত',
  cardDensityCompact: 'সংক্ষিপ্ত',
  cardQuickCopyUserShort: 'ইউজার',
  cardQuickCopyPasswordShort: 'পাসওয়ার্ড',
  cardQuickCopyUserAria: (title: string) => `${title}-এর ইউজারনেম বা ইমেইল কপি করুন`,
  cardQuickCopyPasswordAria: (title: string) => `${title}-এর পাসওয়ার্ড বা সিক্রেট কপি করুন`,
  emptyVaultTitle: 'আপনার ভল্ট এখনো খালি',
  emptyVaultBody:
    'সোশ্যাল লগইন, ব্যাংক তথ্য, ব্যক্তিগত ডায়েরি, কোড বা নোট—সবকিছু IndexedDB-তে সংরক্ষণের আগে AES-256-GCM দিয়ে এনক্রিপ্ট হয়।',
  emptyVaultBodyShort: 'পাসওয়ার্ড, ব্যাংক তথ্য, কোড ও ব্যক্তিগত নোট নিরাপদে এই ডিভাইসে সংরক্ষণ করুন।',
  emptyVaultCta: 'প্রথম এন্ট্রি তৈরি করুন',
  noSearchResultsTitle: 'কোনো এন্ট্রি পাওয়া যায়নি',
  noSearchResultsBody: 'অন্য শব্দ দিয়ে খুঁজুন অথবা সক্রিয় ক্যাটাগরি ও ফিল্টার পরিষ্কার করুন।',
  resetFilters: 'ফিল্টার রিসেট করুন',
  untitledNote: 'শিরোনামহীন এন্ট্রি',
  emptyNotePreview: 'অতিরিক্ত কোনো তথ্য নেই',
  updatedPrefix: 'হালনাগাদ',
  createdPrefix: 'তৈরি',
  favoriteAdd: 'প্রিয় তালিকায় রাখুন',
  favoriteRemove: 'প্রিয় তালিকা থেকে সরান',
  favoriteLabel: 'প্রিয়',
  encryptedSavedHint: 'লোকালি এনক্রিপ্টেড · AES-256-GCM',

  newNoteTitle: 'নতুন ভল্ট এন্ট্রি',
  editNoteTitle: 'এন্ট্রি সম্পাদনা',
  viewNoteTitle: 'এনক্রিপ্টেড এন্ট্রি',
  pickCategoryTitle: 'কী যোগ করবেন?',
  pickCategorySubtitle: 'নতুন এনক্রিপ্টেড এন্ট্রির জন্য একটি ক্যাটাগরি বেছে নিন।',
  categoryFieldLabel: 'ক্যাটাগরি',
  noteTitleLabel: 'শিরোনাম',
  noteTitlePlaceholder: 'একটি স্পষ্ট শিরোনাম লিখুন (যেমন: রাউটার ওয়াই-ফাই, পাসপোর্ট নোট)',
  noteContentLabel: 'বিস্তারিত',
  noteContentPlaceholder: 'নিশ্চিন্তে লিখুন… সবকিছু এই ডিভাইসেই এনক্রিপ্টেড থাকে।',
  diaryContentLabel: 'ডায়েরির লেখা',
  diaryContentPlaceholder: 'আজকের ব্যক্তিগত ভাবনা ও অভিজ্ঞতা লিখুন…',
  codeContentLabel: 'কোড / স্নিপেট',
  codeContentPlaceholder: 'কোড, কমান্ড বা কনফিগারেশন পেস্ট করুন…',
  extraNotesLabel: 'অতিরিক্ত নোট',
  extraNotesPlaceholder: 'ঐচ্ছিক নোট বা বাড়তি তথ্য…',

  fieldPlatform: 'প্ল্যাটফর্ম',
  fieldPlatformCustomPlaceholder: 'কাস্টম প্ল্যাটফর্মের নাম লিখুন',
  fieldPlatformOther: 'অন্যান্য',
  platformChoosePlaceholder: 'প্ল্যাটফর্ম নির্বাচন করুন',
  platformPickerTitle: 'প্ল্যাটফর্ম নির্বাচন করুন',
  platformPickerSearchPlaceholder: 'প্ল্যাটফর্ম খুঁজুন…',
  platformPickerNoMatches: 'কোনো প্রিসেট মেলেনি — নিচে অন্যান্য বেছে নিন',
  platformPickerCustomSubtitle: 'যেকোনো কাস্টম প্ল্যাটফর্মের নাম লিখুন',
  categoryPickerSheetTitle: 'ক্যাটাগরি নির্বাচন করুন',
  fieldName: 'নাম',
  fieldEmailNamePlaceholder: 'যেমন: পার্সোনাল জিমেইল, অফিস ইমেইল',
  fieldSocialNamePlaceholder: 'যেমন: পার্সোনাল ফেসবুক, বিজনেস পেজ',
  fieldPhoneOrEmail: 'ফোন বা ইমেইল',
  fieldPhoneOrEmailPlaceholder: 'ফোন নম্বর বা ইমেইল ঠিকানা',
  fieldRegistrationContact: 'ফোন বা ইমেইল',
  fieldRegistrationContactPlaceholder: 'ফোন নম্বর বা ইমেইল ঠিকানা',
  fieldSocialHandle: 'নাম / ইউজারনেম বা @হ্যান্ডেল',
  fieldSocialHandlePlaceholder: 'প্রোফাইল নাম, ইউজারনেম বা @হ্যান্ডেল',
  fieldUsername: 'ইউজারনেম / হ্যান্ডেল',
  fieldUsernamePlaceholder: 'ইউজারনেম বা @হ্যান্ডেল',
  fieldEmail: 'ইমেইল ঠিকানা',
  fieldEmailPlaceholder: 'name@example.com',
  fieldPassword: 'পাসওয়ার্ড',
  fieldPasswordPlaceholder: 'পাসওয়ার্ড লিখুন বা জেনারেট করুন',
  fieldWebsite: 'ওয়েবসাইট / প্রোফাইল লিংক (ঐচ্ছিক)',
  fieldWebsitePlaceholder: 'https://',
  fieldProvider: 'প্রোভাইডার / মেইল সার্ভার',
  fieldProviderPlaceholder: 'মেইল প্রোভাইডারের নাম',
  fieldRecoveryInfo: 'রিকভারি ইমেইল',
  fieldRecoveryInfoPlaceholder: 'ব্যাকআপ রিকভারি ইমেইল ঠিকানা',
  fieldPhoneNumber: 'ফোন নম্বর',
  fieldPhoneNumberPlaceholder: 'অ্যাকাউন্টে যুক্ত ফোন নম্বর',
  fieldBankName: 'ব্যাংকের নাম',
  fieldBankNamePlaceholder: 'ব্যাংক বা আর্থিক প্রতিষ্ঠানের নাম লিখুন',
  fieldAccountHolder: 'অ্যাকাউন্টধারীর নাম',
  fieldAccountHolderPlaceholder: 'অ্যাকাউন্টে থাকা পূর্ণ নাম',
  fieldAccountNumber: 'অ্যাকাউন্ট নম্বর',
  fieldAccountNumberPlaceholder: 'অ্যাকাউন্ট নম্বর লিখুন',
  fieldCardNumber: 'কার্ড নম্বর',
  fieldCardNumberPlaceholder: 'ডেবিট বা ক্রেডিট কার্ড নম্বর',
  fieldRoutingNumber: 'রাউটিং নম্বর',
  fieldRoutingNumberPlaceholder: 'যেমন: 021000021',
  fieldRoutingOrBranch: 'ব্রাঞ্চ / রাউটিং তথ্য',
  fieldRoutingOrBranchPlaceholder: 'ব্রাঞ্চের নাম বা রাউটিং তথ্য',
  fieldIban: 'আইবিএএন (IBAN)',
  fieldIbanPlaceholder: 'আন্তর্জাতিক ব্যাংক অ্যাকাউন্ট নম্বর',
  fieldSwiftBic: 'সুইফট / বিআইসি (SWIFT/BIC)',
  fieldSwiftBicPlaceholder: 'ব্যাংকের SWIFT বা BIC কোড',
  fieldPinOrPassword: 'পিন / ব্যাংকিং পাসওয়ার্ড',
  fieldPinOrPasswordPlaceholder: 'ব্যাংকিং পিন বা অনলাইন পাসওয়ার্ড',
  fieldEntryDate: 'তারিখ',
  fieldMood: 'অনুভূতি / মুড',
  fieldMoodPlaceholder: 'যেমন: শান্ত, কৃতজ্ঞ, মনোযোগী',
  fieldCodeTitlePlaceholder: 'কোড বা সিক্রেটের শিরোনাম',
  fieldCodeLanguage: 'ল্যাঙ্গুয়েজ / ফরম্যাট',
  fieldCodeLanguagePlaceholder: 'TypeScript, SQL, Shell, JSON',
  fieldSecretValue: 'API কী / সিক্রেট টোকেন',
  fieldSecretValuePlaceholder: 'ঐচ্ছিক গোপন টোকেন বা API কী',
  copySnippet: 'কোড কপি করুন',

  fieldRequiredLabel: 'আবশ্যক',
  fieldRequiredEitherLabel: 'আবশ্যক (যেকোনো একটি)',
  fieldOptionalLabel: 'ঐচ্ছিক',
  formSectionAccount: 'অ্যাকাউন্টের তথ্য',
  formSectionBank: 'ব্যাংক ও অ্যাকাউন্ট',
  formSectionCode: 'কোডের তথ্য',
  formSectionDiary: 'ডায়েরি এন্ট্রি',
  formSectionNote: 'নোটের তথ্য',
  formSectionSecret: 'নিরাপত্তা ও সিক্রেট',
  formSectionExtra: 'নোট ও ট্যাগ',
  formSectionTags: 'ট্যাগ',
  validationFillRequiredHint: 'সংরক্ষণ করতে আবশ্যক তথ্য পূরণ করুন',
  entryValidationErrors: {
    socialPlatformRequired: 'একটি প্ল্যাটফর্ম নির্বাচন করুন অথবা কাস্টম প্ল্যাটফর্মের নাম লিখুন।',
    socialAccountRequired: 'ফোন নম্বর বা ইমেইল ঠিকানা দিন।',
    emailAddressRequired: 'ইমেইল ঠিকানা লিখুন।',
    emailAddressInvalid: 'সঠিক ইমেইল ঠিকানা লিখুন (যেমন name@example.com)।',
    emailPasswordRequired: 'এই ইমেইল অ্যাকাউন্টের পাসওয়ার্ড দিন।',
    bankNameRequired: 'ব্যাংক বা আর্থিক প্রতিষ্ঠানের নাম লিখুন।',
    bankNumberRequired: 'অ্যাকাউন্ট নম্বর অথবা কার্ড নম্বর লিখুন।',
    diaryTitleRequired: 'ডায়েরি এন্ট্রির জন্য একটি শিরোনাম লিখুন।',
    diaryContentRequired: 'সংরক্ষণের আগে ডায়েরির লেখা লিখুন।',
    codeTitleRequired: 'এই কোড বা সিক্রেটের একটি শিরোনাম লিখুন।',
    codeContentOrSecretRequired: 'API কী/সিক্রেট অথবা কোড স্নিপেট দিন।',
    noteTitleRequired: 'এই নোটের জন্য একটি শিরোনাম লিখুন।',
    noteContentRequired: 'সংরক্ষণের আগে নোটের বিস্তারিত লিখুন।',
    customTitleRequired: 'এই এন্ট্রির জন্য একটি শিরোনাম লিখুন।',
    customContentRequired: 'সংরক্ষণের আগে বিস্তারিত লিখুন।',
  },

  saveNote: 'এন্ট্রি সংরক্ষণ',
  savingNote: 'এনক্রিপ্ট হচ্ছে…',
  deleteNote: 'ট্র্যাশে সরান',
  confirmDeleteTitle: 'এন্ট্রিটি কি ট্র্যাশে সরাবেন?',
  confirmDeleteBody: 'এটি ৩০ দিন ট্র্যাশে এনক্রিপ্টেড থাকবে, এর মধ্যে যেকোনো সময় পুনরুদ্ধার করা যাবে।',
  confirmDeleteAction: 'ট্র্যাশে সরান',
  revisionLabel: (rev: number) => `রিভিশন ${toBanglaDigits(rev)}`,
  wordsCount: (count: number) => `${toBanglaDigits(count)} শব্দ`,
  entryDetailGroupCredentials: 'লগইন ও তথ্য',
  entryDetailGroupRecovery: 'রিকভারি ও যোগাযোগ',
  entryDetailGroupAccount: 'ব্যাংক অ্যাকাউন্ট',
  entryDetailGroupCardSecurity: 'কার্ড ও নিরাপত্তা',
  entryDetailGroupCodeSecret: 'কোড ও সিক্রেট',
  entryDetailGroupDiaryMeta: 'ডায়েরির তথ্য',
  entryDetailGroupDetails: 'বিস্তারিত',
  entryQuickCopyUsername: 'ইউজারনেম কপি',
  entryQuickCopyEmail: 'ইমেইল কপি',
  entryQuickCopyAccount: 'অ্যাকাউন্ট কপি',
  entryQuickCopyPassword: 'পাসওয়ার্ড কপি',
  entryQuickCopyPin: 'পিন কপি',
  entryQuickCopySecret: 'সিক্রেট কপি',
  entryQuickOpenWebsite: 'ওয়েবসাইট খুলুন',
  entryQuickDuplicate: 'কপি তৈরি',
  entryDuplicateSuffix: '(কপি)',
  entryDuplicatedToast: 'ভল্টে এন্ট্রির কপি তৈরি হয়েছে',
  entryPinnedLabel: 'প্রিয়',
  entryPasswordAgeLabel: 'পাসওয়ার্ডের বয়স',
  entryPasswordChangedLabel: 'পাসওয়ার্ড পরিবর্তন',
  entryPasswordAgeEstimatedTag: 'আনুমানিক · পরিবর্তনের তারিখ অজানা',
  entryLastChangedLabel: 'সর্বশেষ পরিবর্তন',
  entryPasswordOldHint: 'পরিবর্তনের পরামর্শ',
  entryShowMore: 'আরও দেখুন',
  entryShowLess: 'কম দেখুন',
  entryCopyContent: 'লেখা কপি করুন',
  entryQuickActionsAria: 'এন্ট্রি কুইক অ্যাকশন',

  generatorOpen: 'পাসওয়ার্ড জেনারেট',
  generatorClose: 'জেনারেটর লুকান',
  generatorTitle: 'লোকাল পাসওয়ার্ড জেনারেটর',
  generatorModeLabel: 'জেনারেটর মোড',
  generatorModePassword: 'পাসওয়ার্ড',
  generatorModePassphrase: 'পাসফ্রেজ',
  generatorLength: 'দৈর্ঘ্য',
  generatorUppercase: 'A–Z',
  generatorLowercase: 'a–z',
  generatorNumbers: '0–9',
  generatorSymbols: '!@#',
  generatorExcludeAmbiguous: 'বিভ্রান্তিকর অক্ষর বাদ (0, O, 1, l, I)',
  generatorEntropyBits: (bits: number) => `~${toBanglaDigits(bits)} বিট`,
  generatorWordCount: 'শব্দ সংখ্যা',
  generatorSeparator: 'বিভাজক',
  generatorSepHyphen: 'হাইফেন (-)',
  generatorSepDot: 'ডট (.)',
  generatorSepUnderscore: 'আন্ডারস্কোর (_)',
  generatorSepSpace: 'স্পেস',
  generatorCapitalizeWords: 'প্রতিটি শব্দের প্রথম অক্ষর বড়',
  generatorIncludeNumber: 'সংখ্যা যোগ করুন',
  generatorRegenerate: 'নতুন তৈরি',
  generatorUsePassword: 'পাসওয়ার্ড ব্যবহার করুন',
  generatorUsePassphrase: 'পাসফ্রেজ ব্যবহার করুন',
  generatorShowPreview: 'তৈরি করা মান দেখুন',
  generatorHidePreview: 'তৈরি করা মান লুকান',
  generatorMaskedNotice: 'গোপনীয়তার জন্য ডিফল্টভাবে লুকানো',

  healthTitle: 'পাসওয়ার্ড হেলথ চেক',
  healthSubtitle: 'আপনার আনলক করা ভল্টের এন্ট্রিগুলো শুধুমাত্র মেমোরিতে যাচাই করা হয়।',
  healthProtectedLabel: 'পাসওয়ার্ডযুক্ত',
  healthStrongLabel: 'শক্তিশালী',
  healthWeakLabel: 'দুর্বল',
  healthReusedLabel: 'পুনর্ব্যবহৃত',
  healthAllGood: 'সংরক্ষিত সব পাসওয়ার্ড শক্তিশালী ও অনন্য।',
  healthNoPasswordsYet: 'হেলথ চেক দেখতে সোশ্যাল, ইমেইল, ব্যাংক বা কোড এন্ট্রিতে পাসওয়ার্ড যোগ করুন।',
  healthReviewIssues: 'সতর্কতা থাকা এন্ট্রিগুলো দেখুন',
  healthWeakBadge: 'দুর্বল',
  healthReusedBadge: 'পুনর্ব্যবহৃত',
  healthStrongBadge: 'শক্তিশালী',
  healthWeakNotice: 'এই পাসওয়ার্ডটি ছোট বা দুর্বল। নতুন শক্তিশালী পাসওয়ার্ড জেনারেট করুন।',
  healthReusedNotice: (count: number) =>
    `এই পাসওয়ার্ডটি ${toBanglaDigits(count)}টি ভিন্ন এন্ট্রিতে ব্যবহৃত হয়েছে। প্রতিটি অ্যাকাউন্টের জন্য আলাদা পাসওয়ার্ড দিন।`,
  healthReusedLiveWarning: (otherCount: number) =>
    `আপনার ভল্টের আরও ${toBanglaDigits(otherCount)}টি এন্ট্রির পাসওয়ার্ডের সাথে মিলে গেছে।`,
  healthStrengthenCta: 'সম্পাদনা ও শক্তিশালী করুন',
  healthScoreLabel: 'ভল্ট হেলথ স্কোর',
  healthScoreOutOf: '/ ১০০',
  healthScoreGrades: {
    empty: 'এখনো মূল্যায়ন হয়নি',
    excellent: 'চমৎকার',
    good: 'ভালো',
    fair: 'মোটামুটি',
    needsAttention: 'মনোযোগ প্রয়োজন',
  },
  healthOfflineOnlyBadge: 'সম্পূর্ণ লোকাল · কোনো নেটওয়ার্ক চেক নয়',
  healthSecretsHiddenNote:
    'এখানে কখনোই আসল পাসওয়ার্ড দেখানো বা লগ করা হয় না। ট্র্যাশে থাকা এন্ট্রিগুলো স্বয়ংক্রিয়ভাবে বাদ পড়ে।',
  healthOldLabel: 'পুরোনো (১৮০+ দিন)',
  healthMissing2faLabel: '২এফএ নেই',
  healthMissingInfoLabel: 'অসম্পূর্ণ তথ্য',
  healthDuplicateLabel: 'ডুপ্লিকেট',
  healthFindingsCount: (count: number) => `${toBanglaDigits(count)}টি সতর্কতা`,
  healthFilterAll: 'সবগুলো',
  healthFilterWeak: 'দুর্বল',
  healthFilterReused: 'পুনর্ব্যবহৃত',
  healthFilterOld: 'পুরোনো',
  healthFilterMissing2fa: '২এফএ নেই',
  healthFilterMissingInfo: 'অসম্পূর্ণ তথ্য',
  healthFilterDuplicate: 'ডুপ্লিকেট',
  healthSeverityHigh: 'উচ্চ',
  healthSeverityMedium: 'মাঝারি',
  healthSeverityLow: 'নিম্ন',
  healthReusedGroupTitle: (groupNumber: number, count: number) =>
    `একই পাসওয়ার্ড গ্রুপ #${toBanglaDigits(groupNumber)} · ${toBanglaDigits(count)}টি এন্ট্রি`,
  healthDuplicateGroupTitle: (groupNumber: number, count: number) =>
    `সম্ভাব্য ডুপ্লিকেট গ্রুপ #${toBanglaDigits(groupNumber)} · ${toBanglaDigits(count)}টি এন্ট্রি`,
  healthFindingWeakTitle: 'দুর্বল পাসওয়ার্ড',
  healthFindingShortTitle: 'ছোট বা দুর্বল পাসওয়ার্ড',
  healthFindingWeakDesc:
    'এই পাসওয়ার্ডটির নিরাপত্তা মান কম, তাই সহজেই অনুমান বা ভাঙা যেতে পারে।',
  healthFindingWeakFix:
    'এন্ট্রিটি খুলে একটি নতুন শক্তিশালী পাসওয়ার্ড বা পাসফ্রেজ জেনারেট করুন।',
  healthFindingReusedTitle: (count: number) => `${toBanglaDigits(count)}টি এন্ট্রিতে পুনর্ব্যবহৃত`,
  healthFindingReusedDesc: (groupNumber: number, count: number) =>
    `একই পাসওয়ার্ড ${toBanglaDigits(count)}টি এন্ট্রিতে ব্যবহৃত হয়েছে (গ্রুপ #${toBanglaDigits(groupNumber)})। একটি ঝুঁকিতে পড়লে সবগুলোই ঝুঁকিতে পড়বে।`,
  healthFindingReusedFix:
    'প্রতিটি অ্যাকাউন্ট আলাদা রাখতে নতুন একটি অনন্য পাসওয়ার্ড জেনারেট করে বদলে দিন।',
  healthFindingOldTitle: (days: number) => `${toBanglaDigits(days)} দিন ধরে পাসওয়ার্ড বদলানো হয়নি`,
  healthFindingOldDesc: (days: number) =>
    `এই পাসওয়ার্ডটি শেষ ${toBanglaDigits(days)} দিন ধরে পরিবর্তন করা হয়নি (১৮০ দিনের বেশি)। গুরুত্বপূর্ণ পাসওয়ার্ড নিয়মিত বদলানো নিরাপদ।`,
  healthFindingOldTrackedDesc: (days: number, changedDate: string) =>
    `পাসওয়ার্ডটি সর্বশেষ ${changedDate} তারিখে পরিবর্তন করা হয়েছে (${toBanglaDigits(days)} দিন আগে, ১৮০ দিনের বেশি)। গুরুত্বপূর্ণ পাসওয়ার্ড নিয়মিত বদলানো নিরাপদ।`,
  healthFindingOldEstimatedTitle: (days: number) =>
    `আনুমানিক ${toBanglaDigits(days)} দিন পুরোনো (পরিবর্তনের তারিখ অজানা)`,
  healthFindingOldEstimatedDesc: (days: number) =>
    `এই পুরোনো এন্ট্রিতে পাসওয়ার্ড পরিবর্তনের তারিখ সংরক্ষিত নেই; এন্ট্রি তৈরির তারিখ অনুযায়ী আনুমানিক বয়স ${toBanglaDigits(days)} দিন। পাসওয়ার্ড আপডেট করলে সঠিক তারিখ ট্র্যাক হবে।`,
  healthFindingOldFix:
    'সার্ভিসে পাসওয়ার্ড পরিবর্তন করে নতুন শক্তিশালী পাসওয়ার্ড এখানে সংরক্ষণ করুন।',
  healthFindingMissing2faTitle: 'কোনো লিঙ্ক করা ২এফএ নেই',
  healthFindingMissing2faDesc:
    'এই লগইন এন্ট্রিতে পাসওয়ার্ড আছে, কিন্তু MSI LOCK-এ কোনো ২এফএ কোড লিঙ্ক করা নেই।',
  healthFindingMissing2faFix:
    'অ্যাকাউন্টে ২এফএ চালু করুন এবং QR কোড স্ক্যান করে বা যুক্ত করে এই এন্ট্রির সাথে লিঙ্ক করুন।',
  healthFindingMissingInfoTitle: 'লগইন তথ্য অসম্পূর্ণ',
  healthFindingMissingInfoDesc: (missingText: string) =>
    `${missingText} দেওয়া নেই। প্রয়োজনীয় তথ্য থাকলে এন্ট্রি খুঁজে পাওয়া ও চেনা সহজ হয়।`,
  healthFindingMissingInfoFix:
    'এন্ট্রিটি সম্পাদনা করে বাদ পড়া ইউজারনেম/ইমেইল বা প্ল্যাটফর্ম/ওয়েবসাইট যোগ করুন।',
  healthMissingFieldUsername: 'ইউজারনেম / ইমেইল',
  healthMissingFieldWebsite: 'প্ল্যাটফর্ম / ওয়েবসাইট',
  healthFindingDuplicateTitle: (count: number) => `সম্ভাব্য ডুপ্লিকেট (${toBanglaDigits(count)}টি এন্ট্রি)`,
  healthFindingDuplicateDesc: (groupNumber: number, count: number) =>
    `একই ক্যাটাগরি, সার্ভিস ও অ্যাকাউন্ট তথ্য আরও ${toBanglaDigits(count - 1)}টি এন্ট্রির সাথে মিলে গেছে (গ্রুপ #${toBanglaDigits(groupNumber)})।`,
  healthFindingDuplicateFix:
    'মিলে যাওয়া এন্ট্রিগুলো মিলিয়ে দেখুন এবং অপ্রয়োজনীয় কপি থাকলে ট্র্যাশে সরিয়ে দিন।',
  healthActionGeneratePassword: 'পাসওয়ার্ড তৈরি করুন',
  healthActionUpdatePassword: 'পাসওয়ার্ড আপডেট করুন',
  healthActionAdd2fa: '২এফএ যোগ করুন',
  healthActionEditEntry: 'সম্পাদনা করুন',
  healthActionOpenDetail: 'বিস্তারিত দেখুন',
  healthOpenInVaultCta: 'ভল্টে ফিল্টার করুন',
  healthAllClearTitle: 'আপনার ভল্টের হেলথ একদম ঠিক আছে',
  healthAllClearBody:
    'আপনার সক্রিয় এন্ট্রিগুলোতে কোনো দুর্বল, পুনর্ব্যবহৃত, পুরোনো, ২এফএ-বিহীন, অসম্পূর্ণ বা ডুপ্লিকেট সমস্যা পাওয়া যায়নি।',
  healthCategoryClearMessage: 'এই বিভাগে কোনো সতর্কতা নেই।',
  healthSuggestedFixLabel: 'সমাধানের পরামর্শ:',

  // Step 3: Backup, Recovery Key & 30-Day Reminder
  backupViewTitle: 'রিকভারি ও এনক্রিপ্টেড ব্যাকআপ',
  backupViewSubtitle:
    'পাসওয়ার্ড ভুলে যাওয়া বা ব্রাউজার ডেটা রিসেটের ঝুঁকি থেকে বাঁচতে লোকাল ২৪-অক্ষরের রিকভারি কী এবং এনক্রিপ্টেড ব্যাকআপ ফাইল সংরক্ষণ করুন।',
  reminderBannerNeverTitle: 'আপনার প্রথম এনক্রিপ্টেড ব্যাকআপ তৈরি করুন',
  reminderBannerNeverBody:
    'আপনার ডেটা কেবল এই ব্রাউজারের IndexedDB-তে আছে। নিরাপদ থাকতে একটি এনক্রিপ্টেড ব্যাকআপ ফাইল ডাউনলোড করে রাখুন।',
  reminderBannerOverdueTitle: (days: number) =>
    `ব্যাকআপ রিমাইন্ডার · শেষ ব্যাকআপের ${toBanglaDigits(days)} দিন পার হয়েছে`,
  reminderBannerOverdueBody:
    'আপনার শেষ এনক্রিপ্টেড ব্যাকআপ এক্সপোর্টের ৩০ দিনের বেশি হয়ে গেছে। একটি নতুন অফলাইন কপি সংরক্ষণ করুন।',
  reminderExportNow: 'এখনই ব্যাকআপ করুন',
  reminderLater: 'পরে মনে করান',
  reminderSnoozedToast: 'ব্যাকআপ রিমাইন্ডার ৭ দিনের জন্য স্থগিত হয়েছে',
  backupStatusTitle: 'লোকাল সুরক্ষা অবস্থা',
  lastBackupLabel: 'সর্বশেষ এনক্রিপ্টেড ব্যাকআপ',
  lastBackupNever: 'এখনো কোনো ব্যাকআপ করা হয়নি',
  lastBackupNeverShort: 'কখনো নয়',
  lastBackupDaysAgo: (days: number) =>
    days === 0 ? 'আজ' : days === 1 ? 'গতকাল' : `${toBanglaDigits(days)} দিন আগে`,
  lastBackupJustNow: 'এইমাত্র',
  lastBackupHoursAgo: (hours: number) => `${toBanglaDigits(hours)} ঘণ্টা আগে`,
  lastBackupYesterday: 'গতকাল',
  lastBackupOverdueTag: 'মেয়াদোত্তীর্ণ (৩০+ দিন)',
  lastBackupFreshTag: 'হালনাগাদ',
  lastBackupTimestampLine: (formattedDate: string, relativeAge: string) =>
    `${formattedDate} · ${relativeAge}`,
  recoveryStatusLabel: '২৪-অক্ষরের রিকভারি কী',
  recoveryStatusVerified: 'যাচাইকৃত ও সক্রিয়',
  recoveryStatusNotSet: 'সেট করা হয়নি',

  onboardingBadge: 'শুরু করার গাইড · অফলাইন',
  onboardingTitle: 'MSI LOCK যেভাবে আপনার প্রাইভেট ভল্ট সুরক্ষিত রাখে',
  onboardingStepCounter: (current: number, total: number) =>
    `ধাপ ${toBanglaDigits(current)} / ${toBanglaDigits(total)}`,
  onboardingStepShort: (current: number, total: number) =>
    `${toBanglaDigits(current)} / ${toBanglaDigits(total)}`,
  onboardingSkipCta: 'এখন এড়িয়ে যান',
  onboardingPrevCta: 'পেছনে',
  onboardingNextCta: 'পরবর্তী',
  onboardingFinishCta: 'বুঝেছি, ভল্ট ব্যবহার শুরু করুন',
  onboardingResumeCta: 'সেটআপ গাইড দেখুন',
  onboardingNeverBlocksNote: 'আপনি চাইলে এখন এড়িয়ে যেতে পারেন এবং পরে সেটিংস থেকে আবার দেখতে পারবেন।',
  onboardingSteps: {
    offline: {
      title: '১. সম্পূর্ণ অফলাইন লোকাল ভল্ট',
      body: 'আপনার সব তথ্য এই ডিভাইসের ব্রাউজারে AES-256-GCM এনক্রিপশনে সংরক্ষিত থাকে। কোনো ক্লাউড অ্যাকাউন্ট, সার্ভার, বিজ্ঞাপন বা ট্র্যাকার নেই।',
    },
    masterPassword: {
      title: '২. মাস্টার পাসওয়ার্ড পুনরুদ্ধার করা সম্ভব নয়',
      body: 'MSI LOCK কখনো আপনার মাস্টার পাসওয়ার্ড দেখে না বা সংরক্ষণ করে না। রিকভারি কী না থাকলে পাসওয়ার্ড ভুলে গেলে কেউ ভল্ট খুলতে পারবে না।',
    },
    recoveryAndBackup: {
      title: '৩. রিকভারি কী ও এনক্রিপ্টেড ব্যাকআপ সংরক্ষণ করুন',
      body: '২৪-অক্ষরের লোকাল রিকভারি কী সক্রিয় করুন এবং নিরাপদ অফলাইন স্থানে একটি এনক্রিপ্টেড .msi-lock.json ব্যাকআপ ফাইল রেখে দিন।',
      cta: 'ব্যাকআপ ও রিকভারি খুলুন',
    },
    browserData: {
      title: '৪. ব্রাউজার সাইট ডেটা মুছলে ভল্ট মুছে যাবে',
      body: 'আপনার ভল্ট এই ব্রাউজারের IndexedDB-তে থাকে, তাই সাইট ডেটা পরিষ্কার করলে বা ব্রাউজার আনইনস্টল করলে ভল্ট মুছে যাবে। পারসিস্টেন্ট স্টোরেজ চালু করুন ও ব্যাকআপ রাখুন।',
      cta: 'স্টোরেজ অবস্থা দেখুন',
    },
  },
  checklistTitle: 'নিরাপত্তা চেকলিস্ট',
  securityCenterTitle: 'সিকিউরিটি সেন্টার',
  securityCenterSubtitle:
    'কুইক স্টার্ট গাইড, নিরাপত্তা চেকলিস্ট এবং ভল্ট সুরক্ষার ধাপগুলো এক জায়গায়।',
  securityCenterQuickStartTitle: 'কুইক স্টার্ট গাইড',
  securityCenterQuickStartDone: 'সম্পন্ন',
  securityCenterQuickStartSkipped: 'এড়িয়ে যাওয়া হয়েছে',
  securityCenterHideQuickStartCta: 'কুইক স্টার্ট লুকান',
  homeSecurityReminderText: 'নিরাপত্তা সেটআপ অসম্পূর্ণ',
  homeSecurityReminderCta: 'সিকিউরিটি সেন্টার খুলুন',
  homeSecurityReminderDismissAria: 'নিরাপত্তা সেটআপ রিমাইন্ডার বন্ধ করুন',
  checklistHomeSubtitle: 'আপনার অফলাইন ভল্ট নিরাপদ রাখতে এই লোকাল সুরক্ষা ধাপগুলো সম্পন্ন করুন।',
  checklistSettingsSubtitle:
    'আপনার লোকাল ভল্টের সেটিংস ও টাইমস্ট্যাম্প থেকে সরাসরি নির্ণীত—কোনো গোপন তথ্য সংরক্ষণ করা হয় না।',
  checklistProgressLabel: (completed: number, total: number) =>
    `${toBanglaDigits(completed)} / ${toBanglaDigits(total)} সম্পন্ন`,
  checklistAllCoreDone: 'সব মূল লোকাল সুরক্ষা সক্রিয় আছে।',
  checklistSnoozeCta: '৭ দিনের জন্য লুকান',
  checklistSnoozedToast: 'হোম স্ক্রিন থেকে ৭ দিনের জন্য লুকানো হয়েছে (সেটিংসে সবসময় পাবেন)',
  checklistAlwaysInSettingsHint: 'সেটিংসে সবসময় পাওয়া যাবে।',
  checklistShowAllCta: (count: number) => `সবগুলো দেখুন (${toBanglaDigits(count)})`,
  checklistShowPendingCta: 'শুধু বাকিগুলো দেখুন',
  checklistOptionalTag: 'ঐচ্ছিক',
  checklistDoneTag: 'সম্পন্ন',
  checklistItems: {
    recoveryKey: {
      title: '২৪-অক্ষরের রিকভারি কী সক্রিয় করুন',
      doneDesc: 'যাচাইকৃত এবং অফলাইন মাস্টার পাসওয়ার্ড রিকভারির জন্য প্রস্তুত।',
      pendingDesc: 'মাস্টার পাসওয়ার্ড ভুলে গেলে ভল্ট ফিরে পেতে সহায়তা করে।',
      cta: 'কী সেট করুন',
    },
    encryptedBackup: {
      title: 'এনক্রিপ্টেড ব্যাকআপ এক্সপোর্ট করুন',
      neverDesc: 'এখনো ব্যাকআপ করা হয়নি — অফলাইনে একটি এনক্রিপ্টেড .msi-lock.json ফাইল সংরক্ষণ করুন।',
      overdueDesc: (age: string) => `সর্বশেষ ব্যাকআপ ${age} (মেয়াদোত্তীর্ণ · ৩০+ দিন)। নতুন কপি সংরক্ষণ করুন।`,
      freshDesc: (dateText: string, age: string) => `সর্বশেষ ব্যাকআপ: ${dateText} (${age})।`,
      cta: 'ব্যাকআপ খুলুন',
    },
    persistentStorage: {
      title: 'পারসিস্টেন্ট ব্রাউজার স্টোরেজ অনুরোধ করুন',
      doneDesc: 'স্বয়ংক্রিয় ডেটা মুছে যাওয়া কমাতে ব্রাউজার পারসিস্টেন্ট স্টোরেজ অনুমোদন করেছে।',
      pendingDesc: 'আপনার লোকাল ভল্ট ডেটাবেস স্বয়ংক্রিয়ভাবে না মুছতে ব্রাউজারকে অনুরোধ করুন।',
      unsupportedDesc: 'এই ব্রাউজার পারসিস্টেন্ট স্টোরেজ অনুরোধ সমর্থন করে না; নিয়মিত ব্যাকআপ রাখুন।',
      cta: 'অনুরোধ করুন',
    },
    biometricUnlock: {
      title: 'বায়োমেট্রিক আনলক চালু করুন',
      doneDesc: 'এই ডিভাইসে লোকাল WebAuthn বায়োমেট্রিক আনলক সক্রিয় আছে।',
      pendingDesc: 'ফিঙ্গারপ্রিন্ট, ফেস আইডি বা ডিভাইস পাসকি দিয়ে দ্রুত আনলক করুন।',
      cta: 'সেটআপ করুন',
    },
    autoLock: {
      title: 'অটো-লক টাইমার সেট করুন',
      doneDesc: (minutes: number) => `${toBanglaDigits(minutes)} মিনিট নিষ্ক্রিয় থাকলে স্বয়ংক্রিয়ভাবে লক হবে।`,
      pendingDesc: 'অটো-লক বর্তমানে বন্ধ আছে। সেটিংসে একটি টাইমার নির্ধারণ করুন।',
      cta: 'টাইমার সেট করুন',
    },
    lockOnHide: {
      title: 'ট্যাব লুকালে লক সেটিং যাচাই করুন',
      enabledDesc: 'ট্যাব পরিবর্তন করলে বা অ্যাপ লুকালে সাথে সাথে ভল্ট লক হয়।',
      reviewedOffDesc: 'পর্যালোচিত (বন্ধ রাখা হয়েছে — অটো-লক ও পেজ লুকালে সুরক্ষা চালু আছে)।',
      pendingDesc: 'অন্য ট্যাবে গেলে ভল্ট সাথে সাথে লক হবে কি না তা নির্ধারণ করুন।',
      cta: 'সেটিং দেখুন',
    },
    passwordHealth: {
      title: 'পাসওয়ার্ড হেলথ যাচাই করুন',
      doneDesc: 'সক্রিয় এন্ট্রিগুলোতে কোনো দুর্বল বা পুনর্ব্যবহৃত পাসওয়ার্ড পাওয়া যায়নি।',
      attentionDesc: (criticalCount: number) =>
        `${toBanglaDigits(criticalCount)}টি দুর্বল বা পুনর্ব্যবহৃত পাসওয়ার্ডে মনোযোগ প্রয়োজন।`,
      emptyDesc: 'লোকাল শক্তি ও পুনর্ব্যবহার যাচাইয়ের জন্য পাসওয়ার্ডসহ লগইন যোগ করুন।',
      cta: 'হেলথ দেখুন',
    },
    firstEntryAnd2fa: {
      title: 'প্রথম এন্ট্রি ও ২এফএ কোড যোগ করুন',
      doneDesc: 'আপনার ভল্টে এন্ট্রি এবং অফলাইন ২এফএ কোড উভয়ই সংরক্ষিত আছে।',
      needBothDesc: 'একটি লগইন বা নোট সংরক্ষণ করুন এবং একটি অফলাইন ২এফএ কোড যোগ করুন।',
      need2faDesc: 'এন্ট্রি সংরক্ষিত হয়েছে — প্রয়োজন অনুযায়ী একটি অফলাইন ২এফএ কোড যোগ করুন।',
      needEntryDesc: '২এফএ সংরক্ষিত হয়েছে — আপনার প্রথম ভল্ট এন্ট্রি যোগ করুন।',
      ctaEntry: 'এন্ট্রি যোগ করুন',
      cta2fa: '২এফএ খুলুন',
    },
  },

  recoverySectionTitle: '২৪-অক্ষরের রিকভারি কী',
  recoverySectionSubtitle:
    'মাস্টার পাসওয়ার্ড ভুলে গেলে এই কী দিয়ে লোকালি ভল্ট আনলক ও রিসেট করা যাবে। এটি কখনো প্লেইনটেক্সটে সংরক্ষণ হয় না।',
  recoveryGenerateCta: '২৪-অক্ষরের কী তৈরি করুন',
  recoveryRegenerateCta: 'নতুন কী তৈরি করুন',
  recoveryReverifyCta: 'কী যাচাই করুন',
  recoveryWarningTitle: 'গুরুত্বপূর্ণ জিরো-নলেজ সতর্কতা',
  recoveryWarningBody:
    'MSI LOCK কখনো আপনার মাস্টার পাসওয়ার্ড বা রিকভারি কী কোনো সার্ভারে বা প্লেইনটেক্সটে রাখে না। দুটোই হারিয়ে ফেললে ভল্ট পুনরুদ্ধার করা গাণিতিকভাবে অসম্ভব।',
  recoveryPrintCta: 'প্রিন্ট করুন',
  recoveryCopyKeyCta: 'কী কপি করুন',
  recoveryStepSaveHint:
    'নিচে যাচাই করার আগে এই কী কাগজে লিখে বা নিরাপদ অফলাইন স্থানে রাখুন। সক্রিয় হওয়ার পর এটি আর দেখানো যাবে না।',
  recoveryVerifyHeading: 'কী সংরক্ষণ নিশ্চিত করুন',
  recoveryVerifyHint: (g1: number, g2: number) =>
    `লোকাল রিকভারি সক্রিয় করতে গ্রুপ ${toBanglaDigits(g1)} এবং গ্রুপ ${toBanglaDigits(g2)} (প্রতিটিতে ৪টি অক্ষর) লিখে নিশ্চিত করুন।`,
  recoveryGroupLabel: (groupNumber: number) => `গ্রুপ ${toBanglaDigits(groupNumber)}`,
  recoveryVerifySubmitCta: 'যাচাই ও সক্রিয় করুন',
  recoverySavingKey: 'ভল্ট কী র‍্যাপ হচ্ছে…',
  recoveryVerifyMismatchError:
    'লেখা অক্ষরগুলো তৈরি করা রিকভারি কী-এর সাথে মেলেনি। ভালোভাবে মিলিয়ে আবার লিখুন।',
  recoveryConfiguredNotice:
    'আপনার ২৪-অক্ষরের রিকভারি কী সক্রিয় আছে। নতুন কী তৈরি করলে আগের কী সাথে সাথে অকার্যকর হয়ে যাবে।',
  recoveryVerifiedAtPrefix: 'যাচাইকৃত',
  recoverySavedToast: '২৪-অক্ষরের রিকভারি কী যাচাই ও সক্রিয় হয়েছে',
  recoveryReverifyTitle: 'সংরক্ষিত রিকভারি কী যাচাই করুন',
  recoveryReverifySubtitle:
    'আপনার ২৪-অক্ষরের রিকভারি কী লিখে নিশ্চিত হোন যে এটি এই ভল্ট আনলক করতে সক্ষম।',
  recoveryReverifyButton: 'কী পরীক্ষা করুন',
  recoveryReverifyChecking: 'যাচাই হচ্ছে…',
  recoveryReverifySuccess: 'রিকভারি কী সঠিক এবং এই ভল্ট আনলক করতে সক্ষম।',
  recoveryReverifyFailure: 'এই কী আপনার ভল্টের সক্রিয় রিকভারি কী-এর সাথে মেলেনি।',
  recoveryReplaceConfirmTitle: 'সক্রিয় রিকভারি কী প্রতিস্থাপন নিশ্চিত করুন',
  recoveryReplaceConfirmBody:
    'এই নতুন কী সক্রিয় করলে আপনার আগের ২৪-অক্ষরের রিকভারি কী সাথে সাথে অকার্যকর হয়ে যাবে। নিশ্চিত করতে REPLACE বা প্রতিস্থাপন লিখুন:',
  recoveryReplaceKeyword: 'প্রতিস্থাপন',

  exportSectionTitle: 'এনক্রিপ্টেড ব্যাকআপ এক্সপোর্ট',
  exportSectionSubtitle:
    'PBKDF2-SHA256 + AES-256-GCM দিয়ে লোকালি এনক্রিপ্ট করা .msi-lock.json ফাইল ডাউনলোড করুন। কোনো প্লেইনটেক্সট এক্সপোর্ট হয় না।',
  exportPassphraseLabel: 'ব্যাকআপ পাসফ্রেজ',
  exportPassphrasePlaceholder: 'ব্যাকআপ ফাইলের জন্য শক্তিশালী পাসফ্রেজ দিন',
  exportConfirmLabel: 'ব্যাকআপ পাসফ্রেজ নিশ্চিত করুন',
  exportConfirmPlaceholder: 'আবার ব্যাকআপ পাসফ্রেজ লিখুন',
  exportCta: 'এনক্রিপ্টেড ব্যাকআপ ডাউনলোড',
  exportingCta: 'ব্যাকআপ এনক্রিপ্ট হচ্ছে…',
  exportPassphraseShortError: 'ব্যাকআপ পাসফ্রেজ কমপক্ষে ৮ অক্ষরের হতে হবে।',
  exportPassphraseMismatchError: 'দুটি ব্যাকআপ পাসফ্রেজ মেলেনি।',
  exportSuccessToast: 'এনক্রিপ্টেড ব্যাকআপ ডাউনলোড হয়েছে',

  restoreSectionTitle: 'এনক্রিপ্টেড ব্যাকআপ রিস্টোর',
  restoreSectionSubtitle:
    'এনক্রিপ্টেড ব্যাকআপ .json ফাইল যাচাই ও লোকালি ডিক্রিপ্ট করে এন্ট্রি সংখ্যা দেখুন, তারপর নিরাপদে মার্জ বা ওভাররাইট করুন।',
  restorePickFileCta: 'ব্যাকআপ ফাইল বেছে নিন (.json)',
  restoreSelectedFileLabel: 'নির্বাচিত ফাইল',
  restoreFileMeta: (schemaVersion: number, dateStr: string) =>
    `MSI LOCK ব্যাকআপ · Schema v${schemaVersion} · এক্সপোর্ট ${dateStr}`,
  restorePassphraseLabel: 'ব্যাকআপ পাসফ্রেজ',
  restorePassphrasePlaceholder: 'এক্সপোর্ট করার সময় দেওয়া পাসফ্রেজ লিখুন',
  restoreDecryptPreviewCta: 'ডিক্রিপ্ট ও প্রিভিউ দেখুন',
  restoreDecryptingCta: 'ডিক্রিপ্ট হচ্ছে…',
  restoreErrorFileTooLarge: 'ব্যাকআপ ফাইলটি ১৫ এমবি নিরাপদ সীমা অতিক্রম করেছে এবং লোড করা হয়নি।',
  restoreErrorInvalidJson: 'এই ফাইলটি সঠিক JSON নয়। অপরিবর্তিত MSI LOCK ব্যাকআপ ফাইল বেছে নিন।',
  restoreErrorInvalidFormat: 'এটি বৈধ MSI LOCK এনক্রিপ্টেড ব্যাকআপ ফাইল নয়।',
  restoreErrorUnsupportedSchema: (version?: number) =>
    version
      ? `এই ব্যাকআপে অসমর্থিত Schema v${version} রয়েছে। রিস্টোরের আগে MSI LOCK আপডেট করুন।`
      : 'ব্যাকআপ ফাইলের স্কিমা সংস্করণ সঠিক নয়।',
  restoreErrorInvalidKdf:
    'ব্যাকআপ ফাইলের KDF ইটারেশন সংখ্যা অবৈধ বা নিরাপদ সীমার (১,০০,০০০–২০,০০,০০০) বাইরে।',
  restoreErrorInvalidCipher:
    'ব্যাকআপ ফাইলের সাইফার অ্যালগরিদম অসমর্থিত। কেবল AES-256-GCM ও PBKDF2-SHA-256 গৃহীত হয়।',
  restoreErrorInvalidIvOrSalt:
    'ব্যাকআপ ফাইলের IV বা সল্ট ডেটা ক্ষতিগ্রস্ত বা দৈর্ঘ্য সঠিক নয়।',
  restoreErrorCorrupted: 'ব্যাকআপ ফাইলের এনক্রিপশন তথ্য ক্ষতিগ্রস্ত বা অসম্পূর্ণ।',
  restoreErrorWrongPassphrase:
    'ব্যাকআপ ডিক্রিপ্ট করা যায়নি। পাসফ্রেজ যাচাই করুন অথবা ফাইলটি অক্ষত আছে কিনা দেখুন।',
  restorePreviewTitle: 'ডিক্রিপ্ট করা ব্যাকআপ প্রিভিউ',
  restorePreviewSummary: (total: number, favorites: number) =>
    `${toBanglaDigits(total)}টি এন্ট্রি · ${toBanglaDigits(favorites)}টি প্রিয়`,
  restoreModeLabel: 'রিস্টোর পদ্ধতি',
  restoreModeMergeTitle: 'নিরাপদে মার্জ করুন (প্রস্তাবিত)',
  restoreModeMergeDesc:
    'নতুন এন্ট্রি যোগ করে এবং একই আইডি থাকলে সর্বশেষ হালনাগাদ সংস্করণ রাখে।',
  restoreModeOverwriteTitle: 'বর্তমান ভল্ট ওভাররাইট করুন',
  restoreModeOverwriteDesc:
    'বর্তমান সব লোকাল এন্ট্রি মুছে এই ব্যাকআপ ফাইলের এন্ট্রিগুলো বসিয়ে দেয়।',
  restoreConfirmMergeCta: 'নিরাপদ মার্জ নিশ্চিত করুন',
  restoreConfirmOverwriteCta: 'ভল্ট ওভাররাইট নিশ্চিত করুন',
  restoreOverwriteConfirmPrompt:
    'বর্তমান ভল্টের সব এন্ট্রি স্থায়ীভাবে প্রতিস্থাপন করতে OVERWRITE বা ওভাররাইট লিখুন:',
  restoreOverwriteKeyword: 'ওভাররাইট',
  restoreApplyingCta: 'ভল্ট এনক্রিপ্ট হচ্ছে…',
  restoreSuccessMergeToast: (added: number, updated: number) =>
    `ব্যাকআপ মার্জ সম্পন্ন: ${toBanglaDigits(added)}টি যোগ, ${toBanglaDigits(updated)}টি হালনাগাদ`,
  restoreSuccessOverwriteToast: (total: number) =>
    `ভল্ট রিস্টোর সম্পন্ন (${toBanglaDigits(total)}টি এন্ট্রি)`,
  restoreClearSelection: 'অন্য ফাইল বেছে নিন',

  // Step 4: In-App TOTP Authenticator (2FA)
  totpViewTitle: '২এফএ অথেনটিকেটর',
  totpViewSubtitle:
    'Web Crypto দিয়ে ডিভাইসেই সময়ভিত্তিক ভেরিফিকেশন কোড তৈরি করুন। সিক্রেট কী সবসময় এনক্রিপ্টেড ভল্টের ভেতরে থাকে।',
  totpAccountsCount: (count: number) => `${toBanglaDigits(count)}টি অ্যাকাউন্ট`,
  totpAddCta: '২এফএ যোগ করুন',
  totpSearchPlaceholder: 'সার্ভিস বা অ্যাকাউন্ট খুঁজুন…',
  totpEmptyTitle: 'কোনো ২এফএ অ্যাকাউন্ট নেই',
  totpEmptyBody:
    'অফলাইনে ৬-ডিজিট ভেরিফিকেশন কোড পেতে আপনার Base32 সিক্রেট কী যোগ করুন অথবা otpauth:// লিংক পেস্ট করুন।',
  totpAddTitle: 'নতুন ২এফএ অ্যাকাউন্ট',
  totpEditTitle: '২এফএ অ্যাকাউন্ট সম্পাদনা',
  totpIssuerLabel: 'সার্ভিস / ইস্যুয়ার',
  totpIssuerPlaceholder: 'যেমন: GitHub, Gmail, Cloudflare',
  totpAccountLabel: 'অ্যাকাউন্ট লেবেল (ঐচ্ছিক)',
  totpAccountPlaceholder: 'যেমন: name@example.com বা @হ্যান্ডেল',
  totpSecretLabel: 'Base32 সিক্রেট কী (বা otpauth:// লিংক)',
  totpSecretPlaceholder: 'JBSWY3DPEHPK3PXP…',
  totpSecretHint: 'স্পেস ও হাইফেন স্বয়ংক্রিয়ভাবে সরানো হয় এবং কী এনক্রিপ্টেড ভল্টে সংরক্ষিত থাকে।',
  totpAlgorithmLabel: 'অ্যালগরিদম',
  totpDigitsLabel: 'ডিজিট',
  totpPeriodLabel: 'সময়কাল',
  totpSaveCta: '২এফএ সংরক্ষণ',
  totpIssuerRequiredError: 'সার্ভিস বা ইস্যুয়ারের নাম লিখুন।',
  totpSecretRequiredError: 'Base32 TOTP সিক্রেট কী লিখুন।',
  totpSecretInvalidCharsError: 'সিক্রেটে কেবল বৈধ Base32 অক্ষর (A–Z এবং 2–7) থাকতে পারবে।',
  totpSecretTooShortError: 'সিক্রেট কী খুব ছোট (কমপক্ষে ১৬টি Base32 অক্ষর প্রয়োজন)।',
  totpConfirmDeleteTitle: 'এই ২এফএ অ্যাকাউন্টটি ট্র্যাশে সরাবেন (৩০ দিন সংরক্ষিত)?',
  totpCopiedToast: '২এফএ কোড ক্লিপবোর্ডে কপি হয়েছে',
  totpScanQrCta: 'QR কোড স্ক্যান',
  totpUploadQrCta: 'QR ছবি আপলোড',
  totpScanQrModalTitle: '২এফএ QR কোড স্ক্যান',
  totpScanQrModalHint:
    '২এফএ সেটআপ QR কোডের দিকে ক্যামেরা ধরুন। ডিভাইসেই ডিকোড হবে—সংরক্ষণের আগে তথ্য যাচাই করুন।',
  totpScanQrManualFallbackCta: 'ম্যানুয়ালি কী লিখুন',
  totpQrPrefilledNotice:
    'QR থেকে তথ্য নিচে পূরণ করা হয়েছে। সবকিছু যাচাই করে প্রস্তুত হলে সংরক্ষণ ট্যাপ করুন।',
  totpQrErrorNotFound:
    'ছবিটিতে কোনো পাঠযোগ্য QR কোড পাওয়া যায়নি। পরিষ্কার ছবি দিন অথবা ম্যানুয়ালি কী লিখুন।',
  totpQrErrorTooLarge: 'ছবিটি অনেক বড় (সর্বোচ্চ ১০ এমবি)। ছোট সাইজের QR ছবি নির্বাচন করুন।',
  totpQrErrorInvalidUri: 'QR কোডটি বৈধ otpauth:// ২এফএ লিংক নয়।',
  totpQrErrorUnsupportedType: (type: string) =>
    `অসমর্থিত ২এফএ ধরন "${type}"। শুধুমাত্র সময়ভিত্তিক TOTP (otpauth://totp/) সমর্থিত।`,
  totpQrErrorUnsupportedAlgorithm: (algo: string) =>
    `অসমর্থিত অ্যালগরিদম "${algo}"। শুধুমাত্র SHA-1 এবং SHA-256 সমর্থিত।`,
  totpQrErrorUnsupportedDigits: (digits: string) =>
    `অসমর্থিত ডিজিট সংখ্যা "${digits}"। শুধুমাত্র ৬ বা ৮ ডিজিট সমর্থিত।`,
  totpQrErrorUnsupportedPeriod: (period: string) =>
    `অসমর্থিত সময়কাল "${period}"। সময়কাল ১৫ থেকে ১২০ সেকেন্ডের মধ্যে পূর্ণসংখ্যা হতে হবে।`,
  totpDuplicateWarningTitle: 'সম্ভাব্য ডুপ্লিকেট ২এফএ অ্যাকাউন্ট',
  totpDuplicateWarningSecret: (name: string) =>
    `এই সিক্রেট কী ইতিমধ্যেই "${name}"-এর সাথে মিলে গেছে। ইচ্ছাকৃতভাবে ডুপ্লিকেট রাখতে চাইলে "তবুও সংরক্ষণ করুন" ট্যাপ করুন।`,
  totpDuplicateWarningIdentity: (name: string) =>
    `"${name}" নামে একটি অ্যাকাউন্ট ইতিমধ্যেই আছে। তথ্য যাচাই করুন অথবা "তবুও সংরক্ষণ করুন" ট্যাপ করুন।`,
  totpDuplicateWarningBoth: (name: string) =>
    `একই নাম এবং সিক্রেট কী সহ একটি অ্যাকাউন্ট ("${name}") ইতিমধ্যেই আছে।`,
  totpDuplicateSaveAnywayCta: 'তবুও সংরক্ষণ করুন',
  totpLinkedEntryLabel: 'লগইন এন্ট্রির সাথে যুক্ত করুন (ঐচ্ছিক)',
  totpLinkedEntryNone: 'যুক্ত নয়',
  totpLinkedEntryHint: 'যুক্ত লগইন এন্ট্রির ভেতরেই এই লাইভ ২এফএ কোডটি দেখুন।',
  totpLinkedEntryBadge: 'যুক্ত',
  totpLinkedEntryInTrash: 'যুক্ত এন্ট্রিটি ট্র্যাশে আছে',
  totpLinkedEntryRemoved: 'যুক্ত এন্ট্রিটি মুছে ফেলা হয়েছে',
  totpUnlinkCta: 'সংযোগ বিচ্ছিন্ন',
  totpOpenLinkedEntryAria: (title: string) => `যুক্ত এন্ট্রি ${title} খুলুন`,
  entryLinkedTotpTitle: '২এফএ অথেন্টিকেটর',
  entryLinkedTotpCountBadge: (count: number) => `${toBanglaDigits(count)}টি যুক্ত`,
  entryLinkedTotpMoreBadge: (extraCount: number) => `+${toBanglaDigits(extraCount)}টি আরও`,
  entryLinkedTotpOpenAllAria: (totalCount: number) =>
    `এন্ট্রির বিস্তারিতে সব ${toBanglaDigits(totalCount)}টি যুক্ত ২এফএ কোড দেখুন`,
  entryLinkedTotpInvalidSecret: 'অবৈধ ২এফএ সিক্রেট — ঠিক করতে পরিচালনা খুলুন',
  entryLinkedTotpManageCta: 'পরিচালনা',
  entryLinkedTotpCopyAria: (name: string) => `${name}-এর ২এফএ কোড কপি করুন`,
  entryLinkedTotpManageAria: (name: string) => `২এফএ অ্যাকাউন্ট ${name} পরিচালনা করুন`,
  entryLinkedTotpUnlinkAria: (name: string) => `২এফএ অ্যাকাউন্ট ${name} সংযোগ বিচ্ছিন্ন করুন`,
  entryLinkExistingTotpCta: 'বিদ্যমান ২এফএ যুক্ত করুন',
  entryAddNewTotpCta: 'নতুন ২এফএ যোগ ও যুক্ত',
  entrySelectTotpPlaceholder: 'যুক্ত করতে একটি ২এফএ অ্যাকাউন্ট বাছুন…',
  entryNoLinkedTotpHint:
    'সরাসরি এখানেই লাইভ ভেরিফিকেশন কোড দেখতে ও কপি করতে একটি ২এফএ অ্যাকাউন্ট যুক্ত করুন।',
  entryLinkedTotpInUseNote: (entryTitle: string) => `${entryTitle}-এ যুক্ত`,
  totpLinkedToast: '২এফএ অ্যাকাউন্ট এন্ট্রির সাথে যুক্ত হয়েছে',
  totpUnlinkedToast: '২এফএ সংযোগ বিচ্ছিন্ন করা হয়েছে',
  totpPeriodCustomOption: (seconds: number) => `${toBanglaDigits(seconds)} সেকেন্ড`,
  totpShortBadge: '২এফএ',
  totpSecondsShort: (seconds: number) => `${toBanglaDigits(seconds)} সে`,
  totpSecondsLeftAria: (seconds: number) => `${toBanglaDigits(seconds)} সেকেন্ড বাকি`,
  totpAccountMeta: (algorithm: string, digits: number, period: number) =>
    `${algorithm} · ${toBanglaDigits(digits)} ডিজিট · ${toBanglaDigits(period)} সে`,

  // Step 4: Local Wi-Fi / Hotspot Sync & Conflict Log
  syncViewTitle: 'লোকাল ওয়াই-ফাই / হটস্পট সিঙ্ক',
  syncViewSubtitle:
    'একই ওয়াই-ফাই বা মোবাইল হটস্পটে থাকা আপনার ডিভাইসগুলোর মধ্যে সরাসরি এনক্রিপ্টেড ভল্ট ও ২এফএ সিঙ্ক করুন—কোনো ক্লাউড সার্ভার ছাড়াই।',
  syncDeviceNameLabel: 'এই ডিভাইসের নাম',
  syncZeroCloudNote: 'সরাসরি লোকাল পিয়ার-টু-পিয়ার ও এনক্রিপ্টেড ফাইল ট্রান্সফার · কোনো ক্লাউড নেই',
  syncPendingConflictsTitle: (count: number) =>
    `${toBanglaDigits(count)}টি সিঙ্ক কনফ্লিক্ট পর্যালোচনা প্রয়োজন`,
  syncPendingConflictsSubtitle:
    'সর্বশেষ সিঙ্কের পর উভয় ডিভাইসেই এই আইটেমগুলো পরিবর্তন করা হয়েছে। প্রতিটি আইটেমের জন্য পছন্দের সংস্করণ বেছে নিন।',
  syncLocalVersion: 'এই ডিভাইস (লোকাল)',
  syncIncomingVersion: 'আগত ডিভাইস',
  syncKeepLocal: 'লোকাল রাখুন',
  syncAcceptIncoming: 'আগতটি নিন',
  syncKeepBoth: 'দুটোই রাখুন',
  syncModeLanTab: 'লাইভ ওয়াই-ফাই / হটস্পট',
  syncModePackageTab: 'এনক্রিপ্টেড লোকাল ফাইল',
  syncPasskeyLabel: 'সেশন পেয়ারিং পাসকি',
  syncLanDescription:
    'দুটি ডিভাইস একই ওয়াই-ফাই বা হটস্পটে সংযুক্ত করুন। প্রথম ডিভাইস হোস্ট অফার শুরু করে পাসকি ও অফার টোকেন শেয়ার করবে; দ্বিতীয় ডিভাইস সেটি পেস্ট করে অ্যান্সার টোকেন তৈরি করবে।',
  syncHostTitle: '১. লোকাল সিঙ্ক হোস্ট শুরু করুন',
  syncHostDesc: 'একই ওয়াই-ফাই/হটস্পটে থাকা অন্য MSI LOCK ডিভাইসের জন্য লোকাল পেয়ারিং অফার তৈরি করুন।',
  syncStartHostCta: 'লোকাল হোস্ট অফার তৈরি',
  syncJoinTitle: '২. হোস্ট সেশনে যুক্ত হোন',
  syncJoinDesc: 'উপরে হোস্টের পেয়ারিং পাসকি দিন, লোকাল অফার টোকেন পেস্ট করুন এবং অ্যান্সার টোকেন তৈরি করুন।',
  syncPasteOfferPlaceholder: 'হোস্ট ডিভাইসের লোকাল অফার টোকেন পেস্ট করুন…',
  syncGenerateAnswerCta: 'অ্যান্সার টোকেন তৈরি করুন',
  syncGatheringLan: 'লোকাল ওয়াই-ফাই / হটস্পট সংযোগ প্রস্তুত হচ্ছে…',
  syncOfferReadyLabel: 'ধাপ ১ · এই অফার টোকেন ও পাসকি দ্বিতীয় ডিভাইসে পাঠান',
  syncCopyOfferCta: 'অফার টোকেন কপি',
  syncPasteAnswerLabel: 'ধাপ ২ · দ্বিতীয় ডিভাইস থেকে পাওয়া অ্যান্সার টোকেন পেস্ট করুন',
  syncPasteAnswerPlaceholder: 'দ্বিতীয় ডিভাইসের অ্যান্সার টোকেন পেস্ট করুন…',
  syncConnectPeerCta: 'লোকাল পেয়ারিং সম্পন্ন করুন',
  syncAnswerReadyLabel: 'এই অ্যান্সার টোকেনটি হোস্ট ডিভাইসে ফেরত পাঠান',
  syncCopyAnswerCta: 'অ্যান্সার টোকেন কপি',
  syncWaitingHostComplete: 'হোস্ট ডিভাইস লোকাল নেটওয়ার্কে অ্যান্সার টোকেন যুক্ত করার অপেক্ষায়…',
  syncConnectedPeer: (peerName: string) => `${peerName}-এর সাথে লোকাল নেটওয়ার্কে সংযুক্ত`,
  syncConnectedHint: 'ব্রাউজার ছাড়ার আগেই সেশন পাসকি দিয়ে আপনার সব তথ্য এন্ড-টু-এন্ড এনক্রিপ্ট হয়।',
  syncNowCta: 'এখনই সিঙ্ক করুন',
  syncingNowLabel: 'এনক্রিপ্টেড ভল্ট সিঙ্ক হচ্ছে…',
  syncDisconnectCta: 'সংযোগ বিচ্ছিন্ন',
  syncLanConnectionError:
    'সরাসরি লোকাল সংযোগ স্থাপন করা যায়নি। উভয় ডিভাইস একই ওয়াই-ফাই/হটস্পটে আছে কিনা দেখুন অথবা এনক্রিপ্টেড লোকাল ফাইল সিঙ্ক ব্যবহার করুন।',
  syncWebRtcUnavailable:
    'এই ব্রাউজারে সরাসরি পিয়ার নেটওয়ার্কিং সচল নয়। এনক্রিপ্টেড লোকাল ফাইল সিঙ্ক ব্যবহার করুন।',
  syncInvalidTokenError: 'পেয়ারিং টোকেনটি সঠিক বা সম্পূর্ণ নয়। পুরো টোকেন কপি করে আবার চেষ্টা করুন।',
  syncPasskeyTooShortError: 'সেশন পেয়ারিং পাসকি কমপক্ষে ৬ অক্ষরের হতে হবে।',
  syncInvalidPackageError: 'এই ফাইলটি বৈধ MSI LOCK এনক্রিপ্টেড সিঙ্ক প্যাকেজ নয়।',
  syncErrorFileTooLarge: 'সিঙ্ক প্যাকেজটি ১৫ এমবি নিরাপদ সীমা অতিক্রম করেছে এবং লোড করা হয়নি।',
  syncErrorInvalidKdf:
    'সিঙ্ক প্যাকেজের KDF ইটারেশন সংখ্যা অবৈধ বা নিরাপদ সীমার (১,০০,০০০–২০,০০,০০০) বাইরে।',
  syncErrorInvalidCipher:
    'সিঙ্ক প্যাকেজের সাইফার অ্যালগরিদম অসমর্থিত। কেবল AES-256-GCM ও PBKDF2-SHA-256 গৃহীত হয়।',
  syncErrorInvalidIvOrSalt:
    'সিঙ্ক প্যাকেজের IV বা সল্ট ডেটা ক্ষতিগ্রস্ত বা দৈর্ঘ্য সঠিক নয়।',
  syncWrongPasskeyError: 'সিঙ্ক ডেটা ডিক্রিপ্ট করা যায়নি। উভয় ডিভাইসে একই পাসকি দেওয়া আছে কিনা দেখুন।',
  syncPkgExportTitle: 'এনক্রিপ্টেড সিঙ্ক প্যাকেজ এক্সপোর্ট',
  syncPkgExportDesc:
    'উপরের পেয়ারিং পাসকি দিয়ে বর্তমান ভল্ট ও ২এফএ এনক্রিপ্ট করে একটি ফাইল তৈরি করে—যা AirDrop, Nearby Share, USB বা লোকাল ওয়াই-ফাই দিয়ে পাঠানো যায়।',
  syncPkgExportCta: 'সিঙ্ক প্যাকেজ তৈরি করুন',
  syncPkgImportTitle: 'সিঙ্ক প্যাকেজ ইম্পোর্ট ও মার্জ',
  syncPkgImportDesc:
    'অন্য ডিভাইসের এনক্রিপ্টেড সিঙ্ক .json ফাইল বেছে নিয়ে লোকালি এন্ট্রি মার্জ ও কনফ্লিক্ট যাচাই করুন।',
  syncPkgPickCta: 'সিঙ্ক প্যাকেজ বাছাই (.json)',
  syncPkgEnterPasskeyPlaceholder: 'প্রেরক ডিভাইসের পেয়ারিং পাসকি লিখুন',
  syncHistoryTitle: 'সিঙ্ক ইতিহাস',
  syncHistoryEmpty: 'এখনো কোনো লোকাল সিঙ্ক সেশন রেকর্ড হয়নি।',
  syncStatusSuccess: 'সফল',
  syncStatusConflict: 'কনফ্লিক্ট',
  syncStatusCancelled: 'বাতিল',
  syncHistorySummary: (added: number, updated: number, totp: number, conflicts: number) =>
    `${toBanglaDigits(added)}টি যোগ · ${toBanglaDigits(updated)}টি হালনাগাদ · ${toBanglaDigits(totp)}টি ২এফএ${
      conflicts > 0 ? ` · ${toBanglaDigits(conflicts)}টি কনফ্লিক্ট` : ''
    }`,
  syncResolvedConflictsTitle: 'সমাধানকৃত কনফ্লিক্ট লগ',
  syncCopySuffix: 'সিঙ্ক কপি',
  syncCompletedToast: (added: number, updated: number, totp: number) =>
    `লোকাল সিঙ্ক সম্পন্ন: ${toBanglaDigits(added)}টি যোগ, ${toBanglaDigits(updated)}টি হালনাগাদ, ${toBanglaDigits(totp)}টি ২এফএ`,
  syncConflictDetectedToast: (count: number) =>
    `সিঙ্ক মার্জ হয়েছে, ${toBanglaDigits(count)}টি কনফ্লিক্ট পর্যালোচনা বাকি`,
  syncConflictResolvedToast: 'কনফ্লিক্ট সমাধান ও লোকালি সংরক্ষিত হয়েছে',
  syncDeviceNameSavedToast: 'ডিভাইসের নাম হালনাগাদ হয়েছে',
  syncShowQrTitle: 'দ্বিতীয় ডিভাইস থেকে এই QR কোড স্ক্যান করুন',
  syncShowQrHint: 'দ্রুত ওয়াই-ফাই পেয়ারিংয়ের জন্য পাসকি ও লোকাল অফার টোকেন এই QR কোডে যুক্ত আছে।',
  syncAnswerQrTitle: 'এই অ্যান্সার QR কোডটি হোস্ট ডিভাইসে দেখান',
  syncAnswerQrHint: 'পেয়ারিং সম্পন্ন করতে হোস্ট ডিভাইস থেকে স্ক্যান করুন অথবা নিচের টোকেন কপি করুন।',
  syncScanHostQrCta: 'হোস্ট QR স্ক্যান করুন',
  syncScanAnswerQrCta: 'অ্যান্সার QR স্ক্যান করুন',
  syncQrModalTitleHost: 'হোস্ট পেয়ারিং QR স্ক্যান',
  syncQrModalTitleAnswer: 'পিয়ার অ্যান্সার QR স্ক্যান',
  syncQrModalHint: 'অন্য ডিভাইসের MSI LOCK QR কোডের দিকে ক্যামেরা ধরুন। স্ক্যানিং লোকালি হয়।',
  syncQrStartingCamera: 'ক্যামেরা অনুমতির জন্য অপেক্ষা করা হচ্ছে…',
  syncQrCameraDeniedTitle: 'ক্যামেরা অনুমতি পাওয়া যায়নি',
  syncQrCameraDeniedBody:
    'QR স্ক্যান করতে ব্রাউজার সেটিংস থেকে ক্যামেরা অনুমতি দিন, অথবা নিচের ম্যানুয়াল টোকেন বা এনক্রিপ্টেড লোকাল ফাইল সিঙ্ক ব্যবহার করুন।',
  syncQrCameraUnavailableTitle: 'এই ডিভাইসে ক্যামেরা পাওয়া যায়নি',
  syncQrCameraUnavailableBody:
    'এই ব্রাউজারে কার্যকর ক্যামেরা শনাক্ত হয়নি। আপনি ম্যানুয়াল টোকেন পেস্ট বা এনক্রিপ্টেড লোকাল ফাইল দিয়ে সহজেই সিঙ্ক করতে পারবেন।',
  syncQrFallbackManualCta: 'ম্যানুয়াল টোকেন ব্যবহার করুন',
  syncQrFallbackFileCta: 'এনক্রিপ্টেড ফাইল সিঙ্কে যান',
  syncQrScanFromImageCta: 'ছবি থেকে QR স্ক্যান করুন',
  syncQrImageNotFoundError:
    'এই ছবিতে কোনো QR কোড শনাক্ত হয়নি। আরও স্পষ্ট ছবি বেছে নিন বা টোকেন ম্যানুয়ালি পেস্ট করুন।',
  syncQrImageTooLargeError:
    'বাছাই করা ছবিটি ১০ এমবি নিরাপদ সীমা অতিক্রম করেছে। ছোট ছবি বেছে নিন বা ক্যামেরা দিয়ে স্ক্যান করুন।',
  syncQrInvalidCode: 'এই QR কোডটি বৈধ MSI LOCK সিঙ্ক টোকেন নয়।',
  syncQrWrongTypeOfferError:
    'এই QR কোডটি অ্যান্সার টোকেন, হোস্ট অফার নয়। হোস্ট ডিভাইসের অফার QR স্ক্যান করুন।',
  syncQrWrongTypeAnswerError:
    'এই QR কোডটি হোস্ট অফার, পিয়ার অ্যান্সার নয়। দ্বিতীয় ডিভাইসের অ্যান্সার QR স্ক্যান করুন।',
  syncQrOfferFilledNotice:
    'হোস্ট QR স্ক্যান সফল! পাসকি ও অফার টোকেন স্বয়ংক্রিয়ভাবে পূরণ হয়েছে — নিচের “অ্যান্সার টোকেন তৈরি করুন” বাটনে ট্যাপ করুন।',
  syncQrOfferOnlyFilledNotice:
    'QR থেকে অফার টোকেন পূরণ হয়েছে। উপরের হোস্ট পাসকি মিলিয়ে “অ্যান্সার টোকেন তৈরি করুন” বাটনে ট্যাপ করুন।',
  syncQrAnswerFilledNotice:
    'অ্যান্সার QR স্ক্যান সফল! টোকেন স্বয়ংক্রিয়ভাবে পূরণ হয়েছে — সংযুক্ত হতে নিচের “লোকাল পেয়ারিং সম্পন্ন করুন” বাটনে ট্যাপ করুন।',
  syncQrScannedToast: 'সিঙ্ক QR স্ক্যান ও স্বয়ংক্রিয়ভাবে পূরণ হয়েছে',
  syncHostConfirmTitle: 'পেয়ারিং শুরু করতে প্রস্তুত?',
  syncHostConfirmBody:
    'এটি আপনার দ্বিতীয় ডিভাইসের জন্য একটি অস্থায়ী পেয়ারিং পাসকি ও লোকাল QR অফার তৈরি করবে। আপনার স্ক্রিন অন্য কেউ দেখছে না তা নিশ্চিত করুন।',
  syncHostConfirmCta: 'নিশ্চিত করুন ও পেয়ারিং শুরু করুন',
  syncPasskeyShowCta: 'দেখুন',
  syncPasskeyHideCta: 'লুকান',
  syncPasskeyMaskedHint: 'নিরাপত্তার জন্য লুকানো আছে। সংক্ষেপে দেখতে “দেখুন” ট্যাপ করুন।',
  syncPasskeyAutoHideCountdown: (seconds: number) => `${toBanglaDigits(seconds)} সেকেন্ডে লুকাবে`,
  syncJoinPasskeyPlaceholder: 'হোস্টের পেয়ারিং পাসকি লিখুন…',
  syncPkgPreparePasskeyCta: 'পেয়ারিং পাসকি প্রস্তুত করুন',

  // Step 5: 30-Day Trash Retention
  trashViewTitle: 'ট্র্যাশ',
  trashViewSubtitle:
    'মুছে ফেলা এন্ট্রি ও ২এফএ অ্যাকাউন্ট স্বয়ংক্রিয়ভাবে স্থায়ী মুছে যাওয়ার আগে ৩০ দিন এখানে এনক্রিপ্টেড থাকে।',
  trashItemsCount: (count: number) => `${toBanglaDigits(count)}টি আইটেম`,
  trashRetentionShort: '৩০ দিন',
  trashEmptyCta: 'ট্র্যাশ খালি করুন',
  trashEmptyConfirmTitle: 'ট্র্যাশ সম্পূর্ণভাবে খালি করবেন?',
  trashEmptyConfirmBody:
    'ট্র্যাশে থাকা সব আইটেম সাথে সাথে স্থায়ীভাবে মুছে যাবে এবং আর ফেরত আনা যাবে না।',
  trashEmptyConfirmAction: 'স্থায়ীভাবে খালি করুন',
  trashEmptyTitle: 'ট্র্যাশ খালি আছে',
  trashEmptyBody:
    'কোনো এন্ট্রি বা ২এফএ অ্যাকাউন্ট মুছলে সেটি ৩০ দিন ট্র্যাশে নিরাপদে থাকে, প্রয়োজনে পুনরুদ্ধার করা যায়।',
  trashDaysRemaining: (days: number) => `${toBanglaDigits(Math.max(1, days))} দিন বাকি`,
  trashDeletedPrefix: 'মুছে ফেলা হয়েছে',
  trashRestoreCta: 'পুনরুদ্ধার',
  trashPermanentDeleteCta: 'স্থায়ীভাবে মুছুন',
  trashPermanentDeleteConfirm: 'এই আইটেমটি স্থায়ীভাবে মুছে ফেলবেন? এটি আর ফেরানো যাবে না।',
  trashMovedToast: 'ট্র্যাশে সরানো হয়েছে (৩০ দিন সংরক্ষিত থাকবে)',
  trashRestoredToast: 'আইটেমটি সক্রিয় ভল্টে পুনরুদ্ধার হয়েছে',
  trashPermanentDeletedToast: 'আইটেমটি স্থায়ীভাবে মুছে ফেলা হয়েছে',
  trashEmptiedToast: 'ট্র্যাশ স্থায়ীভাবে খালি করা হয়েছে',
  trashAutoPurgedToast: (count: number) =>
    `৩০ দিনের বেশি পুরোনো ${toBanglaDigits(count)}টি ট্র্যাশ আইটেম স্বয়ংক্রিয়ভাবে মুছে ফেলা হয়েছে`,

  // Step 5: Client-Side CSV Import Wizard
  csvTitle: 'CSV ইম্পোর্ট উইজার্ড',
  csvSubtitle:
    'লোকাল .csv ফাইল (Chrome, Bitwarden, 1Password বা স্প্রেডশিট) থেকে পাসওয়ার্ড ও নোট ইম্পোর্ট করুন। কোনো সার্ভারে আপলোড হয় না।',
  csvPrivacyNote:
    'জিরো-সার্ভার ইম্পোর্ট: CSV পার্সিং, ডুপ্লিকেট যাচাই ও AES-256-GCM এনক্রিপশন ব্রাউজারের ভেতরেই হয়।',
  csvPickHeading: 'প্রিভিউ দেখতে লোকাল CSV ফাইল বেছে নিন',
  csvPickHint: 'কোটেশন, কমা, মাল্টি-লাইন নোট এবং বাংলা/ইংরেজি UTF-8 টেক্সট সমর্থন করে।',
  csvPickCta: 'CSV ফাইল বাছাই করুন',
  csvErrorEmpty: 'এই CSV ফাইলটি খালি। হেডার ও ডেটা সারিযুক্ত বৈধ CSV ফাইল বেছে নিন।',
  csvErrorNoRows: 'কেবল হেডার সারি পাওয়া গেছে, ইম্পোর্ট করার মতো কোনো ডেটা সারি নেই।',
  csvErrorMalformed: 'CSV পার্স করা যায়নি (অসম্পূর্ণ কোটেশন বা ভুল ফরম্যাট)। ফাইলটি যাচাই করে আবার চেষ্টা করুন।',
  csvErrorTooLarge: 'CSV ফাইলটি ব্রাউজার সীমা (৫ এমবি বা ৫,০০০ সারি) অতিক্রম করেছে। ছোট ভাগে ভাগ করুন।',
  csvErrorNoMappedColumns: 'পরবর্তী ধাপে যেতে অন্তত একটি কলাম ভল্ট ফিল্ডের সাথে ম্যাপ করুন।',
  csvImportFailedError: 'ইম্পোর্ট করা এন্ট্রি ভল্টে সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।',
  csvDetectedSummary: (cols: number, rows: number) =>
    `${toBanglaDigits(cols)}টি কলাম · ${toBanglaDigits(rows)}টি সারি শনাক্ত হয়েছে`,
  csvDefaultCategoryLabel: 'ডিফল্ট টার্গেট ক্যাটাগরি',
  csvDefaultCategoryHint: 'কোনো সারিতে ক্যাটাগরি না থাকলে এই ক্যাটাগরি ব্যবহৃত হবে।',
  csvColumnMappingTitle: 'CSV কলামগুলো ভল্ট ফিল্ডে ম্যাপ করুন',
  csvRevealSamplesCta: 'গোপন নমুনা দেখুন',
  csvHideSamplesCta: 'গোপন নমুনা লুকান',
  csvFieldLabels: {
    ignore: 'কলাম বাদ দিন',
    title: 'শিরোনাম',
    username: 'ইউজারনেম / হ্যান্ডেল',
    email: 'ইমেইল ঠিকানা',
    password: 'পাসওয়ার্ড / সিক্রেট',
    website: 'ওয়েবসাইট / লিংক',
    notes: 'নোট / বিস্তারিত',
    category: 'ক্যাটাগরি',
    tags: 'ট্যাগ',
    bankName: 'ব্যাংক / প্রতিষ্ঠান',
    accountNumber: 'অ্যাকাউন্ট / কার্ড নম্বর',
  },
  csvContinueReviewCta: 'পর্যালোচনা ও ডুপ্লিকেট যাচাই',
  csvStatReady: 'ইম্পোর্টের জন্য প্রস্তুত',
  csvStatDuplicates: 'ডুপ্লিকেট',
  csvStatWeak: 'ছোট পাসওয়ার্ড',
  csvStatBlank: 'খালি সারি',
  csvDuplicatesDetectedTitle: (count: number) =>
    `${toBanglaDigits(count)}টি সম্ভাব্য ডুপ্লিকেট শনাক্ত হয়েছে`,
  csvDuplicatesDetectedHint:
    'বর্তমান ভল্টের এন্ট্রি অথবা এই CSV ফাইলের ভেতরের পুনরাবৃত্ত সারির সাথে মিলে গেছে।',
  csvPolicySkipDuplicates: 'ডুপ্লিকেট বাদ দিন (প্রস্তাবিত)',
  csvPolicyImportAll: 'সবগুলো নতুন এন্ট্রি হিসেবে আনুন',
  csvPreviewSampleTitle: (shown: number, total: number) =>
    `মোট ${toBanglaDigits(total)} সারির মধ্যে প্রথম ${toBanglaDigits(shown)}টির প্রিভিউ`,
  csvDuplicateBadge: 'ডুপ্লিকেট',
  csvWillImportBadge: 'ইম্পোর্ট হবে',
  csvConfirmImportCta: (count: number) =>
    `${toBanglaDigits(count)}টি এনক্রিপ্টেড এন্ট্রি ইম্পোর্ট করুন`,
  csvImportingCta: 'এনক্রিপ্ট ও ইম্পোর্ট হচ্ছে…',
  csvImportedToast: (count: number) =>
    `${toBanglaDigits(count)}টি এনক্রিপ্টেড এন্ট্রি ভল্টে ইম্পোর্ট হয়েছে`,

  // Phase-1 Batch 8: Safe Import Warnings, Duplicate Detection & Post-Import Summary
  importSafetyPlaintextTitle: 'প্লেইনটেক্সট CSV ফাইলে আনএনক্রিপ্টেড গোপন তথ্য থাকে',
  importSafetyPlaintextBody:
    'শুধুমাত্র বিশ্বস্ত উৎস থেকেই ইম্পোর্ট করুন। ইম্পোর্ট শেষে ডিভাইস এবং ডাউনলোড ফোল্ডার থেকে প্লেইনটেক্সট CSV ফাইলটি স্থায়ীভাবে মুছে ফেলুন।',
  importSafetyTrustedSourceNote:
    'শুধুমাত্র আপনার তৈরি বিশ্বস্ত ব্যাকআপ থেকেই রিস্টোর করুন। বড় কোনো পরিবর্তনের আগে বর্তমান ভল্টের একটি এনক্রিপ্টেড ব্যাকআপ তৈরি করে রাখুন।',
  importSafetyBackupFirstCta: 'আগে একটি এনক্রিপ্টেড ব্যাকআপ করুন',
  importSafetySecretsMaskedNote:
    'এই প্রিভিউতে সব পাসওয়ার্ড, পিন, অ্যাকাউন্ট নম্বর ও ২এফএ সিক্রেট সম্পূর্ণ মাস্ক করা থাকে।',
  importSafetyNoUndoNote:
    'বড় ইম্পোর্টের জন্য স্বয়ংক্রিয় আনডু সুবিধা নেই। পরিবর্তনের আগে এনক্রিপ্টেড ব্যাকআপ সংরক্ষণ করার পরামর্শ দেওয়া হয়।',
  importDupReasonTitleIdentity: 'একই শিরোনাম ও অ্যাকাউন্ট',
  importDupReasonWebsiteIdentity: 'একই ওয়েবসাইট ও অ্যাকাউন্ট',
  importDupReasonSameSecret: 'একই পাসওয়ার্ড/সিক্রেট',
  importDupReasonSameIdUnchanged: 'আগে থেকেই হালনাগাদ',
  importStatToAdd: 'যোগ হবে',
  importStatToUpdate: 'আপডেট হবে',
  importStatMissingInfo: 'শিরোনাম/ইউজার অনুপস্থিত',
  importStatInvalidSkipped: 'অবৈধ / বাদ',
  importStatTotpCount: '২এফএ অ্যাকাউন্ট',
  importBadgeMissingTitle: 'শিরোনাম নেই',
  importBadgeMissingUsername: 'ইউজারনেম নেই',
  importBadgeInvalidBlank: 'খালি সারি',
  importBadgeInvalidOversized: 'অতিরিক্ত বড় ঘর',
  importBadgeTotpHint: '২এফএ তথ্য আছে',
  importBadgeUpdateNewer: 'আপডেট (নতুন)',
  importBadgeNew: 'নতুন',
  importBadgeSkipped: 'বাদ দেওয়া হবে',
  importRowDecisionImport: 'ইম্পোর্ট',
  importRowDecisionSkip: 'বাদ দিন',
  importShowAllRowsCta: (total: number) => `সব ${toBanglaDigits(total)}টি সারি দেখুন`,
  importShowFewerRowsCta: 'প্রথম ২৫টি সারি দেখুন',
  importMetaNewTags: (tags: string) => `নতুন ট্যাগ: ${tags}`,
  importMetaNewCategories: (names: string) => `নতুন কাস্টম ক্যাটাগরি: ${names}`,
  importMetaTotpHints: (count: number) =>
    `${toBanglaDigits(count)}টি সারিতে otpauth:// ২এফএ তথ্য শনাক্ত হয়েছে`,
  importMetaCategoriesUsed: (count: number) => `${toBanglaDigits(count)}টি ক্যাটাগরি ব্যবহৃত হবে`,
  importSummaryTitle: 'ইম্পোর্ট সম্পন্ন হয়েছে',
  importSummaryAdded: 'যোগ হয়েছে',
  importSummaryUpdated: 'আপডেট হয়েছে',
  importSummarySkipped: 'বাদ গেছে',
  importSummaryFailed: 'ব্যর্থ',
  importSummaryTotpAdded: '২এফএ যোগ হয়েছে',
  importSummaryDeleteCsvReminder:
    'মনে রাখবেন: এখনই আপনার ডিভাইস ও ডাউনলোড ফোল্ডার থেকে প্লেইনটেক্সট CSV ফাইলটি স্থায়ীভাবে মুছে ফেলুন।',
  importSummaryDismissCta: 'ঠিক আছে',
  restoreMergePolicySkipDuplicates: 'সম্ভাব্য ডুপ্লিকেট বাদ দিন (প্রস্তাবিত)',
  restoreMergePolicyImportAll: 'ডুপ্লিকেটসহ সব আনুন',
  restoreMergePreviewListTitle: (shown: number, total: number) =>
    `মাস্ক করা এন্ট্রি প্রিভিউ (${toBanglaDigits(total)}-এর মধ্যে ${toBanglaDigits(shown)}টি)`,
  restoreFailedError: 'রিস্টোর করা পরিবর্তনগুলো লোকাল ভল্টে সংরক্ষণ করা যায়নি। আপনার বর্তমান ভল্ট অপরিবর্তিত রয়েছে।',

  // Step 5: Expanded Settings & Maintenance
  settingsTitle: 'নিরাপত্তা ও ভল্ট সেটিংস',
  settingsSubtitle: 'সব নিরাপত্তা সেটিংস, অটো-লক ও রক্ষণাবেক্ষণ শুধুমাত্র এই ডিভাইসেই থাকে।',
  settingsBackToList: 'সেটিংসে ফিরুন',
  settingsCategoriesListAria: 'সেটিংস ক্যাটাগরি তালিকা',
  settingsCategoryOpenAria: (title: string, status: string) => `${title} — ${status}`,
  settingsCatSecurityTitle: 'সিকিউরিটি সেন্টার',
  settingsCatSecurityDesc: 'চেকলিস্ট, অটো-লক, বায়োমেট্রিক, ক্লিপবোর্ড ও মাস্টার পাসওয়ার্ড',
  settingsCatAppearanceTitle: 'অ্যাপিয়ারেন্স ও ভাষা',
  settingsCatAppearanceDesc: 'থিম, বাংলা / ইংরেজি ভাষা এবং ওপেনিং সাউন্ড',
  settingsCatVaultDataTitle: 'ভল্ট ও ডেটা',
  settingsCatVaultDataDesc: 'ট্র্যাশ, লোকাল স্টোরেজ, PWA ইনস্টল ও ভল্ট রিসেট',
  settingsCatBackupSyncTitle: 'ব্যাকআপ ও সিঙ্ক',
  settingsCatBackupSyncDesc: 'এনক্রিপ্টেড ব্যাকআপ, রিকভারি কী এবং লোকাল ডিভাইস সিঙ্ক',
  settingsCatCloudSyncTitle: 'ক্লাউড সিঙ্ক',
  settingsCatCloudSyncDesc: 'ঐচ্ছিক এন্ড-টু-এন্ড এনক্রিপ্টেড Firebase সিঙ্ক (ডিফল্টভাবে বন্ধ)',
  settingsCloudSyncOffShort: 'বন্ধ (ঐচ্ছিক)',
  settingsCloudSyncOnShort: 'এনক্রিপ্টেড সিঙ্ক চালু',
  settingsCloudSyncLockedShort: 'এই ডিভাইসে আনলক করুন',
  settingsCloudSyncConflictShort: 'সিঙ্ক সংঘাত অপেক্ষমাণ',
  settingsSecurityCloudSyncEntryTitle: 'এনক্রিপ্টেড ক্লাউড সিঙ্ক',
  settingsSecurityCloudSyncEntryDescGoogle: 'ঐচ্ছিক জিরো-নলেজ Firebase সিঙ্ক (ডিফল্টভাবে বন্ধ)',
  settingsSecurityCloudSyncEntryDescOffline: 'অফলাইন মোডে শুধুমাত্র লোকাল · গুগল সাইন-ইন প্রয়োজন',
  settingsCatSupportAboutTitle: 'সহায়তা ও পরিচিতি',
  settingsCatSupportAboutDesc: 'MSI LOCK পরিচিতি, অফলাইন আইনি তথ্য, প্রশ্নোত্তর ও কারিগরি তথ্য',
  settingsSoundOnShort: 'সাউন্ড চালু',
  settingsSoundOffShort: 'সাউন্ড বন্ধ',
  settingsRecoveryConfiguredShort: 'রিকভারি কী সেট আছে',
  settingsRecoveryNotSetShort: 'রিকভারি কী নেই',
  settingsSyncConflictsShort: (count: number) => `${toBanglaDigits(count)}টি সিঙ্ক দ্বন্দ্ব`,
  settingsSyncReadyShort: 'লোকাল সিঙ্ক প্রস্তুত',
  settingsVaultDataSummary: (entries: number, trash: number) =>
    `${toBanglaDigits(entries)}টি এন্ট্রি · ট্র্যাশে ${toBanglaDigits(trash)}টি`,
  settingsSecurityIssuesShort: (issues: number) => `${toBanglaDigits(issues)}টি সমস্যা`,
  settingsSecurityAllGoodShort: 'নিরাপত্তা স্বাভাবিক',
  settingsChecklistProgressShort: (completed: number, total: number) =>
    `${toBanglaDigits(completed)}/${toBanglaDigits(total)}টি সম্পন্ন`,
  settingsBackupCardTitle: 'এনক্রিপ্টেড ব্যাকআপ ও রিকভারি',
  settingsBackupCardDesc:
    'এনক্রিপ্টেড ব্যাকআপ এক্সপোর্ট, ফাইল রিস্টোর, CSV ইম্পোর্ট বা ২৪-অক্ষরের রিকভারি কী পরিচালনা করুন।',
  settingsBackupOpenCta: 'ব্যাকআপ ও রিকভারি খুলুন',
  settingsSyncCardTitle: 'লোকাল ডিভাইস সিঙ্ক',
  settingsSyncCardDesc:
    'ক্লাউড সার্ভার ছাড়াই লোকাল সংযোগে আপনার নিজের ডিভাইসগুলোর মধ্যে এনক্রিপ্টেড ভল্ট সিঙ্ক করুন।',
  settingsSyncOpenCta: 'লোকাল সিঙ্ক খুলুন',
  settingsSyncDeviceLabel: 'এই ডিভাইস',
  settingsSyncHistoryCount: (count: number) => `${toBanglaDigits(count)}বার সিঙ্ক হয়েছে`,
  settingsRecoveryKeyStatusLabel: 'রিকভারি কী',
  settingsSectionSecurity: 'নিরাপত্তা ও অটো-লক',
  settingsSectionHealthStorage: 'ভল্ট হেলথ ও লোকাল স্টোরেজ',
  settingsSectionSchemaInfo: 'স্কিমা ও অ্যাপ তথ্য',
  settingsLanguageLabel: 'অ্যাপের ভাষা',
  settingsLanguageHint: 'বাংলা এবং ইংরেজির মধ্যে তাৎক্ষণিক পরিবর্তন করুন।',
  settingsOpeningSoundLabel: 'ওপেনিং সাউন্ড',
  settingsOpeningSoundHint:
    'ব্রাউজার ও ডিভাইসের সাউন্ড মোড অনুমতি দিলে অ্যাপ খোলার অ্যানিমেশনের সাথে হালকা সাউন্ড বাজাবে।',
  themeLabel: 'অ্যাপের থিম',
  themeHint: 'লাইট গ্লাস অথবা ডার্ক গ্লাস থিম বেছে নিন।',
  themeLight: 'লাইট গ্লাস',
  themeDark: 'ডার্ক গ্লাস',
  switchToDark: 'ডার্ক গ্লাস থিমে যান',
  switchToLight: 'লাইট গ্লাস থিমে যান',
  settingsAutoLockLabel: 'নিষ্ক্রিয়তায় অটো-লক',
  settingsAutoLockHint: 'নির্দিষ্ট সময় ব্যবহার না করলে মেমোরি থেকে তথ্য মুছে লক হয়ে যাবে।',
  autoLockOptions: {
    1: '১ মিনিট',
    5: '৫ মিনিট',
    10: '১০ মিনিট',
    15: '১৫ মিনিট',
    30: '৩০ মিনিট',
    0: 'বন্ধ (শুধু ম্যানুয়াল লক)',
  },
  settingsCustomAutoLockOption: 'কাস্টম সময়…',
  settingsCustomAutoLockLabel: 'কাস্টম নিষ্ক্রিয় সময় (১–২৪০ মিনিট)',
  settingsCustomAutoLockError: '১ থেকে ২৪০ মিনিটের মধ্যে একটি পূর্ণ সংখ্যা লিখুন।',
  settingsLockOnHideLabel: 'অ্যাপ ব্যাকগ্রাউন্ডে গেলে লক করুন',
  settingsLockOnHideHint: 'ট্যাব বদলালে বা অ্যাপ মিনিমাইজ করলে সাথে সাথে ভল্ট লক হবে।',
  settingsCooldownTitle: 'ক্রমাগত ব্যর্থ আনলক কুলডাউন',
  settingsCooldownActiveBadge: 'সক্রিয়',
  settingsCooldownDesc:
    'বারবার ভুল পাসওয়ার্ড দিলে স্বয়ংক্রিয় লোকাল অপেক্ষার সময় চালু হয় (৫সে -> ১৫সে -> ৩০সে -> ৬০সে -> ১২০সে)।',
  settingsCooldownStatus: (failedAttempts: number) =>
    `বর্তমান পরপর ব্যর্থ আনলক চেষ্টা: ${toBanglaDigits(failedAttempts)} বার`,
  settingsChangePasswordTitle: 'মাস্টার পাসওয়ার্ড পরিবর্তন',
  settingsChangePasswordSubtitle:
    'বর্তমান মাস্টার পাসওয়ার্ড যাচাই করে নতুন PBKDF2 সল্ট দিয়ে সম্পূর্ণ ভল্ট পুনরায় এনক্রিপ্ট করুন।',
  settingsChangePasswordCta: 'পাসওয়ার্ড পরিবর্তন',
  settingsCurrentPasswordLabel: 'বর্তমান মাস্টার পাসওয়ার্ড',
  settingsCurrentPasswordRequired: 'প্রথমে বর্তমান মাস্টার পাসওয়ার্ড লিখুন।',
  settingsChangePasswordWrongCurrent: 'বর্তমান মাস্টার পাসওয়ার্ড সঠিক নয়। কোনো পরিবর্তন করা হয়নি।',
  settingsChangePasswordSubmit: 'যাচাই ও পুনরায় এনক্রিপ্ট করুন',
  settingsChangingPasswordCta: 'যাচাই ও এনক্রিপ্ট হচ্ছে…',
  settingsChangePasswordSuccess: 'মাস্টার পাসওয়ার্ড সফলভাবে পরিবর্তন ও ভল্ট পুনরায় এনক্রিপ্ট হয়েছে।',
  settingsRecoveryPreservedNote:
    'পাসওয়ার্ড পরিবর্তনের পরও আপনার যাচাইকৃত ২৪-অক্ষরের রিকভারি কী সক্রিয় ও কার্যকর থাকবে।',
  settingsOpenTrashCta: 'ট্র্যাশ খুলুন',
  settingsBackupCsvTitle: 'এনক্রিপ্টেড ব্যাকআপ ও CSV',
  settingsBackupCsvSubtitle: 'ব্যাকআপ এক্সপোর্ট, রিস্টোর বা CSV ইম্পোর্ট',
  settingsStorageUsageLabel: 'আনুমানিক লোকাল স্টোরেজ ব্যবহার',
  settingsPwaStatusLabel: 'অফলাইন PWA অবস্থা',
  settingsPwaInstalledStatus: 'ইনস্টলকৃত স্ট্যান্ডঅ্যালোন PWA',
  settingsPwaOfflineReadyStatus: 'অফলাইন-প্রস্তুত ওয়েব অ্যাপ',
  settingsVaultContentsLabel: 'এনক্রিপ্টেড ভল্টের তথ্য',
  settingsVaultContentsSummary: (entries: number, totp: number, trash: number) =>
    `${toBanglaDigits(entries)}টি এন্ট্রি · ${toBanglaDigits(totp)}টি ২এফএ · ${toBanglaDigits(trash)}টি ট্র্যাশে`,
  settingsVaultDetailsTitle: 'ভল্ট এনক্রিপশন ও স্টোরেজ তথ্য',
  schemaVersionLabel: 'স্কিমা সংস্করণ',
  encryptionSpecLabel: 'এনক্রিপশন',
  encryptionSpecValue: 'AES-256-GCM (প্রতিবার নতুন ১২-বাইট IV)',
  kdfSpecLabel: 'কী ডেরিভেশন',
  storagePersistenceLabel: 'ব্রাউজার স্টোরেজ অবস্থা',
  storagePersistedYes: 'পারসিস্টেন্ট স্টোরেজ অনুমোদিত',
  storagePersistedNo: 'সাধারণ ব্রাউজার স্টোরেজ',
  storagePersistedUnknown: 'ব্রাউজার নিয়ন্ত্রিত',
  storageRequestPersistCta: 'পারসিস্টেন্ট স্টোরেজ অনুরোধ করুন',
  storageRequestingPersistCta: 'অনুরোধ করা হচ্ছে…',
  storagePersistGrantedNotice:
    'পারসিস্টেন্ট স্টোরেজ অনুমোদিত হয়েছে। ব্রাউজার এখন সহজে লোকাল ভল্ট ডেটা স্বয়ংক্রিয়ভাবে মুছে ফেলবে না।',
  storagePersistDeniedNotice:
    'ব্রাউজার আপাতত সাধারণ স্টোরেজ রেখেছে। MSI LOCK PWA হিসেবে ইনস্টল করে এবং নিয়মিত এনক্রিপ্টেড ব্যাকআপ রেখে আপনার ভল্ট সুরক্ষিত রাখুন।',
  storagePersistUnsupportedNotice:
    'এই ব্রাউজার পারসিস্টেন্ট স্টোরেজ অনুরোধ সমর্থন করে না। ভল্ট সুরক্ষিত রাখতে নিয়মিত এনক্রিপ্টেড ব্যাকআপ রাখুন।',
  multiTabConflictTitle: 'অন্য ট্যাবে ভল্ট আপডেট হয়েছে',
  multiTabConflictBody:
    'অন্য ট্যাব বা উইন্ডোতে ভল্টের নতুন সংস্করণ সংরক্ষণ করা হয়েছে। নতুন ডেটা হারানো এড়াতে এই ট্যাবে সংরক্ষণ বন্ধ রাখা হয়েছে। সর্বশেষ ভল্ট লোড করতে লক করে আবার আনলক করুন।',
  multiTabReloadCta: 'লক করে সর্বশেষ ভল্ট লোড করুন',
  storageQuotaExceededTitle: 'ডিভাইসের স্টোরেজ পূর্ণ — পরিবর্তন সংরক্ষণ করা যায়নি',
  storageQuotaExceededGuidance:
    'আপনার ব্রাউজারের লোকাল স্টোরেজ পূর্ণ হয়ে গেছে। এখনই একটি এনক্রিপ্টেড ব্যাকআপ এক্সপোর্ট করুন, ডিভাইস বা ব্রাউজারে জায়গা খালি করুন এবং MSI LOCK-এর সাইট ডেটা মুছবেন না—তা না হলে লোকাল ভল্ট মুছে যাবে।',
  storageOpenBackupCta: 'এখনই ব্যাকআপ এক্সপোর্ট করুন',
  storageSaveFailedNotice:
    'লোকাল ব্রাউজার স্টোরেজে পরিবর্তন সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন অথবা এনক্রিপ্টেড ব্যাকআপ এক্সপোর্ট করুন।',
  storageCaveatTitle: 'PWA ও ব্রাউজার স্টোরেজ সম্পর্কে সতর্কতা',
  storageCaveatBody:
    'লোকাল IndexedDB ডেটা এই ব্রাউজার ও ডোমেইনে সীমাবদ্ধ। ব্রাউজারের সাইট ডেটা মুছলে, ব্রাউজার আনইনস্টল করলে, অথবা আইফোনে হোম স্ক্রিনে ইনস্টল না করে ৭ দিন অব্যবহৃত রাখলে Safari লোকাল ডেটা মুছে দিতে পারে। MSI LOCK PWA হিসেবে ইনস্টল করলে এবং নিয়মিত এনক্রিপ্টেড ব্যাকআপ রাখলে ডেটা সুরক্ষা উন্নত হয়।',
  settingsClipboardLabel: 'অটো-ক্লিয়ার ক্লিপবোর্ড টাইমার',
  settingsClipboardHint: 'কপি করা পাসওয়ার্ড, পিন ও ২এফএ কোড নির্দিষ্ট সময় পর স্বয়ংক্রিয়ভাবে মুছে ফেলে।',
  clipboardClearOptions: {
    15: '১৫ সেকেন্ড',
    30: '৩০ সেকেন্ড',
    60: '৬০ সেকেন্ড',
    0: 'বন্ধ (ম্যানুয়াল)',
  },
  settingsBiometricTitle: 'বায়োমেট্রিক লক (ফিঙ্গারপ্রিন্ট / ফেস)',
  settingsBiometricSubtitle:
    'ঐচ্ছিক লোকাল WebAuthn/Passkey আনলক সুরক্ষা। মাস্টার পাসওয়ার্ড এবং ২৪-অক্ষরের রিকভারি কী সবসময় বিকল্প হিসেবে সক্রিয় থাকবে।',
  settingsBiometricEnableCta: 'বায়োমেট্রিক চালু করুন',
  settingsBiometricDisableCta: 'বায়োমেট্রিক বন্ধ করুন',
  settingsBiometricEnabledBadge: 'চালু আছে',
  settingsBiometricPrfHint:
    'হার্ডওয়্যার-সমর্থিত WebAuthn PRF কী সুরক্ষা সক্রিয়। কখনো মূল মাস্টার পাসওয়ার্ড সংরক্ষণ হয় না।',
  settingsBiometricSessionHint:
    'লোকাল ডিভাইস পাসকি যাচাই সক্রিয়। কোনো প্লেইনটেক্সট পাসওয়ার্ড সংরক্ষণ না করেই মাস্টার পাসওয়ার্ড আনলকের পর দ্রুত আনলক কাজ করে।',
  settingsBiometricUnavailable:
    'এই ব্রাউজার বা ডিভাইসে প্ল্যাটফর্ম বায়োমেট্রিক (ফিঙ্গারপ্রিন্ট / ফেস লক) সাপোর্ট পাওয়া যায়নি।',
  biometricEnabledToast: 'লোকাল বায়োমেট্রিক আনলক চালু হয়েছে',
  biometricDisabledToast: 'বায়োমেট্রিক আনলক বন্ধ করা হয়েছে',
  aboutSectionTitle: 'সম্পর্কে',
  aboutVersionLabel: formatAppVersionLabel('bn'),
  appVersionLabel: 'অ্যাপ সংস্করণ',
  aboutDocsHubTitle: 'আইনি তথ্য, নিরাপত্তা ও সহায়তা',
  aboutDocsHubSubtitle:
    'গোপনীয়তা নীতি, ব্যবহারের শর্তাবলি, অফলাইন প্রশ্নোত্তর, নিরাপত্তা তথ্য ও চেঞ্জলগ MSI LOCK-এর ভেতরেই সংরক্ষিত আছে।',
  settingsRoadmapHubTitle: 'রোডম্যাপ ও সিকিউরিটি প্রিভিউ',
  settingsRoadmapHubSubtitle:
    'শুধু প্রিভিউ গাইড ও আর্কিটেকচার প্রস্তুতি — কোনো লাইভ ক্লাউড সিঙ্ক বা বিলিং চালু নেই।',
  settingsRoadmapCloudSyncTitle: 'Google ক্লাউড সিঙ্ক প্রস্তুতি ও প্রিভিউ',
  settingsRoadmapCloudSyncSub:
    'Firestore, Drive appDataFolder ও লোকাল তুলনা + ডামি AES-256-GCM সিমুলেটর',
  settingsRoadmapPhotoKeyTitle: 'ফটো কী সেটআপ গাইড',
  settingsRoadmapPhotoKeySub:
    'ধাপে ধাপে বাইট-ম্যাচ নিয়ম, কম্প্রেশন সতর্কতা ও লকআউট প্রতিরোধ',
  settingsRoadmapAutofillTitle: 'অটোফিল সেভ-প্রম্পট সম্ভাব্যতা ও প্রিভিউ',
  settingsRoadmapAutofillSub:
    'Android, iOS ও ওয়েব PWA সক্ষমতা অডিট + সিমুলেটেড সেভ-প্রম্পট প্রিভিউ',
  settingsRoadmapPreviewTag: 'প্রিভিউ',
  aboutTagline: 'MSI LOCK — আপনার তথ্য, আপনার হেফাজতে সুরক্ষিত।',
  aboutByLine: 'by MSI Vertex',
  aboutNameMeaningTitle: 'MSI LOCK নামের অর্থ',
  aboutMsiMeaning: 'MSI অর্থ Mohammed Shariful Islam, যিনি MSI Vertex-এর প্রতিষ্ঠাতা।',
  aboutLockMeaning:
    'LOCK বোঝায় আপনার ডিভাইসেই ব্যক্তিগত লোকাল এনক্রিপশন ও সুরক্ষিত হেফাজত, যেখানে আপনার ভল্টের সম্পূর্ণ নিয়ন্ত্রণ কেবল আপনার হাতেই থাকে।',
  aboutDescription:
    'MSI LOCK হলো আপনার পাসওয়ার্ড, ব্যাংক তথ্য, ডায়েরি, কোড, নোট এবং ২এফএ রেকর্ডের জন্য একটি অফলাইন লোকাল ভল্ট। আপনার তথ্য আপনার ডিভাইসেই এনক্রিপ্ট হয়ে সংরক্ষিত থাকে—এগুলো কখনো MSI Vertex-এ পাঠানো হয় না বা MSI Vertex-এর কোনো সার্ভারে সংরক্ষণ করা হয় না। আপনার ভল্ট, মাস্টার পাসওয়ার্ড, রিকভারি কী এবং এনক্রিপ্টেড ব্যাকআপের সম্পূর্ণ নিয়ন্ত্রণ কেবল আপনার হাতেই।',
  aboutOrganizationLine: 'MSI Vertex — প্রতিষ্ঠাতা/স্বত্বাধিকারী: MD Shariful Islam',
  aboutDeveloperLine: 'ডেভেলপার: মোঃ শরিফুল ইসলাম',
  aboutProfessionLine: 'প্রফেশন: টেকনোলজিস্ট',
  aboutLocationLine: 'পাইকগাছা, খুলনা',
  aboutPrivacyFooter:
    'সমস্ত এনক্রিপশন, ডিক্রিপশন, ব্যাকআপ এবং লোকাল সিঙ্ক কেবল আপনার ডিভাইসেই সম্পন্ন হয়। আপনার ব্যক্তিগত তথ্য কখনো আপনার নিয়ন্ত্রণের বাইরে যায় না।',
  dangerZoneTitle: 'লোকাল ভল্ট রিসেট',
  resetVaultButton: 'ভল্ট মুছে নতুন করে শুরু করুন',
  resetVaultConfirmTitle: 'সম্পূর্ণ লোকাল ভল্ট মুছে ফেলবেন?',
  resetVaultConfirmBody:
    'এটি এই ডিভাইসের সব এনক্রিপ্টেড এন্ট্রি ও মেটাডেটা স্থায়ীভাবে মুছে ফেলবে। কোনো সার্ভার কপি বা ফেরত পাওয়ার উপায় নেই।',
  resetVaultTypePrompt: 'লোকাল ভল্ট স্থায়ীভাবে মুছতে RESET বা রিসেট লিখুন:',
  resetVaultKeyword: 'রিসেট',
  resetVaultConfirmAction: 'সবকিছু মুছে ফেলুন',
  offlineToast: 'অফলাইন মোডে চলছে · সব এন্ট্রি লোকালি সচল আছে',

  // Phase 1 Batch 3: Tags & Improved Search
  tagsFieldLabel: 'ট্যাগ (ঐচ্ছিক)',
  tagsFieldPlaceholder: 'ট্যাগ লিখে Enter চাপুন (যেমন: কাজ, ব্যাংক, work)',
  tagsFieldHint: (maxTags: number) =>
    `সর্বোচ্চ ${toBanglaDigits(maxTags)}টি ট্যাগ · যোগ করতে Enter বা কমা (,) চাপুন`,
  tagsAddCta: 'যোগ',
  tagsRemoveAria: (tag: string) => `${tag} ট্যাগ মুছুন`,
  tagsMaxReachedHint: (maxTags: number) => `সর্বোচ্চ ${toBanglaDigits(maxTags)}টি ট্যাগ যোগ করা হয়েছে`,
  tagsSuggestionsLabel: 'ভল্টের বিদ্যমান ট্যাগ',
  tagsFilterRegionLabel: 'ট্যাগ দিয়ে ফিল্টার করুন',
  tagsAllChip: 'সব ট্যাগ',
  tagsClickToFilterAria: (tag: string) => `#${tag} ট্যাগ দিয়ে ফিল্টার করুন`,
  tagsActiveFilterBadge: (tag: string) => `ট্যাগ: #${tag}`,
  searchResultsCount: (shown: number, total: number) =>
    `মোট ${toBanglaDigits(total)}টির মধ্যে ${toBanglaDigits(shown)}টি এন্ট্রি দেখানো হচ্ছে`,
  totpResultsCount: (shown: number, total: number) =>
    `মোট ${toBanglaDigits(total)}টির মধ্যে ${toBanglaDigits(shown)}টি ২এফএ অ্যাকাউন্ট দেখানো হচ্ছে`,
  clearAllFiltersCta: 'সব ফিল্টার মুছুন',
  searchEmptyFilteredTitle: 'মিলে যাওয়া কোনো এন্ট্রি পাওয়া যায়নি',
  searchEmptyFilteredHint:
    'কম শব্দ দিয়ে চেষ্টা করুন অথবা সক্রিয় অনুসন্ধান, ক্যাটাগরি ও ট্যাগ ফিল্টার মুছে দিন। পাসওয়ার্ড ও সিক্রেট কখনো সার্চ করা হয় না।',
  searchLocalNonSecretNote: 'লোকাল সার্চ · পাসওয়ার্ড ও সিক্রেট সার্চ হয় না',

  // Phase 1 Batch 4: Custom Categories (Curated Icon & Color)
  customCategoriesSectionTitle: 'কাস্টম ক্যাটাগরি',
  customCategoriesSectionSubtitle:
    'লোকাল আইকন ও সহজপাঠ্য রঙ দিয়ে নিজের এনক্রিপ্টেড ক্যাটাগরি তৈরি করুন।',
  customCategoryNewCta: 'নতুন ক্যাটাগরি',
  customCategoryEmptyHint:
    'এখনো কোনো কাস্টম ক্যাটাগরি নেই। ভ্রমণ, স্বাস্থ্য, লাইসেন্স বা কাজের জন্য তৈরি করুন।',
  customCategoryCreateTitle: 'নতুন কাস্টম ক্যাটাগরি তৈরি করুন',
  customCategoryEditTitle: 'কাস্টম ক্যাটাগরি সম্পাদনা করুন',
  customCategoryNameLabel: 'ক্যাটাগরির নাম',
  customCategoryNamePlaceholder: 'যেমন: ভ্রমণ, স্বাস্থ্য, লাইসেন্স',
  customCategoryDescLabel: 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)',
  customCategoryDescPlaceholder: 'এখানে কী ধরনের তথ্য রাখবেন তার সংক্ষিপ্ত নোট',
  customCategoryIconLabel: 'আইকন বেছে নিন',
  customCategoryColorLabel: 'রঙ বেছে নিন',
  customCategoryPreviewLabel: 'লাইভ প্রিভিউ',
  customCategoryPreviewFallbackName: 'কাস্টম ক্যাটাগরি',
  customCategorySaveCta: 'ক্যাটাগরি সংরক্ষণ করুন',
  customCategoryNameRequiredError: 'ক্যাটাগরির একটি নাম লিখুন।',
  customCategoryNameDuplicateError: 'এই নামে ইতিমধ্যে একটি কাস্টম ক্যাটাগরি আছে।',
  customCategoryMaxReachedHint: (max: number) => `সর্বোচ্চ ${toBanglaDigits(max)}টি কাস্টম ক্যাটাগরি তৈরি করা যাবে।`,
  customCategoryDeleteTitle: 'এই কাস্টম ক্যাটাগরি মুছে ফেলবেন?',
  customCategoryDeleteBody: (affectedEntries: number) =>
    affectedEntries > 0
      ? `এই ক্যাটাগরির ${toBanglaDigits(affectedEntries)}টি এন্ট্রি নিরাপদে সাধারণ নোটে সরানো হবে (কোনো এন্ট্রি মুছবে না)।`
      : 'এই কাস্টম ক্যাটাগরি আপনার লোকাল ভল্ট থেকে মুছে যাবে।',
  customCategoryCreatedToast: 'কাস্টম ক্যাটাগরি তৈরি হয়েছে',
  customCategoryUpdatedToast: 'কাস্টম ক্যাটাগরি আপডেট হয়েছে',
  customCategoryDeletedToast: 'কাস্টম ক্যাটাগরি মুছে ফেলা হয়েছে',
  customCategoryDefaultDescription: 'কাস্টম এনক্রিপ্টেড ক্যাটাগরি',
  customCategoryIconLabels: {
    folder: 'ফোল্ডার',
    briefcase: 'কাজ ও অফিস',
    home: 'বাড়ি ও পরিবার',
    wallet: 'ওয়ালেট ও বিল',
    key: 'চাবি ও লাইসেন্স',
    shield: 'নিরাপত্তা ও আইডি',
    globe: 'ওয়েব ও গ্লোবাল',
    heart: 'স্বাস্থ্য ও চিকিৎসা',
    'graduation-cap': 'শিক্ষা ও পড়াশোনা',
    plane: 'ভ্রমণ ও ফ্লাইট',
    'shopping-bag': 'কেনাকাটা ও রসিদ',
    wrench: 'টুলস ও টেক',
    music: 'মিউজিক ও মিডিয়া',
    gamepad: 'গেমিং',
    bookmark: 'বুকমার্ক ও সংরক্ষিত',
    sparkles: 'আইডিয়া ও অন্যান্য',
  },
  customCategoryColorLabels: {
    teal: 'টিল',
    indigo: 'ইন্ডিগো',
    rose: 'গোলাপি লাল',
    emerald: 'পান্না সবুজ',
    amber: 'অ্যাম্বার',
    sky: 'আকাশি নীল',
    violet: 'বেগুনি',
    slate: 'স্লেট',
  },

  bulkUndoBannerRegionLabel: 'সাম্প্রতিক বাল্ক ইমপোর্ট আনডু',
  bulkUndoCsvTitle: 'সাম্প্রতিক CSV ইমপোর্ট আনডু করা যাবে',
  bulkUndoBackupMergeTitle: 'সাম্প্রতিক ব্যাকআপ মার্জ আনডু করা যাবে',
  bulkUndoSummaryEntriesAdded: (count: number) => `${toBanglaDigits(count)}টি এন্ট্রি যোগ হয়েছে`,
  bulkUndoSummaryEntriesChanged: (count: number) =>
    `${toBanglaDigits(count)}টি এন্ট্রি আপডেট হয়েছে`,
  bulkUndoSummaryTotpAdded: (count: number) =>
    `${toBanglaDigits(count)}টি ২এফএ অ্যাকাউন্ট যোগ হয়েছে`,
  bulkUndoSummaryTotpChanged: (count: number) =>
    `${toBanglaDigits(count)}টি ২এফএ অ্যাকাউন্ট আপডেট হয়েছে`,
  bulkUndoSummaryCategoriesAdded: (count: number) =>
    `${toBanglaDigits(count)}টি ক্যাটাগরি যোগ হয়েছে`,
  bulkUndoSummaryCategoriesChanged: (count: number) =>
    `${toBanglaDigits(count)}টি ক্যাটাগরি আপডেট হয়েছে`,
  bulkUndoExpiryMinutes: (minutes: number) =>
    `শুধু মেমরিতে আনডু · ~${toBanglaDigits(minutes)} মিনিটে বা লক করলে মেয়াদ শেষ হবে`,
  bulkUndoExpiryUnderOneMinute: 'শুধু মেমরিতে আনডু · ১ মিনিটের কম সময়ে বা লক করলে মেয়াদ শেষ হবে',
  bulkUndoCta: 'আনডু',
  bulkUndoDismissAria: 'আনডু ব্যানার বন্ধ করুন',
  bulkUndoModalTitleCsv: 'সাম্প্রতিক CSV ইমপোর্ট আনডু করবেন?',
  bulkUndoModalTitleBackupMerge: 'সাম্প্রতিক ব্যাকআপ মার্জ আনডু করবেন?',
  bulkUndoModalSubtitle:
    'এটি শুধু সর্বশেষ বাল্ক অপারেশনে যোগ বা আপডেট হওয়া নির্দিষ্ট রেকর্ডগুলো একটি এনক্রিপ্টেড সেভে পূর্বের অবস্থায় ফিরিয়ে আনবে।',
  bulkUndoEffectHeading: 'কী পরিবর্তন হবে',
  bulkUndoEffectEntriesRemove: (count: number) =>
    `ইমপোর্ট করা ${toBanglaDigits(count)}টি এন্ট্রি সরানো হবে`,
  bulkUndoEffectEntriesRestore: (count: number) =>
    `আপডেট হওয়া ${toBanglaDigits(count)}টি এন্ট্রির আগের সংস্করণ ফেরানো হবে`,
  bulkUndoEffectTotpRemove: (count: number) =>
    `যোগ হওয়া ${toBanglaDigits(count)}টি ২এফএ অ্যাকাউন্ট সরানো হবে`,
  bulkUndoEffectTotpRestore: (count: number) =>
    `আপডেট হওয়া ${toBanglaDigits(count)}টি ২এফএ অ্যাকাউন্টের আগের সংস্করণ ফেরানো হবে`,
  bulkUndoEffectCategoriesRemove: (count: number) =>
    `যোগ হওয়া ${toBanglaDigits(count)}টি কাস্টম ক্যাটাগরি সরানো হবে`,
  bulkUndoEffectCategoriesRestore: (count: number) =>
    `আপডেট হওয়া ${toBanglaDigits(count)}টি কাস্টম ক্যাটাগরির আগের সংস্করণ ফেরানো হবে`,
  bulkUndoEffectCategoriesKeptInUse: (count: number) =>
    `অন্যান্য এন্ট্রিতে ব্যবহৃত ${toBanglaDigits(count)}টি নতুন কাস্টম ক্যাটাগরি রাখা হবে`,
  bulkUndoUnrelatedSafeNote:
    'অন্যান্য এন্ট্রি, আলাদা কোনো পরিবর্তন এবং ট্র্যাশের আইটেম অপরিবর্তিত থাকবে। বাতিল করলে কিছুই বদলাবে না।',
  bulkUndoLaterEditsTitle: 'প্রভাবিত রেকর্ডে পরবর্তী এডিট পাওয়া গেছে',
  bulkUndoLaterEditsBody:
    'এই বাল্ক অপারেশনের পর এক বা একাধিক প্রভাবিত রেকর্ড এডিট বা মুছে ফেলা হয়েছে। পরবর্তী পরিবর্তন ওভাররাইট করার আগে নিচের সংখ্যাগুলো যাচাই করুন।',
  bulkUndoConflictEditedEntries: (count: number) =>
    `ইমপোর্টের পর ${toBanglaDigits(count)}টি প্রভাবিত এন্ট্রি এডিট করা হয়েছে`,
  bulkUndoConflictDeletedEntries: (count: number) =>
    `ইমপোর্টের পর ${toBanglaDigits(count)}টি প্রভাবিত এন্ট্রি মুছে ফেলা বা ট্র্যাশে পাঠানো হয়েছে`,
  bulkUndoConflictEditedTotp: (count: number) =>
    `মার্জের পর ${toBanglaDigits(count)}টি প্রভাবিত ২এফএ অ্যাকাউন্ট এডিট করা হয়েছে`,
  bulkUndoConflictDeletedTotp: (count: number) =>
    `মার্জের পর ${toBanglaDigits(count)}টি প্রভাবিত ২এফএ অ্যাকাউন্ট মুছে ফেলা বা ট্র্যাশে পাঠানো হয়েছে`,
  bulkUndoConflictEditedCategories: (count: number) =>
    `মার্জের পর ${toBanglaDigits(count)}টি প্রভাবিত কাস্টম ক্যাটাগরি এডিট করা হয়েছে`,
  bulkUndoConflictDeletedCategories: (count: number) =>
    `মার্জের পর ${toBanglaDigits(count)}টি প্রভাবিত কাস্টম ক্যাটাগরি মুছে ফেলা হয়েছে`,
  bulkUndoConflictInUseCategories: (count: number) =>
    `যোগ হওয়া ${toBanglaDigits(count)}টি কাস্টম ক্যাটাগরি এখন অন্য এন্ট্রিতে ব্যবহৃত হচ্ছে (রেখে দেওয়া হবে)`,
  bulkUndoOverwriteAcknowledgeLabel:
    'আমি বুঝেছি যে উপরের প্রভাবিত রেকর্ডগুলোতে করা আমার পরবর্তী এডিটগুলো বাতিল হয়ে যাবে।',
  bulkUndoConfirmCta: 'আনডু নিশ্চিত করুন',
  bulkUndoConfirmOverwriteCta: 'পরবর্তী এডিটসহ আনডু করুন',
  bulkUndoUndoingCta: 'আনডু হচ্ছে…',
  bulkUndoExpiredNotice: 'আনডুর সময়সীমা শেষ হয়ে গেছে। কোনো পরিবর্তন করা হয়নি।',
  bulkUndoSuccessToast: (removedCount: number, restoredCount: number) =>
    `বাল্ক পরিবর্তন আনডু হয়েছে: ${toBanglaDigits(removedCount)}টি সরানো, ${toBanglaDigits(restoredCount)}টি পুনরুদ্ধার।`,
  bulkUndoFailedError: 'বাল্ক পরিবর্তন আনডু করা যায়নি। আপনার ভল্ট অপরিবর্তিত রয়েছে।',

  // Login Choice & Google-Mode Isolation
  loginChoiceSectionLabel: 'চালিয়ে যাওয়ার মাধ্যম বেছে নিন',
  continueWithGoogleCta: 'Google দিয়ে চালিয়ে যান',
  continueOfflineCta: 'অফলাইনে চালিয়ে যান',
  googleModeBadgeLabel: 'Google অ্যাকাউন্ট মোড',
  googleGateTitle: 'এই প্রিভিউতে Google সাইন-ইন উপলব্ধ নয়',
  googleGatePreviewNotice:
    'এই AI Studio প্রিভিউ পরিবেশে Google বা Firebase অথেনটিকেশন কনফিগার করা নেই। প্রকৃত Google সাইন-ইনের জন্য প্রিভিউর বাইরে OAuth/Firebase কনফিগারেশন প্রয়োজন।',
  googleGateNoPasswordNote:
    'MSI LOCK কখনোই আপনার Google পাসওয়ার্ড চাইবে না বা সংরক্ষণ করবে না।',
  googleGateOfflineSafeNote:
    'আপনার বিদ্যমান অফলাইন লোকাল ভল্ট সম্পূর্ণ আলাদা ও অক্ষত থাকবে।',
  googleGateBackOfflineCta: 'অফলাইনে চালিয়ে যান',
  googleSignOutCta: 'সাইন আউট',
  googleSwitchOfflineCta: 'অফলাইন মোডে ফিরুন',
  googleAccountSectionTitle: 'Google সেশন',
  googleAccountIsolationNote:
    'Google মোড আপনার অফলাইন লোকাল ভল্ট থেকে সম্পূর্ণ আলাদা। সাইন আউট বা মোড পরিবর্তন করলে অফলাইন ভল্ট কখনো মুছবে বা বদলাবে না।',
  googleSignOutToast: 'Google মোড থেকে সাইন আউট হয়েছে। আপনার অফলাইন ভল্ট অক্ষত আছে।',

  // Add Old Document (Offline & Google modes)
  aiImportSectionTitle: 'পুরোনো ডকুমেন্ট যোগ করুন',
  aiImportSectionSubtitle:
    'পেস্ট করা টেক্সট, টেক্সট/CSV/JSON ফাইল বা ছবি থেকে এন্ট্রি তৈরি করুন—সংরক্ষণের আগে প্রতিটি তথ্য যাচাই ও সম্পাদনা করুন।',
  aiImportBadgeLocalFallback: 'লোকাল পার্সার · প্রিভিউ',
  aiImportPrivacyWarningTitle: 'সংবেদনশীল তথ্যের সতর্কতা',
  aiImportPrivacyWarningBody:
    'পেস্ট করা টেক্সট, আপলোড করা ফাইল বা ছবিতে পাসওয়ার্ড, পিন বা ব্যক্তিগত তথ্য থাকতে পারে। সংরক্ষণ করার আগে সতর্কতার সাথে যাচাই করুন।',
  aiImportPreviewEngineNotice:
    'এই প্রিভিউতে ক্লাউড Gemini AI কনফিগার করা নেই। পেস্ট ও টেক্সট/CSV/JSON ফাইল কোনো সার্ভারে না পাঠিয়ে সরাসরি আপনার ডিভাইসে পার্স করা হয়।',
  aiImportTabListAria: 'পুরোনো ডকুমেন্ট যোগের ইনপুট মাধ্যম',
  aiImportTabPaste: 'টেক্সট পেস্ট',
  aiImportTabFile: 'ফাইল আপলোড',
  aiImportTabPhoto: 'ছবি / ক্যামেরা',
  aiImportPasteLabel: 'অ্যাকাউন্ট, নোট, CSV বা JSON পেস্ট করুন',
  aiImportPastePlaceholder:
    'উদাহরণ:\nপ্ল্যাটফর্ম: GitHub\nইউজারনেম: demo-user\nওয়েবসাইট: https://github.com\nনোট: কাজের অ্যাকাউন্ট',
  aiImportAnalyzeCta: 'বিশ্লেষণ ও যাচাই করুন',
  aiImportAnalyzingCta: 'বিশ্লেষণ হচ্ছে…',
  aiImportFileLabel: '.txt, .csv বা .json ফাইল বাছাই করুন (সর্বোচ্চ ২ MB)',
  aiImportFileHint: 'শুধুমাত্র .txt, .csv এবং .json ফাইল (সর্বোচ্চ ২ MB) সমর্থিত।',
  aiImportChooseFileCta: 'ফাইল বাছাই করুন',
  aiImportPhotoLabel: 'ছবি আপলোড করুন বা ক্যামেরায় তুলুন (সর্বোচ্চ ৫ MB)',
  aiImportPhotoHint: 'সর্বোচ্চ ৫ MB পর্যন্ত JPG, PNG, WebP, GIF বা HEIC ছবি সমর্থিত।',
  aiImportChoosePhotoCta: 'ছবি বাছাই করুন',
  aiImportTakePhotoCta: 'ছবি তুলুন',
  aiImportPhotoPreviewNoticeTitle: 'ছবি থেকে তথ্য তুলতে কনফিগার করা Gemini AI প্রয়োজন',
  aiImportPhotoPreviewNoticeBody:
    'এই প্রিভিউতে Gemini AI সার্ভিস কনফিগার না থাকায় ছবি/OCR বিশ্লেষণ করা যাচ্ছে না। MSI LOCK কখনো ভুয়া ডেটা তৈরি করে না—এর বদলে টেক্সট পেস্ট বা ফাইল আপলোড ব্যবহার করুন।',
  aiImportErrorEmpty: 'বিশ্লেষণের আগে কিছু টেক্সট লিখুন বা একটি ফাইল বাছাই করুন।',
  aiImportErrorTooLarge: 'ইনপুট অনেক বড়। ফাইল ২ MB এবং টেক্সট ২,০০,০০০ অক্ষরের মধ্যে রাখুন।',
  aiImportErrorUnsupportedFile: 'অসমর্থিত ফাইল ফরম্যাট। অনুগ্রহ করে .txt, .csv বা .json ফাইল বাছাই করুন।',
  aiImportErrorInvalidJson: 'JSON ফাইলটি পড়া যায়নি। ফরম্যাট যাচাই করে আবার চেষ্টা করুন।',
  aiImportErrorNoEntries: 'এই ইনপুট থেকে কোনো এন্ট্রি শনাক্ত করা যায়নি।',
  aiImportErrorImageTooLarge: 'ছবিটি অনেক বড়। ৫ MB-এর কম আকারের ছবি বাছাই করুন।',
  aiImportErrorUnsupportedImage: 'অসমর্থিত ছবির ফরম্যাট। JPG, PNG, WebP, GIF বা HEIC ছবি বাছাই করুন।',
  aiImportPreviewTitle: 'সংরক্ষণের আগে যাচাই ও সম্পাদনা করুন',
  aiImportPreviewSubtitle: (count: number) =>
    `${toBanglaDigits(count)}টি সম্ভাব্য এন্ট্রি পাওয়া গেছে। নিচে ক্যাটাগরি বা তথ্য সম্পাদনা করুন অথবা বাদ দিন।`,
  aiImportPreviewSummary: (ready: number, duplicates: number, uncertain: number) =>
    `${toBanglaDigits(ready)}টি প্রস্তুত · ${toBanglaDigits(duplicates)}টি ডুপ্লিকেট · ${toBanglaDigits(uncertain)}টি অনিশ্চিত`,
  aiImportTruncatedNotice: (maxCount: number) =>
    `নিরাপদ পর্যালোচনার জন্য প্রথম ${toBanglaDigits(maxCount)}টি এন্ট্রি দেখানো হচ্ছে।`,
  aiImportDuplicateBadge: 'সম্ভাব্য ডুপ্লিকেট',
  aiImportUncertainBadge: 'যাচাই প্রয়োজন',
  aiImportCategoryLabel: 'ক্যাটাগরি',
  aiImportTitleFieldLabel: 'শিরোনাম',
  aiImportIdentityFieldLabel: 'ইমেইল / ইউজারনেম / অ্যাকাউন্ট',
  aiImportSecretFieldLabel: 'পাসওয়ার্ড / পিন / সিক্রেট',
  aiImportWebsiteFieldLabel: 'ওয়েবসাইট লিংক',
  aiImportNotesFieldLabel: 'নোট',
  aiImportRemoveItemCta: 'বাদ দিন',
  aiImportRemoveItemAria: (title: string) => `ইমপোর্ট প্রিভিউ থেকে ${toBanglaDigits(title)} বাদ দিন`,
  aiImportNothingSavedYetNote:
    'নিশ্চিত ও সংরক্ষণ বাটনে ট্যাপ না করা পর্যন্ত ভল্টে কিছুই সংরক্ষণ হবে না। বাতিল করলে প্রিভিউ মুছে যাবে।',
  aiImportCancelCta: 'বাতিল',
  aiImportConfirmSaveCta: (count: number) =>
    `নিশ্চিত ও সংরক্ষণ (${toBanglaDigits(count)})`,
  aiImportSavingCta: 'সংরক্ষণ হচ্ছে…',
  aiImportSuccessTitle: 'পুরোনো ডকুমেন্ট যোগ সম্পন্ন',
  aiImportSuccessSummary: (count: number) =>
    `${toBanglaDigits(count)}টি এন্ট্রি আপনার এনক্রিপ্টেড লোকাল ভল্টে সংরক্ষিত হয়েছে।`,
  aiImportImportedToast: (count: number) =>
    `পুরোনো ডকুমেন্ট থেকে ${toBanglaDigits(count)}টি এন্ট্রি যোগ হয়েছে`,
  aiImportFailedError: 'সংগৃহীত এন্ট্রি সংরক্ষণ করা যায়নি। আপনার ভল্ট অপরিবর্তিত আছে।',
  googleSigningInCta: 'Google দিয়ে সাইন ইন হচ্ছে…',
  googleSignedInToast: (accountLabel: string) => `Google দিয়ে সাইন ইন সম্পন্ন (${toBanglaDigits(accountLabel)})`,
  googleErrorPopupClosed: 'Google সাইন ইন পপআপ সম্পন্ন হওয়ার আগেই বন্ধ হয়ে গেছে। আবার চেষ্টা করুন অথবা অফলাইনে চালিয়ে যান।',
  googleErrorPopupBlocked: 'ব্রাউজার সাইন ইন পপআপ ব্লক করেছে। পপআপ অনুমতি দিন অথবা আবার চেষ্টা করুন।',
  googleErrorUnauthorizedDomain: 'এই ডোমেইনটি এখনো Firebase Auth-এ অনুমোদিত নয়। অফলাইনে চালিয়ে যান।',
  googleErrorNetwork: 'Google সাইন ইনের সময় নেটওয়ার্ক সমস্যা হয়েছে। ইন্টারনেট যাচাই করুন অথবা অফলাইনে চালিয়ে যান।',
  googleErrorProviderNotEnabled: 'এই Firebase প্রজেক্টে Google সাইন ইন প্রোভাইডার চালু নেই।',
  googleErrorUnknown: 'এই মুহূর্তে Google সাইন ইন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন অথবা অফলাইনে চালিয়ে যান।',
  googleErrorTimeout:
    'নির্দিষ্ট সময়ের মধ্যে Google সাইন ইন নিশ্চিত হয়নি। আবার চেষ্টা করতে Google দিয়ে চালিয়ে যান ট্যাপ করুন অথবা অফলাইনে চালিয়ে যান।',
  googleDeviceLocalBadge: 'ডিভাইস-লোকাল এনক্রিপ্টেড',
  googleLocalLabel: 'গুগল অ্যাকাউন্ট · ডিভাইস-লোকাল এনক্রিপ্টেড',
  googleDeviceLocalStorageNote:
    'Google মোডে সংরক্ষিত এন্ট্রিগুলো আপনার ডিভাইসে আলাদা ডেটাবেসে নন-এক্সট্র্যাক্টেবল WebCrypto AES-256-GCM কী দিয়ে এনক্রিপ্ট থাকে। প্লেইনটেক্সট পাসওয়ার্ড কখনো Firestore বা ক্লাউডে সংরক্ষিত বা সিঙ্ক হয় না।',
  settingsCatSecurityDescGoogle: 'চেকলিস্ট, পাসওয়ার্ড হেলথ এবং ক্লিপবোর্ড অটো-ক্লিয়ার',
  onboardingBadgeGoogle: 'শুরু করার গাইড · গুগল মোড',
  onboardingGoogleSteps: {
    deviceLocal: {
      title: '১. ডিভাইস-লোকাল এনক্রিপ্টেড গুগল সেশন',
      body: 'গুগল অ্যাকাউন্টে সাইন ইন অবস্থায় সংরক্ষিত এন্ট্রিগুলো আলাদা ডেটাবেসে নন-এক্সট্র্যাক্টেবল AES-256-GCM কী দিয়ে এই ডিভাইসে এনক্রিপ্ট থাকে। প্লেইনটেক্সট পাসওয়ার্ড কখনো Firestore বা ক্লাউডে আপলোড বা সিঙ্ক হয় না।',
    },
    browserData: {
      title: '২. ব্রাউজার সাইট ডেটা মুছলে ডিভাইস-লোকাল তথ্য মুছে যাবে',
      body: 'আপনার গুগল-মোড ভল্ট এই ব্রাউজারের IndexedDB-তে এনক্রিপ্টেড থাকে, তাই সাইট ডেটা পরিষ্কার করলে বা ব্রাউজার আনইনস্টল করলে তা মুছে যাবে। পারসিস্টেন্ট স্টোরেজ চালু রাখলে স্থানীয় ডেটা সুরক্ষিত থাকে।',
    },
  },
  checklistHomeSubtitleGoogle:
    'আপনার গুগল-মোড ভল্ট সুরক্ষিত রাখতে এই ডিভাইস-লোকাল সুরক্ষা ধাপগুলো সম্পন্ন করুন।',
  checklistSettingsSubtitleGoogle:
    'আপনার ডিভাইস-লোকাল গুগল সেশনের সেটিংস থেকে সরাসরি নির্ণীত—কোনো গোপন তথ্য সংরক্ষণ করা হয় না।',
  checklistAllCoreDoneGoogle: 'সব মূল ডিভাইস-লোকাল সুরক্ষা সক্রিয় আছে।',
  checklistGooglePersistentUnsupportedDesc:
    'এই ব্রাউজার পারসিস্টেন্ট স্টোরেজ অনুরোধ সমর্থন করে না; ব্রাউজার সাইট ডেটা মুছা এড়িয়ে চলুন।',
  checklistGoogleFirstEntryDoneDesc:
    'এই ডিভাইস-লোকাল সেশনে আপনার ভল্ট এন্ট্রি ও ২এফএ কোড উভয়ই সংরক্ষিত আছে।',
  checklistGoogleFirstEntryNeedBothDesc:
    'এই ডিভাইস-লোকাল সেশনে একটি লগইন বা নোট এবং একটি ২এফএ কোড যোগ করুন।',
  checklistGoogleFirstEntryNeed2faDesc:
    'এন্ট্রি সংরক্ষিত হয়েছে — প্রয়োজন অনুযায়ী একটি ২এফএ কোড যোগ করুন।',
  storageCaveatBodyGoogle:
    'ডিভাইস-লোকাল IndexedDB ডেটা কেবল এই ব্রাউজার ও ডোমেইনে সীমাবদ্ধ। সাইট ডেটা পরিষ্কার করলে, ব্রাউজার আনইনস্টল করলে বা Safari-তে ৭ দিন অব্যবহৃত থাকলে (হোম স্ক্রিনে ইনস্টল না থাকলে) স্থানীয় ডেটা মুছে যেতে পারে। MSI LOCK PWA হিসেবে ইনস্টল করা ও পারসিস্টেন্ট স্টোরেজ চালু রাখা ডেটা সুরক্ষায় সহায়তা করে।',
  storagePersistDeniedNoticeGoogle:
    'ব্রাউজার আপাতত সাধারণ স্টোরেজ রেখেছে। MSI LOCK PWA হিসেবে ইনস্টল করলে আপনার ডিভাইস-লোকাল এনক্রিপ্টেড ভল্ট সুরক্ষিত থাকে।',
  storagePersistUnsupportedNoticeGoogle:
    'এই ব্রাউজার পারসিস্টেন্ট স্টোরেজ অনুরোধ সমর্থন করে না। MSI LOCK-এর ব্রাউজার সাইট ডেটা মুছা এড়িয়ে চলুন।',
  aiImportBadgeReady: 'লোকাল পার্সার · Gemini ছবি',
  aiImportEngineNoticeReady:
    'পেস্ট করা টেক্সট ও .txt/.csv/.json ফাইল সরাসরি আপনার ডিভাইসে পার্স হয়। ছবির তথ্য কেবল আপনি “ছবি থেকে তথ্য তুলুন” ট্যাপ করলেই সার্ভার-সাইড Gemini ভিশনে বিশ্লেষিত হয় (ছবি সংরক্ষণ করা হয় না)।',
  aiImportPhotoReadyNote:
    'ছবি বাছাই করলেই তা আপলোড হয় না। বিশ্লেষণের জন্য “ছবি থেকে তথ্য তুলুন” ট্যাপ করুন এবং সংরক্ষণের আগে প্রতিটি এন্ট্রি যাচাই করুন।',
  aiImportAnalyzePhotoCta: 'ছবি থেকে তথ্য তুলুন',
  aiImportPhotoErrorNotConfigured:
    'এই পরিবেশে সার্ভার-সাইড Gemini ছবি বিশ্লেষণ কনফিগার করা নেই। এর বদলে টেক্সট পেস্ট বা ফাইল আপলোড ব্যবহার করুন।',
  aiImportPhotoErrorQuotaExceeded:
    'এই মুহূর্তে Gemini ফ্রি-টিয়ার কোটা পূর্ণ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন অথবা টেক্সট পেস্ট / ফাইল আপলোড ব্যবহার করুন।',
  aiImportPhotoErrorBillingOrKey:
    'Gemini API কী বা ফ্রি-টিয়ার অ্যাক্সেস এখন পাওয়া যাচ্ছে না। কোনো বিলিং চালু করা হয়নি; টেক্সট পেস্ট বা ফাইল আপলোড ব্যবহার করুন।',
  aiImportPhotoErrorRateLimited:
    'অল্প সময়ে অনেকবার ছবি বিশ্লেষণের অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে এক মিনিট অপেক্ষা করে আবার চেষ্টা করুন।',
  aiImportPhotoErrorFailed:
    'এই মুহূর্তে ছবিটি বিশ্লেষণ করা যায়নি। আরও স্পষ্ট ছবি দিন অথবা টেক্সট পেস্ট / ফাইল আপলোড ব্যবহার করুন।',
  aiImportStartAnotherCta: 'আরও ডকুমেন্ট যোগ করুন',
  settingsCatAiImportTitle: 'পুরোনো ডকুমেন্ট যোগ করুন',
  settingsCatAiImportDesc: 'টেক্সট পেস্ট, .txt/.csv/.json ফাইল বা ছবি থেকে এন্ট্রি যাচাই করে সংরক্ষণ করুন',
  settingsCatAiImportSummary: 'পেস্ট · ফাইল · ছবি',
  bulkUndoAiTitle: 'পুরোনো ডকুমেন্ট যোগ সম্পন্ন — আনডু উপলব্ধ',
  bulkUndoModalTitleAi: 'সাম্প্রতিক যোগ করা পুরোনো ডকুমেন্ট আনডু করবেন?',
  googleProfileMenuTriggerAria: (accountLabel: string) =>
    `Google অ্যাকাউন্ট মেনু (${toBanglaDigits(accountLabel)})`,
  googleProfileMenuLabel: 'Google অ্যাকাউন্ট',
  googleLogOutCta: 'লগ আউট',
  aiImportConflictBadge: 'একাধিক মান পাওয়া গেছে',
  aiImportConflictPickPrompt: 'একই ফিল্ডে ভিন্ন মান পাওয়া গেছে — কোনটি রাখবেন বেছে নিন বা সরাসরি সম্পাদনা করুন:',
  aiImportConflictOptionAria: (index: number) => `শনাক্ত করা বিকল্প ${toBanglaDigits(index)} নির্বাচন করুন`,
  aiImportFieldNeedsReviewBadge: 'যাচাই করুন',
  aiImportNotesEmptyPlaceholder: 'অতিরিক্ত নোট নেই (সব শনাক্ত তথ্য সঠিক ফিল্ডে বসানো হয়েছে)',
  aiImportEnhanceWithAiCta: 'অস্পষ্ট এন্ট্রি Gemini দিয়ে সাজান',
  aiImportEnhancingWithAiCta: 'Gemini দিয়ে সাজানো হচ্ছে…',
  aiImportEnhanceWithAiHint:
    'কিছু অগোছালো লাইন এখনো যাচাই প্রয়োজন। চাইলে এই টেক্সট সার্ভার-সাইড Gemini দিয়ে সাজিয়ে নিতে পারেন (কখনো স্বয়ংক্রিয়ভাবে সংরক্ষণ বা স্টোর করা হয় না)।',
  aiImportSmartAppliedNote: 'স্মার্ট বিন্যাস সম্পন্ন — সংরক্ষণের আগে প্রতিটি ফিল্ড যাচাই করুন।',
  aiImportSmartErrorFailed:
    'এই মুহূর্তে Gemini দিয়ে টেক্সট সাজানো যায়নি। নিচে শনাক্ত ফিল্ডগুলো সরাসরি সম্পাদনা করতে পারেন।',
  aiImportFieldEmailLabel: 'ইমেইল',
  aiImportFieldUsernameLabel: 'ইউজারনেম / হ্যান্ডল',
  aiImportFieldPhoneLabel: 'ফোন',
  aiImportFieldAccountHolderLabel: 'অ্যাকাউন্ট হোল্ডার / নাম',
  aiImportFieldAccountNumberLabel: 'অ্যাকাউন্ট নম্বর',
  aiImportFieldRoutingNumberLabel: 'রাউটিং নম্বর',
  aiImportFieldBranchLabel: 'ব্রাঞ্চ / শাখা',
  aiImportFieldIbanLabel: 'আইবিএএন (IBAN)',
  aiImportFieldSwiftLabel: 'সুইফট / বিআইসি',
  aiImportFieldCardNumberLabel: 'কার্ড নম্বর',
  aiImportValidationFixHint: 'সংরক্ষণের আগে চিহ্নিত আবশ্যক ঘরগুলো পূরণ করুন।',
};

export function getTranslations(lang: AppLanguage): Translations {
  return lang === 'bn' ? bn : en;
}

export function formatTimestamp(timestamp: number, lang: AppLanguage): string {
  try {
    const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
