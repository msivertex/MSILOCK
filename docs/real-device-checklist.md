# MSI LOCK — iPhone Real-Device Test Checklist (English + বাংলা)

**App / অ্যাপ:** MSI LOCK v1.1.0 (`Schema v5`, `PBKDF2-SHA256 310,000`, `AES-256-GCM`)  
**Positioning / অবস্থান:** `Offline · Local Vault` / `অফলাইন · লোকাল ভল্ট`  
**Owner / স্বত্বাধিকারী:** MSI Vertex — Founder/Owner: MD Shariful Islam  
**Support / সহায়তা:** `msifounder@gmail.com`

---

> ## SAFETY WARNING / নিরাপত্তা সতর্কতা (READ FIRST / আগে পড়ুন)
>
> - **EN:** Use **DUMMY TEST DATA ONLY**. Do **NOT** unlock, edit, reset, or overwrite your real vault during testing. Never enter real passwords, banking credentials, live 2FA secrets, or real Recovery Keys. **Never share** any Master Password, Recovery Key, backup passphrase, or secret in screenshots, screen recordings, or emails to `msifounder@gmail.com`.
> - **বাংলা:** শুধুমাত্র **ডামি টেস্ট ডেটা (DUMMY DATA)** ব্যবহার করুন। টেস্ট করার সময় আপনার আসল ভল্ট আনলক, পরিবর্তন, রিসেট বা ওভাররাইট **করবেন না**। কখনোই আসল পাসওয়ার্ড, ব্যাংক তথ্য, আসল 2FA সিক্রেট বা আসল রিকভারি কী দেবেন না। স্ক্রিনশট, স্ক্রিন রেকর্ডিং বা `msifounder@gmail.com`-এ পাঠানো ইমেইলে **কখনোই** মাস্টার পাসওয়ার্ড, রিকভারি কী বা কোনো গোপন তথ্য শেয়ার করবেন না।

---

## Test Session Info / টেস্ট সেশনের তথ্য

- **Device Model / ডিভাইস মডেল (e.g., iPhone 15):** ________________________
- **iOS Version / iOS সংস্করণ:** ________________________
- **Browser / Mode (Safari vs Installed PWA):** ________________________
- **Date / তারিখ:** ________________________
- **Tester / টেস্টার:** MD Shariful Islam

### Suggested Dummy Test Fixtures / প্রস্তাবিত ডামি টেস্ট ডেটা
- **Dummy Master Password:** `Dummy-Vault-Test#2026!`
- **Dummy Backup Passphrase:** `Dummy-Backup-Pass#2026!`
- **Dummy Valid 2FA QR URI (RFC 6238 standard test vector):**  
  `otpauth://totp/DummyOrg:test@example.test?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=DummyOrg&algorithm=SHA1&digits=6&period=30`
- **Dummy Invalid 2FA QR URI (for error test):**  
  `otpauth://hotp/DummyBad:test@example.test?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ`

---

## Section 1: Camera QR Scan for 2FA / সেকশন ১: ক্যামেরা দিয়ে 2FA QR স্ক্যান

