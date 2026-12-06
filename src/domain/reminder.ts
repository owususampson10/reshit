import { cueDate } from "./cue";
import { validateReminderAt, type Validated } from "./validation";

export type QuietHours = { start: string; end: string } | null;

const TIME = /^(\d{2}):(\d{2})$/;

/** Minutes after midnight for a local "HH:mm", or null if it isn't one. */
export function minutes(text: string): number | null {
  const m = TIME.exec(text);
  if (!m) return null;
  const [h, min] = [Number(m[1]), Number(m[2])];
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/** Whether a local time falls in quiet hours. Overnight windows wrap midnight. */
export function inQuietHours(at: Date, quiet: QuietHours): boolean {
  if (!quiet) return false;
  const start = minutes(quiet.start);
  const end = minutes(quiet.end);
  if (start === null || end === null || start === end) return false;
  const now = at.getHours() * 60 + at.getMinutes();
  return start < end ? now >= start && now < end : now >= start || now < end;
}

/**
 * When a cue's reminder goes off. Only a cue with a time has a moment to go
 * off at; it's never in the past, and never in quiet hours (refused, not moved,
 * so the user always knows when it will come).
 */
export function reminderTime(
  cueAt: string | null,
  now: Date,
  quiet: QuietHours,
): Validated<Date, "needs_time" | "in_past" | "quiet_hours"> {
  const parsed = cueAt ? cueDate(cueAt) : null;
  if (!parsed?.time) return { ok: false, error: "needs_time" };
  const valid = validateReminderAt(parsed.day, now);
  if (!valid.ok) return { ok: false, error: "in_past" };
  if (inQuietHours(parsed.day, quiet))
    return { ok: false, error: "quiet_hours" };
  return { ok: true, value: parsed.day };
}
