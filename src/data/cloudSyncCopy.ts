import type { AppLanguage } from '../types/vault';
import type { CloudSyncErrorCode } from '../security/cloudSyncService';

export interface CloudSyncCopy {
  sectionTitle: string;
  sectionSubtitle: string;
  providerBadge: string;
  freeTierBadge: string;
  // Offline local-only explanation
  offlineTitle: string;
  offlineBadge: string;
  offlineBody: string;
  offlineBullet1: string;
  offlineBullet2: string;
  offlineBullet3: string;
  offlineOpenPreviewBtn: string;
  // Opt-in OFF-by-default intro (Google mode)
  offBadge: string;
  onBadge: string;
  lockedBadge: string;
  conflictBadge: string;
  pendingOfflineBadge: string;
  syncingBadge: string;
  toggleLabel: string;
  toggleHintOff: string;
  toggleHintOn: string;
  toggleDisableNote: string;
  zeroKnowledgeTitle: string;
  zeroKnowledgeBody: string;
  zeroKnowledgeUnrecoverable: string;
  checkCloudBtn: string;
  startSetupBtn: string;
  restoreExistingBtn: string;
  remoteDetectedBanner: string;
  noRemoteFoundBanner: string;
  // Setup wizard
  setupTitle: string;
  setupSubtitle: string;
  passphraseLabel: string;
  passphrasePlaceholder: string;
  passphraseConfirmLabel: string;
  passphraseConfirmPlaceholder: string;
  passphraseHint: string;
  passphraseTooShort: string;
  passphraseMismatch: string;
  recoveryKeyTitle: string;
  recoveryKeyHint: string;
  copyRecoveryKeyBtn: string;
  copiedRecoveryKeyBtn: string;
  regenerateKeyBtn: string;
  verifyGroupsTitle: string;
  verifyGroupLabel: (groupNumber: number) => string;
  verifyGroupMismatch: string;
  consentCheckboxLabel: string;
  consentRequiredError: string;
  setupSubmitBtn: string;
  setupSubmittingBtn: string;
  cancelBtn: string;
  showSecretsLabel: string;
  hideSecretsLabel: string;
  // Active status dashboard
  statusCardTitle: string;
  lastSyncedLabel: string;
  neverSyncedValue: string;
  revisionLabel: string;
  payloadSizeLabel: string;
  freeTierCapNote: string;
  syncNowBtn: string;
  syncingNowBtn: string;
  lockSessionBtn: string;
  // Unlock / restore form
  unlockTitle: string;
  unlockSubtitle: string;
  restoreTitle: string;
  restoreSubtitle: string;
  methodPassphraseTab: string;
  methodRecoveryTab: string;
  unlockPassphraseLabel: string;
  unlockPassphrasePlaceholder: string;
  unlockRecoveryLabel: string;
  unlockRecoveryPlaceholder: string;
  unlockSubmitBtn: string;
  unlockingBtn: string;
  // Conflict prompt
  conflictTitle: string;
  conflictSubtitle: string;
  conflictLocalLabel: string;
  conflictRemoteLabel: string;
  conflictEntriesCount: (entries: number, totp: number) => string;
  conflictUpdatedAt: (formatted: string) => string;
  conflictKeepLocalBtn: string;
  conflictKeepRemoteBtn: string;
  conflictMergeBtn: string;
  conflictMergeExplain: string;
  conflictNeverSilentNote: string;
  // Key maintenance (re-wrap only)
  keyMgmtTitle: string;
  keyMgmtSubtitle: string;
  changePassphraseToggleBtn: string;
  changePassphraseHeading: string;
  changePassphraseNote: string;
  currentSecretMethodLabel: string;
  currentSecretLabel: string;
  newPassphraseLabel: string;
  confirmNewPassphraseLabel: string;
  changePassphraseSubmitBtn: string;
  rotateRecoveryToggleBtn: string;
  rotateRecoveryHeading: string;
  rotateRecoveryNote: string;
  newRecoveryKeyLabel: string;
  rotateRecoverySubmitBtn: string;
  // Delete cloud copy
  deleteSectionTitle: string;
  deleteSectionBody: string;
  deleteOpenBtn: string;
  deleteConfirmCheckbox: string;
  deleteConfirmInputLabel: string;
  deleteConfirmPlaceholder: string;
  deleteConfirmKeyword: string;
  deleteConfirmBtn: string;
  deletingBtn: string;
  // Simulator shortcut
  openPreviewPlaygroundBtn: string;
  // Error messages
  errors: Record<CloudSyncErrorCode, string>;
}

