import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type GoogleSignInErrorCode =
  | 'popup_closed'
  | 'popup_blocked'
  | 'unauthorized_domain'
  | 'network_error'
  | 'provider_not_enabled'
  | 'not_configured'
  | 'sign_in_timeout'
  | 'unknown';

export const GOOGLE_SIGNIN_TIMEOUT_MS = 25_000;
const GOOGLE_SIGNIN_POLL_MS = 750;

export interface GoogleAccountProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}

const REDIRECT_PENDING_KEY = 'msi_lock_google_redirect_pending';
const MAX_DISPLAY_NAME_LEN = 120;
const MAX_EMAIL_LEN = 254;
const MAX_PHOTO_URL_LEN = 512;

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig &&
      typeof firebaseConfig.apiKey === 'string' &&
      firebaseConfig.apiKey.trim().length > 0 &&
      typeof firebaseConfig.projectId === 'string' &&
      firebaseConfig.projectId.trim().length > 0 &&
      firebaseConfig.projectId !== 'remixed-project-id' &&
      typeof firebaseConfig.authDomain === 'string' &&
      firebaseConfig.authDomain.trim().length > 0
  );
}

const PRODUCTION_AUTH_HOST = 'msilock.vercel.app';

export function resolveFirebaseAuthDomain(
  hostname: string | undefined = typeof window !== 'undefined' ? window.location.hostname : undefined
): string {
  if (hostname === PRODUCTION_AUTH_HOST) {
    return PRODUCTION_AUTH_HOST;
  }
  return firebaseConfig.authDomain || '';
}

export function getFirebaseProjectInfo(): {
  projectId: string;
  authDomain: string;
  firestoreDatabaseId: string;
} {
  return {
    projectId: firebaseConfig.projectId || '',
    authDomain: resolveFirebaseAuthDomain(),
    firestoreDatabaseId: firebaseConfig.firestoreDatabaseId || '',
  };
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let connectionTested = false;

function ensureFirebaseServices(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (typeof window === 'undefined' || !isFirebaseConfigured()) {
    return null;
  }
  if (!cachedApp) {
    const runtimeConfig = {
      ...firebaseConfig,
      authDomain: resolveFirebaseAuthDomain(),
    };
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(runtimeConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
    // Ensure session persistence across page reloads
    void setPersistence(cachedAuth, browserLocalPersistence).catch(() => {
      // Fallback to Firebase default persistence if browser blocks local persistence
    });
  }
  if (!cachedDb) {
    cachedDb = firebaseConfig.firestoreDatabaseId
      ? getFirestore(cachedApp, firebaseConfig.firestoreDatabaseId)
      : getFirestore(cachedApp);
  }
  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}

export function getFirebaseAuth(): Auth | null {
  return ensureFirebaseServices()?.auth ?? null;
}

export function getFirebaseDb(): Firestore | null {
  return ensureFirebaseServices()?.db ?? null;
}

/**
 * Startup Firestore connectivity check per Firebase integration guidelines.
 * Only logs an error if Firestore reports the client is offline due to bad config.
 */
export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested || typeof window === 'undefined') return;
  const services = ensureFirebaseServices();
  if (!services) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(services.db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = cachedAuth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function mapFirebaseAuthErrorCode(error: unknown): GoogleSignInErrorCode {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request'
  ) {
    return 'popup_closed';
  }
  if (code === 'auth/popup-blocked') {
    return 'popup_blocked';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'unauthorized_domain';
  }
  if (code === 'auth/network-request-failed') {
    return 'network_error';
  }
  if (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/configuration-not-found' ||
    code === 'auth/invalid-api-key'
  ) {
    return 'provider_not_enabled';
  }
  return 'unknown';
}

function sanitizeSafePhotoUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_PHOTO_URL_LEN) return null;
  if (!trimmed.startsWith('https://')) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

