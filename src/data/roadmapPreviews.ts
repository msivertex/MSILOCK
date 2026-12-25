import type { AppLanguage } from '../types/vault';
import type { CloudSyncProviderOptionId } from '../security/cloudSyncPreview';

export type RoadmapPreviewTabId = 'cloud-sync' | 'photo-key' | 'autofill';

export const ROADMAP_PREVIEW_TABS: readonly RoadmapPreviewTabId[] = [
  'cloud-sync',
  'photo-key',
  'autofill',
] as const;

export interface CloudSyncOptionComparison {
  id: CloudSyncProviderOptionId;
  name: string;
  tagline: string;
  fitLabel: string;
  whatLeavesDevice: string;
  clientSideE2ee: string;
  keyOwnershipRecovery: string;
  conflictHandling: string;
  offlineBehavior: string;
  accountSignIn: string;
  deletionExport: string;
  privacyTermsImpact: string;
  costBillingTriggers: string;
  risksLimitations: string;
}

export interface CloudSyncCriterionLabels {
  whatLeavesDevice: string;
  clientSideE2ee: string;
  keyOwnershipRecovery: string;
  conflictHandling: string;
  offlineBehavior: string;
  accountSignIn: string;
  deletionExport: string;
  privacyTermsImpact: string;
  costBillingTriggers: string;
  risksLimitations: string;
}

export interface PhotoKeyStepItem {
  number: string;
  title: string;
  body: string;
  warning?: string;
}

export interface AutofillPlatformAssessment {
  id: 'android' | 'ios' | 'web';
  platform: string;
  verdict: string;
  possibleInPwa: string;
  nativeRequirement: string;
  mechanism: string;
  securityNotes: string;
  approvalsNeeded: string;
}

export interface RoadmapPreviewContent {
  modalTitle: string;
  modalSubtitle: string;
  previewBadge: string;
  closeLabel: string;
  footerNotice: string;
  tabs: Record<RoadmapPreviewTabId, string>;
  cloudSync: {
    bannerTitle: string;
    bannerBody: string;
    simulatorTitle: string;
    simulatorSubtitle: string;
    dummyDataTag: string;
    providerPreviewLabel: string;
    providerFirebaseShort: string;
    providerDriveShort: string;
    btnEncrypt: string;
    btnUpload: string;
    btnDownload: string;
    btnConflict: string;
    btnReset: string;
    btnKeepLocal: string;
    btnKeepRemote: string;
    btnMergeBoth: string;
    statusLabel: string;
    statusIdle: string;
    statusEncrypted: string;
    statusUploaded: string;
    statusDownloaded: string;
    statusConflict: string;
    statusResolved: string;
    localSnapshotHeading: string;
    envelopeHeading: string;
    zeroPlaintextPassed: string;
    networkZeroNotice: string;
    decryptedHeading: string;
    conflictHeading: string;
    conflictExplanation: string;
    localDeviceLabel: string;
    remoteDeviceLabel: string;
    comparisonHeading: string;
    comparisonIntro: string;
    criteriaLabels: CloudSyncCriterionLabels;
    options: CloudSyncOptionComparison[];
    recommendationTitle: string;
    recommendationBody: string;
    recommendationBullets: string[];
    decisionQuestionsTitle: string;
    decisionQuestionsIntro: string;
    decisionQuestions: string[];
  };
  photoKey: {
    bannerTitle: string;
    bannerBody: string;
    visualTitle: string;
    visualSubtitle: string;
    visualOriginalTitle: string;
    visualOriginalSub: string;
    visualOriginalHash: string;
    visualOriginalResult: string;
    visualAlteredTitle: string;
    visualAlteredSub: string;
    visualAlteredHash: string;
    visualAlteredResult: string;
    stepsHeading: string;
    steps: PhotoKeyStepItem[];
    doTitle: string;
    dontTitle: string;
    doItems: string[];
    dontItems: string[];
    lockoutTitle: string;
    lockoutBody: string;
  };
  autofill: {
    bannerTitle: string;
    bannerBody: string;
    browserCheckHeading: string;
    browserCheckNote: string;
    capSecureContext: string;
    capCredentialsApi: string;
    capPasswordCredential: string;
    capPasskeysWebAuthn: string;
    capStandalonePwa: string;
    capSystemProvider: string;
    yesLabel: string;
    noLabel: string;
    matrixHeading: string;
    matrixIntro: string;
    labelVerdict: string;
    labelPwaReality: string;
    labelNativeReq: string;
    labelMechanism: string;
    labelSecurity: string;
    labelApprovals: string;
    platforms: AutofillPlatformAssessment[];
    securityHeading: string;
    securityBullets: string[];
    nextStepsHeading: string;
    nextStepsBullets: string[];
    simHeading: string;
    simSubtitle: string;
    simDisclaimer: string;
    simSiteLabel: string;
    simUsernameLabel: string;
    simPasswordLabel: string;
    simFillDummyBtn: string;
    simSubmitBtn: string;
    simPromptSaveTitle: string;
    simPromptUpdateTitle: string;
    simPromptBody: string;
    simAlreadySavedMsg: string;
    simSaveBtn: string;
    simNotNowBtn: string;
    simNeverBtn: string;
    simSavedNotice: string;
    simDismissedNotice: string;
    simNeverNotice: string;
    simStoredCountLabel: string;
    simClearStoredBtn: string;
  };
}