### 1.1 Camera Permission Prompt / ক্যামেরা অনুমতির পপ-আপ
- **Steps (EN):** Open **2FA Authenticator** → tap **Add 2FA** → tap **Scan QR Code** for the first time.
- **ধাপসমূহ (বাংলা):** **2FA প্রমাণীকরণ** খুলুন → **2FA যোগ করুন** ট্যাপ করুন → প্রথমবার **QR কোড স্ক্যান করুন** ট্যাপ করুন।
- **Expected Result (EN):** iOS Safari/PWA shows the native camera permission prompt; granting permission opens the live rear camera viewfinder smoothly.
- **প্রত্যাশিত ফলাফল (বাংলা):** iOS-এর ক্যামেরা অনুমতির পপ-আপ দেখাবে; অনুমতি দিলে পেছনের ক্যামেরার লাইভ ভিউফাইন্ডার চালু হবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 1.2 Permission Deny + Retry & Image Upload Fallback / অনুমতি বাতিল, পুনরায় চেষ্টা ও ছবি আপলোড ফলব্যাক
- **Steps (EN):** Deny camera permission → observe inline bilingual guidance → re-enable permission in iOS Settings / Safari AA menu → tap Retry (or test **Upload QR Image** with a dummy QR screenshot).
- **ধাপসমূহ (বাংলা):** ক্যামেরার অনুমতি বাতিল করুন → বাংলা/ইংরেজি নির্দেশনা দেখুন → iOS সেটিংস বা সাফারি মেনু থেকে অনুমতি চালু করে আবার চেষ্টা করুন (অথবা ডামি QR ছবি আপলোড করে যাচাই করুন)।
- **Expected Result (EN):** Clear denied message appears without crashing; retrying after allowing works, and offline QR image upload decodes the dummy QR cleanly.
- **প্রত্যাশিত ফলাফল (বাংলা):** অ্যাপ ক্র্যাশ না করে স্পষ্ট বার্তা দেখাবে; অনুমতি দিয়ে পুনরায় চেষ্টা করলে কাজ করবে এবং ছবি আপলোড দিয়েও ডামি QR ডিকোড হবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 1.3 Scan Valid Dummy 2FA QR Code / বৈধ ডামি 2FA QR কোড স্ক্যান
- **Steps (EN):** Point the scanner at a QR generated from the **Dummy Valid 2FA QR URI** above (on another screen) and save the dummy 2FA account.
- **ধাপসমূহ (বাংলা):** অন্য স্ক্রিনে দেখানো উপরের **ডামি বৈধ 2FA QR** স্ক্যান করুন এবং ডামি অ্যাকাউন্টটি সংরক্ষণ করুন।
- **Expected Result (EN):** Issuer (`DummyOrg`), account label (`test@example.test`), and parameters auto-fill accurately; live 6-digit TOTP code ticks every 30 seconds.
- **প্রত্যাশিত ফলাফল (বাংলা):** ইসুয়ার (`DummyOrg`), অ্যাকাউন্ট লেবেল ও সেটিংস স্বয়ংক্রিয়ভাবে পূরণ হবে এবং ৩০ সেকেন্ড পরপর ৬-অঙ্কের কোড আপডেট হবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 1.4 Wrong / Unsupported QR Error Handling / ভুল বা অসমর্থিত QR এরর যাচাই
- **Steps (EN):** Scan a plain website QR (e.g., `https://example.com`) and then the **Dummy Invalid 2FA QR URI** (`otpauth://hotp/...`).
- **ধাপসমূহ (বাংলা):** একটি সাধারণ ওয়েবসাইট QR (`https://example.com`) এবং তারপর **ডামি অবৈধ QR** (`otpauth://hotp/...`) স্ক্যান করুন।
- **Expected Result (EN):** Clear localized error appears explaining the QR is invalid or unsupported (HOTP rejected); no broken account is saved.
- **প্রত্যাশিত ফলাফল (বাংলা):** সঠিক ভাষায় স্পষ্ট এরর বার্তা দেখাবে (HOTP/অবৈধ QR বাতিল হবে) এবং কোনো ত্রুটিপূর্ণ অ্যাকাউন্ট সেভ হবে না।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

---

## Section 2: Face ID / Biometric Unlock / সেকশন ২: Face ID / বায়োমেট্রিক আনলক

> **Platform Note / প্ল্যাটফর্ম নোট:** WebAuthn PRF hardware key-derivation support varies by iOS/Safari version and standalone PWA context. MSI LOCK supports both PRF-wrapped unlock and verified platform-authenticator session fallback, while keeping Master Password always available.  
> iOS/সাফারি সংস্করণ ও PWA মোড ভেদে WebAuthn PRF সমর্থন ভিন্ন হতে পারে। MSI LOCK উভয় ক্ষেত্রেই নিরাপদে কাজ করে এবং মাস্টার পাসওয়ার্ড সবসময় চালু থাকে।