export function toGoogleAccountProfile(user: User): GoogleAccountProfile {
  return {
    uid: user.uid,
    displayName: user.displayName ? user.displayName.trim().slice(0, MAX_DISPLAY_NAME_LEN) : null,
    email: user.email ? user.email.trim().slice(0, MAX_EMAIL_LEN) : null,
    photoURL: sanitizeSafePhotoUrl(user.photoURL),
    emailVerified: Boolean(user.emailVerified),
  };
}

function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export type GoogleSignInOutcome =
  | { status: 'signed_in'; profile: GoogleAccountProfile }
  | { status: 'redirecting' }
  | { status: 'error'; code: GoogleSignInErrorCode };

export interface RaceGoogleSignInParams {
  popupPromise: Promise<GoogleSignInOutcome>;
  subscribeAuthState: (cb: (profile: GoogleAccountProfile | null) => void) => () => void;
  recheckCurrentProfile: () => Promise<GoogleAccountProfile | null> | GoogleAccountProfile | null;
  timeoutMs?: number;
  pollIntervalMs?: number;
  attachFocusListeners?: (onRecheck: () => void) => () => void;
}

/**
 * Races the Firebase popup promise against onAuthStateChanged, focus/visibility/poll
 * rechecks (for cross-origin Preview iframe COOP cases where the popup closes after
 * succeeding without resolving signInWithPopup), and a deterministic timeout so the
 * sign-in spinner can never hang indefinitely.
 */
export function raceSignInWithTimeoutAndAuthState(
  params: RaceGoogleSignInParams
): Promise<GoogleSignInOutcome> {
  const {
    popupPromise,
    subscribeAuthState,
    recheckCurrentProfile,
    timeoutMs = GOOGLE_SIGNIN_TIMEOUT_MS,
    pollIntervalMs = GOOGLE_SIGNIN_POLL_MS,
    attachFocusListeners,
  } = params;

  return new Promise<GoogleSignInOutcome>((resolve) => {
    let settled = false;
    let recheckInFlight = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let pollId: ReturnType<typeof setInterval> | null = null;
    let unsubscribeAuth: (() => void) | null = null;
    let detachFocus: (() => void) | null = null;

    const cleanup = () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      if (pollId !== null) {
        clearInterval(pollId);
        pollId = null;
      }
      if (unsubscribeAuth) {
        try {
          unsubscribeAuth();
        } catch {
          // ignore
        }
        unsubscribeAuth = null;
      }
      if (detachFocus) {
        try {
          detachFocus();
        } catch {
          // ignore
        }
        detachFocus = null;
      }
    };

    const settle = (outcome: GoogleSignInOutcome) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(outcome);
    };

    const runRecheck = async (): Promise<GoogleAccountProfile | null> => {
      if (settled || recheckInFlight) return null;
      recheckInFlight = true;
      try {
        const profile = await recheckCurrentProfile();
        if (!settled && profile) {
          settle({ status: 'signed_in', profile });
          return profile;
        }
        return profile ?? null;
      } catch {
        return null;
      } finally {
        recheckInFlight = false;
      }
    };

    unsubscribeAuth = subscribeAuthState((profile) => {
      if (!settled && profile) {
        settle({ status: 'signed_in', profile });
      }
    });

    if (attachFocusListeners) {
      detachFocus = attachFocusListeners(() => {
        void runRecheck();
      });
    }

    if (pollIntervalMs > 0) {
      pollId = setInterval(() => {
        void runRecheck();
      }, pollIntervalMs);
    }

    timeoutId = setTimeout(() => {
      void (async () => {
        const profile = await runRecheck();
        if (!settled) {
          if (profile) {
            settle({ status: 'signed_in', profile });
          } else {
            settle({ status: 'error', code: 'sign_in_timeout' });
          }
        }
      })();
    }, timeoutMs);

    void popupPromise.then(
      async (outcome) => {
        if (settled) return;
        if (outcome.status === 'signed_in' || outcome.status === 'redirecting') {
          settle(outcome);
          return;
        }
        // Before surfacing a popup error (e.g. popup_closed in COOP iframe), verify if auth actually completed
        const recovered = await runRecheck();
        if (!settled) {
          if (recovered) {
            settle({ status: 'signed_in', profile: recovered });
          } else {
            settle(outcome);
          }
        }
      },
      async () => {
        if (settled) return;
        const recovered = await runRecheck();
        if (!settled) {
          if (recovered) {
            settle({ status: 'signed_in', profile: recovered });
          } else {
            settle({ status: 'error', code: 'unknown' });
          }
        }
      }
    );
  });
}

