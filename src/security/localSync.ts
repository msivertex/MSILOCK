import { migrateVaultPayload } from '../storage/migrations';
import {
  CURRENT_SCHEMA_VERSION,
  type ConflictResolutionChoice,
  type CustomCategory,
  type SelfkeepSyncEnvelope,
  type SyncConflictItem,
  type SyncHistoryRecord,
  type SyncTransportMode,
  type TotpAccount,
  type VaultEntry,
  type VaultPayload,
} from '../types/vault';
import {
  computeCustomCategoryContentFingerprint,
  sanitizeCustomCategories,
  sanitizeCustomCategoryId,
} from './customCategories';
import {
  AES_GCM_IV_LENGTH,
  createDefaultKdfParams,
  decryptVaultPayload,
  deriveVaultKey,
  encryptVaultPayload,
  validateImportedEnvelopeCrypto,
} from './crypto';
import { resolveMergedPasswordUpdatedAt } from './passwordChangeTracking';

export const MAX_SYNC_FILE_BYTES = 15 * 1024 * 1024;
const PAIRING_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function secureRandomIdx(max: number): number {
  const maxUint32 = 0xffffffff;
  const limit = maxUint32 - ((maxUint32 + 1) % max);
  const buf = new Uint32Array(1);
  let val = 0;
  do {
    crypto.getRandomValues(buf);
    val = buf[0];
  } while (val > limit);
  return val % max;
}

/**
 * Generates a compact 6-character Local Wi-Fi / Hotspot pairing passkey (`XXX-XXX`).
 * Clean, fast to read/type in both EN and বাংলা, while maintaining full PBKDF2-SHA256 + AES-256-GCM encryption.
 */
export function generatePairingPasskey(): string {
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += PAIRING_ALPHABET[secureRandomIdx(PAIRING_ALPHABET.length)];
  }
  return `${out.slice(0, 3)}-${out.slice(3)}`;
}

export function normalizePairingPasskey(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Deterministic fingerprint for comparing entry/TOTP content independent of timestamps.
 */
function computeEntryContentFingerprint(entry: VaultEntry): string {
  const sortedFieldKeys = Object.keys(entry.fields ?? {}).sort() as (keyof typeof entry.fields)[];
  const orderedFields: Record<string, string> = {};
  for (const k of sortedFieldKeys) {
    const v = entry.fields[k];
    if (typeof v === 'string' && v.length > 0) orderedFields[k] = v;
  }
  const sortedTags = Array.isArray(entry.tags)
    ? [...entry.tags].filter((t) => typeof t === 'string' && t.length > 0).sort()
    : [];
  const customCategoryId = sanitizeCustomCategoryId(entry.customCategoryId);
  return JSON.stringify({
    title: entry.title,
    content: entry.content,
    categoryId: entry.categoryId,
    ...(customCategoryId ? { customCategoryId } : {}),
    isFavorite: entry.isFavorite,
    fields: orderedFields,
    ...(sortedTags.length > 0 ? { tags: sortedTags } : {}),
  });
}

function computeTotpContentFingerprint(account: TotpAccount): string {
  const sortedTags = Array.isArray(account.tags)
    ? [...account.tags].filter((t) => typeof t === 'string' && t.length > 0).sort()
    : [];
  return JSON.stringify({
    issuer: account.issuer,
    accountLabel: account.accountLabel,
    secretBase32: account.secretBase32,
    algorithm: account.algorithm,
    digits: account.digits,
    period: account.period,
    linkedEntryId: account.linkedEntryId ?? '',
    ...(sortedTags.length > 0 ? { tags: sortedTags } : {}),
  });
}

/**
 * Encrypts a local sync payload with the session pairing passkey (PBKDF2-SHA256 + AES-256-GCM).
 * Never exposes plaintext entries or TOTP secrets over Wi-Fi/hotspot or transfer files.
 */
export async function createEncryptedSyncEnvelope(
  payload: VaultPayload,
  pairingPasskey: string
): Promise<{ envelope: SelfkeepSyncEnvelope; jsonText: string; filename: string }> {
  const now = Date.now();
  const kdf = createDefaultKdfParams();
  const syncKey = await deriveVaultKey(normalizePairingPasskey(pairingPasskey), kdf);

  // Sync only vault data (notes + TOTP accounts), never overwriting peer's own local history
  const snapshot: VaultPayload = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    vaultId: payload.vaultId,
    createdAt: payload.createdAt,
    updatedAt: now,
    deviceName: payload.deviceName,
    notes: payload.notes,
    totpAccounts: payload.totpAccounts,
    syncHistory: [],
    conflicts: [],
    trash: [],
  };

  const { ivBase64, ciphertextBase64 } = await encryptVaultPayload(syncKey, snapshot);

  const envelope: SelfkeepSyncEnvelope = {
    format: 'selfkeep-local-sync',
    appName: 'Selfkeep',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: now,
    senderDeviceName: payload.deviceName || 'Local Peer',
    kdf,
    cipher: {
      algorithm: 'AES-GCM',
      keyLength: 256,
      ivBytes: AES_GCM_IV_LENGTH,
    },
    ivBase64,
    ciphertextBase64,
  };

  const datePart = new Date(now).toISOString().slice(0, 10);
  const filename = `msi-lock-sync-${datePart}.msi-lock-sync.json`;
  return { envelope, jsonText: JSON.stringify(envelope, null, 2), filename };
}