### 2.1 Enable Face ID / Biometric Unlock in Settings / সেটিংস থেকে বায়োমেট্রিক চালু করা
- **Steps (EN):** Unlock dummy vault → go to **Settings → Security → Biometric Unlock** → tap Enable and complete the iOS Face ID prompt.
- **ধাপসমূহ (বাংলা):** ডামি ভল্ট আনলক করুন → **সেটিংস → নিরাপত্তা → বায়োমেট্রিক আনলক** → চালু করুন ট্যাপ করে iOS Face ID সম্পন্ন করুন।
- **Expected Result (EN):** Face ID enrollment succeeds cleanly (or shows a clear unsupported message if WebAuthn platform authenticator is unavailable in that context). Note whether PRF or standard session-gate mode is active.
- **প্রত্যাশিত ফলাফল (বাংলা):** Face ID সফলভাবে যুক্ত হবে (অথবা অসমর্থিত হলে স্পষ্ট বার্তা দেখাবে)। কোন মোডে চালু হলো তা নোটে লিখুন।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 2.2 Lock & Unlock with Face ID / লক করে Face ID দিয়ে আনলক
- **Steps (EN):** Tap **Lock Vault** → on the Lock Screen, tap the **Biometric / Face ID** unlock button and authenticate with Face ID.
- **ধাপসমূহ (বাংলা):** **ভল্ট লক করুন** ট্যাপ করুন → লক স্ক্রিনে **বায়োমেট্রিক / Face ID** বোতামে ট্যাপ করে আনলক করুন।
- **Expected Result (EN):** Vault unlocks cleanly back to the dummy entries without freezing or looping.
- **প্রত্যাশিত ফলাফল (বাংলা):** কোনো আটকে যাওয়া বা লুপ ছাড়াই ডামি ভল্ট স্বাভাবিকভাবে আনলক হবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 2.3 Cancel Face ID Prompt → Fallback to Master Password / Face ID বাতিল করে মাস্টার পাসওয়ার্ডে ফেরা
- **Steps (EN):** Lock vault → tap Face ID unlock → tap **Cancel** on the iOS Face ID sheet → enter the dummy Master Password to unlock.
- **ধাপসমূহ (বাংলা):** ভল্ট লক করুন → Face ID আনলক ট্যাপ করে iOS পপ-আপে **Cancel** চাপুন → ডামি মাস্টার পাসওয়ার্ড দিয়ে আনলক করুন।
- **Expected Result (EN):** Cancellation returns cleanly to the Lock Screen with no crash or false lockout; Master Password unlocks normally.
- **প্রত্যাশিত ফলাফল (বাংলা):** কোনো ক্র্যাশ বা অকারণ লকআউট ছাড়াই লক স্ক্রিনে ফিরবে এবং মাস্টার পাসওয়ার্ড দিয়ে স্বাভাবিকভাবে আনলক হবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 2.4 Failed Face ID Attempt → Safe Master Password Fallback / ব্যর্থ Face ID-র পর মাস্টার পাসওয়ার্ড ফলব্যাক
- **Steps (EN):** Lock vault → trigger Face ID while looking away / covering Face ID sensor until it fails → unlock using the dummy Master Password.
- **ধাপসমূহ (বাংলা):** ভল্ট লক করুন → ক্যামেরা ঢেকে রেখে Face ID ব্যর্থ হতে দিন → এরপর ডামি মাস্টার পাসওয়ার্ড দিয়ে আনলক করুন।
- **Expected Result (EN):** Clear fallback error appears, vault stays locked until verified, and Master Password unlocks with zero data loss.
- **প্রত্যাশিত ফলাফল (বাংলা):** স্পষ্ট এরর বার্তা দেখাবে, ভল্ট লক থাকবে এবং মাস্টার পাসওয়ার্ড দিয়ে কোনো ডেটা হারানো ছাড়াই আনলক হবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

---

## Section 3: PWA Install + Offline Reopen / সেকশন ৩: PWA ইনস্টল ও অফলাইনে পুনরায় খোলা