const EN_CONTENT: RoadmapPreviewContent = {
  modalTitle: 'Roadmap & Security Previews',
  modalSubtitle: 'Decision prep, setup guide, and web capability audit — Preview only',
  previewBadge: 'PREVIEW ONLY',
  closeLabel: 'Close',
  footerNotice: 'Preview only · Zero network uploads, zero billing changes, dummy data only',
  tabs: {
    'cloud-sync': 'Cloud Sync Prep',
    'photo-key': 'Photo Key Guide',
    autofill: 'Autofill Audit',
  },
  cloudSync: {
    bannerTitle: 'Architecture Guide & Dummy Simulator (0 Network Requests Here)',
    bannerBody:
      'Option A (Firebase Firestore single-blob E2EE sync) is now implemented as strictly opt-in (OFF by default) under Settings -> Cloud Sync when signed in with Google. This playground remains 100% isolated in RAM on fictional dummy records with zero network uploads so you can inspect the encryption envelope safely.',
    simulatorTitle: 'Encrypted Cloud Sync Simulator (Dummy Vault Only)',
    simulatorSubtitle:
      'Runs real WebCrypto PBKDF2-SHA256 + AES-256-GCM on fictional sample records in browser memory to show what a zero-knowledge cloud sync envelope looks like.',
    dummyDataTag: 'Fictional dummy data only · 0 network requests',
    providerPreviewLabel: 'Envelope target preview',
    providerFirebaseShort: 'Firestore Blob',
    providerDriveShort: 'Drive appDataFolder',
    btnEncrypt: '1. Encrypt on Device',
    btnUpload: '2. Simulate Upload',
    btnDownload: '3. Download & Decrypt',
    btnConflict: '4. Simulate Conflict',
    btnReset: 'Reset Preview',
    btnKeepLocal: 'Keep Local',
    btnKeepRemote: 'Keep Remote',
    btnMergeBoth: 'Merge Both',
    statusLabel: 'Preview State',
    statusIdle: 'Ready — click "1. Encrypt on Device" to seal dummy records locally with AES-256-GCM.',
    statusEncrypted: 'Encrypted locally with fresh 12-byte IV & 16-byte salt. Ready for simulated upload.',
    statusUploaded: 'Simulated upload complete (in memory only — 0 network calls). Only opaque ciphertext left the mock device.',
    statusDownloaded: 'Simulated download verified and decrypted locally using the dummy sync passphrase.',
    statusConflict: 'Conflict detected: Local rev 4 and Simulated Remote rev 5 diverged while offline. Pick a resolution.',
    statusResolved: 'Conflict resolved locally and re-encrypted as a new revision (in memory only).',
    localSnapshotHeading: 'Dummy Local Records (Before Encryption)',
    envelopeHeading: 'Opaque Encrypted Payload (What Cloud Would Store)',
    zeroPlaintextPassed: 'Verified: 0 dummy titles, emails, passwords, or notes appear in the cloud payload.',
    networkZeroNotice: 'Simulated in RAM only — no Firebase, Drive, or external HTTP request was made.',
    decryptedHeading: 'Verified Decrypted Snapshot (After Simulated Download)',
    conflictHeading: 'Simulated Multi-Device Conflict (Offline Divergence)',
    conflictExplanation:
      'Because cloud servers cannot read encrypted vault entries, conflict resolution happens locally after decrypting both revisions on the user device.',
    localDeviceLabel: 'Local Device (Rev 4)',
    remoteDeviceLabel: 'Simulated Remote (Rev 5)',
    comparisonHeading: 'Google Cloud Sync Options Comparison',
    comparisonIntro:
      'Every realistic option below assumes strict client-side end-to-end encryption (AES-256-GCM) BEFORE any byte leaves the device, or keeping data strictly local.',
    criteriaLabels: {
      whatLeavesDevice: 'What leaves the device',
      clientSideE2ee: 'Client-side E2EE before upload',
      keyOwnershipRecovery: 'Key ownership & recovery',
      conflictHandling: 'Conflict handling',
      offlineBehavior: 'Offline behavior',
      accountSignIn: 'Account sign-in',
      deletionExport: 'Deletion & export',
      privacyTermsImpact: 'Privacy & Terms impact',
      costBillingTriggers: 'Cost & billing triggers',
      risksLimitations: 'Risks & limitations',
    },
    options: [
      {
        id: 'firebase-firestore',
        name: 'Option A · Firebase / Firestore (Current msi-lock Project)',
        tagline: 'Single encrypted blob document per user in Firestore',
        fitLabel: 'Lowest UX friction',
        whatLeavesDevice:
          'Only an opaque AES-256-GCM ciphertext envelope plus minimal sync metadata (revision number, updated timestamp, cipher/KDF params, SHA-256 checksum). Zero plaintext entries or passwords.',
        clientSideE2ee:
          'Mandatory before write: vault JSON is encrypted locally via WebCrypto PBKDF2-SHA256 + AES-256-GCM using a user-held sync passphrase. Firestore security rules restrict reads/writes strictly to request.auth.uid.',
        keyOwnershipRecovery:
          'User exclusively owns the sync passphrase + 24-character Recovery Key. Firebase/MSI LOCK cannot recover forgotten sync passphrases.',
        conflictHandling:
          'Optimistic concurrency using revision numbers (Firestore transaction). On mismatch, client downloads remote ciphertext, decrypts both locally, and prompts Keep Local / Keep Remote / Merge.',
        offlineBehavior:
          'Full offline read/write against IndexedDB; queued encrypted blob syncs automatically once back online.',
        accountSignIn:
          'Reuses existing Firebase Google Sign-In on msi-lock with zero extra Google OAuth Drive scope review.',
        deletionExport:
          'User can export encrypted .msilock backup anytime and delete their Firestore sync document in one action (while keeping or wiping local data).',
        privacyTermsImpact:
          'Requires updating /privacy and /terms before launch to disclose that an opaque encrypted vault blob and sync revision metadata are stored in Firebase Firestore.',
        costBillingTriggers:
          'Firebase Spark free tier includes 1 GiB storage, 50k reads/day, 20k writes/day, 10 GiB/month egress. Single-blob sync per user stays free at small-to-medium scale; high active user counts or frequent auto-sync writes could require Blaze pay-as-you-go.',
        risksLimitations:
          'Firestore document hard limit is 1 MiB (plenty for thousands of text entries, not for large media attachments). Developer project holds the encrypted blobs and bears future quota/billing responsibility.',
      },
      {
        id: 'google-drive-appdata',
        name: 'Option B · Google Drive appDataFolder',
        tagline: 'Hidden app-private encrypted file inside the user’s own Google Drive',
        fitLabel: 'Zero developer storage bill',
        whatLeavesDevice:
          'Only an opaque AES-256-GCM encrypted vault file stored in the user’s hidden Drive appDataFolder plus Drive file modifiedTime/ETag metadata.',
        clientSideE2ee:
          'Mandatory before upload: identical client-side WebCrypto AES-256-GCM envelope. Google Drive sees only an opaque binary/JSON file.',
        keyOwnershipRecovery:
          'User exclusively owns the sync passphrase + Recovery Key. Signing into Google Drive alone cannot decrypt the file.',
        conflictHandling:
          'Uses Drive file ETag / revision check (If-Match). If two devices edit offline, client downloads the remote blob, decrypts locally, and resolves via Keep Local / Keep Remote / Merge.',
        offlineBehavior:
          'Full offline read/write in IndexedDB; uploads encrypted file when online and Google access token is refreshed.',
        accountSignIn:
          'Requires requesting the Google Drive drive.appdata OAuth scope in addition to Firebase sign-in, plus Google OAuth verification review for production branding.',
        deletionExport:
          'User controls the file directly inside their own Google Drive (Manage Apps → Disconnect / Delete hidden app data) and can export local .msilock backups anytime.',
        privacyTermsImpact:
          'Requires updating /privacy and /terms plus Google API Services User Data Policy (Limited Use) disclosure before requesting OAuth verification.',
        costBillingTriggers:
          'Storage counts against each user’s own Google Drive quota (zero storage cost to developer). Drive API is free within generous daily quotas, though OAuth verification takes review time.',
        risksLimitations:
          'Client-side OAuth access tokens expire roughly every 60 minutes (causing silent re-auth or periodic Google sign-in prompts unless a backend refresh flow is built). Google OAuth app verification can take days to weeks.',
      },
      {
        id: 'local-only',
        name: 'Option C · No Cloud / Local-Only (Current Production Architecture)',
        tagline: 'Device-local AES-256-GCM + manual encrypted .msilock backup/sync files',
        fitLabel: 'Maximum privacy & $0 ongoing cost',
        whatLeavesDevice:
          'Nothing automatically leaves the device. Vault data stays exclusively in browser IndexedDB unless the user exports an encrypted .msilock file manually.',
        clientSideE2ee:
          'Already active today: PBKDF2-SHA256 (310,000 iterations) + AES-256-GCM with fresh IV per save.',
        keyOwnershipRecovery:
          'User owns Master Password + Recovery Key (Offline mode) or device-isolated session key (Google mode).',
        conflictHandling:
          'Manual via encrypted .msilock Sync Merge (compare timestamps & merge entries on-device).',
        offlineBehavior:
          '100% offline-first with zero network dependency.',
        accountSignIn:
          'Optional: Offline mode needs no account; Google mode uses Firebase Auth only for local session identity and profile display.',
        deletionExport:
          'Instant local reset and encrypted .msilock export/import with no remote copy to purge.',
        privacyTermsImpact:
          'Already matches current /privacy and /terms — zero legal copy changes needed.',
        costBillingTriggers:
          '$0 cloud storage and $0 database usage regardless of user growth.',
        risksLimitations:
          'No automatic multi-device sync; if a user loses their phone without an exported .msilock backup, data cannot be recovered from the cloud.',
      },
    ],
    recommendationTitle: 'Engineering Recommendation (No Commitment Yet)',
    recommendationBody:
      'Keep Local-Only as the default until you approve a cloud sync option. When you are ready for optional multi-device sync, compare your top priority:',
    recommendationBullets: [
      'Choose Option A (Firestore E2EE single-blob on msi-lock) if you want the smoothest UX with your existing Google Sign-In, zero Drive OAuth re-auth friction, and automatic conflict transactions — staying on Spark free tier with strict per-user size/rate caps (e.g., max 500 KB blob, debounced sync).',
      'Choose Option B (Google Drive appDataFolder) if you want zero developer storage liability and user-owned Drive quota, and you are comfortable completing Google OAuth verification and occasional token re-consent.',
      'Regardless of Option A or B, require a dedicated zero-knowledge Sync Passphrase + Recovery Key so neither Google nor Firebase can ever decrypt user entries.',
    ],
    decisionQuestionsTitle: 'Decisions Needed From You Before Any Implementation',
    decisionQuestionsIntro:
      'No cloud sync, billing, or provider changes will be enabled until you confirm these 5 choices:',
    decisionQuestions: [
      '1. Which option do you want: Option A (Firestore E2EE blob), Option B (Google Drive appDataFolder), or keep Option C (Local-Only)?',
      '2. For cloud sync decryption, do you approve requiring a user-chosen Sync Passphrase + Recovery Key (true zero-knowledge, unrecoverable if forgotten)?',
      '3. Should cloud sync be strictly opt-in per user (off by default) with a clear toggle in Settings?',
      '4. What conflict default do you prefer when two devices edit offline: ask the user (Keep Local / Keep Remote / Merge) or auto-merge newest entry?',
      '5. Do you want to stay strictly on $0 free tiers (hard size/rate limits, no Blaze upgrade) for initial launch?',
    ],
  },
  photoKey: {
    bannerTitle: 'Setup Guide & Concept Preview Only — No Real Photo Is Stored',
    bannerBody:
      'Photo Key is not yet enabled for real vault unlock. This guide explains how a photo-based additional key factor works cryptographically, why everyday photo edits break it, and how to prevent permanent lockout before any implementation.',
    visualTitle: 'Why Exact Original Bytes Matter (Dummy Example)',
    visualSubtitle:
      'A Photo Key hashes the exact raw bytes of a file (SHA-256) to add entropy alongside your secret. Changing even 1 pixel or stripping EXIF metadata completely changes the hash.',
    visualOriginalTitle: 'Dummy Original Photo (sample_camera_01.jpg)',
    visualOriginalSub: 'Unmodified original file · 2,418,912 bytes',
    visualOriginalHash: 'SHA-256: 9f4c2a18…e71b0d44',
    visualOriginalResult: 'Exact byte match · Key factor derived',
    visualAlteredTitle: 'Re-saved / WhatsApp / Cropped Copy',
    visualAlteredSub: 'Re-compressed or EXIF stripped · 312,480 bytes',
    visualAlteredHash: 'SHA-256: 3b81d0f2…44a9c610',
    visualAlteredResult: 'Hash mismatch · Cannot unlock vault',
    stepsHeading: 'Step-by-Step Photo Key Setup Guide',
    steps: [
      {
        number: '1',
        title: 'Understand What a Photo Key Does (and Does NOT Do)',
        body: 'A Photo Key uses the raw binary bytes of a chosen image file via SHA-256 as an extra high-entropy factor combined with your secret key. It does NOT use face recognition, AI image matching, or cloud photo storage, and the image itself is never uploaded.',
      },
      {
        number: '2',
        title: 'Pick a Private, Uncommon Original Image',
        body: 'Choose a personal photo you took yourself (for example, an ordinary camera photo that only you possess). Never use a stock wallpaper, meme, social-media profile picture, or public download that someone else could guess or obtain.',
      },
      {
        number: '3',
        title: 'Preserve the Exact File Byte-for-Byte',
        body: 'Even a single changed byte produces a totally different SHA-256 hash. Moving a photo through messaging apps, photo editors, or cloud "storage saver" optimizers re-encodes the file and permanently invalidates it as a key.',
        warning:
          'Never send your key photo through WhatsApp, Messenger, Telegram (compressed), SMS, screenshots, cropping tools, Google Photos "Storage Saver", or iCloud "Optimize Storage".',
      },
      {
        number: '4',
        title: 'Back Up the Unmodified File in Two Safe Offline Places',
        body: 'Copy the exact original file (for example, inside a ZIP archive or verified copy on an encrypted USB drive or offline folder) so operating systems and gallery apps do not silently re-compress or strip metadata.',
      },
      {
        number: '5',
        title: 'Always Keep Your Primary Secret + 24-Character Recovery Key',
        body: 'A Photo Key must only ever be an optional extra factor or alternate unlock helper — never a single point of failure. Keep your Master Password and 24-character Recovery Key stored offline so you can always recover your vault if the photo file is lost or altered.',
      },
    ],
    doTitle: 'Recommended Practices (Do)',
    dontTitle: 'Common Pitfalls (Avoid)',
    doItems: [
      'Keep the untouched original file (e.g., raw camera JPG/PNG) in a dedicated folder or ZIP archive.',
      'Transfer between devices only via direct USB cable, AirDrop (Original), or uncompressed file/ZIP transfer.',
      'Store your 24-character Recovery Key offline before enabling any additional unlock factor.',
      'Test unlocking with your backup copy of the photo before deleting any extra copy.',
    ],
    dontItems: [
      'Do not forward the key photo via WhatsApp, Messenger, Instagram, or compressed chat apps.',
      'Do not crop, rotate, apply filters, screenshot, or edit metadata/EXIF on the key photo.',
      'Do not rely on Google Photos "Storage Saver" or iCloud "Optimize iPhone Storage" as your only copy.',
      'Do not assume Photo Key uses AI or visual similarity — visually identical re-saved photos will fail.',
    ],
    lockoutTitle: 'Failure & Lockout Recovery Rule',
    lockoutBody:
      'Because MSI LOCK uses zero-knowledge client-side encryption (PBKDF2-SHA256 310,000 + AES-256-GCM), neither MSI LOCK nor any server can recover a lost photo file. If a future Photo Key feature is enabled, you will always be required to confirm your 24-character Recovery Key first so a damaged or re-compressed photo can never permanently lock you out.',
  },
  autofill: {
    bannerTitle: 'Feasibility Audit & Simulated Preview — Web PWAs Cannot Be Native Autofill Providers',
    bannerBody:
      'As a web app / PWA, MSI LOCK can optimize its own form semantics and run a simulated preview, but operating systems strictly block websites and PWAs from acting as system-wide autofill providers for other apps or other websites.',
    browserCheckHeading: 'Live Browser Capability Check (Read-Only)',
    browserCheckNote: 'Detects standard web APIs in this browser without reading or saving any real credentials.',
    capSecureContext: 'HTTPS / Secure Context',
    capCredentialsApi: 'navigator.credentials API',
    capPasswordCredential: 'PasswordCredential API (Chromium-only)',
    capPasskeysWebAuthn: 'PublicKeyCredential (WebAuthn / Biometrics)',
    capStandalonePwa: 'Installed Standalone PWA Mode',
    capSystemProvider: 'Can Register as OS Autofill Provider (PWA)',
    yesLabel: 'Available',
    noLabel: 'Not Available',
    matrixHeading: 'Platform Feasibility Matrix (Android / iOS / Web)',
    matrixIntro:
      'Exact technical reality of what works today in this web codebase versus what requires native mobile apps and store accounts.',
    labelVerdict: 'Feasibility',
    labelPwaReality: 'Web / PWA Today',
    labelNativeReq: 'Native App Requirement',
    labelMechanism: 'Technical Mechanism',
    labelSecurity: 'Security & Trust Requirements',
    labelApprovals: 'Required Approvals / Accounts',
    platforms: [
      {
        id: 'android',
        platform: 'Android',
        verdict: 'Feasible via Native Android App / Wrapper',
        possibleInPwa:
          'PWA cannot intercept other apps or show Android system save/autofill sheets. Chrome’s own password manager can still recognize standard autocomplete fields inside MSI LOCK itself.',
        nativeRequirement:
          'Native Android app (Kotlin/Java or Capacitor/Trusted Web Activity container with native AutofillService module) distributed via Google Play or APK.',
        mechanism:
          'Android Autofill Framework (AutofillService + SaveInfo) and Credential Manager API, plus /.well-known/assetlinks.json linking msilock.vercel.app to the app signing certificate SHA-256.',
        securityNotes:
          'User must explicitly select MSI LOCK in Android Settings → Autofill service; vault must stay locked until biometric/master unlock; strict package/origin verification prevents phishing.',
        approvalsNeeded:
          'Google Play Console developer account, Android app signing key, privacy policy & Data Safety declaration, and user opt-in inside Android OS settings.',
      },
      {
        id: 'ios',
        platform: 'iOS / iPadOS',
        verdict: 'Feasible via Native iOS App + Extension',
        possibleInPwa:
          'Safari/iOS PWAs cannot act as a credential provider for Safari websites or other iOS apps. PasswordCredential API is unsupported on WebKit/Safari.',
        nativeRequirement:
          'Native iOS app built in Xcode (Swift or Capacitor wrapper) containing an AutoFill Credential Provider App Extension.',
        mechanism:
          'AuthenticationServices framework (ASCredentialProviderViewController + ASCredentialIdentityStore) paired with /.well-known/apple-app-site-association (AASA) and the autofill-credential-provider entitlement.',
        securityNotes:
          'Shared Keychain App Group with Face ID / Touch ID gating, strict domain association verification, zero plaintext credential storage in the extension container.',
        approvalsNeeded:
          'Paid Apple Developer Program membership ($99/year), Apple provisioning entitlement, App Store review, and user opt-in in iOS Settings → AutoFill & Passwords.',
      },
      {
        id: 'web',
        platform: 'Web / Desktop & Mobile Browsers (PWA)',
        verdict: 'Same-Origin Form Semantics Only (Not System Autofill)',
        possibleInPwa:
          'Can use standard HTML autocomplete attributes (username, current-password, new-password, email, one-time-code) so browsers handle forms cleanly, and can optionally offer a browser extension later for desktop web autofill.',
        nativeRequirement:
          'Cross-site desktop web autofill requires dedicated Browser Extensions (Chrome Web Store, Firefox Add-ons, Edge Add-ons, Safari Web Extension).',
        mechanism:
          'HTML autocomplete attributes + browser save heuristics; Web Credential Management API (PasswordCredential / navigator.credentials.store) is Chromium-only and scoped strictly to MSI LOCK’s own origin.',
        securityNotes:
          'Browser same-origin isolation prevents any website from reading or filling passwords on third-party origins; protects users from credential harvesting.',
        approvalsNeeded:
          'No paid account needed for standard HTML autocomplete improvements; browser extension store developer accounts and manifest review are required for desktop browser extensions.',
      },
    ],
    securityHeading: 'Core Security Constraints for Any Future Autofill',
    securityBullets: [
      'Never store plaintext passwords in OS autofill caches or unencrypted extension storage — unlock on demand via biometrics or vault key.',
      'Strict origin/package matching (eTLD+1 + HTTPS + Digital Asset Links / AASA) to block lookalike phishing sites and malicious apps.',
      'Explicit user gesture & confirmation before filling or saving credentials — never silently inject secrets on page load.',
      'Clear separation between MSI LOCK’s own unlock secret and saved site entries.',
    ],
    nextStepsHeading: 'Exact Next Steps & Approvals Needed for Native Autofill',
    nextStepsBullets: [
      '1. Decide target platforms first: Android native wrapper, iOS native wrapper + extension, and/or Desktop Browser Extension.',
      '2. Approve required external accounts (Google Play Console for Android; Apple Developer Program for iOS; Chrome Web Store for desktop extension).',
      '3. Publish /.well-known/assetlinks.json (Android) and /.well-known/apple-app-site-association (iOS) once native app IDs and signing fingerprints exist.',
    ],
    simHeading: 'Simulated Web Save-Prompt Preview (Dummy Data Only)',
    simSubtitle:
      'Demonstrates standard HTML autocomplete form semantics and an in-app simulated save-prompt UX using fictional credentials in memory only.',
    simDisclaimer:
      'Simulated Preview — Not a System Autofill Provider. Nothing is saved to your real vault or browser password manager.',
    simSiteLabel: 'Demo site (fictional)',
    simUsernameLabel: 'Username / Email',
    simPasswordLabel: 'Password',
    simFillDummyBtn: 'Fill Dummy Login',
    simSubmitBtn: 'Test Sign-In & Save Prompt',
    simPromptSaveTitle: 'Simulated Prompt: Save dummy login to Preview?',
    simPromptUpdateTitle: 'Simulated Prompt: Update dummy password in Preview?',
    simPromptBody: 'In a native Autofill app or browser extension, this prompt would appear after a real sign-in on a verified origin.',
    simAlreadySavedMsg: 'Already stored in this temporary Preview session (no duplicate prompt triggered).',
    simSaveBtn: 'Save to Preview',
    simNotNowBtn: 'Not Now',
    simNeverBtn: 'Never for Demo',
    simSavedNotice: 'Saved in temporary preview memory only (cleared when closed).',
    simDismissedNotice: 'Prompt dismissed (nothing stored).',
    simNeverNotice: 'Blocked for this fictional demo site in this preview session.',
    simStoredCountLabel: 'Dummy preview entries in RAM',
    simClearStoredBtn: 'Clear Preview RAM',
  },
};