export type SyncEnvelopeValidationErrorCode =
  | 'file_too_large'
  | 'invalid'
  | 'unsupported_schema'
  | 'invalid_kdf_iterations'
  | 'invalid_cipher'
  | 'invalid_iv_or_salt';

export function parseSyncEnvelopeText(
  rawText: string
): { ok: true; envelope: SelfkeepSyncEnvelope } | { ok: false; code: SyncEnvelopeValidationErrorCode } {
  if (rawText.length > MAX_SYNC_FILE_BYTES) {
    return { ok: false, code: 'file_too_large' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, code: 'invalid' };
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, code: 'invalid' };
  const obj = parsed as Record<string, unknown>;
  if (obj.format !== 'selfkeep-local-sync' || obj.appName !== 'Selfkeep') {
    return { ok: false, code: 'invalid' };
  }
  if (
    typeof obj.schemaVersion !== 'number' ||
    !Number.isInteger(obj.schemaVersion) ||
    obj.schemaVersion < 1 ||
    obj.schemaVersion > CURRENT_SCHEMA_VERSION
  ) {
    return { ok: false, code: 'unsupported_schema' };
  }

  const cryptoCheck = validateImportedEnvelopeCrypto(
    obj.kdf,
    obj.cipher,
    obj.ivBase64,
    obj.ciphertextBase64
  );
  if (!cryptoCheck.ok) {
    return {
      ok: false,
      code: cryptoCheck.code === 'corrupted_envelope' ? 'invalid' : cryptoCheck.code,
    };
  }

  return {
    ok: true,
    envelope: {
      format: 'selfkeep-local-sync',
      appName: 'Selfkeep',
      schemaVersion: obj.schemaVersion,
      createdAt:
        typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
          ? obj.createdAt
          : Date.now(),
      senderDeviceName:
        typeof obj.senderDeviceName === 'string' && obj.senderDeviceName.trim()
          ? obj.senderDeviceName.trim()
          : 'Local Peer',
      kdf: cryptoCheck.kdf,
      cipher: {
        algorithm: 'AES-GCM',
        keyLength: 256,
        ivBytes: AES_GCM_IV_LENGTH,
      },
      ivBase64: cryptoCheck.ivBase64,
      ciphertextBase64: cryptoCheck.ciphertextBase64,
    },
  };
}

export async function decryptSyncEnvelope(
  envelope: SelfkeepSyncEnvelope,
  pairingPasskey: string
): Promise<VaultPayload> {
  const key = await deriveVaultKey(normalizePairingPasskey(pairingPasskey), envelope.kdf);
  const raw = await decryptVaultPayload(key, envelope.ivBase64, envelope.ciphertextBase64);
  const sourceVersion =
    typeof (raw as { schemaVersion?: unknown })?.schemaVersion === 'number'
      ? (raw as { schemaVersion: number }).schemaVersion
      : envelope.schemaVersion;
  const { payload } = migrateVaultPayload(raw, sourceVersion, CURRENT_SCHEMA_VERSION);
  return payload;
}