### 3.1 Add to Home Screen (iOS Safari) / হোম স্ক্রিনে যোগ করা (iOS Safari)
- **Steps (EN):** Open MSI LOCK in iOS Safari → tap the **Share** button → tap **Add to Home Screen** → confirm icon (`MSI LOCK`) and launch from Home Screen.
- **ধাপসমূহ (বাংলা):** iOS সাফারিতে MSI LOCK খুলুন → **Share** বোতামে ট্যাপ করুন → **Add to Home Screen** চাপুন → হোম স্ক্রিন আইকন থেকে অ্যাপ খুলুন।
- **Expected Result (EN):** App opens in standalone full-screen mode (no Safari URL bar), respects iPhone notch/safe-area top & bottom spacing, and displays the MSI LOCK icon cleanly.
- **প্রত্যাশিত ফলাফল (বাংলা):** সাফারির অ্যাড্রেস বার ছাড়াই স্ট্যান্ডঅ্যালোন মোডে খুলবে, উপরের নচ ও নিচের সেফ-এরিয়া ঠিক থাকবে এবং আইকন স্পষ্ট দেখাবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 3.2 Airplane Mode Reopen / এয়ারপ্লেন মোডে পুনরায় খোলা
- **Steps (EN):** Close the installed PWA completely from the App Switcher → turn **Airplane Mode ON** (Wi-Fi + Cellular OFF) → reopen MSI LOCK from the Home Screen icon.
- **ধাপসমূহ (বাংলা):** অ্যাপ-সুইচার থেকে PWA পুরোপুরি বন্ধ করুন → **Airplane Mode চালু** করুন (Wi-Fi ও মোবাইল ডেটা বন্ধ) → হোম স্ক্রিন থেকে MSI LOCK আবার খুলুন।
- **Expected Result (EN):** App boots offline from Service Worker precache with no blank screen or network error page; Lock Screen shows `Offline · Local Vault` (EN) or `অফলাইন · লোকাল ভল্ট` (বাংলা).
- **প্রত্যাশিত ফলাফল (বাংলা):** কোনো সাদা স্ক্রিন বা নেটওয়ার্ক এরর ছাড়াই অফলাইনে চালু হবে এবং লক স্ক্রিনে `Offline · Local Vault` / `অফলাইন · লোকাল ভল্ট` দেখাবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 3.3 Offline Data Persistence & CRUD / অফলাইনে ডেটা সংরক্ষণ যাচাই
- **Steps (EN):** While still in Airplane Mode, unlock the dummy vault → confirm previously saved dummy entries & 2FA codes exist → create one new dummy note → close and reopen the PWA offline.
- **ধাপসমূহ (বাংলা):** এয়ারপ্লেন মোডেই ডামি ভল্ট আনলক করুন → আগের ডামি এন্ট্রি ও 2FA আছে কিনা দেখুন → একটি নতুন ডামি নোট যোগ করুন → অ্যাপ বন্ধ করে আবার অফলাইনে খুলুন।
- **Expected Result (EN):** All existing and newly created dummy data persists locally in IndexedDB with zero network calls.
- **প্রত্যাশিত ফলাফল (বাংলা):** আগের ও নতুন সব ডামি ডেটা কোনো নেটওয়ার্ক ছাড়াই ডিভাইসের IndexedDB-তে সংরক্ষিত থাকবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 3.4 Network Reconnect & Update Behavior / নেটওয়ার্ক ফেরা ও আপডেট আচরণ
- **Steps (EN):** Turn **Airplane Mode OFF** → reopen MSI LOCK → confirm vault stays intact and app loads smoothly without wiping local IndexedDB data.
- **ধাপসমূহ (বাংলা):** **Airplane Mode বন্ধ** করুন → MSI LOCK পুনরায় খুলুন → লোকাল ভল্ট অক্ষত আছে এবং অ্যাপ স্বাভাবিকভাবে লোড হচ্ছে তা নিশ্চিত করুন।
- **Expected Result (EN):** Service Worker checks cleanly in the background without losing local dummy vault records or forcing unexpected reset.
- **প্রত্যাশিত ফলাফল (বাংলা):** ব্যাকগ্রাউন্ডে সার্ভিস ওয়ার্কার স্বাভাবিকভাবে কাজ করবে এবং কোনো ডামি ডেটা মুছবে না বা রিসেট হবে না।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

