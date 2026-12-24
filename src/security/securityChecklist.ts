import { BACKUP_REMINDER_INTERVAL_MS } from './backup';
import type { VaultPasswordHealthSummary } from './passwordTools';
import type { VaultMetadata } from '../types/vault';

export const CHECKLIST_HOME_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export type LastBackupFreshness = 'never' | 'fresh' | 'overdue';

export interface LastBackupStatus {
  status: LastBackupFreshness;
  lastBackupAt: number | null;
  ageHours: number | null;
  ageDays: number | null;
  isOverdue: boolean;
}

/**
 * Computes consistent last-backup age and overdue status across Settings,
 * Backup & Recovery, reminders, and the Security Checklist.
 */
export function evaluateLastBackupStatus(
  lastBackupAt: number | null | undefined,
  nowMs: number = Date.now()
): LastBackupStatus {
  if (typeof lastBackupAt !== 'number' || !Number.isFinite(lastBackupAt) || lastBackupAt <= 0) {
    return {
      status: 'never',
      lastBackupAt: null,
      ageHours: null,
      ageDays: null,
      isOverdue: false,
    };
  }

  const elapsedMs = Math.max(0, nowMs - lastBackupAt);
  const ageHours = Math.floor(elapsedMs / (60 * 60 * 1000));
  const ageDays = Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
  const isOverdue = elapsedMs >= BACKUP_REMINDER_INTERVAL_MS;

  return {
    status: isOverdue ? 'overdue' : 'fresh',
    lastBackupAt,
    ageHours,
    ageDays,
    isOverdue,
  };
}

export interface BackupAgeLabels {
  lastBackupNever: string;
  lastBackupJustNow: string;
  lastBackupHoursAgo: (hours: number) => string;
  lastBackupYesterday: string;
  lastBackupDaysAgo: (days: number) => string;
}

/**
 * Formats a consistent, human-friendly bilingual relative age string for last-backup displays.
 */
export function formatRelativeBackupAge(
  status: LastBackupStatus,
  labels: BackupAgeLabels
): string {
  if (status.status === 'never' || status.ageDays === null || status.ageHours === null) {
    return labels.lastBackupNever;
  }
  if (status.ageHours < 1) {
    return labels.lastBackupJustNow;
  }
  if (status.ageDays === 0) {
    return labels.lastBackupHoursAgo(status.ageHours);
  }
  if (status.ageDays === 1) {
    return labels.lastBackupYesterday;
  }
  return labels.lastBackupDaysAgo(status.ageDays);
}

export type SecurityChecklistItemId =
  | 'recoveryKey'
  | 'encryptedBackup'
  | 'persistentStorage'
  | 'biometricUnlock'
  | 'autoLock'
  | 'lockOnHide'
  | 'passwordHealth'
  | 'firstEntryAnd2fa';

export type SecurityChecklistActionId =
  | 'open-backup-recovery'
  | 'open-backup-export'
  | 'request-persistent-storage'
  | 'open-settings-biometric'
  | 'open-settings-autolock'
  | 'open-settings-lockonhide'
  | 'open-password-health'
  | 'create-entry'
  | 'open-totp';

export type SecurityChecklistItemState =
  | 'done'
  | 'overdue'
  | 'attention'
  | 'pending'
  | 'unsupported';

export interface SecurityChecklistItem {
  id: SecurityChecklistItemId;
  done: boolean;
  optional: boolean;
  state: SecurityChecklistItemState;
  action: SecurityChecklistActionId;
  /** Optional non-secret metadata for rendering contextual copy */
  criticalHealthCount?: number;
  hasEntries?: boolean;
  hasTotp?: boolean;
}

export interface SecurityChecklistSummary {
  items: SecurityChecklistItem[];
  completedCoreCount: number;
  totalCoreCount: number;
  completedAllCount: number;
  totalAllCount: number;
  progressPercent: number;
  isAllCoreDone: boolean;
  backupStatus: LastBackupStatus;
}

