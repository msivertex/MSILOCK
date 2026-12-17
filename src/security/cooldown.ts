/**
 * Progressive cooldown schedule for failed Master Password unlock attempts.
 * Keeps normal typos forgiving while slowing brute-force guessing.
 */
const COOLDOWN_SECONDS_BY_ATTEMPT: readonly number[] = [
  0,   // 1st failure
  0,   // 2nd failure
  5,   // 3rd failure
  15,  // 4th failure
  30,  // 5th failure
  60,  // 6th failure
  120, // 7th failure
  300, // 8th+ failure (5 min cap)
];

export function getCooldownMsForAttempts(failedAttempts: number): number {
  if (failedAttempts <= 0) return 0;
  const idx = Math.min(failedAttempts - 1, COOLDOWN_SECONDS_BY_ATTEMPT.length - 1);
  return COOLDOWN_SECONDS_BY_ATTEMPT[idx] * 1000;
}

export function getRemainingCooldownSeconds(lockedUntil: number | null, now: number = Date.now()): number {
  if (!lockedUntil || lockedUntil <= now) return 0;
  return Math.ceil((lockedUntil - now) / 1000);
}