const EN_COPY: CloudSyncCopy = {
  sectionTitle: 'Encrypted Cloud Sync',
  sectionSubtitle:
    'Optional end-to-end encrypted sync stored as one opaque AES-256-GCM blob per Google account in Firebase Firestore.',
  providerBadge: 'Firebase Firestore · E2EE',
  freeTierBadge: 'Free Tier ($0 Spark)',
  offlineTitle: 'Cloud Sync Requires Google Sign-In',
  offlineBadge: 'Offline · Local-Only',
  offlineBody:
    'You are currently using MSI LOCK in Offline Mode. Your vault stays 100% on this device and never contacts Firebase or any cloud server.',
  offlineBullet1:
    'Offline Mode never creates cloud accounts, never uploads vault data, and keeps all backups manual and local.',
  offlineBullet2:
    'Encrypted Cloud Sync is strictly opt-in and only available when signed in with Google.',
  offlineBullet3:
    'Want to inspect how E2EE Cloud Sync works without signing in? Open the local dummy preview playground below.',
  offlineOpenPreviewBtn: 'Inspect Cloud Sync Architecture Preview',
  offBadge: 'OFF (Opt-In)',
  onBadge: 'Encrypted Sync Active',
  lockedBadge: 'Locked on This Device',
  conflictBadge: 'Conflict — Choose Action',
  pendingOfflineBadge: 'Offline · Queued Locally',
  syncingBadge: 'Syncing…',
  toggleLabel: 'Enable Encrypted Cloud Sync',
  toggleHintOff:
    'OFF by default. Your vault stays strictly device-local unless you explicitly turn this on and create a Sync Passphrase + 24-character Recovery Key.',
  toggleHintOn:
    'Changes save locally first, then upload one AES-256-GCM encrypted blob after a short cooldown.',
  toggleDisableNote:
    'Turning sync OFF stops cloud uploads immediately without deleting your local vault or your existing cloud copy.',
  zeroKnowledgeTitle: 'Zero-Knowledge Protection (Unrecoverable If Lost)',
  zeroKnowledgeBody:
    'Your vault is encrypted on this device with AES-256-GCM before upload. Only ciphertext and minimal non-secret sync metadata are stored in Firestore.',
  zeroKnowledgeUnrecoverable:
    'Neither MSI LOCK, Google, nor Firebase can read or recover your Sync Passphrase or 24-character Recovery Key. If you lose both, your encrypted cloud copy cannot be decrypted.',
  checkCloudBtn: 'Check Cloud Status',
  startSetupBtn: 'Set Up Encrypted Cloud Sync',
  restoreExistingBtn: 'Unlock / Restore Existing Cloud Copy',
  remoteDetectedBanner:
    'An encrypted cloud copy already exists for this Google account. Unlock it with your Sync Passphrase or 24-character Recovery Key to restore or merge without overwriting.',
  noRemoteFoundBanner:
    'No encrypted cloud copy exists yet for this Google account. You can create one below whenever you choose to opt in.',
  setupTitle: 'Create Zero-Knowledge Sync Keys',
  setupSubtitle:
    'Your Sync Passphrase and 24-character Recovery Key stay strictly on this device and are never uploaded or logged.',
  passphraseLabel: 'Dedicated Sync Passphrase',
  passphrasePlaceholder: 'At least 10 characters (different from your Google password)',
  passphraseConfirmLabel: 'Confirm Sync Passphrase',
  passphraseConfirmPlaceholder: 'Re-enter your Sync Passphrase',
  passphraseHint: 'Minimum 10 characters. Used with PBKDF2-SHA256 (310,000 iterations) to wrap your vault key.',
  passphraseTooShort: 'Sync Passphrase must be at least 10 characters long.',
  passphraseMismatch: 'Sync Passphrase confirmation does not match.',
  recoveryKeyTitle: '24-Character Cloud Sync Recovery Key',
  recoveryKeyHint:
    'Save this key offline in a safe place (paper or secure password sheet). You can unlock your cloud vault with it if you ever forget your Sync Passphrase.',
  copyRecoveryKeyBtn: 'Copy Recovery Key',
  copiedRecoveryKeyBtn: 'Copied Recovery Key',
  regenerateKeyBtn: 'Generate New Key',
  verifyGroupsTitle: 'Confirm You Saved Your Recovery Key',
  verifyGroupLabel: (n) => `Enter Group ${n} (4 characters)`,
  verifyGroupMismatch: 'Those recovery key groups do not match. Check the key you saved and try again.',
  consentCheckboxLabel:
    'I understand this sync is zero-knowledge: MSI LOCK cannot reset or recover my encrypted cloud vault if I lose both my Sync Passphrase and 24-character Recovery Key.',
  consentRequiredError: 'Please check the zero-knowledge confirmation box before enabling sync.',
  setupSubmitBtn: 'Encrypt & Enable Cloud Sync',
  setupSubmittingBtn: 'Encrypting & Uploading…',
  cancelBtn: 'Cancel',
  showSecretsLabel: 'Show',
  hideSecretsLabel: 'Hide',
  statusCardTitle: 'Cloud Sync Status',
  lastSyncedLabel: 'Last synced',
  neverSyncedValue: 'Not synced yet',
  revisionLabel: 'Cloud revision',
  payloadSizeLabel: 'Encrypted blob size',
  freeTierCapNote: 'Free-tier safety limit: max 781 KB encrypted blob · debounced uploads · zero background polling.',
  syncNowBtn: 'Sync Now',
  syncingNowBtn: 'Syncing…',
  lockSessionBtn: 'Lock Cloud Key for Session',
  unlockTitle: 'Unlock Cloud Sync for This Session',
  unlockSubtitle:
    'Your Sync Passphrase and Recovery Key are never persisted in browser storage. Enter either secret to unlock syncing on this device.',
  restoreTitle: 'Restore Encrypted Cloud Copy',
  restoreSubtitle:
    'Enter your Sync Passphrase or 24-character Recovery Key to decrypt your cloud blob locally. If this device already has entries, you will be asked before anything changes.',
  methodPassphraseTab: 'Sync Passphrase',
  methodRecoveryTab: '24-Char Recovery Key',
  unlockPassphraseLabel: 'Sync Passphrase',
  unlockPassphrasePlaceholder: 'Enter your Sync Passphrase',
  unlockRecoveryLabel: '24-Character Recovery Key',
  unlockRecoveryPlaceholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX',
  unlockSubmitBtn: 'Unlock & Check Cloud Copy',
  unlockingBtn: 'Decrypting Locally…',
  conflictTitle: 'Sync Conflict Detected — Choose How to Proceed',
  conflictSubtitle:
    'Your local device vault and encrypted cloud copy have different changes. MSI LOCK never overwrites silently.',
  conflictLocalLabel: 'This Device (Local)',
  conflictRemoteLabel: 'Encrypted Cloud Copy',
  conflictEntriesCount: (entries, totp) =>
    `${entries} ${entries === 1 ? 'entry' : 'entries'} · ${totp} 2FA`,
  conflictUpdatedAt: (formatted) => `Updated: ${formatted}`,
  conflictKeepLocalBtn: 'Keep Local (Update Cloud)',
  conflictKeepRemoteBtn: 'Keep Remote (Replace Local)',
  conflictMergeBtn: 'Merge Both Safely (Recommended)',
  conflictMergeExplain:
    'Merge keeps unique items from both sides and saves any conflicting edit as a clearly labeled "(Cloud Copy)" entry so nothing is lost.',
  conflictNeverSilentNote: 'No data has been overwritten yet.',
  keyMgmtTitle: 'Cloud Key Maintenance (Re-Wrap Only)',
  keyMgmtSubtitle:
    'Rotate your Sync Passphrase or 24-character Recovery Key without re-encrypting your vault entries.',
  changePassphraseToggleBtn: 'Change Sync Passphrase',
  changePassphraseHeading: 'Change Sync Passphrase',
  changePassphraseNote:
    'Only the passphrase key-wrap slot is replaced; your encrypted vault ciphertext and Recovery Key remain intact.',
  currentSecretMethodLabel: 'Verify using',
  currentSecretLabel: 'Current Sync Passphrase or Recovery Key',
  newPassphraseLabel: 'New Sync Passphrase',
  confirmNewPassphraseLabel: 'Confirm New Sync Passphrase',
  changePassphraseSubmitBtn: 'Update Sync Passphrase',
  rotateRecoveryToggleBtn: 'Rotate 24-Char Recovery Key',
  rotateRecoveryHeading: 'Rotate Cloud Recovery Key',
  rotateRecoveryNote:
    'Generates a fresh 24-character Recovery Key and immediately invalidates the previous Recovery Key on the cloud blob.',
  newRecoveryKeyLabel: 'New 24-Character Recovery Key',
  rotateRecoverySubmitBtn: 'Save Rotated Recovery Key',
  deleteSectionTitle: 'Delete Encrypted Cloud Copy',
  deleteSectionBody:
    'Permanently removes your encrypted blob from Firebase Firestore and turns Cloud Sync OFF. Your local vault on this device is NOT deleted.',
  deleteOpenBtn: 'Delete Cloud Copy…',
  deleteConfirmCheckbox:
    'I understand this permanently deletes the encrypted cloud copy in Firestore while keeping my local vault intact.',
  deleteConfirmInputLabel: 'Type DELETE to confirm',
  deleteConfirmPlaceholder: 'DELETE',
  deleteConfirmKeyword: 'DELETE',
  deleteConfirmBtn: 'Delete Cloud Copy Now',
  deletingBtn: 'Deleting…',
  openPreviewPlaygroundBtn: 'Open Local Architecture & Dummy Simulator',
  errors: {
    not_signed_in: 'Sign in with Google to use Encrypted Cloud Sync.',
    offline: 'You are currently offline. Local edits are safe on this device and will sync once you reconnect.',
    quota_exceeded:
      'Free-tier cloud sync quota was reached for today. Your local vault remains completely safe and editable; try syncing again after the daily free-tier reset.',
    permission_denied:
      'Cloud sync access was blocked by Firestore security rules. Ensure your Google email is verified and the updated Firestore rules are deployed for this project.',
    payload_too_large:
      'Your encrypted vault exceeds the free-tier single-blob safety limit (781 KB). Trim large notes or trash items before syncing.',
    wrong_secret:
      'Incorrect Sync Passphrase or Recovery Key. Nothing was changed or overwritten.',
    invalid_passphrase: 'Sync Passphrase must be at least 10 characters long.',
    invalid_recovery_key: 'Please enter a valid 24-character Recovery Key (6 groups of 4 characters).',
    corrupted_envelope:
      'The cloud sync blob failed integrity validation and was rejected safely to protect your local vault.',
    remote_not_found:
      'No encrypted cloud copy was found for this Google account.',
    remote_already_exists:
      'An encrypted cloud copy already exists for this account. Unlock it instead of overwriting it.',
    revision_conflict:
      'Another device updated your cloud copy first. Review the conflict options below.',
    throttled: 'Please wait a few seconds before triggering another manual sync.',
    unknown: 'Could not complete cloud sync right now. Your local vault was not affected.',
  },
};