const BN_CONTENT: RoadmapPreviewContent = {
  modalTitle: 'রোডম্যাপ ও সিকিউরিটি প্রিভিউ',
  modalSubtitle: 'ক্লাউড সিঙ্ক প্রস্তুতি, ফটো কী গাইড ও অটোফিল অডিট — শুধু প্রিভিউ',
  previewBadge: 'শুধু প্রিভিউ',
  closeLabel: 'বন্ধ করুন',
  footerNotice: 'শুধু প্রিভিউ · কোনো নেটওয়ার্ক আপলোড বা বিলিং পরিবর্তন নেই, শুধু ডামি ডেটা',
  tabs: {
    'cloud-sync': 'ক্লাউড সিঙ্ক প্রস্তুতি',
    'photo-key': 'ফটো কী গাইড',
    autofill: 'অটোফিল অডিট',
  },
  cloudSync: {
    bannerTitle: 'আর্কিটেকচার গাইড ও ডামি সিমুলেটর (এখানে ০ নেটওয়ার্ক রিকোয়েস্ট)',
    bannerBody:
      'অপশন A (Firebase Firestore একক-ব্লব E2EE সিঙ্ক) এখন গুগল সাইন-ইন মোডে Settings -> ক্লাউড সিঙ্ক-এ সম্পূর্ণ ঐচ্ছিক (ডিফল্টভাবে বন্ধ) হিসেবে যুক্ত হয়েছে। এই সিমুলেটরটি শুধু কাল্পনিক ডামি ডেটার ওপর র‍্যামে চলে এবং কোনো নেটওয়ার্ক আপলোড করে না।',
    simulatorTitle: 'এনক্রিপ্টেড ক্লাউড সিঙ্ক সিমুলেটর (শুধু ডামি ভল্ট)',
    simulatorSubtitle:
      'জিরো-নলেজ ক্লাউড এনভেলপ কেমন দেখায় তা বুঝতে ব্রাউজার মেমরিতে কাল্পনিক ডামি রেকর্ডের ওপর আসল WebCrypto PBKDF2-SHA256 + AES-256-GCM চালায়।',
    dummyDataTag: 'শুধু কাল্পনিক ডামি ডেটা · ০ নেটওয়ার্ক রিকোয়েস্ট',
    providerPreviewLabel: 'টার্গেট প্রিভিউ এনভেলপ',
    providerFirebaseShort: 'Firestore ব্লব',
    providerDriveShort: 'Drive appDataFolder',
    btnEncrypt: '১. ডিভাইসে এনক্রিপ্ট',
    btnUpload: '২. আপলোড সিমুলেট',
    btnDownload: '৩. ডাউনলোড ও ডিক্রিপ্ট',
    btnConflict: '৪. কনফ্লিক্ট সিমুলেট',
    btnReset: 'রিসেট প্রিভিউ',
    btnKeepLocal: 'লোকাল রাখুন',
    btnKeepRemote: 'রিমোট রাখুন',
    btnMergeBoth: 'দুটো মার্জ করুন',
    statusLabel: 'প্রিভিউ অবস্থা',
    statusIdle: 'প্রস্তুত — ডামি রেকর্ডগুলো লোকালি AES-256-GCM দিয়ে এনক্রিপ্ট করতে "১. ডিভাইসে এনক্রিপ্ট" চাপুন।',
    statusEncrypted: 'নতুন ১২-বাইট IV ও ১৬-বাইট সল্ট দিয়ে ডিভাইসে এনক্রিপ্ট সম্পন্ন। সিমুলেটেড আপলোডের জন্য প্রস্তুত।',
    statusUploaded: 'সিমুলেটেড আপলোড সম্পন্ন (শুধু মেমরিতে — ০ নেটওয়ার্ক কল)। কেবল অপাঠ্য সাইফারটেক্সট তৈরি হয়েছে।',
    statusDownloaded: 'সিমুলেটেড ডাউনলোড যাচাই হয়েছে এবং ডামি পাসফ্রেজ দিয়ে লোকালি ডিক্রিপ্ট সম্পন্ন।',
    statusConflict: 'কনফ্লিক্ট শনাক্ত হয়েছে: অফলাইনে থাকা অবস্থায় লোকাল rev 4 ও রিমোট rev 5 ভিন্ন হয়েছে। সমাধান বেছে নিন।',
    statusResolved: 'কনফ্লিক্ট লোকালি সমাধান হয়ে নতুন রিভিশন হিসেবে পুনরায় এনক্রিপ্ট হয়েছে (শুধু মেমরিতে)।',
    localSnapshotHeading: 'ডামি লোকাল রেকর্ড (এনক্রিপশনের আগে)',
    envelopeHeading: 'অপাঠ্য এনক্রিপ্টেড পেলোড (ক্লাউডে যা জমা হবে)',
    zeroPlaintextPassed: 'যাচাইকৃত: ক্লাউড পেলোডে কোনো ডামি শিরোনাম, ইমেইল, পাসওয়ার্ড বা নোট নেই।',
    networkZeroNotice: 'শুধু RAM-এ সিমুলেটেড — কোনো Firebase, Drive বা বাহ্যিক HTTP কল করা হয়নি।',
    decryptedHeading: 'যাচাইকৃত ডিক্রিপ্টেড স্ন্যাপশট (সিমুলেটেড ডাউনলোডের পর)',
    conflictHeading: 'সিমুলেটেড মাল্টি-ডিভাইস কনফ্লিক্ট (অফলাইন পরিবর্তন)',
    conflictExplanation:
      'ক্লাউড সার্ভার এনক্রিপ্টেড ভল্ট পড়তে পারে না বলে দুটি রিভিশনই ব্যবহারকারীর ডিভাইসে ডিক্রিপ্ট করে লোকালি কনফ্লিক্ট সমাধান করতে হয়।',
    localDeviceLabel: 'লোকাল ডিভাইস (Rev 4)',
    remoteDeviceLabel: 'সিমুলেটেড রিমোট (Rev 5)',
    comparisonHeading: 'Google ক্লাউড সিঙ্ক অপশন তুলনা',
    comparisonIntro:
      'নিচের প্রতিটি অপশনেই ডিভাইস ছাড়ার আগে কঠোর ক্লায়েন্ট-সাইড এন্ড-টু-এন্ড এনক্রিপশন (AES-256-GCM) অথবা সম্পূর্ণ লোকাল সংরক্ষণ ধরে নেওয়া হয়েছে।',
    criteriaLabels: {
      whatLeavesDevice: 'ডিভাইস থেকে কী বের হয়',
      clientSideE2ee: 'আপলোডের আগে ক্লায়েন্ট-সাইড E2EE',
      keyOwnershipRecovery: 'কী মালিকানা ও রিকভারি',
      conflictHandling: 'কনফ্লিক্ট সমাধান',
      offlineBehavior: 'অফলাইন আচরণ',
      accountSignIn: 'অ্যাকাউন্ট সাইন-ইন',
      deletionExport: 'ডিলিট ও এক্সপোর্ট',
      privacyTermsImpact: 'প্রাইভেসি ও শর্তাবলীর প্রভাব',
      costBillingTriggers: 'খরচ ও বিলিং ট্রিগার',
      risksLimitations: 'ঝুঁকি ও সীমাবদ্ধতা',
    },
    options: [
      {
        id: 'firebase-firestore',
        name: 'অপশন ক · Firebase / Firestore (বর্তমান msi-lock প্রজেক্ট)',
        tagline: 'প্রতি ব্যবহারকারীর জন্য Firestore-এ একটি এনক্রিপ্টেড ব্লব ডকুমেন্ট',
        fitLabel: 'সবচেয়ে সহজ অভিজ্ঞতা',
        whatLeavesDevice:
          'শুধু অপাঠ্য AES-256-GCM সাইফারটেক্সট এনভেলপ এবং ন্যূনতম সিঙ্ক মেটাডেটা (রিভিশন নম্বর, আপডেট সময়, KDF/সাইফার প্যারামিটার, SHA-256 চেকসাম)। কোনো প্লেইনটেক্সট নয়।',
        clientSideE2ee:
          'আপলোডের আগে বাধ্যতামূলক: ব্যবহারকারীর সিঙ্ক পাসফ্রেজ দিয়ে ডিভাইসেই PBKDF2-SHA256 + AES-256-GCM এনক্রিপ্ট হয়। Firestore রুলস শুধু request.auth.uid-কে অনুমতি দেয়।',
        keyOwnershipRecovery:
          'সিঙ্ক পাসফ্রেজ ও ২৪-অক্ষরের রিকভারি কী সম্পূর্ণ ব্যবহারকারীর হাতে। পাসফ্রেজ ভুলে গেলে Firebase বা MSI LOCK তা উদ্ধার করতে পারবে না।',
        conflictHandling:
          'রিভিশন নম্বরভিত্তিক Firestore ট্রানজ্যাকশন। অমিল হলে রিমোট ব্লব ডাউনলোড করে লোকালি ডিক্রিপ্ট করে লোকাল/রিমোট/মার্জ অপশন দেখানো হয়।',
        offlineBehavior:
          'IndexedDB-তে পূর্ণ অফলাইন ব্যবহার; অনলাইনে এলে এনক্রিপ্টেড ব্লব স্বয়ংক্রিয়ভাবে সিঙ্ক হয়।',
        accountSignIn:
          'বর্তমান msi-lock Firebase Google সাইন-ইনই যথেষ্ট; আলাদা Google Drive OAuth ভেরিফিকেশন লাগে না।',
        deletionExport:
          'যেকোনো সময় এনক্রিপ্টেড .msilock ব্যাকআপ এক্সপোর্ট এবং এক ক্লিকে Firestore সিঙ্ক ডকুমেন্ট ডিলিট করা যাবে।',
        privacyTermsImpact:
          'চালুর আগে /privacy এবং /terms আপডেট করে Firestore-এ এনক্রিপ্টেড ব্লব ও সিঙ্ক মেটাডেটা সংরক্ষণের কথা জানাতে হবে।',
        costBillingTriggers:
          'Firebase Spark ফ্রি টিয়ারে ১ GiB স্টোরেজ, দিনে ৫০ হাজার রিড ও ২০ হাজার রাইট ফ্রি। ছোট-মাঝারি ব্যবহারে খরচ শূন্য; বড় স্কেলে Blaze লাগতে পারে।',
        risksLimitations:
          'প্রতি Firestore ডকুমেন্টের সর্বোচ্চ সীমা ১ MiB (হাজার হাজার টেক্সট এন্ট্রির জন্য যথেষ্ট, তবে বড় ছবির জন্য নয়)। প্রজেক্ট কোটা/বিলিং দায়িত্ব ডেভেলপারের।',
      },
      {
        id: 'google-drive-appdata',
        name: 'অপশন খ · Google Drive appDataFolder',
        tagline: 'ব্যবহারকারীর নিজস্ব Google Drive-এর গোপন ফোল্ডারে এনক্রিপ্টেড ফাইল',
        fitLabel: 'ডেভেলপার স্টোরেজ খরচ ০',
        whatLeavesDevice:
          'শুধু অপাঠ্য AES-256-GCM এনক্রিপ্টেড ভল্ট ফাইল (ব্যবহারকারীর গোপন Drive appDataFolder-এ) এবং ফাইলের modifiedTime/ETag মেটাডেটা।',
        clientSideE2ee:
          'আপলোডের আগে বাধ্যতামূলক: একই ক্লায়েন্ট-সাইড WebCrypto AES-256-GCM এনভেলপ। Google Drive কেবল অপাঠ্য ফাইল দেখে।',
        keyOwnershipRecovery:
          'সিঙ্ক পাসফ্রেজ ও রিকভারি কী ব্যবহারকারীর হাতে। শুধু Google Drive লগইনে ফাইল ডিক্রিপ্ট করা যাবে না।',
        conflictHandling:
          'Drive ETag / রিভিশন যাচাই। অফলাইনে দুই ডিভাইসে পরিবর্তন হলে রিমোট ফাইল এনে লোকালি ডিক্রিপ্ট করে লোকাল/রিমোট/মার্জ বেছে নেওয়া হয়।',
        offlineBehavior:
          'IndexedDB-তে পূর্ণ অফলাইন কাজ; অনলাইনে এসে Google অ্যাক্সেস টোকেন রিফ্রেশ হলে এনক্রিপ্টেড ফাইল আপলোড হয়।',
        accountSignIn:
          'Firebase সাইন-ইনের পাশাপাশি Google Drive drive.appdata OAuth স্কোপ এবং প্রোডাকশনে Google OAuth ভেরিফিকেশন রিভিউ প্রয়োজন।',
        deletionExport:
          'ব্যবহারকারী সরাসরি নিজের Google Drive-এর Manage Apps থেকে গোপন ডেটা মুছতে পারবেন এবং যেকোনো সময় .msilock এক্সপোর্ট করতে পারবেন।',
        privacyTermsImpact:
          '/privacy ও /terms আপডেটের পাশাপাশি Google API Limited Use ডিসক্লোজার যোগ করতে হবে।',
        costBillingTriggers:
          'স্টোরেজ ব্যবহারকারীর নিজস্ব Drive কোটায় হিসাব হয় (ডেভেলপার স্টোরেজ খরচ শূন্য)। তবে OAuth ভেরিফিকেশনে সময় লাগে।',
        risksLimitations:
          'ক্লায়েন্ট-সাইড OAuth টোকেন প্রায় প্রতি ৬০ মিনিটে মেয়াদ শেষ হয়, ফলে মাঝেমধ্যে পুনরায় সাইন-ইন অনুমোদন লাগতে পারে। Google OAuth রিভিউতে কয়েক দিন থেকে সপ্তাহ লাগতে পারে।',
      },
      {
        id: 'local-only',
        name: 'অপশন গ · নো ক্লাউড / শুধু লোকাল (বর্তমান প্রোডাকশন ব্যবস্থা)',
        tagline: 'ডিভাইসে AES-256-GCM + ম্যানুয়াল এনক্রিপ্টেড .msilock ব্যাকআপ/সিঙ্ক ফাইল',
        fitLabel: 'সর্বোচ্চ গোপনীয়তা ও ০ খরচ',
        whatLeavesDevice:
          'স্বয়ংক্রিয়ভাবে কিছুই ডিভাইস ছাড়ে না। ব্যবহারকারী নিজে এনক্রিপ্টেড .msilock ফাইল এক্সপোর্ট না করা পর্যন্ত সব ডেটা IndexedDB-তেই থাকে।',
        clientSideE2ee:
          'ইতিমধ্যেই চালু আছে: PBKDF2-SHA256 (৩,১০,০০০ ইটারেশন) + প্রতি সেভে নতুন IV সহ AES-256-GCM।',
        keyOwnershipRecovery:
          'অফলাইন মোডে মাস্টার পাসওয়ার্ড + রিকভারি কী, এবং Google মোডে ডিভাইস-আলাদা সেশন কী।',
        conflictHandling:
          'এনক্রিপ্টেড .msilock সিঙ্ক মার্জের মাধ্যমে ডিভাইসেই ম্যানুয়াল তুলনা ও মার্জ।',
        offlineBehavior:
          '১০০% অফলাইন-ফার্স্ট, নেটওয়ার্ক নির্ভরতা শূন্য।',
        accountSignIn:
          'ঐচ্ছিক: অফলাইন মোডে অ্যাকাউন্ট লাগে না; Google মোডে শুধু লোকাল সেশন ও প্রোফাইলের জন্য Firebase Auth ব্যবহৃত হয়।',
        deletionExport:
          'তাৎক্ষণিক লোকাল রিসেট ও এনক্রিপ্টেড .msilock এক্সপোর্ট/ইমপোর্ট; ক্লাউডে কোনো কপি থাকে না।',
        privacyTermsImpact:
          'বর্তমান /privacy এবং /terms-এর সাথে সম্পূর্ণ সামঞ্জস্যপূর্ণ — কোনো আইনি পরিবর্তনের প্রয়োজন নেই।',
        costBillingTriggers:
          'ব্যবহারকারী যতই বাড়ুক না কেন ক্লাউড স্টোরেজ ও ডেটাবেস খরচ ০ টাকা।',
        risksLimitations:
          'স্বয়ংক্রিয় মাল্টি-ডিভাইস সিঙ্ক নেই; ব্যাকআপ ছাড়া ফোন হারালে ক্লাউড থেকে ডেটা ফেরত পাওয়া যাবে না।',
      },
    ],
    recommendationTitle: 'ইঞ্জিনিয়ারিং সুপারিশ (এখনো চূড়ান্ত নয়)',
    recommendationBody:
      'আপনার চূড়ান্ত অনুমোদন না হওয়া পর্যন্ত লোকাল-অনলি ডিফল্ট রাখা নিরাপদ। ঐচ্ছিক মাল্টি-ডিভাইস সিঙ্ক চালু করতে চাইলে আপনার অগ্রাধিকার অনুযায়ী বেছে নিন:',
    recommendationBullets: [
      'বর্তমান Google সাইন-ইন দিয়ে সবচেয়ে মসৃণ অভিজ্ঞতা, Drive টোকেন ঝামেলাহীনতা ও অটোমেটিক কনফ্লিক্ট ট্রানজ্যাকশন চাইলে অপশন ক (msi-lock Firestore E2EE সিঙ্গেল-ব্লব) বেছে নিন — Spark ফ্রি টিয়ারে কঠোর সাইজ/রেট লিমিটসহ।',
      'ডেভেলপারের কোনো স্টোরেজ দায়িত্ব না রেখে ব্যবহারকারীর নিজের Drive কোটা ব্যবহার করতে চাইলে এবং Google OAuth রিভিউ করতে রাজি থাকলে অপশন খ (Google Drive appDataFolder) বেছে নিন।',
      'অপশন ক বা খ যেটাই নিন, আলাদা জিরো-নলেজ সিঙ্ক পাসফ্রেজ + রিকভারি কী বাধ্যতামূলক রাখুন যাতে Google বা Firebase কখনো ভল্ট পড়তে না পারে।',
    ],
    decisionQuestionsTitle: 'বাস্তবায়নের আগে আপনার কাছ থেকে যে ৫টি সিদ্ধান্ত প্রয়োজন',
    decisionQuestionsIntro:
      'আপনার নিশ্চিত অনুমোদন ছাড়া কোনো ক্লাউড সিঙ্ক, বিলিং বা প্রোভাইডার পরিবর্তন করা হবে না:',
    decisionQuestions: [
      '১. কোন অপশন চান: অপশন ক (Firestore E2EE ব্লব), অপশন খ (Google Drive appDataFolder), নাকি অপশন গ (শুধু লোকাল)?',
      '২. ক্লাউড ডিক্রিপশনের জন্য ব্যবহারকারীর নিজস্ব সিঙ্ক পাসফ্রেজ + রিকভারি কী (ভুলে গেলে উদ্ধার অসম্ভব, সত্যিকারের জিরো-নলেজ) অনুমোদন করেন কি?',
      '৩. ক্লাউড সিঙ্ক কি ডিফল্টভাবে বন্ধ থাকবে এবং সেটিংস থেকে ব্যবহারকারী নিজ ইচ্ছায় চালু করবেন?',
      '৪. অফলাইনে দুই ডিভাইসে পরিবর্তন হলে কনফ্লিক্ট কীভাবে সামলাতে চান: ব্যবহারকারীকে জিজ্ঞেস (লোকাল/রিমোট/মার্জ) নাকি নতুনটি অটো-মার্জ?',
      '৫. শুরুতে কি কঠোরভাবে $0 ফ্রি টিয়ারে (সাইজ/রেট সীমাসহ, Blaze ছাড়া) থাকতে চান?',
    ],
  },
  photoKey: {
    bannerTitle: 'শুধু সেটআপ গাইড ও প্রিভিউ — কোনো আসল ছবি সংরক্ষণ করা হয় না',
    bannerBody:
      'ফটো কী এখনো আসল ভল্ট আনলকের জন্য চালু করা হয়নি। এই গাইডটি ব্যাখ্যা করে কীভাবে ছবির বাইট থেকে অতিরিক্ত সিকিউরিটি কী তৈরি হয়, কেন সাধারণ এডিট বা শেয়ারিংয়ে এটি ভেঙে যায় এবং কীভাবে স্থায়ী লকআউট এড়াতে হয়।',
    visualTitle: 'কেন অবিকল মূল ফাইল বাইট জরুরি (ডামি উদাহরণ)',
    visualSubtitle:
      'ফটো কী ছবির মূল বাইনারি বাইটের SHA-256 হ্যাশ তৈরি করে আপনার পাসওয়ার্ডের সাথে অতিরিক্ত এনট্রপি যোগ করে। ১টি পিক্সেল বা EXIF বদলালেই হ্যাশ পুরোপুরি পাল্টে যায়।',
    visualOriginalTitle: 'ডামি মূল ছবি (sample_camera_01.jpg)',
    visualOriginalSub: 'অপরিবর্তিত মূল ফাইল · ২,৪১৮,৯১২ বাইট',
    visualOriginalHash: 'SHA-256: 9f4c2a18…e71b0d44',
    visualOriginalResult: 'হুবহু বাইট মিলেছে · কী ফ্যাক্টর তৈরি',
    visualAlteredTitle: 'রি-সেভড / WhatsApp / ক্রপড কপি',
    visualAlteredSub: 'কম্প্রেস বা EXIF বাদ দেওয়া · ৩১২,৪৮০ বাইট',
    visualAlteredHash: 'SHA-256: 3b81d0f2…44a9c610',
    visualAlteredResult: 'হ্যাশ মেলেনি · ভল্ট আনলক হবে না',
    stepsHeading: 'ধাপে ধাপে ফটো কী সেটআপ গাইড',
    steps: [
      {
        number: '১',
        title: 'ফটো কী কী করে এবং কী করে না তা জানুন',
        body: 'ফটো কী আপনার নির্বাচিত ছবির মূল বাইনারি ডেটার SHA-256 হ্যাশকে অতিরিক্ত সিকিউরিটি ফ্যাক্টর হিসেবে ব্যবহার করে। এটি ফেস রিকগনিশন, AI ছবি ম্যাচিং বা ক্লাউড ফটো স্টোরেজ ব্যবহার করে না এবং ছবি কখনো আপলোড হয় না।',
      },
      {
        number: '২',
        title: 'ব্যক্তিগত ও অনন্য মূল ছবি নির্বাচন করুন',
        body: 'নিজের ক্যামেরায় তোলা সাধারণ কিন্তু একান্ত ব্যক্তিগত একটি ছবি বেছে নিন। কখনো পাবলিক ওয়ালপেপার, মিম, প্রোফাইল ছবি বা ইন্টারনেট থেকে ডাউনলোড করা ছবি ব্যবহার করবেন না।',
      },
      {
        number: '৩',
        title: 'মূল ফাইলটি বাইট-টু-বাইট অবিকৃত রাখুন',
        body: 'একটি মাত্র বাইট বদলালেও SHA-256 হ্যাশ সম্পূর্ণ বদলে যায়। মেসেজিং অ্যাপ, ফটো এডিটর বা ক্লাউড স্টোরেজ সেভার ছবিটি পুনরায় এনকোড করে কী হিসেবে অকার্যকর করে দেয়।',
        warning:
          'কখনো কী ছবিটি WhatsApp, Messenger, কম্প্রেসড Telegram, স্ক্রিনশট, ক্রপ, Google Photos "Storage Saver" বা iCloud "Optimize Storage" দিয়ে পাঠাবেন বা রাখবেন না।',
      },
      {
        number: '৪',
        title: 'দুটি নিরাপদ অফলাইন স্থানে মূল ফাইলের ব্যাকআপ রাখুন',
        body: 'অপরিবর্তিত মূল ফাইলটি (যেমন ZIP আর্কাইভ বা এনক্রিপ্টেড USB ড্রাইভে) অন্তত দুটি অফলাইন জায়গায় সংরক্ষণ করুন যাতে গ্যালারি অ্যাপ চুপচাপ কম্প্রেস না করে।',
      },
      {
        number: '৫',
        title: 'মাস্টার পাসওয়ার্ড ও ২৪-অক্ষরের রিকভারি কী সবসময় সংরক্ষণ করুন',
        body: 'ফটো কী কেবল ঐচ্ছিক অতিরিক্ত সুরক্ষা স্তর হতে পারে—একমাত্র চাবি নয়। ছবি হারিয়ে বা বদলে গেলেও যেন ভল্ট উদ্ধার করা যায়, সেজন্য মাস্টার পাসওয়ার্ড ও ২৪-অক্ষরের রিকভারি কী সবসময় অফলাইনে নিরাপদ রাখুন।',
      },
    ],
    doTitle: 'করণীয় (নিরাপদ অভ্যাস)',
    dontTitle: 'বর্জনীয় (যেসব কারণে কী নষ্ট হয়)',
    doItems: [
      'অপরিবর্তিত মূল ফাইল (ক্যামেরা JPG/PNG) আলাদা ফোল্ডার বা ZIP আর্কাইভে রাখুন।',
      'ডিভাইস বদলাতে হলে শুধু USB কেবল, আনকম্প্রেসড ফাইল বা ZIP ট্রান্সফার ব্যবহার করুন।',
      'যেকোনো অতিরিক্ত আনলক ফ্যাক্টর চালুর আগে ২৪-অক্ষরের রিকভারি কী অফলাইনে লিখে রাখুন।',
      'অতিরিক্ত কপি মোছার আগে ব্যাকআপ ছবি দিয়ে আনলক পরীক্ষা করে নিন।',
    ],
    dontItems: [
      'WhatsApp, Messenger, Instagram বা কম্প্রেসড চ্যাটে কী ছবি পাঠাবেন না।',
      'কী ছবি ক্রপ, রোটেট, ফিল্টার, স্ক্রিনশট বা EXIF মেটাডেটা এডিট করবেন না।',
      'একমাত্র কপি হিসেবে Google Photos "Storage Saver" বা iCloud "Optimize Storage"-এর ওপর নির্ভর করবেন না।',
      'চোখে দেখতে এক মনে হলেও রি-সেভ করা ছবি কাজ করবে—এমনটা ভাববেন না।',
    ],
    lockoutTitle: 'ব্যর্থতা ও লকআউট রিকভারি নিয়ম',
    lockoutBody:
      'MSI LOCK জিরো-নলেজ ক্লায়েন্ট-সাইড এনক্রিপশন (PBKDF2-SHA256 ৩,১০,০০০ + AES-256-GCM) ব্যবহার করে বলে হারিয়ে যাওয়া ছবি কেউ উদ্ধার করতে পারবে না। ভবিষ্যতে ফটো কী চালু করা হলে আগে ২৪-অক্ষরের রিকভারি কী নিশ্চিত করা বাধ্যতামূলক থাকবে যাতে নষ্ট বা কম্প্রেসড ছবির কারণে কখনো স্থায়ী লকআউট না হয়।',
  },
  autofill: {
    bannerTitle: 'সম্ভাব্যতা অডিট ও সিমুলেটেড প্রিভিউ — ওয়েব PWA নেটিভ অটোফিল প্রোভাইডার হতে পারে না',
    bannerBody:
      'একটি ওয়েব অ্যাপ / PWA হিসেবে MSI LOCK নিজের ফর্মের autocomplete ঠিক করতে এবং সিমুলেটেড প্রিভিউ দেখাতে পারে, কিন্তু অপারেটিং সিস্টেম কোনো ওয়েবসাইট বা PWA-কে অন্য অ্যাপ বা সাইটের সিস্টেম-ওয়াইড অটোফিল প্রোভাইডার হতে দেয় না।',
    browserCheckHeading: 'লাইভ ব্রাউজার সক্ষমতা যাচাই (রিড-অনলি)',
    browserCheckNote: 'কোনো আসল পাসওয়ার্ড না পড়েই এই ব্রাউজারের স্ট্যান্ডার্ড ওয়েব API যাচাই করে।',
    capSecureContext: 'HTTPS / নিরাপদ কনটেক্সট',
    capCredentialsApi: 'navigator.credentials API',
    capPasswordCredential: 'PasswordCredential API (শুধু Chromium)',
    capPasskeysWebAuthn: 'PublicKeyCredential (WebAuthn / বায়োমেট্রিক)',
    capStandalonePwa: 'ইনস্টলড স্ট্যান্ডঅ্যালোন PWA মোড',
    capSystemProvider: 'OS অটোফিল প্রোভাইডার হিসেবে নিবন্ধন (PWA)',
    yesLabel: 'উপলব্ধ',
    noLabel: 'অনুপলব্ধ',
    matrixHeading: 'প্ল্যাটফর্ম সম্ভাব্যতা ম্যাট্রিক্স (Android / iOS / Web)',
    matrixIntro:
      'বর্তমান ওয়েব কোডবেসে আজ কী সম্ভব এবং কীসের জন্য নেটিভ মোবাইল অ্যাপ ও স্টোর অ্যাকাউন্ট লাগবে তার স্পষ্ট তালিকা।',
    labelVerdict: 'সম্ভাব্যতা',
    labelPwaReality: 'ওয়েব / PWA-তে আজ',
    labelNativeReq: 'নেটিভ অ্যাপের প্রয়োজন',
    labelMechanism: 'প্রযুক্তিগত প্রক্রিয়া',
    labelSecurity: 'সিকিউরিটি ও আস্থার শর্ত',
    labelApprovals: 'প্রয়োজনীয় অনুমোদন / অ্যাকাউন্ট',
    platforms: [
      {
        id: 'android',
        platform: 'Android',
        verdict: 'নেটিভ Android অ্যাপ / র‍্যাপারের মাধ্যমে সম্ভব',
        possibleInPwa:
          'PWA অন্য অ্যাপের লগইন ফর্ম পড়তে বা Android সিস্টেম সেভ/অটোফিল শিট দেখাতে পারে না। তবে MSI LOCK-এর নিজস্ব ফর্মে Chrome-এর বিল্ট-ইন অটোফিল স্ট্যান্ডার্ড autocomplete চিনতে পারে।',
        nativeRequirement:
          'নেটিভ Android অ্যাপ (Kotlin/Java অথবা নেটিভ AutofillService মডিউলসহ Capacitor/TWA র‍্যাপার), যা Google Play বা APK-তে দিতে হবে।',
        mechanism:
          'Android Autofill Framework (AutofillService + SaveInfo) ও Credential Manager API, এবং msilock.vercel.app-কে অ্যাপ সাইনিং SHA-256-এর সাথে যুক্ত করতে /.well-known/assetlinks.json।',
        securityNotes:
          'ব্যবহারকারীকে Android Settings → Autofill service থেকে MSI LOCK চালু করতে হবে; বায়োমেট্রিক/ভল্ট কী ছাড়া লক থাকবে; ফিশিং ঠেকাতে কঠোর প্যাকেজ/ডোমেইন যাচাই।',
        approvalsNeeded:
          'Google Play Console ডেভেলপার অ্যাকাউন্ট, Android সাইনিং কী, প্রাইভেসি পলিসি ও Data Safety ঘোষণা এবং ব্যবহারকারীর OS সেটিংস অনুমোদন।',
      },
      {
        id: 'ios',
        platform: 'iOS / iPadOS',
        verdict: 'নেটিভ iOS অ্যাপ + এক্সটেনশনের মাধ্যমে সম্ভব',
        possibleInPwa:
          'Safari/iOS PWA অন্য ওয়েবসাইট বা iOS অ্যাপের ক্রেডেনশিয়াল প্রোভাইডার হতে পারে না। WebKit/Safari-তে PasswordCredential API সমর্থিত নয়।',
        nativeRequirement:
          'Xcode-এ তৈরি নেটিভ iOS অ্যাপ (Swift বা Capacitor র‍্যাপার) যাতে AutoFill Credential Provider App Extension থাকবে।',
        mechanism:
          'AuthenticationServices (ASCredentialProviderViewController + ASCredentialIdentityStore), /.well-known/apple-app-site-association (AASA) এবং autofill-credential-provider এনটাইটেলমেন্ট।',
        securityNotes:
          'Face ID / Touch ID সুরক্ষিত শেয়ার্ড Keychain App Group, কঠোর ডোমেইন যাচাই এবং এক্সটেনশনে শূন্য প্লেইনটেক্সট সংরক্ষণ।',
        approvalsNeeded:
          'পেইড Apple Developer Program মেম্বারশিপ ($৯৯/বছর), Apple এনটাইটেলমেন্ট, App Store রিভিউ এবং iOS Settings → AutoFill & Passwords অনুমোদন।',
      },
      {
        id: 'web',
        platform: 'Web / ডেস্কটপ ও মোবাইল ব্রাউজার (PWA)',
        verdict: 'শুধু নিজস্ব ডোমেইনের ফর্ম সিম্যান্টিকস (সিস্টেম অটোফিল নয়)',
        possibleInPwa:
          'স্ট্যান্ডার্ড HTML autocomplete অ্যাট্রিবিউট (username, current-password, new-password, email, one-time-code) ব্যবহার করা যায় এবং পরে ডেস্কটপ ব্রাউজারের জন্য আলাদা ব্রাউজার এক্সটেনশন বানানো সম্ভব।',
        nativeRequirement:
          'অন্যান্য ওয়েবসাইটে ডেস্কটপ অটোফিলের জন্য আলাদা Browser Extension (Chrome Web Store, Firefox Add-ons, Edge, Safari Web Extension) প্রয়োজন।',
        mechanism:
          'HTML autocomplete ও ব্রাউজার সেভ হিউরিস্টিক; Web Credential Management API (PasswordCredential) শুধু Chromium-এ এবং কেবল MSI LOCK-এর নিজের অরিজিনেই সীমাবদ্ধ।',
        securityNotes:
          'ব্রাউজারের same-origin বিচ্ছিন্নতা কোনো ওয়েবসাইটকে অন্য ডোমেইনের পাসওয়ার্ড পড়তে বা পূরণ করতে দেয় না—যা ব্যবহারকারীর নিরাপত্তার জন্যই।',
        approvalsNeeded:
          'HTML autocomplete উন্নতির জন্য কোনো পেইড অ্যাকাউন্ট লাগে না; ডেস্কটপ ব্রাউজার এক্সটেনশনের জন্য এক্সটেনশন স্টোর অ্যাকাউন্ট ও রিভিউ প্রয়োজন।',
      },
    ],
    securityHeading: 'ভবিষ্যৎ অটোফিলের মূল সিকিউরিটি শর্ত',
    securityBullets: [
      'OS অটোফিল ক্যাশ বা এক্সটেনশন স্টোরেজে কখনো প্লেইনটেক্সট পাসওয়ার্ড রাখা যাবে না—শুধু বায়োমেট্রিক বা ভল্ট কী দিয়ে আনলক হলেই ব্যবহার।',
      'নকল ফিশিং সাইট ও ক্ষতিকর অ্যাপ আটকাতে কঠোর ডোমেইন/প্যাকেজ মিল (HTTPS + Digital Asset Links / AASA)।',
      'পাসওয়ার্ড বসানো বা সেভ করার আগে ব্যবহারকারীর স্পষ্ট ট্যাপ/সম্মতি—পেজ লোডে নীরবে ইনজেকশন নয়।',
      'MSI LOCK-এর নিজের আনলক সিক্রেট এবং সংরক্ষিত সাইট লগইনের মধ্যে পরিষ্কার বিচ্ছিন্নতা।',
    ],
    nextStepsHeading: 'নেটিভ অটোফিলের জন্য পরবর্তী ধাপ ও প্রয়োজনীয় অনুমোদন',
    nextStepsBullets: [
      '১. প্রথমে টার্গেট প্ল্যাটফর্ম ঠিক করুন: Android নেটিভ র‍্যাপার, iOS নেটিভ অ্যাপ + এক্সটেনশন, নাকি ডেস্কটপ ব্রাউজার এক্সটেনশন।',
      '২. প্রয়োজনীয় বাহ্যিক অ্যাকাউন্ট অনুমোদন করুন (Android-এর জন্য Google Play Console; iOS-এর জন্য Apple Developer Program; ডেস্কটপের জন্য Chrome Web Store)।',
      '৩. নেটিভ অ্যাপ ID ও সাইনিং ফিঙ্গারপ্রিন্ট তৈরি হলে /.well-known/assetlinks.json এবং /.well-known/apple-app-site-association যুক্ত করুন।',
    ],
    simHeading: 'সিমুলেটেড ওয়েব সেভ-প্রম্পট প্রিভিউ (শুধু ডামি ডেটা)',
    simSubtitle:
      'স্ট্যান্ডার্ড HTML autocomplete ফর্ম এবং ইন-অ্যাপ সিমুলেটেড সেভ-প্রম্পট UX দেখায়—শুধু মেমরিতে কাল্পনিক ডামি লগইন দিয়ে।',
    simDisclaimer:
      'সিমুলেটেড প্রিভিউ — সিস্টেম অটোফিল প্রোভাইডার নয়। আপনার আসল ভল্ট বা ব্রাউজার পাসওয়ার্ড ম্যানেজারে কিছু সেভ হবে না।',
    simSiteLabel: 'ডেমো সাইট (কাল্পনিক)',
    simUsernameLabel: 'ইউজারনেম / ইমেইল',
    simPasswordLabel: 'পাসওয়ার্ড',
    simFillDummyBtn: 'ডামি লগইন বসান',
    simSubmitBtn: 'সাইন-ইন ও সেভ প্রম্পট পরীক্ষা',
    simPromptSaveTitle: 'সিমুলেটেড প্রম্পট: প্রিভিউতে ডামি লগইন সেভ করবেন?',
    simPromptUpdateTitle: 'সিমুলেটেড প্রম্পট: প্রিভিউতে ডামি পাসওয়ার্ড আপডেট করবেন?',
    simPromptBody: 'নেটিভ অটোফিল অ্যাপ বা ব্রাউজার এক্সটেনশনে যাচাইকৃত সাইটে সাইন-ইনের পর এই ধরনের প্রম্পট আসে।',
    simAlreadySavedMsg: 'এই অস্থায়ী প্রিভিউ সেশনে ইতিমধ্যেই সংরক্ষিত আছে (কোনো ডুপ্লিকেট প্রম্পট আসেনি)।',
    simSaveBtn: 'প্রিভিউতে সেভ',
    simNotNowBtn: 'এখন নয়',
    simNeverBtn: 'এই ডেমোর জন্য নয়',
    simSavedNotice: 'শুধু অস্থায়ী প্রিভিউ মেমরিতে সেভ হয়েছে (বন্ধ করলে মুছে যাবে)।',
    simDismissedNotice: 'প্রম্পট বাতিল করা হয়েছে (কিছু সেভ হয়নি)।',
    simNeverNotice: 'এই প্রিভিউ সেশনে কাল্পনিক ডেমো সাইটের জন্য প্রম্পট বন্ধ করা হয়েছে।',
    simStoredCountLabel: 'RAM-এ ডামি প্রিভিউ এন্ট্রি',
    simClearStoredBtn: 'প্রিভিউ RAM মুছুন',
  },
};

export function getRoadmapPreviewContent(language: AppLanguage): RoadmapPreviewContent {
  return language === 'bn' ? BN_CONTENT : EN_CONTENT;
}
