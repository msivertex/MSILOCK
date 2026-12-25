export interface WebAutofillCapabilities {
  isSecureContext: boolean;
  hasCredentialsApi: boolean;
  hasPasswordCredential: boolean;
  hasPublicKeyCredential: boolean;
  isStandalonePwa: boolean;
  canActAsSystemAutofillProvider: false;
}

export interface DummyAutofillItem {
  site: string;
  username: string;
  password: string;
}

export type SimulatedSavePromptAction = 'prompt_save' | 'prompt_update' | 'already_saved';

export const DUMMY_AUTOFILL_PRESET: DummyAutofillItem = {
  site: 'https://demo-login.example.com',
  username: 'dummy.autofill@example.com',
  password: 'DummyAuto!9x#2',
};

/**
 * Safely inspects browser Web Credential Management capabilities in read-only mode.
 * Never reads, prompts for, or modifies any real user credentials.
 */
export function detectWebAutofillCapabilities(): WebAutofillCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isSecureContext: false,
      hasCredentialsApi: false,
      hasPasswordCredential: false,
      hasPublicKeyCredential: false,
      isStandalonePwa: false,
      canActAsSystemAutofillProvider: false,
    };
  }

  const win = window as unknown as Record<string, unknown>;
  const nav = navigator as unknown as {
    credentials?: unknown;
    standalone?: boolean;
  };
  const isStandaloneMatch =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;

  return {
    isSecureContext: Boolean(window.isSecureContext),
    hasCredentialsApi: Boolean(nav.credentials && typeof nav.credentials === 'object'),
    hasPasswordCredential: typeof win.PasswordCredential === 'function',
    hasPublicKeyCredential: typeof win.PublicKeyCredential === 'function',
    isStandalonePwa: Boolean(isStandaloneMatch || nav.standalone === true),
    // Web apps and PWAs can never register as a system-wide OS autofill provider.
    canActAsSystemAutofillProvider: false,
  };
}

/**
 * Evaluates whether a dummy simulated login form submission would trigger
 * a "Save", "Update", or no-op prompt against in-memory dummy preview items.
 */
export function evaluateSimulatedSavePrompt(
  submitted: DummyAutofillItem,
  storedDummyItems: readonly DummyAutofillItem[]
): SimulatedSavePromptAction {
  const normalizedSite = submitted.site.trim().toLowerCase();
  const normalizedUser = submitted.username.trim().toLowerCase();

  const existing = storedDummyItems.find(
    (item) =>
      item.site.trim().toLowerCase() === normalizedSite &&
      item.username.trim().toLowerCase() === normalizedUser
  );

  if (!existing) {
    return 'prompt_save';
  }
  if (existing.password !== submitted.password) {
    return 'prompt_update';
  }
  return 'already_saved';
}
