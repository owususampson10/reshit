// Action mode's optional timer. It only shows time passing: nothing about it is
// saved, and it never counts as a start.

export const TIMER_MS = 5 * 60 * 1000;

/** Counting from an end time keeps it right after the app was in the background. */
export function timeLeft(endsAt: number, now: number): number {
  return Math.max(0, endsAt - now);
}

/** Whole seconds, rounded up: 05:00 when it starts, 00:00 only at the end. */
function seconds(ms: number): number {
  return Math.ceil(ms / 1000);
}

/** mm:ss, as on the screen. */
export function clock(ms: number): string {
  const s = seconds(ms);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** What a screen reader says in place of "04:59". */
export function spokenTime(ms: number): string {
  const s = seconds(ms);
  if (s === 0) return "Time's up";
  const m = Math.floor(s / 60);
  const rest = s % 60;
  const parts = [m ? plural(m, "minute") : "", rest ? plural(rest, "second") : ""];
  return `${parts.filter(Boolean).join(" ")} left`;
}