export interface SyncReconciliationResult {
  nextPayload: VaultPayload;
  historyRecord: SyncHistoryRecord;
  newConflicts: SyncConflictItem[];
}

/**
 * Reconciles an incoming decrypted peer snapshot against the local vault payload.
 * Detects item-level conflicts whenever both devices independently modified the same item
 * (different content fingerprint with equal revisions, or concurrent divergent edits) and logs
 * full Sync History & Conflict records without losing either side's edits.
 */
export function reconcileSyncPayloads(
  local: VaultPayload,
  incoming: VaultPayload,
  peerDeviceName: string,
  transport: SyncTransportMode
): SyncReconciliationResult {
  const now = Date.now();
  const entryMap = new Map<string, VaultEntry>();
  for (const e of local.notes) entryMap.set(e.id, e);

  let addedEntries = 0;
  let updatedEntries = 0;
  const newConflicts: SyncConflictItem[] = [];

  for (const inc of incoming.notes) {
    const loc = entryMap.get(inc.id);
    if (!loc) {
      const mergedTs = resolveMergedPasswordUpdatedAt(undefined, inc, now);
      const nextInc: VaultEntry = { ...inc };
      if (mergedTs !== undefined) {
        nextInc.passwordUpdatedAt = mergedTs;
      } else {
        delete nextInc.passwordUpdatedAt;
      }
      entryMap.set(inc.id, nextInc);
      addedEntries += 1;
      continue;
    }

    const locHash = computeEntryContentFingerprint(loc);
    const incHash = computeEntryContentFingerprint(inc);
    if (locHash === incHash) {
      // Identical content; keep higher revision and newer valid passwordUpdatedAt quietly
      const mergedTs = resolveMergedPasswordUpdatedAt(loc, inc, now);
      if (
        inc.revision > loc.revision ||
        inc.updatedAt > loc.updatedAt ||
        mergedTs !== loc.passwordUpdatedAt
      ) {
        const nextLoc: VaultEntry = {
          ...loc,
          revision: Math.max(loc.revision, inc.revision),
        };
        if (mergedTs !== undefined) {
          nextLoc.passwordUpdatedAt = mergedTs;
        } else {
          delete nextLoc.passwordUpdatedAt;
        }
        entryMap.set(inc.id, nextLoc);
      }
      continue;
    }

    // Conflict detection: both sides modified the same item (same revision with different content,
    // or both edited beyond rev 1 with diverging timestamps/revisions)
    const isConflict =
      loc.revision === inc.revision ||
      (loc.revision > 1 && inc.revision > 1 && loc.updatedAt !== inc.updatedAt);

    if (isConflict) {
      newConflicts.push({
        id: crypto.randomUUID(),
        itemType: 'entry',
        itemId: loc.id,
        title: loc.title || inc.title || 'Untitled entry',
        peerDeviceName,
        detectedAt: now,
        status: 'pending',
        localEntry: loc,
        incomingEntry: inc,
      });
    } else if (inc.revision > loc.revision || inc.updatedAt > loc.updatedAt) {
      const mergedTs = resolveMergedPasswordUpdatedAt(loc, inc, now);
      const nextInc: VaultEntry = { ...inc };
      if (mergedTs !== undefined) {
        nextInc.passwordUpdatedAt = mergedTs;
      } else {
        delete nextInc.passwordUpdatedAt;
      }
      entryMap.set(inc.id, nextInc);
      updatedEntries += 1;
    }
  }

  // Reconcile TOTP accounts
  const totpMap = new Map<string, TotpAccount>();
  for (const acc of local.totpAccounts) totpMap.set(acc.id, acc);

  let mergedTotp = 0;
  for (const incAcc of incoming.totpAccounts) {
    const locAcc = totpMap.get(incAcc.id);
    if (!locAcc) {
      totpMap.set(incAcc.id, incAcc);
      mergedTotp += 1;
      continue;
    }

    const locHash = computeTotpContentFingerprint(locAcc);
    const incHash = computeTotpContentFingerprint(incAcc);
    if (locHash === incHash) continue;

    const isConflict =
      locAcc.revision === incAcc.revision ||
      (locAcc.revision > 1 && incAcc.revision > 1 && locAcc.updatedAt !== incAcc.updatedAt);

    if (isConflict) {
      newConflicts.push({
        id: crypto.randomUUID(),
        itemType: 'totp',
        itemId: locAcc.id,
        title: `${locAcc.issuer || incAcc.issuer} (${locAcc.accountLabel || incAcc.accountLabel})`,
        peerDeviceName,
        detectedAt: now,
        status: 'pending',
        localTotp: locAcc,
        incomingTotp: incAcc,
      });
    } else if (incAcc.revision > locAcc.revision || incAcc.updatedAt > locAcc.updatedAt) {
      totpMap.set(incAcc.id, incAcc);
      mergedTotp += 1;
    }
  }

  const historyRecord: SyncHistoryRecord = {
    id: crypto.randomUUID(),
    timestamp: now,
    peerDeviceName,
    transport,
    status: newConflicts.length > 0 ? 'conflict' : 'success',
    addedEntries,
    updatedEntries,
    mergedTotp,
    conflictCount: newConflicts.length,
  };

  // Deduplicate pending conflicts for same itemId by replacing older pending conflict
  const newConflictItemIds = new Set(newConflicts.map((c) => `${c.itemType}:${c.itemId}`));
  const retainedConflicts = local.conflicts.filter(
    (c) => c.status === 'resolved' || !newConflictItemIds.has(`${c.itemType}:${c.itemId}`)
  );

  // Reconcile custom categories (iconId, colorId, name, description) without changing sync protocol
  const customCatMap = new Map<string, CustomCategory>();
  for (const cat of sanitizeCustomCategories(local.customCategories)) {
    customCatMap.set(cat.id, cat);
  }
  for (const incCat of sanitizeCustomCategories(incoming.customCategories)) {
    const locCat = customCatMap.get(incCat.id);
    if (!locCat) {
      customCatMap.set(incCat.id, incCat);
      continue;
    }
    const locFp = computeCustomCategoryContentFingerprint(locCat);
    const incFp = computeCustomCategoryContentFingerprint(incCat);
    if (locFp === incFp) {
      if (incCat.revision > locCat.revision || incCat.updatedAt > locCat.updatedAt) {
        customCatMap.set(incCat.id, {
          ...locCat,
          revision: Math.max(locCat.revision, incCat.revision),
          updatedAt: Math.max(locCat.updatedAt, incCat.updatedAt),
        });
      }
      continue;
    }
    if (incCat.revision > locCat.revision || (incCat.revision === locCat.revision && incCat.updatedAt > locCat.updatedAt)) {
      customCatMap.set(incCat.id, incCat);
    }
  }
  const mergedCustomCategories = sanitizeCustomCategories(Array.from(customCatMap.values()));

  const nextPayload: VaultPayload = {
    ...local,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: now,
    notes: Array.from(entryMap.values()).sort((a, b) => b.updatedAt - a.updatedAt),
    totpAccounts: Array.from(totpMap.values()).sort((a, b) => b.updatedAt - a.updatedAt),
    syncHistory: [historyRecord, ...local.syncHistory].slice(0, 50),
    conflicts: [...newConflicts, ...retainedConflicts].slice(0, 100),
    ...(mergedCustomCategories.length > 0 ? { customCategories: mergedCustomCategories } : {}),
  };

  return { nextPayload, historyRecord, newConflicts };
}

