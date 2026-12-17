import { base64ToBytes, bytesToBase64 } from './crypto';

export interface BiometricSupportStatus {
  available: boolean;
  reason?: 'insecure' | 'unsupported' | 'no_authenticator';
}

export type BiometricRegisterResult =
  | {
      ok: true;
      credentialIdBase64: string;
      prfSaltBase64: string;
      prfSupported: boolean;
    }
  | {
      ok: false;
      cancelled: boolean;
      error: string;
    };

export type BiometricVerifyErrorCode =
  | 'unavailable'
  | 'cancelled'
  | 'assertion_invalid'
  | 'credential_mismatch'
  | 'origin_mismatch'
  | 'challenge_mismatch'
  | 'user_verification_failed'
  | 'failed';

export type BiometricVerifyResult =
  | {
      ok: true;
      prfOutputBytes: Uint8Array | null;
    }
  | {
      ok: false;
      cancelled: boolean;
      errorCode: BiometricVerifyErrorCode;
      error: string;
    };

export interface WebAuthnAssertionLike {
  rawId?: ArrayBuffer | Uint8Array | null;
  response?: {
    clientDataJSON?: ArrayBuffer | Uint8Array | null;
    authenticatorData?: ArrayBuffer | Uint8Array | null;
  } | null;
}

export type WebAuthnAssertionCheckResult =
  | { ok: true }
  | { ok: false; errorCode: BiometricVerifyErrorCode; error: string };

interface PrfExtensionOutput {
  prf?: {
    enabled?: boolean;
    results?: {
      first?: ArrayBuffer;
    };
  };
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function toUint8Array(buf: ArrayBuffer | Uint8Array | null | undefined): Uint8Array | null {
  if (!buf) return null;
  if (buf instanceof Uint8Array) return buf;
  if (buf instanceof ArrayBuffer) return new Uint8Array(buf);
  return null;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < a.byteLength; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Verifies WebAuthn assertion metadata without requiring a stored public key schema change:
 * - rawId matches the stored credential ID (when provided)
 * - clientDataJSON parses as JSON with type === 'webauthn.get', matching base64url challenge,
 *   and matching origin
 * - authenticatorData is at least 37 bytes with both UP (0x01) and UV (0x04) flags set
 *
 * Note: Cryptographic signature verification requires persisting the credential public key
 * (deferred to a future schema version).
 */
export function verifyWebAuthnAssertionResponse(
  assertion: WebAuthnAssertionLike | null | undefined,
  expected: {
    expectedCredentialIdBytes: Uint8Array | null;
    expectedChallengeBytes: Uint8Array;
    expectedOrigin: string;
  }
): WebAuthnAssertionCheckResult {
  if (!assertion || !assertion.response) {
    return {
      ok: false,
      errorCode: 'assertion_invalid',
      error: 'Missing WebAuthn assertion response.',
    };
  }

  // 1. Verify rawId matches stored credential ID when available
  if (expected.expectedCredentialIdBytes && expected.expectedCredentialIdBytes.byteLength > 0) {
    const rawIdBytes = toUint8Array(assertion.rawId);
    if (!rawIdBytes || !constantTimeEqual(rawIdBytes, expected.expectedCredentialIdBytes)) {
      return {
        ok: false,
        errorCode: 'credential_mismatch',
        error: 'Biometric credential ID does not match the registered vault passkey.',
      };
    }
  }

  // 2. Parse and verify clientDataJSON (type, challenge, origin)
  const clientDataBytes = toUint8Array(assertion.response.clientDataJSON);
  if (!clientDataBytes || clientDataBytes.byteLength === 0) {
    return {
      ok: false,
      errorCode: 'assertion_invalid',
      error: 'Missing clientDataJSON in biometric assertion.',
    };
  }

  let clientData: Record<string, unknown>;
  try {
    const decodedText = new TextDecoder('utf-8', { fatal: true }).decode(clientDataBytes);
    const parsed: unknown = JSON.parse(decodedText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        errorCode: 'assertion_invalid',
        error: 'Malformed clientDataJSON object.',
      };
    }
    clientData = parsed as Record<string, unknown>;
  } catch {
    return {
      ok: false,
      errorCode: 'assertion_invalid',
      error: 'Unable to parse clientDataJSON.',
    };
  }

  if (clientData.type !== 'webauthn.get') {
    return {
      ok: false,
      errorCode: 'assertion_invalid',
      error: 'Unexpected WebAuthn assertion type.',
    };
  }

  const expectedChallengeB64Url = bytesToBase64Url(expected.expectedChallengeBytes);
  const encoder = new TextEncoder();
  const actualChallengeBytes =
    typeof clientData.challenge === 'string' ? encoder.encode(clientData.challenge) : null;
  const expectedChallengeAscii = encoder.encode(expectedChallengeB64Url);
  if (
    !actualChallengeBytes ||
    !constantTimeEqual(actualChallengeBytes, expectedChallengeAscii)
  ) {
    return {
      ok: false,
      errorCode: 'challenge_mismatch',
      error: 'WebAuthn challenge mismatch.',
    };
  }

  if (
    !expected.expectedOrigin ||
    typeof clientData.origin !== 'string' ||
    clientData.origin !== expected.expectedOrigin
  ) {
    return {
      ok: false,
      errorCode: 'origin_mismatch',
      error: 'WebAuthn origin mismatch.',
    };
  }

  // 3. Parse authenticatorData and enforce User Present (UP: 0x01) + User Verified (UV: 0x04)
  const authDataBytes = toUint8Array(assertion.response.authenticatorData);
  if (!authDataBytes || authDataBytes.byteLength < 37) {
    return {
      ok: false,
      errorCode: 'assertion_invalid',
      error: 'Invalid or truncated authenticatorData.',
    };
  }

  const flags = authDataBytes[32];
  const userPresent = (flags & 0x01) !== 0;
  const userVerified = (flags & 0x04) !== 0;
  if (!userPresent || !userVerified) {
    return {
      ok: false,
      errorCode: 'user_verification_failed',
      error: 'Authenticator did not confirm user presence and biometric verification.',
    };
  }

  return { ok: true };
}

/**
 * Checks whether local platform WebAuthn biometrics (Fingerprint / Face ID / Windows Hello)
 * are supported on this device and browser context.
 * Strictly local — never contacts any remote server.
 */
export async function checkBiometricSupport(): Promise<BiometricSupportStatus> {
  if (typeof window === 'undefined') {
    return { available: false, reason: 'unsupported' };
  }
  if (!window.isSecureContext) {
    return { available: false, reason: 'insecure' };
  }
  if (
    typeof window.PublicKeyCredential === 'undefined' ||
    !navigator.credentials ||
    typeof navigator.credentials.create !== 'function' ||
    typeof navigator.credentials.get !== 'function'
  ) {
    return { available: false, reason: 'unsupported' };
  }
  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      const ok = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!ok) {
        return { available: false, reason: 'no_authenticator' };
      }
    }
    return { available: true };
  } catch {
    return { available: false, reason: 'unsupported' };
  }
}