export interface DeriveSecurityChecklistInput {
  metadata: VaultMetadata;
  entryCount: number;
  totpCount: number;
  healthSummary: VaultPasswordHealthSummary;
  storagePersisted: boolean | null;
  canRequestPersist: boolean;
  biometricSupported: boolean;
  nowMs?: number;
  authMode?: 'offline' | 'google';
}

/**
 * Derives live security checklist items strictly from non-secret local vault state.
 * Never reads, stores, or returns passwords, secrets, or entry contents.
 */
export function deriveSecurityChecklist(
  input: DeriveSecurityChecklistInput
): SecurityChecklistSummary {
  const {
    metadata,
    entryCount,
    totpCount,
    healthSummary,
    storagePersisted,
    canRequestPersist,
    biometricSupported,
    nowMs = Date.now(),
    authMode = 'offline',
  } = input;

  const isOfflineMode = authMode === 'offline';
  const backupStatus = evaluateLastBackupStatus(metadata.lastBackupAt, nowMs);
  const items: SecurityChecklistItem[] = [];

  if (isOfflineMode) {
    // 1. Recovery Key active
    const recoveryDone = Boolean(metadata.recoveryKeyConfigured);
    items.push({
      id: 'recoveryKey',
      done: recoveryDone,
      optional: false,
      state: recoveryDone ? 'done' : 'attention',
      action: 'open-backup-recovery',
    });

    // 2. Encrypted backup made & not overdue (< 30 days)
    const backupDone = backupStatus.status === 'fresh';
    items.push({
      id: 'encryptedBackup',
      done: backupDone,
      optional: false,
      state:
        backupStatus.status === 'fresh'
          ? 'done'
          : backupStatus.status === 'overdue'
            ? 'overdue'
            : 'attention',
      action: 'open-backup-export',
    });
  }

  // 3. Persistent storage granted (or unsupported handled gracefully)
  const persistDone = storagePersisted === true;
  items.push({
    id: 'persistentStorage',
    done: persistDone,
    optional: !canRequestPersist && !persistDone,
    state: persistDone ? 'done' : canRequestPersist ? 'pending' : 'unsupported',
    action: 'request-persistent-storage',
  });

  if (isOfflineMode) {
    // 4. Biometric unlock enabled (included where supported or already enabled)
    const biometricEnabled = Boolean(metadata.biometric?.enabled);
    if (biometricSupported || biometricEnabled) {
      items.push({
        id: 'biometricUnlock',
        done: biometricEnabled,
        optional: false,
        state: biometricEnabled ? 'done' : 'pending',
        action: 'open-settings-biometric',
      });
    }

    // 5. Auto-lock configured (> 0 minutes)
    const autoLockDone = metadata.preferences.autoLockMinutes > 0;
    items.push({
      id: 'autoLock',
      done: autoLockDone,
      optional: false,
      state: autoLockDone ? 'done' : 'attention',
      action: 'open-settings-autolock',
    });

    // 6. Lock-on-hide reviewed (links to existing setting; never changes default)
    const lockOnHideReviewed = Boolean(
      metadata.preferences.lockOnHide ||
        (typeof metadata.preferences.lockOnHideReviewedAt === 'number' &&
          metadata.preferences.lockOnHideReviewedAt > 0)
    );
    items.push({
      id: 'lockOnHide',
      done: lockOnHideReviewed,
      optional: false,
      state: lockOnHideReviewed ? 'done' : 'pending',
      action: 'open-settings-lockonhide',
    });
  }

  // 7. Password Health (no critical weak/reused findings when passwords exist)
  const criticalHealthCount = healthSummary.weakCount + healthSummary.reusedCount;
  const hasPasswords = healthSummary.totalWithPasswords > 0;
  const healthDone = hasPasswords && criticalHealthCount === 0;
  items.push({
    id: 'passwordHealth',
    done: healthDone,
    optional: !hasPasswords,
    state: !hasPasswords ? 'pending' : criticalHealthCount > 0 ? 'attention' : 'done',
    action: 'open-password-health',
    criticalHealthCount,
  });

  // 8. Optional starter goal: at least one entry and one 2FA authenticator
  const hasEntries = entryCount > 0;
  const hasTotp = totpCount > 0;
  items.push({
    id: 'firstEntryAnd2fa',
    done: hasEntries && hasTotp,
    optional: true,
    state: hasEntries && hasTotp ? 'done' : 'pending',
    action: hasEntries ? 'open-totp' : 'create-entry',
    hasEntries,
    hasTotp,
  });

  const coreItems = items.filter((item) => !item.optional);
  const completedCoreCount = coreItems.filter((item) => item.done).length;
  const totalCoreCount = coreItems.length;
  const completedAllCount = items.filter((item) => item.done).length;
  const totalAllCount = items.length;
  const progressPercent =
    totalCoreCount > 0 ? Math.round((completedCoreCount / totalCoreCount) * 100) : 100;

  return {
    items,
    completedCoreCount,
    totalCoreCount,
    completedAllCount,
    totalAllCount,
    progressPercent,
    isAllCoreDone: completedCoreCount === totalCoreCount,
    backupStatus,
  };
}