const BN_COPY: CloudSyncCopy = {
  sectionTitle: 'এনক্রিপ্টেড ক্লাউড সিঙ্ক',
  sectionSubtitle:
    'ঐচ্ছিক এন্ড-টু-এন্ড এনক্রিপ্টেড সিঙ্ক — প্রতিটি গুগল অ্যাকাউন্টের জন্য Firebase Firestore-এ একটি মাত্র AES-256-GCM এনক্রিপ্টেড ব্লব হিসেবে সংরক্ষিত।',
  providerBadge: 'Firebase Firestore · E2EE',
  freeTierBadge: 'ফ্রি টিয়ার ($0 Spark)',
  offlineTitle: 'ক্লাউড সিঙ্কের জন্য গুগল সাইন-ইন প্রয়োজন',
  offlineBadge: 'অফলাইন · শুধুমাত্র ডিভাইসে',
  offlineBody:
    'আপনি বর্তমানে অফলাইন মোডে MSI LOCK ব্যবহার করছেন। আপনার ভল্ট ১০০% এই ডিভাইসেই থাকে এবং কখনো Firebase বা কোনো ক্লাউড সার্ভারে যোগাযোগ করে না।',
  offlineBullet1:
    'অফলাইন মোডে কোনো ক্লাউড অ্যাকাউন্ট তৈরি হয় না, কোনো ভল্ট ডেটা আপলোড হয় না এবং সব ব্যাকআপ সম্পূর্ণ ম্যানুয়াল ও লোকাল থাকে।',
  offlineBullet2:
    'এনক্রিপ্টেড ক্লাউড সিঙ্ক সম্পূর্ণ ঐচ্ছিক (opt-in) এবং শুধুমাত্র গুগল দিয়ে সাইন-ইন করলে চালু করা যায়।',
  offlineBullet3:
    'সাইন-ইন ছাড়াই E2EE ক্লাউড সিঙ্ক কীভাবে কাজ করে দেখতে চাইলে নিচের লোকাল ডামি প্রিভিউ দেখুন।',
  offlineOpenPreviewBtn: 'ক্লাউড সিঙ্ক আর্কিটেকচার প্রিভিউ দেখুন',
  offBadge: 'বন্ধ (ঐচ্ছিক)',
  onBadge: 'এনক্রিপ্টেড সিঙ্ক চালু',
  lockedBadge: 'এই ডিভাইসে লক করা',
  conflictBadge: 'সংঘাত — পছন্দ নির্বাচন করুন',
  pendingOfflineBadge: 'অফলাইন · লোকালে অপেক্ষমাণ',
  syncingBadge: 'সিঙ্ক হচ্ছে…',
  toggleLabel: 'এনক্রিপ্টেড ক্লাউড সিঙ্ক চালু করুন',
  toggleHintOff:
    'ডিফল্টভাবে বন্ধ থাকে। আপনি নিজে চালু করে একটি সিঙ্ক পাসফ্রেজ এবং ২৪-অক্ষরের রিকভারি কী তৈরি না করা পর্যন্ত আপনার ভল্ট শুধুমাত্র এই ডিভাইসেই থাকে।',
  toggleHintOn:
    'পরিবর্তন আগে এই ডিভাইসে সংরক্ষিত হয়, তারপর স্বল্প বিরতির পর একটি AES-256-GCM এনক্রিপ্টেড ব্লব হিসেবে আপলোড হয়।',
  toggleDisableNote:
    'সিঙ্ক বন্ধ করলে ক্লাউড আপলোড সাথে সাথে থেমে যাবে, তবে আপনার লোকাল ভল্ট বা ক্লাউড কপি মুছে যাবে না।',
  zeroKnowledgeTitle: 'জিরো-নলেজ সুরক্ষা (হারিয়ে গেলে পুনরুদ্ধার অসম্ভব)',
  zeroKnowledgeBody:
    'আপলোডের আগেই আপনার ভল্ট এই ডিভাইসে AES-256-GCM দিয়ে এনক্রিপ্ট হয়। Firestore-এ শুধু সাইফারটেক্সট এবং ন্যূনতম নন-সিক্রেট মেটাডেটা সংরক্ষিত থাকে।',
  zeroKnowledgeUnrecoverable:
    'MSI LOCK, গুগল বা Firebase কেউই আপনার সিঙ্ক পাসফ্রেজ বা ২৪-অক্ষরের রিকভারি কী পড়তে বা রিসেট করতে পারবে না। দুটোই হারিয়ে গেলে এনক্রিপ্টেড ক্লাউড কপি আর খোলা যাবে না।',
  checkCloudBtn: 'ক্লাউড অবস্থা যাচাই করুন',
  startSetupBtn: 'এনক্রিপ্টেড ক্লাউড সিঙ্ক সেট আপ করুন',
  restoreExistingBtn: 'বিদ্যমান ক্লাউড কপি আনলক / পুনরুদ্ধার করুন',
  remoteDetectedBanner:
    'এই গুগল অ্যাকাউন্টের জন্য ইতিমধ্যেই একটি এনক্রিপ্টেড ক্লাউড কপি রয়েছে। কোনো ডেটা না মুছে পুনরুদ্ধার বা মার্জ করতে আপনার সিঙ্ক পাসফ্রেজ বা ২৪-অক্ষরের রিকভারি কী দিন।',
  noRemoteFoundBanner:
    'এই গুগল অ্যাকাউন্টে এখনো কোনো এনক্রিপ্টেড ক্লাউড কপি নেই। আপনি চাইলে নিচ থেকে সেট আপ করে সিঙ্ক চালু করতে পারেন।',
  setupTitle: 'জিরো-নলেজ সিঙ্ক কী তৈরি করুন',
  setupSubtitle:
    'আপনার সিঙ্ক পাসফ্রেজ ও ২৪-অক্ষরের রিকভারি কী শুধু এই ডিভাইসেই থাকে — কখনো আপলোড বা লগ করা হয় না।',
  passphraseLabel: 'আলাদা সিঙ্ক পাসফ্রেজ',
  passphrasePlaceholder: 'কমপক্ষে ১০ অক্ষর (আপনার গুগল পাসওয়ার্ড থেকে আলাদা)',
  passphraseConfirmLabel: 'সিঙ্ক পাসফ্রেজ নিশ্চিত করুন',
  passphraseConfirmPlaceholder: 'সিঙ্ক পাসফ্রেজ আবার লিখুন',
  passphraseHint: 'ন্যূনতম ১০ অক্ষর। PBKDF2-SHA256 (৩,১০,০০০ ইটারেশন) ব্যবহার করে আপনার ভল্ট কী সুরক্ষিত করে।',
  passphraseTooShort: 'সিঙ্ক পাসফ্রেজ কমপক্ষে ১০ অক্ষরের হতে হবে।',
  passphraseMismatch: 'দুই ঘরের সিঙ্ক পাসফ্রেজ মেলেনি।',
  recoveryKeyTitle: '২৪-অক্ষরের ক্লাউড সিঙ্ক রিকভারি কী',
  recoveryKeyHint:
    'এই কীটি অফলাইনে নিরাপদ স্থানে (কাগজে বা সুরক্ষিত নোটে) সংরক্ষণ করুন। সিঙ্ক পাসফ্রেজ ভুলে গেলে এটি দিয়ে ক্লাউড ভল্ট আনলক করা যাবে।',
  copyRecoveryKeyBtn: 'রিকভারি কী কপি করুন',
  copiedRecoveryKeyBtn: 'রিকভারি কী কপি হয়েছে',
  regenerateKeyBtn: 'নতুন কী তৈরি করুন',
  verifyGroupsTitle: 'রিকভারি কী সংরক্ষণ করেছেন তা নিশ্চিত করুন',
  verifyGroupLabel: (n) => `গ্রুপ ${n} লিখুন (৪ অক্ষর)`,
  verifyGroupMismatch: 'রিকভারি কী-এর গ্রুপগুলো মেলেনি। সংরক্ষিত কী দেখে আবার চেষ্টা করুন।',
  consentCheckboxLabel:
    'আমি বুঝেছি এটি জিরো-নলেজ সিঙ্ক: সিঙ্ক পাসফ্রেজ এবং ২৪-অক্ষরের রিকভারি কী দুটোই হারিয়ে গেলে MSI LOCK আমার এনক্রিপ্টেড ক্লাউড ভল্ট পুনরুদ্ধার করতে পারবে না।',
  consentRequiredError: 'সিঙ্ক চালু করার আগে জিরো-নলেজ সম্মতি বক্সে টিক দিন।',
  setupSubmitBtn: 'এনক্রিপ্ট করে ক্লাউড সিঙ্ক চালু করুন',
  setupSubmittingBtn: 'এনক্রিপ্ট ও আপলোড হচ্ছে…',
  cancelBtn: 'বাতিল',
  showSecretsLabel: 'দেখান',
  hideSecretsLabel: 'লুকান',
  statusCardTitle: 'ক্লাউড সিঙ্কের অবস্থা',
  lastSyncedLabel: 'সর্বশেষ সিঙ্ক',
  neverSyncedValue: 'এখনো সিঙ্ক হয়নি',
  revisionLabel: 'ক্লাউড রিভিশন',
  payloadSizeLabel: 'এনক্রিপ্টেড ব্লবের আকার',
  freeTierCapNote: 'ফ্রি-টিয়ার সুরক্ষা সীমা: সর্বোচ্চ ৭৮১ KB এনক্রিপ্টেড ব্লব · বিরতিসহ আপলোড · ব্যাকগ্রাউন্ড পোলিং নেই।',
  syncNowBtn: 'এখনই সিঙ্ক করুন',
  syncingNowBtn: 'সিঙ্ক হচ্ছে…',
  lockSessionBtn: 'এই সেশনের সিঙ্ক কী লক করুন',
  unlockTitle: 'এই সেশনের জন্য ক্লাউড সিঙ্ক আনলক করুন',
  unlockSubtitle:
    'আপনার সিঙ্ক পাসফ্রেজ বা রিকভারি কী ব্রাউজার স্টোরেজে সংরক্ষিত হয় না। এই ডিভাইসে সিঙ্ক চালু করতে যেকোনো একটি দিন।',
  restoreTitle: 'এনক্রিপ্টেড ক্লাউড কপি পুনরুদ্ধার করুন',
  restoreSubtitle:
    'ক্লাউড ব্লবটি লোকালে ডিক্রিপ্ট করতে সিঙ্ক পাসফ্রেজ বা ২৪-অক্ষরের রিকভারি কী দিন। এই ডিভাইসে ইতিমধ্যেই ডেটা থাকলে কিছু পরিবর্তনের আগে আপনাকে জিজ্ঞাসা করা হবে।',
  methodPassphraseTab: 'সিঙ্ক পাসফ্রেজ',
  methodRecoveryTab: '২৪-অক্ষরের রিকভারি কী',
  unlockPassphraseLabel: 'সিঙ্ক পাসফ্রেজ',
  unlockPassphrasePlaceholder: 'আপনার সিঙ্ক পাসফ্রেজ লিখুন',
  unlockRecoveryLabel: '২৪-অক্ষরের রিকভারি কী',
  unlockRecoveryPlaceholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX',
  unlockSubmitBtn: 'আনলক করে ক্লাউড কপি যাচাই করুন',
  unlockingBtn: 'লোকালে ডিক্রিপ্ট হচ্ছে…',
  conflictTitle: 'সিঙ্ক সংঘাত পাওয়া গেছে — কীভাবে এগোবেন নির্বাচন করুন',
  conflictSubtitle:
    'আপনার ডিভাইসের ভল্ট এবং এনক্রিপ্টেড ক্লাউড কপিতে ভিন্ন পরিবর্তন রয়েছে। MSI LOCK কখনো নীরবে ডেটা ওভাররাইট করে না।',
  conflictLocalLabel: 'এই ডিভাইস (লোকাল)',
  conflictRemoteLabel: 'এনক্রিপ্টেড ক্লাউড কপি',
  conflictEntriesCount: (entries, totp) => `${entries}টি এন্ট্রি · ${totp}টি 2FA`,
  conflictUpdatedAt: (formatted) => `আপডেট: ${formatted}`,
  conflictKeepLocalBtn: 'লোকাল রাখুন (ক্লাউড আপডেট)',
  conflictKeepRemoteBtn: 'ক্লাউড রাখুন (লোকাল প্রতিস্থাপন)',
  conflictMergeBtn: 'দুটোই নিরাপদে মার্জ করুন (প্রস্তাবিত)',
  conflictMergeExplain:
    'মার্জ করলে উভয় দিকের আলাদা এন্ট্রি থাকবে এবং একই এন্ট্রিতে ভিন্ন পরিবর্তন থাকলে "(Cloud Copy)" নামে অতিরিক্ত কপি সংরক্ষিত হবে।',
  conflictNeverSilentNote: 'এখনো কোনো ডেটা ওভাররাইট করা হয়নি।',
  keyMgmtTitle: 'ক্লাউড কী ব্যবস্থাপনা (শুধুমাত্র রি-র‍্যাপ)',
  keyMgmtSubtitle:
    'ভল্ট এন্ট্রি পুনরায় এনক্রিপ্ট না করেই আপনার সিঙ্ক পাসফ্রেজ বা ২৪-অক্ষরের রিকভারি কী পরিবর্তন করুন।',
  changePassphraseToggleBtn: 'সিঙ্ক পাসফ্রেজ পরিবর্তন করুন',
  changePassphraseHeading: 'সিঙ্ক পাসফ্রেজ পরিবর্তন',
  changePassphraseNote:
    'শুধুমাত্র পাসফ্রেজ র‍্যাপ স্লট বদলানো হবে; আপনার এনক্রিপ্টেড ভল্ট ও রিকভারি কী অপরিবর্তিত থাকবে।',
  currentSecretMethodLabel: 'যাচাইয়ের মাধ্যম',
  currentSecretLabel: 'বর্তমান সিঙ্ক পাসফ্রেজ বা রিকভারি কী',
  newPassphraseLabel: 'নতুন সিঙ্ক পাসফ্রেজ',
  confirmNewPassphraseLabel: 'নতুন সিঙ্ক পাসফ্রেজ নিশ্চিত করুন',
  changePassphraseSubmitBtn: 'সিঙ্ক পাসফ্রেজ আপডেট করুন',
  rotateRecoveryToggleBtn: '২৪-অক্ষরের রিকভারি কী বদলান',
  rotateRecoveryHeading: 'ক্লাউড রিকভারি কী রোটেট করুন',
  rotateRecoveryNote:
    'নতুন একটি ২৪-অক্ষরের রিকভারি কী তৈরি হবে এবং আগের রিকভারি কীটি সাথে সাথেই অকার্যকর হয়ে যাবে।',
  newRecoveryKeyLabel: 'নতুন ২৪-অক্ষরের রিকভারি কী',
  rotateRecoverySubmitBtn: 'নতুন রিকভারি কী সংরক্ষণ করুন',
  deleteSectionTitle: 'এনক্রিপ্টেড ক্লাউড কপি মুছুন',
  deleteSectionBody:
    'Firebase Firestore থেকে আপনার এনক্রিপ্টেড ব্লবটি স্থায়ীভাবে মুছে ফেলবে এবং ক্লাউড সিঙ্ক বন্ধ করবে। এই ডিভাইসের লোকাল ভল্ট মুছে যাবে না।',
  deleteOpenBtn: 'ক্লাউড কপি মুছুন…',
  deleteConfirmCheckbox:
    'আমি বুঝেছি এতে Firestore থেকে এনক্রিপ্টেড ক্লাউড কপি স্থায়ীভাবে মুছে যাবে, তবে আমার লোকাল ভল্ট অক্ষত থাকবে।',
  deleteConfirmInputLabel: 'নিশ্চিত করতে DELETE লিখুন',
  deleteConfirmPlaceholder: 'DELETE',
  deleteConfirmKeyword: 'DELETE',
  deleteConfirmBtn: 'এখনই ক্লাউড কপি মুছুন',
  deletingBtn: 'মুছে ফেলা হচ্ছে…',
  openPreviewPlaygroundBtn: 'লোকাল আর্কিটেকচার ও ডামি সিমুলেটর খুলুন',
  errors: {
    not_signed_in: 'এনক্রিপ্টেড ক্লাউড সিঙ্ক ব্যবহার করতে গুগল দিয়ে সাইন-ইন করুন।',
    offline: 'আপনি বর্তমানে অফলাইনে আছেন। লোকাল পরিবর্তন নিরাপদ আছে; অনলাইনে এলে সিঙ্ক হবে।',
    quota_exceeded:
      'আজকের ফ্রি-টিয়ার ক্লাউড সিঙ্ক কোটা পূর্ণ হয়েছে। আপনার লোকাল ভল্ট সম্পূর্ণ নিরাপদ ও ব্যবহারযোগ্য আছে; দৈনিক ফ্রি কোটা রিসেট হলে আবার চেষ্টা করুন।',
    permission_denied:
      'Firestore সিকিউরিটি রুলসের কারণে ক্লাউড সিঙ্ক অনুমোদিত হয়নি। আপনার গুগল ইমেইল ভেরিফায়েড আছে কি না এবং আপডেটেড Firestore রুলস ডিপ্লয় করা আছে কি না যাচাই করুন।',
    payload_too_large:
      'আপনার এনক্রিপ্টেড ভল্ট ফ্রি-টিয়ারের একক ব্লব সীমা (৭৮১ KB) ছাড়িয়ে গেছে। সিঙ্ক করার আগে বড় নোট বা ট্র্যাশ কমান।',
    wrong_secret:
      'সিঙ্ক পাসফ্রেজ বা রিকভারি কী সঠিক নয়। কোনো ডেটা পরিবর্তন বা ওভাররাইট করা হয়নি।',
    invalid_passphrase: 'সিঙ্ক পাসফ্রেজ কমপক্ষে ১০ অক্ষরের হতে হবে।',
    invalid_recovery_key: 'সঠিক ২৪-অক্ষরের রিকভারি কী লিখুন (৪ অক্ষরের ৬টি গ্রুপ)।',
    corrupted_envelope:
      'ক্লাউড ব্লবের ইন্টেগ্রিটি যাচাই ব্যর্থ হয়েছে; লোকাল ভল্ট সুরক্ষিত রাখতে এটি নিরাপদে বাতিল করা হয়েছে।',
    remote_not_found: 'এই গুগল অ্যাকাউন্টের জন্য কোনো এনক্রিপ্টেড ক্লাউড কপি পাওয়া যায়নি।',
    remote_already_exists:
      'এই অ্যাকাউন্টে ইতিমধ্যেই একটি এনক্রিপ্টেড ক্লাউড কপি আছে। ওভাররাইট না করে সেটি আনলক করুন।',
    revision_conflict:
      'অন্য একটি ডিভাইস থেকে ক্লাউড কপি আপডেট হয়েছে। নিচের সংঘাত সমাধানের অপশন দেখুন।',
    throttled: 'আবার ম্যানুয়াল সিঙ্ক করার আগে কয়েক সেকেন্ড অপেক্ষা করুন।',
    unknown: 'এই মুহূর্তে ক্লাউড সিঙ্ক সম্পন্ন করা যায়নি। আপনার লোকাল ভল্ট সম্পূর্ণ নিরাপদ আছে।',
  },
};

export function getCloudSyncCopy(language: AppLanguage): CloudSyncCopy {
  return language === 'bn' ? BN_COPY : EN_COPY;
}