/**
 * Registers a local platform WebAuthn passkey (Fingerprint / Face ID / device lock).
 * Requested ONLY when the user explicitly enables Biometric Lock in Settings.
 */
export async function registerBiometricPasskey(vaultId: string): Promise<BiometricRegisterResult> {
  const support = await checkBiometricSupport();
  if (!support.available) {
    return { ok: false, cancelled: false, error: 'Biometric authenticator unavailable.' };
  }

  const challenge = new Uint8Array(32);
  const prfSalt = new Uint8Array(32);
  const userIdBytes = new TextEncoder().encode(`selfkeep:${vaultId.slice(0, 24)}`);
  let challengeBuf: ArrayBuffer | null = null;
  let userIdBuf: ArrayBuffer | null = null;

  try {
    crypto.getRandomValues(challenge);
    crypto.getRandomValues(prfSalt);
    challengeBuf = toArrayBuffer(challenge);
    userIdBuf = toArrayBuffer(userIdBytes);

    const publicKeyOptions: PublicKeyCredentialCreationOptions = {
      challenge: challengeBuf,
      rp: {
        name: 'MSI LOCK',
        id: window.location.hostname || undefined,
      },
      user: {
        id: userIdBuf,
        name: 'selfkeep-local-owner',
        displayName: 'MSI LOCK',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 }, // ES256
        { type: 'public-key', alg: -257 }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
      attestation: 'none',
      extensions: {
        // Request WebAuthn PRF capability if supported by platform authenticator
        prf: {},
      } as AuthenticationExtensionsClientInputs,
    };

    const credential = (await navigator.credentials.create({
      publicKey: publicKeyOptions,
    })) as PublicKeyCredential | null;

    if (!credential || !credential.rawId) {
      return { ok: false, cancelled: true, error: 'Cancelled' };
    }

    const extResults =
      typeof credential.getClientExtensionResults === 'function'
        ? (credential.getClientExtensionResults() as PrfExtensionOutput)
        : {};
    const prfSupported = Boolean(extResults?.prf?.enabled);

    return {
      ok: true,
      credentialIdBase64: bytesToBase64(new Uint8Array(credential.rawId)),
      prfSaltBase64: bytesToBase64(prfSalt),
      prfSupported,
    };
  } catch (err) {
    const domErr = err as { name?: string; message?: string };
    const cancelled =
      domErr?.name === 'NotAllowedError' || domErr?.name === 'AbortError';
    return {
      ok: false,
      cancelled,
      error: domErr?.message || 'Biometric registration failed.',
    };
  } finally {
    challenge.fill(0);
    prfSalt.fill(0);
    userIdBytes.fill(0);
    if (challengeBuf) new Uint8Array(challengeBuf).fill(0);
    if (userIdBuf) new Uint8Array(userIdBuf).fill(0);
  }
}