---

## Section 4: Clipboard Copy + Auto-Clear / সেকশন ৪: ক্লিপবোর্ড কপি ও অটো-ক্লিয়ার

### 4.1 Copy Dummy Password & TOTP Code / ডামি পাসওয়ার্ড ও 2FA কোড কপি
- **Steps (EN):** Set Clipboard Auto-Clear in Settings to **15s** (or 30s) → copy a dummy password from Entry Detail, paste into iOS Notes → then copy a dummy 6-digit TOTP code and paste into iOS Notes.
- **ধাপসমূহ (বাংলা):** সেটিংসে ক্লিপবোর্ড অটো-ক্লিয়ার **১৫ সেকেন্ড** (বা ৩০ সেকেন্ড) সেট করুন → এন্ট্রি ডিটেইল থেকে ডামি পাসওয়ার্ড কপি করে iOS Notes-এ পেস্ট করুন → এরপর ডামি 2FA কোড কপি ও পেস্ট করুন।
- **Expected Result (EN):** Exact dummy password and exact 6-digit TOTP code paste accurately, and the copy toast shows the auto-clear countdown.
- **প্রত্যাশিত ফলাফল (বাংলা):** হুবহু ডামি পাসওয়ার্ড ও ৬-অঙ্কের কোড পেস্ট হবে এবং কপি টোস্টে অটো-ক্লিয়ার সময় দেখাবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 4.2 Wait Auto-Clear Interval (Foreground) / অটো-ক্লিয়ার সময় অপেক্ষা করে পুনরায় পেস্ট
- **Steps (EN):** Copy a dummy password → stay on MSI LOCK until the 15s/30s auto-clear toast appears → switch to iOS Notes and tap **Paste**.
- **ধাপসমূহ (বাংলা):** ডামি পাসওয়ার্ড কপি করুন → ১৫/৩০ সেকেন্ড পূর্ণ হয়ে অটো-ক্লিয়ার টোস্ট দেখা পর্যন্ত MSI LOCK-এ থাকুন → iOS Notes-এ গিয়ে **Paste** চাপুন।
- **Expected Result (EN):** Clipboard is cleared (pasting yields empty or no dummy secret), OR if iOS blocks silent clipboard clear, the fallback notice toast is shown clearly.
- **প্রত্যাশিত ফলাফল (বাংলা):** ক্লিপবোর্ড মুছে যাবে (ডামি পাসওয়ার্ড পেস্ট হবে না), অথবা iOS ব্লক করলে স্পষ্ট ফলব্যাক সতর্কতা টোস্ট দেখাবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 4.3 iOS Background Clipboard Limitation Check / iOS ব্যাকগ্রাউন্ড ক্লিপবোর্ড সীমাবদ্ধতা যাচাই
- **Steps (EN):** Copy a dummy password → immediately switch away to another app for 30+ seconds → paste in iOS Notes → return to MSI LOCK and note behavior.
- **ধাপসমূহ (বাংলা):** ডামি পাসওয়ার্ড কপি করে সাথে সাথে অন্য অ্যাপে যান এবং ৩০+ সেকেন্ড অপেক্ষা করুন → iOS Notes-এ পেস্ট করুন → MSI LOCK-এ ফিরে আচরণ নোট করুন।
- **Expected Result (EN):** Document iOS's actual behavior honestly (iOS Safari/WebKit frequently suspends background timers and restricts background `navigator.clipboard.writeText('')`). Confirm no crash occurs when returning.
- **প্রত্যাশিত ফলাফল (বাংলা):** ব্যাকগ্রাউন্ডে iOS টাইমার ও ক্লিপবোর্ড সীমাবদ্ধতার প্রকৃত আচরণ নোটে লিখুন এবং ফিরে এলে অ্যাপ ক্র্যাশ করে না তা নিশ্চিত করুন।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