/**
 * Resolves a pending item-level sync conflict with Keep Local, Accept Incoming, or Keep Both.
 */
export function applyConflictResolution(
  payload: VaultPayload,
  conflictId: string,
  choice: ConflictResolutionChoice,
  copySuffix: string
): VaultPayload {
  const conflict = payload.conflicts.find((c) => c.id === conflictId);
  if (!conflict || conflict.status === 'resolved') return payload;

  const now = Date.now();
  let nextNotes = [...payload.notes];
  let nextTotp = [...payload.totpAccounts];

  if (conflict.itemType === 'entry' && conflict.incomingEntry) {
    if (choice === 'acceptIncoming') {
      const idx = nextNotes.findIndex((n) => n.id === conflict.itemId);
      const mergedTs = resolveMergedPasswordUpdatedAt(
        conflict.localEntry,
        conflict.incomingEntry,
        now
      );
      const updated: VaultEntry = {
        ...conflict.incomingEntry,
        revision: Math.max(conflict.localEntry?.revision ?? 1, conflict.incomingEntry.revision) + 1,
        updatedAt: now,
      };
      if (mergedTs !== undefined) {
        updated.passwordUpdatedAt = mergedTs;
      } else {
        delete updated.passwordUpdatedAt;
      }
      if (idx >= 0) nextNotes[idx] = updated;
      else nextNotes.unshift(updated);
    } else if (choice === 'keepBoth') {
      const preservedTs = resolveMergedPasswordUpdatedAt(undefined, conflict.incomingEntry, now);
      const duplicate: VaultEntry = {
        ...conflict.incomingEntry,
        id: crypto.randomUUID(),
        title: `${conflict.incomingEntry.title || 'Untitled'} (${copySuffix})`,
        createdAt: now,
        updatedAt: now,
        revision: 1,
      };
      if (preservedTs !== undefined) {
        duplicate.passwordUpdatedAt = preservedTs;
      } else {
        delete duplicate.passwordUpdatedAt;
      }
      nextNotes = [duplicate, ...nextNotes];
    }
    // 'keepLocal' leaves existing entry untouched
  } else if (conflict.itemType === 'totp' && conflict.incomingTotp) {
    if (choice === 'acceptIncoming') {
      const idx = nextTotp.findIndex((a) => a.id === conflict.itemId);
      const updated: TotpAccount = {
        ...conflict.incomingTotp,
        revision: Math.max(conflict.localTotp?.revision ?? 1, conflict.incomingTotp.revision) + 1,
        updatedAt: now,
      };
      if (idx >= 0) nextTotp[idx] = updated;
      else nextTotp.unshift(updated);
    } else if (choice === 'keepBoth') {
      const duplicate: TotpAccount = {
        ...conflict.incomingTotp,
        id: crypto.randomUUID(),
        accountLabel: `${conflict.incomingTotp.accountLabel} (${copySuffix})`,
        createdAt: now,
        updatedAt: now,
        revision: 1,
      };
      nextTotp = [duplicate, ...nextTotp];
    }
  }

  const nextConflicts = payload.conflicts.map((c) =>
    c.id === conflictId
      ? {
          ...c,
          status: 'resolved' as const,
          resolution: choice,
          resolvedAt: now,
        }
      : c
  );

  return {
    ...payload,
    updatedAt: now,
    notes: nextNotes,
    totpAccounts: nextTotp,
    conflicts: nextConflicts,
  };
}