function findPersistedFirebaseAuthEntry(): { key: string; value: string } | null {
  if (typeof window === 'undefined' || !firebaseConfig.apiKey) return null;
  try {
    const prefix = `firebase:authUser:${firebaseConfig.apiKey}:`;
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        const value = window.localStorage.getItem(key);
        if (value && value.length > 2) {
          return { key, value };
        }
      }
    }
  } catch {
    // Ignore storage access errors in restricted frames
  }
  return null;
}

/**
 * Rechecks the live Firebase Auth user, nudging browserLocalPersistence via a
 * same-window StorageEvent if the popup wrote the session to localStorage in a
 * COOP-isolated Preview iframe without notifying the opener.
 */
export async function recheckSignedInGoogleProfile(
  lastSyncedValueRef?: { value: string | null }
): Promise<GoogleAccountProfile | null> {
  const services = ensureFirebaseServices();
  if (!services) return null;

  if (services.auth.currentUser) {
    return toGoogleAccountProfile(services.auth.currentUser);
  }

  const persisted = findPersistedFirebaseAuthEntry();
  if (
    persisted &&
    typeof window !== 'undefined' &&
    typeof StorageEvent !== 'undefined' &&
    (!lastSyncedValueRef || lastSyncedValueRef.value !== persisted.value)
  ) {
    if (lastSyncedValueRef) {
      lastSyncedValueRef.value = persisted.value;
    }
    try {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: persisted.key,
          newValue: persisted.value,
          storageArea: window.localStorage,
        })
      );
    } catch {
      // Ignore if browser restricts synthetic StorageEvent construction
    }
  }

  try {
    await services.auth.authStateReady();
  } catch {
    // Ignore transient authStateReady errors
  }

  return services.auth.currentUser ? toGoogleAccountProfile(services.auth.currentUser) : null;
}

/**
 * Initiates real Firebase Google Sign-In via signInWithPopup, with automatic
 * signInWithRedirect fallback if the popup is blocked in the Preview iframe,
 * plus onAuthStateChanged + focus/poll detection and deterministic timeout recovery.
 * Never handles or stores a Google password.
 */