/**
 * Triggers native device Fingerprint / Face ID / Windows Hello verification via WebAuthn.
 * Verifies rawId, clientDataJSON (type, challenge, origin), and authenticatorData (UP + UV).
 * Returns hardware-derived PRF bytes when supported, or null when acting as a verified session gate.
 */
export async function verifyBiometricPasskey(
  credentialIdBase64: string,
  prfSaltBase64: string
): Promise<BiometricVerifyResult> {
  const support = await checkBiometricSupport();
  if (!support.available) {
    return {
      ok: false,
      cancelled: false,
      errorCode: 'unavailable',
      error: 'Biometric authenticator unavailable.',
    };
  }

  const challenge = new Uint8Array(32);
  let credIdBytes: Uint8Array | null = null;
  let prfSaltBytes: Uint8Array | null = null;
  let challengeBuf: ArrayBuffer | null = null;
  let credIdBuf: ArrayBuffer | null = null;
  let prfSaltBuf: ArrayBuffer | null = null;

  try {
    crypto.getRandomValues(challenge);
    credIdBytes = base64ToBytes(credentialIdBase64);
    prfSaltBytes = base64ToBytes(prfSaltBase64);

    if (credIdBytes.byteLength === 0) {
      return {
        ok: false,
        cancelled: false,
        errorCode: 'credential_mismatch',
        error: 'Stored biometric credential ID is invalid.',
      };
    }

    challengeBuf = toArrayBuffer(challenge);
    credIdBuf = toArrayBuffer(credIdBytes);
    prfSaltBuf = toArrayBuffer(prfSaltBytes);

    const publicKeyOptions: PublicKeyCredentialRequestOptions = {
      challenge: challengeBuf,
      rpId: window.location.hostname || undefined,
      userVerification: 'required',
      timeout: 60000,
      allowCredentials: [
        {
          type: 'public-key',
          id: credIdBuf,
          transports: ['internal'],
        },
      ],
      extensions: {
        prf: {
          eval: {
            first: prfSaltBuf,
          },
        },
      } as AuthenticationExtensionsClientInputs,
    };

    const assertion = (await navigator.credentials.get({
      publicKey: publicKeyOptions,
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return { ok: false, cancelled: true, errorCode: 'cancelled', error: 'Cancelled' };
    }

    const assertionResponse = assertion.response as AuthenticatorAssertionResponse | null;
    const verification = verifyWebAuthnAssertionResponse(
      {
        rawId: assertion.rawId,
        response: assertionResponse
          ? {
              clientDataJSON: assertionResponse.clientDataJSON,
              authenticatorData: assertionResponse.authenticatorData,
            }
          : null,
      },
      {
        expectedCredentialIdBytes: credIdBytes,
        expectedChallengeBytes: challenge,
        expectedOrigin: window.location.origin,
      }
    );

    if (!verification.ok) {
      return {
        ok: false,
        cancelled: false,
        errorCode: verification.errorCode,
        error: verification.error,
      };
    }

    const extResults =
      typeof assertion.getClientExtensionResults === 'function'
        ? (assertion.getClientExtensionResults() as PrfExtensionOutput)
        : {};
    const first = extResults?.prf?.results?.first;
    const prfOutputBytes =
      first && first.byteLength >= 32 ? new Uint8Array(first.slice(0)) : null;

    return {
      ok: true,
      prfOutputBytes,
    };
  } catch (err) {
    const domErr = err as { name?: string; message?: string };
    const cancelled =
      domErr?.name === 'NotAllowedError' || domErr?.name === 'AbortError';
    return {
      ok: false,
      cancelled,
      errorCode: cancelled ? 'cancelled' : 'failed',
      error: domErr?.message || 'Biometric verification failed.',
    };
  } finally {
    challenge.fill(0);
    if (credIdBytes) credIdBytes.fill(0);
    if (prfSaltBytes) prfSaltBytes.fill(0);
    if (challengeBuf) new Uint8Array(challengeBuf).fill(0);
    if (credIdBuf) new Uint8Array(credIdBuf).fill(0);
    if (prfSaltBuf) new Uint8Array(prfSaltBuf).fill(0);
  }
}

/**
 * Derives a non-extractable AES-256-GCM Key Encryption Key from hardware WebAuthn PRF output.
 * Zeroes out intermediate buffers immediately.
 */
export async function deriveBiometricKek(prfBytes: Uint8Array): Promise<CryptoKey> {
  const prfCopy = toArrayBuffer(prfBytes);
  let digest: ArrayBuffer | null = null;
  try {
    digest = await crypto.subtle.digest('SHA-256', prfCopy);
    return await crypto.subtle.importKey(
      'raw',
      digest,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  } finally {
    new Uint8Array(prfCopy).fill(0);
    if (digest) {
      new Uint8Array(digest).fill(0);
    }
  }
}
