// Action mode's timer, remembered while the app is open so leaving the screen
// doesn't lose the countdown. Kept in memory only: it's not private and not
// worth saving, so a force-quit simply forgets it.

let kept: { episodeId: string; endsAt: number } | null = null;

/** When the timer for this start ends, if one is running. */
export function keptEndsAt(episodeId: string): number | null {
  return kept?.episodeId === episodeId ? kept.endsAt : null;
}

/** Remember a running timer for this start, or forget it with null. */
export function keepTimer(episodeId: string, endsAt: number | null): void {
  kept = endsAt === null ? null : { episodeId, endsAt };
}

/** Forget any timer: the step changed, or the attempt is finished. */
export function forgetTimer(): void {
  kept = null;
}