/**
 * Ultra-compact URL-safe encoding for serverless WebRTC LAN Offer/Answer SDP handshake tokens.
 * Uses strictly `iceServers: []` (local Wi-Fi/hotspot host candidates only — ZERO external servers).
 * Strips verbose boilerplate SDP lines into a minimal `SKO-...` / `SKA-...` token (~160–220 chars)
 * so offline QR codes stay crisp, low-density, and fast to scan on every phone camera.
 */
export interface LanSignalToken {
  type: 'offer' | 'answer';
  sdp: string;
  deviceName: string;
}

const COMPACT_OFFER_PREFIX = 'SKO-';
const COMPACT_ANSWER_PREFIX = 'SKA-';
const COMPACT_QR_PREFIX = 'SKQ:';
const LEGACY_QR_PREFIX = 'SKQR1:';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array {
  const clean = input.trim().replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
  const binary = atob(clean + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hexFingerprintToBase64Url(hexColon: string): string | null {
  const parts = hexColon.trim().split(':');
  if (parts.length !== 32) return null;
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    const parsed = Number.parseInt(parts[i], 16);
    if (Number.isNaN(parsed)) return null;
    bytes[i] = parsed;
  }
  return toBase64Url(bytes);
}

function base64UrlToHexFingerprint(b64: string): string | null {
  try {
    const bytes = fromBase64Url(b64);
    if (bytes.length !== 32) return null;
    return Array.from(bytes)
      .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
      .join(':');
  } catch {
    return null;
  }
}

interface CompactCandidate {
  ip: string;
  port: string;
  proto: 'u' | 't';
  tcpType?: string;
  rank: number;
}

function rankLanCandidate(ip: string, proto: 'u' | 't'): number {
  const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(ip);
  const isPrivateIpv4 =
    isIpv4 &&
    (ip.startsWith('192.168.') ||
      ip.startsWith('10.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip));
  const isMdns = ip.endsWith('.local');
  const protoScore = proto === 'u' ? 0 : 10;
  if (isPrivateIpv4) return 1 + protoScore;
  if (isIpv4 && !ip.startsWith('127.')) return 2 + protoScore;
  if (isMdns) return 3 + protoScore;
  if (ip.includes(':') && !ip.startsWith('::1')) return 4 + protoScore;
  return 5 + protoScore;
}

function extractCompactCandidates(sdp: string): string[] {
  const lines = sdp.split(/\r?\n/);
  const seen = new Set<string>();
  const collected: CompactCandidate[] = [];

  for (const line of lines) {
    if (!line.startsWith('a=candidate:')) continue;
    const parts = line.slice('a=candidate:'.length).trim().split(/\s+/);
    if (parts.length < 8) continue;
    const component = parts[1];
    const protoRaw = parts[2].toLowerCase();
    const ip = parts[4];
    const port = parts[5];
    const typIdx = parts.indexOf('typ');
    const candType = typIdx >= 0 ? parts[typIdx + 1] : '';

    if (component !== '1' || candType !== 'host') continue;
    if (protoRaw !== 'udp' && protoRaw !== 'tcp') continue;
    if (!ip || !port || ip === '0.0.0.0' || ip === '::') continue;

    const proto: 'u' | 't' = protoRaw === 'tcp' ? 't' : 'u';
    const tcpTypeIdx = parts.indexOf('tcptype');
    const tcpType = proto === 't' && tcpTypeIdx >= 0 ? parts[tcpTypeIdx + 1] : undefined;

    const dedupeKey = `${proto}:${ip}:${port}:${tcpType ?? ''}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    collected.push({
      ip,
      port,
      proto,
      tcpType,
      rank: rankLanCandidate(ip, proto),
    });
  }

  collected.sort((a, b) => a.rank - b.rank);
  return collected.slice(0, 4).map((c) => {
    if (c.proto === 't') {
      return `${c.ip},${c.port},t${c.tcpType ? `:${c.tcpType}` : ''}`;
    }
    return `${c.ip},${c.port}`;
  });
}

function tryEncodeCompactLanToken(signal: LanSignalToken): string | null {
  const ufragMatch = signal.sdp.match(/^a=ice-ufrag:([^\r\n]+)/m);
  const pwdMatch = signal.sdp.match(/^a=ice-pwd:([^\r\n]+)/m);
  const fpMatch = signal.sdp.match(/^a=fingerprint:sha-256\s+([0-9a-fA-F:]+)/m);
  if (!ufragMatch || !pwdMatch || !fpMatch) return null;

  const fpB64 = hexFingerprintToBase64Url(fpMatch[1]);
  if (!fpB64) return null;

  const setupMatch = signal.sdp.match(/^a=setup:(actpass|active|passive)/m);
  const setupVal = setupMatch?.[1] ?? (signal.type === 'offer' ? 'actpass' : 'active');
  const setupCode = setupVal === 'actpass' ? '0' : setupVal === 'active' ? '1' : '2';

  const midMatch = signal.sdp.match(/^a=mid:([^\r\n]+)/m);
  const mid = (midMatch?.[1] ?? '0').trim();

  const sctpMatch = signal.sdp.match(/^a=sctp-port:(\d+)/m);
  const sctpPort = sctpMatch?.[1] ?? '5000';

  const candidates = extractCompactCandidates(signal.sdp);
  const cleanName = (signal.deviceName || 'Peer')
    .replace(/[|\r\n]/g, ' ')
    .trim()
    .slice(0, 24);

  const rawBody = [
    ufragMatch[1].trim(),
    pwdMatch[1].trim(),
    fpB64,
    setupCode,
    mid,
    sctpPort,
    candidates.join(';'),
    cleanName,
  ].join('|');

  const prefix = signal.type === 'offer' ? COMPACT_OFFER_PREFIX : COMPACT_ANSWER_PREFIX;
  return `${prefix}${toBase64Url(new TextEncoder().encode(rawBody))}`;
}

function stripSyncControlChars(input: string): string {
  return input.replace(/[\r\n\x00-\x1F\x7F]/g, '').trim();
}

function tryDecodeCompactLanToken(rawToken: string): LanSignalToken | null {
  const trimmed = stripSyncControlChars(rawToken).replace(/\s+/g, '');
  const isOffer = trimmed.startsWith(COMPACT_OFFER_PREFIX);
  const isAnswer = trimmed.startsWith(COMPACT_ANSWER_PREFIX);
  if (!isOffer && !isAnswer) return null;

  try {
    const encoded = trimmed.slice(4);
    const body = new TextDecoder().decode(fromBase64Url(encoded));
    const parts = body.split('|');
    if (parts.length < 7) return null;

    const [ufragRaw, pwdRaw, fpB64Raw, setupCodeRaw, midRaw, sctpPortRaw, candsRaw, ...nameParts] =
      parts;
    const ufrag = stripSyncControlChars(ufragRaw);
    const pwd = stripSyncControlChars(pwdRaw);
    const fpB64 = stripSyncControlChars(fpB64Raw);
    const setupCode = stripSyncControlChars(setupCodeRaw);
    if (!ufrag || !pwd || !fpB64) return null;

    const fpHex = base64UrlToHexFingerprint(fpB64);
    if (!fpHex) return null;

    const setup = setupCode === '0' ? 'actpass' : setupCode === '2' ? 'passive' : 'active';
    const mid = stripSyncControlChars(midRaw) || '0';
    const cleanSctp = stripSyncControlChars(sctpPortRaw);
    const sctpPort = /^\d+$/.test(cleanSctp) ? cleanSctp : '5000';
    const deviceName = stripSyncControlChars(nameParts.join('|')) || 'Local Peer';

    const candLines: string[] = [];
    const cleanCandsRaw = stripSyncControlChars(candsRaw);
    if (cleanCandsRaw) {
      const entries = cleanCandsRaw.split(';').filter(Boolean);
      entries.forEach((entry, idx) => {
        const segs = entry.split(',');
        const ip = stripSyncControlChars(segs[0] ?? '').replace(/\s+/g, '');
        const port = stripSyncControlChars(segs[1] ?? '');
        const protoSpec = stripSyncControlChars(segs[2] ?? '').replace(/\s+/g, '');
        if (!ip || !port || !/^\d+$/.test(port)) return;

        if (protoSpec.startsWith('t')) {
          const tcpTypeRaw = protoSpec.includes(':') ? protoSpec.split(':')[1] : 'passive';
          const tcpType = /^[a-z]+$/i.test(tcpTypeRaw) ? tcpTypeRaw : 'passive';
          const priority = 1518280447 - idx * 100;
          candLines.push(
            `a=candidate:${idx + 1} 1 tcp ${priority} ${ip} ${port} typ host tcptype ${tcpType} generation 0`
          );
        } else {
          const priority = 2113937151 - idx * 100;
          candLines.push(
            `a=candidate:${idx + 1} 1 udp ${priority} ${ip} ${port} typ host generation 0`
          );
        }
      });
    }

    const sdpLines = [
      'v=0',
      'o=- 4611731400430051336 2 IN IP4 127.0.0.1',
      's=-',
      't=0 0',
      `a=group:BUNDLE ${mid}`,
      'a=extmap-allow-mixed',
      'a=msid-semantic: WMS',
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
      'c=IN IP4 0.0.0.0',
      `a=ice-ufrag:${ufrag}`,
      `a=ice-pwd:${pwd}`,
      'a=ice-options:trickle',
      `a=fingerprint:sha-256 ${fpHex}`,
      `a=setup:${setup}`,
      `a=mid:${mid}`,
      `a=sctp-port:${sctpPort}`,
      'a=max-message-size:262144',
      ...candLines,
      'a=end-of-candidates',
    ];

    return {
      type: isOffer ? 'offer' : 'answer',
      sdp: `${sdpLines.join('\r\n')}\r\n`,
      deviceName,
    };
  } catch {
    return null;
  }
}

export function encodeLanSignalToken(signal: LanSignalToken): string {
  const compact = tryEncodeCompactLanToken(signal);
  if (compact) return compact;
  return toBase64Url(new TextEncoder().encode(JSON.stringify(signal)));
}

export function decodeLanSignalToken(token: string): LanSignalToken | null {
  const cleaned = stripSyncControlChars(token);
  if (!cleaned) return null;

  const compactDecoded = tryDecodeCompactLanToken(cleaned);
  if (compactDecoded) return compactDecoded;

  // Backward-compatible legacy base64url JSON token support
  try {
    const bytes = fromBase64Url(cleaned.replace(/\s+/g, ''));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<LanSignalToken>;
    if (
      (parsed.type !== 'offer' && parsed.type !== 'answer') ||
      typeof parsed.sdp !== 'string' ||
      !parsed.sdp.includes('v=0')
    ) {
      return null;
    }
    return {
      type: parsed.type,
      sdp: parsed.sdp,
      deviceName:
        typeof parsed.deviceName === 'string' && stripSyncControlChars(parsed.deviceName)
          ? stripSyncControlChars(parsed.deviceName)
          : 'Local Peer',
    };
  } catch {
    return null;
  }
}

/**
 * Encodes a minimal QR payload with zero redundant JSON wrapper overhead:
 * - Host Offer QR: `SKQ:<PASSKEY>|<COMPACT_OFFER_TOKEN>`
 * - Peer Answer QR: `<COMPACT_ANSWER_TOKEN>` (Host already owns the passkey)
 */
export function encodeSyncQrPayload(token: string, passkey?: string): string {
  const cleanToken = stripSyncControlChars(token);
  const cleanKey = passkey ? stripSyncControlChars(passkey) : undefined;
  if (cleanKey) {
    return `${COMPACT_QR_PREFIX}${cleanKey}|${cleanToken}`;
  }
  return cleanToken;
}

/**
 * Parses and validates any MSI LOCK Sync QR payload (compact `SKQ:`, raw `SKO-`/`SKA-`, or legacy `SKQR1:`).
 */
export function parseSyncQrPayload(raw: string): {
  passkey?: string;
  token: string;
  signal: LanSignalToken;
} | null {
  const trimmed = stripSyncControlChars(raw);
  if (!trimmed) return null;

  let passkey: string | undefined;
  let token = trimmed;

  if (trimmed.startsWith(COMPACT_QR_PREFIX)) {
    const body = trimmed.slice(COMPACT_QR_PREFIX.length);
    const sepIdx = body.indexOf('|');
    if (sepIdx < 0) return null;
    const rawKey = stripSyncControlChars(body.slice(0, sepIdx));
    const rawTok = stripSyncControlChars(body.slice(sepIdx + 1));
    if (!rawTok) return null;
    if (rawKey) passkey = rawKey;
    token = rawTok;
  } else if (trimmed.startsWith(LEGACY_QR_PREFIX)) {
    try {
      const parsed = JSON.parse(trimmed.slice(LEGACY_QR_PREFIX.length)) as {
        p?: unknown;
        t?: unknown;
      };
      if (typeof parsed.t !== 'string' || !stripSyncControlChars(parsed.t)) return null;
      if (typeof parsed.p === 'string' && stripSyncControlChars(parsed.p)) {
        passkey = stripSyncControlChars(parsed.p);
      }
      token = stripSyncControlChars(parsed.t);
    } catch {
      return null;
    }
  }

  const signal = decodeLanSignalToken(token);
  if (!signal) return null;

  return { passkey, token, signal };
}

export function waitForLanIceGathering(
  pc: RTCPeerConnection,
  timeoutMs: number = 1500
): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      pc.removeEventListener('icegatheringstatechange', onState);
      resolve();
    }, timeoutMs);

    const onState = () => {
      if (pc.iceGatheringState === 'complete') {
        window.clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onState);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onState);
  });
}