export async function signInWithGoogleAccount(
  options?: { timeoutMs?: number }
): Promise<GoogleSignInOutcome> {
  const services = ensureFirebaseServices();
  if (!services) {
    return { status: 'error', code: 'not_configured' };
  }

  if (services.auth.currentUser) {
    return {
      status: 'signed_in',
      profile: toGoogleAccountProfile(services.auth.currentUser),
    };
  }

  const provider = createGoogleProvider();
  try {
    await setPersistence(services.auth, browserLocalPersistence);
  } catch {
    // Non-fatal if persistence was already set
  }

  const lastSyncedStorage = {
    value: findPersistedFirebaseAuthEntry()?.value ?? null,
  };

  const popupPromise: Promise<GoogleSignInOutcome> = (async () => {
    try {
      const credential = await signInWithPopup(services.auth, provider);
      return {
        status: 'signed_in',
        profile: toGoogleAccountProfile(credential.user),
      };
    } catch (popupError) {
      const code = mapFirebaseAuthErrorCode(popupError);
      const rawCode =
        typeof popupError === 'object' && popupError !== null && 'code' in popupError
          ? String((popupError as { code?: unknown }).code ?? '')
          : '';

      if (
        code === 'popup_blocked' ||
        rawCode === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          window.sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
          await signInWithRedirect(services.auth, provider);
          return { status: 'redirecting' };
        } catch (redirectError) {
          window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
          return {
            status: 'error',
            code: mapFirebaseAuthErrorCode(redirectError),
          };
        }
      }

      return { status: 'error', code };
    }
  })();

  return raceSignInWithTimeoutAndAuthState({
    popupPromise,
    subscribeAuthState: subscribeToGoogleAuthState,
    recheckCurrentProfile: () => recheckSignedInGoogleProfile(lastSyncedStorage),
    timeoutMs: options?.timeoutMs ?? GOOGLE_SIGNIN_TIMEOUT_MS,
    pollIntervalMs: GOOGLE_SIGNIN_POLL_MS,
    attachFocusListeners: (onRecheck) => {
      if (typeof window === 'undefined') return () => {};
      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          onRecheck();
        }
      };
      const handleStorage = (event: StorageEvent) => {
        if (event.key && event.key.startsWith('firebase:authUser:')) {
          onRecheck();
        }
      };
      window.addEventListener('focus', onRecheck);
      document.addEventListener('visibilitychange', handleVisibility);
      window.addEventListener('storage', handleStorage);
      return () => {
        window.removeEventListener('focus', onRecheck);
        document.removeEventListener('visibilitychange', handleVisibility);
        window.removeEventListener('storage', handleStorage);
      };
    },
  });
}

/**
 * Resolves a pending signInWithRedirect flow on page load (if any).
 */
export async function consumePendingGoogleRedirect(): Promise<
  | { status: 'none' }
  | { status: 'signed_in'; profile: GoogleAccountProfile }
  | { status: 'error'; code: GoogleSignInErrorCode }
> {
  if (typeof window === 'undefined') return { status: 'none' };
  const services = ensureFirebaseServices();
  if (!services) return { status: 'none' };

  const hadPending = window.sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1';
  if (!hadPending) {
    // Still check getRedirectResult quietly in case sessionStorage was cleared across redirect
    try {
      const res = await getRedirectResult(services.auth);
      if (res?.user) {
        return { status: 'signed_in', profile: toGoogleAccountProfile(res.user) };
      }
    } catch {
      // Ignore silent check when user didn't initiate redirect
    }
    return { status: 'none' };
  }

  window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
  try {
    const res = await getRedirectResult(services.auth);
    if (res?.user) {
      return { status: 'signed_in', profile: toGoogleAccountProfile(res.user) };
    }
    return { status: 'none' };
  } catch (error) {
    return { status: 'error', code: mapFirebaseAuthErrorCode(error) };
  }
}

export function subscribeToGoogleAuthState(
  callback: (profile: GoogleAccountProfile | null) => void
): () => void {
  const services = ensureFirebaseServices();
  if (!services) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(services.auth, (user) => {
    callback(user ? toGoogleAccountProfile(user) : null);
  });
}

export async function signOutGoogleAccount(): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services) return;
  await signOut(services.auth);
}

/**
 * Persists strictly non-secret Google account metadata to Firestore `/users/{uid}`
 * matching firebase-blueprint.json & firestore.rules. Never writes passwords,
 * entries, TOTP secrets, or keys.
 */
export async function syncGoogleUserProfileMetadata(
  profile: GoogleAccountProfile
): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !profile.uid || !profile.emailVerified) return;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(profile.uid)) return;

  const path = `users/${profile.uid}`;
  const ref = doc(services.db, 'users', profile.uid);

  const displayName = (profile.displayName ?? '').slice(0, MAX_DISPLAY_NAME_LEN);
  const email = (profile.email ?? '').slice(0, MAX_EMAIL_LEN);
  const photoURL = sanitizeSafePhotoUrl(profile.photoURL) ?? '';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: profile.uid,
        displayName,
        email,
        photoURL,
        storageMode: 'device_local_encrypted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    // Only escalate structured Firestore error info if permission-related;
    // never block the device-local encrypted vault when offline.
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}