---

## Section 5: App-Switcher & Lock Behavior / সেকশন ৫: অ্যাপ-সুইচার ও লক আচরণ

### 5.1 App-Switcher Snapshot Privacy / অ্যাপ-সুইচার প্রিভিউ গোপনীয়তা
- **Steps (EN):** Open a dummy entry with revealed password or live 2FA codes → swipe up into the iOS App Switcher and inspect the preview card.
- **ধাপসমূহ (বাংলা):** ডামি এন্ট্রির পাসওয়ার্ড বা 2FA কোড খোলা অবস্থায় iOS অ্যাপ-সুইচারে যান এবং প্রিভিউ কার্ডটি দেখুন।
- **Expected Result (EN):** Revealed secrets auto-mask on `visibilitychange`/blur, reducing exposure in the switcher thumbnail (note any iOS snapshot timing nuance in Notes).
- **প্রত্যাশিত ফলাফল (বাংলা):** অ্যাপ ব্যাকগ্রাউন্ডে গেলে গোপন তথ্য স্বয়ংক্রিয়ভাবে মাস্ক হয়ে যায় (iOS স্ন্যাপশট টাইমিংয়ের কোনো বিশেষত্ব থাকলে নোটে লিখুন)।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 5.2 Auto-Lock Idle Timing / অটো-লক টাইমার যাচাই
- **Steps (EN):** Set **Settings → Auto-lock** to **1 minute** → leave the dummy vault idle (or lock iPhone screen for > 65 seconds) → return to MSI LOCK.
- **ধাপসমূহ (বাংলা):** **সেটিংস → অটো-লক** **১ মিনিট** সেট করুন → ১ মিনিটের বেশি নিষ্ক্রিয় রাখুন বা ফোন লক করে ৬৫+ সেকেন্ড পর ফিরে আসুন।
- **Expected Result (EN):** Vault is automatically locked and requires Master Password (or Face ID) to reopen.
- **প্রত্যাশিত ফলাফল (বাংলা):** ভল্ট স্বয়ংক্রিয়ভাবে লক হয়ে যাবে এবং পুনরায় আনলক করতে হবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 5.3 `lockOnHide` OFF (Default) vs ON / ব্যাকগ্রাউন্ডে লক (`lockOnHide`) OFF বনাম ON
- **Steps (EN):** First confirm `lockOnHide` defaults to **OFF** on a fresh dummy vault: switch to another app for 5 seconds and return (should remain unlocked). Next toggle `lockOnHide` **ON** in Settings: switch to another app and immediately return.
- **ধাপসমূহ (বাংলা):** প্রথমে নিশ্চিত করুন নতুন ডামি ভল্টে `lockOnHide` ডিফল্টভাবে **OFF** আছে: ৫ সেকেন্ড অন্য অ্যাপে গিয়ে ফিরে আসুন (আনলক থাকার কথা)। এরপর সেটিংসে `lockOnHide` **ON** করে অন্য অ্যাপে গিয়ে সাথে সাথে ফিরে আসুন।
- **Expected Result (EN):** With `lockOnHide` OFF, brief app switches keep the vault open until idle timeout; with `lockOnHide` ON, returning immediately shows the Lock Screen requiring unlock.
- **প্রত্যাশিত ফলাফল (বাংলা):** OFF অবস্থায় স্বল্প সময় পর ফিরলে ভল্ট খোলা থাকবে; ON অবস্থায় ফিরলেই সাথে সাথে লক স্ক্রিন দেখাবে ও আনলক চাইবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

---

## Section 6: Bangla/English + Light/Dark + Large Dynamic Type / সেকশন ৬: বাংলা/ইংরেজি + লাইট/ডার্ক + বড় ফন্ট যাচাই

