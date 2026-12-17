import type { TotpAccount, TrashItem, VaultEntry, VaultPayload } from '../types/vault';

export const TRASH_RETENTION_DAYS = 30;
export const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

/**
 * Computes whole days remaining before a trashed item expires (30-day retention).
 * Returns 0 if already expired.
 */
export function getTrashRemainingDays(deletedAt: number, now: number = Date.now()): number {
  const expiresAt = deletedAt + TRASH_RETENTION_MS;
  const remainingMs = expiresAt - now;
  if (remainingMs <= 0) return 0;
  return Math.min(TRASH_RETENTION_DAYS, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

/**
 * Automatically filters out trashed items older than 30 days.
 */
export function purgeExpiredTrash(
  trash: TrashItem[],
  now: number = Date.now()
): { activeTrash: TrashItem[]; purgedCount: number } {
  const cutoff = now - TRASH_RETENTION_MS;
  const activeTrash: TrashItem[] = [];
  let purgedCount = 0;

  for (const item of trash) {
    if (item.deletedAt > cutoff) {
      activeTrash.push(item);
    } else {
      purgedCount += 1;
    }
  }

  return { activeTrash, purgedCount };
}

/**
 * Moves a VaultEntry from active notes into the 30-day Trash collection.
 */
export function moveEntryToTrash(
  payload: VaultPayload,
  entryId: string,
  now: number = Date.now()
): VaultPayload {
  const target = payload.notes.find((n) => n.id === entryId);
  if (!target) return payload;

  const trashRecord: TrashItem = {
    id: crypto.randomUUID(),
    itemType: 'entry',
    deletedAt: now,
    entry: target,
  };

  return {
    ...payload,
    updatedAt: now,
    notes: payload.notes.filter((n) => n.id !== entryId),
    trash: [trashRecord, ...payload.trash],
  };
}

/**
 * Moves a TOTP 2FA account from active totpAccounts into the 30-day Trash collection.
 */
export function moveTotpToTrash(
  payload: VaultPayload,
  totpId: string,
  now: number = Date.now()
): VaultPayload {
  const target = payload.totpAccounts.find((a) => a.id === totpId);
  if (!target) return payload;

  const trashRecord: TrashItem = {
    id: crypto.randomUUID(),
    itemType: 'totp',
    deletedAt: now,
    totp: target,
  };

  return {
    ...payload,
    updatedAt: now,
    totpAccounts: payload.totpAccounts.filter((a) => a.id !== totpId),
    trash: [trashRecord, ...payload.trash],
  };
}

/**
 * Restores a trashed entry or TOTP account back into the active vault safely.
 */
export function restoreTrashItem(
  payload: VaultPayload,
  trashId: string,
  now: number = Date.now()
): { nextPayload: VaultPayload; restoredType: 'entry' | 'totp' | null } {
  const item = payload.trash.find((t) => t.id === trashId);
  if (!item) return { nextPayload: payload, restoredType: null };

  const remainingTrash = payload.trash.filter((t) => t.id !== trashId);

  if (item.itemType === 'entry' && item.entry) {
    const idExists = payload.notes.some((n) => n.id === item.entry!.id);
    const restoredEntry: VaultEntry = {
      ...item.entry,
      id: idExists ? crypto.randomUUID() : item.entry.id,
      updatedAt: now,
      revision: (item.entry.revision ?? 1) + 1,
    };
    return {
      restoredType: 'entry',
      nextPayload: {
        ...payload,
        updatedAt: now,
        notes: [restoredEntry, ...payload.notes],
        trash: remainingTrash,
      },
    };
  }

  if (item.itemType === 'totp' && item.totp) {
    const idExists = payload.totpAccounts.some((a) => a.id === item.totp!.id);
    const restoredTotp: TotpAccount = {
      ...item.totp,
      id: idExists ? crypto.randomUUID() : item.totp.id,
      updatedAt: now,
      revision: (item.totp.revision ?? 1) + 1,
    };
    return {
      restoredType: 'totp',
      nextPayload: {
        ...payload,
        updatedAt: now,
        totpAccounts: [restoredTotp, ...payload.totpAccounts],
        trash: remainingTrash,
      },
    };
  }

  return {
    restoredType: null,
    nextPayload: {
      ...payload,
      updatedAt: now,
      trash: remainingTrash,
    },
  };
}

/**
 * Permanently erases a single item from Trash.
 */
export function permanentlyDeleteTrashItem(
  payload: VaultPayload,
  trashId: string,
  now: number = Date.now()
): VaultPayload {
  return {
    ...payload,
    updatedAt: now,
    trash: payload.trash.filter((t) => t.id !== trashId),
  };
}

/**
 * Permanently erases all items in Trash.
 */
export function emptyTrash(payload: VaultPayload, now: number = Date.now()): VaultPayload {
  return {
    ...payload,
    updatedAt: now,
    trash: [],
  };
}