/**
 * Returns true when the non-blocking first-run onboarding guide should display
 * automatically on the unlocked Vault Home screen (new/empty vault not yet completed or skipped).
 */
export function shouldShowFirstRunOnboarding(
  metadata: VaultMetadata,
  entryCount: number,
  totpCount: number
): boolean {
  const { onboardingCompletedAt, onboardingDismissedAt } = metadata.preferences;
  if (typeof onboardingCompletedAt === 'number' && onboardingCompletedAt > 0) {
    return false;
  }
  if (typeof onboardingDismissedAt === 'number' && onboardingDismissedAt > 0) {
    return false;
  }
  // Show automatically for a new or empty vault; never blocks unlock or existing populated vaults
  return entryCount === 0 && totpCount === 0;
}

export const HOME_SECURITY_REMINDER_DISMISSED_KEY =
  'msi_lock_home_security_reminder_dismissed_at';

/**
 * Reads the harmless local UI dismiss timestamp for the compact Home security reminder.
 * Stored strictly outside encrypted vault data; never changes Schema v5.
 */
export function getHomeSecurityReminderDismissedAt(
  storage?: Pick<Storage, 'getItem'> | null
): number | null {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (!store) return null;
    const raw = store.getItem(HOME_SECURITY_REMINDER_DISMISSED_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Persists the compact Home security reminder dismiss timestamp locally.
 */
export function setHomeSecurityReminderDismissedAt(
  timestampMs: number,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (!store) return;
    store.setItem(HOME_SECURITY_REMINDER_DISMISSED_KEY, String(timestampMs));
  } catch {
    // Ignore storage quota or private-mode errors silently
  }
}

/**
 * Returns true when the dismissible/snoozable home Security Checklist card
 * should display on Vault Home (always remains available in Settings).
 */
export function shouldShowHomeChecklistCard(
  metadata: VaultMetadata,
  checklist: SecurityChecklistSummary,
  nowMs: number = Date.now()
): boolean {
  if (checklist.isAllCoreDone) return false;
  const dismissedAt = metadata.preferences.checklistDismissedAt;
  if (typeof dismissedAt === 'number' && dismissedAt > 0) {
    if (nowMs - dismissedAt < CHECKLIST_HOME_SNOOZE_MS) {
      return false;
    }
  }
  return true;
}

/**
 * Returns true when the compact one-line Home security setup reminder should display.
 * Respects completion, in-session dismiss (never nags again in same session),
 * local UI dismiss snooze, and vault-metadata checklist snooze.
 */
export function shouldShowHomeSecurityReminder(
  metadata: VaultMetadata,
  checklist: SecurityChecklistSummary,
  options?: {
    dismissedInSession?: boolean;
    localDismissedAt?: number | null;
    nowMs?: number;
  }
): boolean {
  if (checklist.isAllCoreDone) return false;
  if (options?.dismissedInSession) return false;
  const nowMs = options?.nowMs ?? Date.now();
  const localDismissedAt = options?.localDismissedAt;
  if (typeof localDismissedAt === 'number' && localDismissedAt > 0) {
    if (nowMs - localDismissedAt < CHECKLIST_HOME_SNOOZE_MS) {
      return false;
    }
  }
  return shouldShowHomeChecklistCard(metadata, checklist, nowMs);
}