### 6.1 EN ↔ বাংলা & Light ↔ Dark Spot Check / ভাষা ও থিম পরিবর্তন যাচাই
- **Steps (EN):** Toggle **English ↔ বাংলা** and **Light ↔ Dark** across Lock Screen, Home, Entry Detail, 2FA, Backup, Local Sync, Settings (including About & Privacy/Terms/Support modals).
- **ধাপসমূহ (বাংলা):** লক স্ক্রিন, হোম, এন্ট্রি ডিটেইল, 2FA, ব্যাকআপ, লোকাল সিঙ্ক এবং সেটিংস (সম্পর্কে ও গোপনীয়তা/শর্তাবলি/সহায়তা মডালসহ) জুড়ে **English ↔ বাংলা** এবং **Light ↔ Dark** বদলে দেখুন।
- **Expected Result (EN):** No unintended mixed-language labels, readable contrast in both Light and Dark themes, exact `Offline · Local Vault` / `অফলাইন · লোকাল ভল্ট` badge, and owner info (`MSI Vertex`, `MD Shariful Islam`, `msifounder@gmail.com`) displays cleanly.
- **প্রত্যাশিত ফলাফল (বাংলা):** অপ্রত্যাশিত মিশ্র ভাষা থাকবে না, লাইট ও ডার্ক উভয় থিমে কনট্রাস্ট স্পষ্ট থাকবে, অফলাইন ব্যাজ ও স্বত্বাধিকারী তথ্য (`MSI Vertex`, `MD Shariful Islam`, `msifounder@gmail.com`) ঠিকভাবে দেখাবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 6.2 iOS Larger Text / Dynamic Type Spot Check / iOS বড় ফন্ট (Dynamic Type) যাচাই
- **Steps (EN):** In iPhone **Settings → Accessibility → Display & Text Size → Larger Text**, increase text size significantly → inspect Entry Detail (with long Bangla title/URL/notes), Lock Screen, and Settings in both বাংলা and English.
- **ধাপসমূহ (বাংলা):** iPhone-এর **Settings → Accessibility → Display & Text Size → Larger Text** থেকে ফন্ট বড় করুন → বাংলা ও ইংরেজি উভয় ভাষায় এন্ট্রি ডিটেইল (দীর্ঘ বাংলা শিরোনাম/URL/নোটসহ), লক স্ক্রিন ও সেটিংস পরীক্ষা করুন।
- **Expected Result (EN):** No horizontal page overflow, no clipped Bangla conjuncts (যুক্তবর্ণ), no overlapping buttons, and all action buttons remain comfortably tappable (≥ 44px).
- **প্রত্যাশিত ফলাফল (বাংলা):** কোনো আনুভূমিক ওভারফ্লো, কাটা বাংলা যুক্তবর্ণ বা বোতামের ওভারল্যাপ থাকবে না; সব বোতাম সহজে ট্যাপ করা যাবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

---

## Section 7: Files Backup Export/Import, CSV Import + Undo & Multiple Linked 2FA / সেকশন ৭: Files ব্যাকআপ, CSV ইমপোর্ট ও আনডু, এবং একাধিক যুক্ত 2FA

### 7.1 Backup Export & Import/Merge via iOS Files / iOS Files দিয়ে ব্যাকআপ এক্সপোর্ট ও ইমপোর্ট/মার্জ
- **Steps (EN):** Go to **Backup & Recovery** → export an encrypted dummy `.msi-lock.json` backup with `Dummy-Backup-Pass#2026!` → save to iOS **Files** → modify/delete one dummy entry → re-import the file from iOS Files using **Merge** preview and confirm.
- **ধাপসমূহ (বাংলা):** **ব্যাকআপ ও রিকভারি**-তে গিয়ে `Dummy-Backup-Pass#2026!` দিয়ে ডামি `.msi-lock.json` ব্যাকআপ iOS **Files**-এ সেভ করুন → একটি ডামি এন্ট্রি মুছে আবার Files থেকে ফাইলটি বাছাই করে **মার্জ** প্রিভিউ দেখে ইমপোর্ট করুন।
- **Expected Result (EN):** iOS Files save/pick sheet works cleanly, merge preview masks secrets, wrong passphrase is rejected, and valid merge restores the dummy entry without duplicating unchanged entries.
- **প্রত্যাশিত ফলাফল (বাংলা):** iOS Files থেকে সেভ ও সিলেক্ট কাজ করবে, প্রিভিউতে পাসওয়ার্ড লুকানো থাকবে, ভুল পাসফ্রেজ বাতিল হবে এবং সঠিক মার্জে ডামি এন্ট্রি ফিরে আসবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 7.2 CSV Import + Masked Preview + One-Click Undo / CSV ইমপোর্ট, মাস্কড প্রিভিউ ও এক-ক্লিক আনডু
- **Steps (EN):** Prepare a 2-row dummy CSV file in iOS Files (`name,url,username,password,note`) → import via **Backup & Recovery → CSV Import** → verify secrets stay masked in preview → commit import → tap **Undo** within the undo window and confirm.
- **ধাপসমূহ (বাংলা):** iOS Files-এ ২ সারির একটি ডামি CSV ফাইল নিন → **CSV ইমপোর্ট** দিয়ে প্রিভিউ দেখুন (পাসওয়ার্ড মাস্কড আছে কিনা যাচাই করুন) → ইমপোর্ট সম্পন্ন করুন → আনডু ব্যানারে **আনডু (Undo)** ট্যাপ করে নিশ্চিত করুন।
- **Expected Result (EN):** Imported dummy rows appear cleanly with `passwordUpdatedAt` set, and confirming Undo cleanly removes only the newly imported rows without disturbing other dummy entries.
- **প্রত্যাশিত ফলাফল (বাংলা):** ইমপোর্ট করা ডামি এন্ট্রি সঠিকভাবে যুক্ত হবে এবং আনডু নিশ্চিত করলে অন্য কোনো এন্ট্রির ক্ষতি ছাড়াই কেবল নতুন ইমপোর্ট করা সারিগুলোই সরে যাবে।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

### 7.3 Multiple Linked 2FA Display / একটি এন্ট্রিতে একাধিক যুক্ত 2FA প্রদর্শন
- **Steps (EN):** Create 2 dummy 2FA accounts linked to the **same** dummy login entry → open that entry's **Entry Detail** modal and also view it in the vault entry list/card view.
- **ধাপসমূহ (বাংলা):** **একই** ডামি লগইন এন্ট্রির সাথে ২টি ডামি 2FA অ্যাকাউন্ট যুক্ত করুন → এন্ট্রিটির **বিস্তারিত (Entry Detail)** ও মূল তালিকার কার্ডে দেখুন।
- **Expected Result (EN):** Entry card/list clearly indicates multiple linked 2FA codes (count badge), Entry Detail renders **all** linked 2FA live codes with individual copy buttons, and raw Base32 secrets are never exposed.
- **প্রত্যাশিত ফলাফল (বাংলা):** কার্ডে একাধিক 2FA-এর সংখ্যা স্পষ্ট দেখাবে, এন্ট্রি ডিটেইলে যুক্ত থাকা **সবগুলো** 2FA কোড আলাদা কপি বোতামসহ দেখাবে এবং মূল সিক্রেট কখনোই প্রদর্শিত হবে না।
- [ ] Pass / সফল    [ ] Fail / ব্যর্থ
- **Notes / নোট:** ________________________________________________________

---

## Final Sign-Off / চূড়ান্ত সারসংক্ষেপ

- **Overall Result / সামগ্রিক ফলাফল:**  [ ] All Pass / সব সফল    [ ] Issues Found / সমস্যা পাওয়া গেছে
- **Critical Issues Found (if any) / গুরুত্বপূর্ণ সমস্যা (যদি থাকে):** ________________________________________________________
- **Support Contact Reminder / সহায়তা যোগাযোগ:** If reporting notes to `msifounder@gmail.com`, include device model, iOS version, and checklist section numbers **only — never attach real vault files, passwords, or Recovery Keys**.
