import type { Validated } from "./validation";

// A cue is the "if" half of an if/then plan ("After breakfast"), with an
// optional local date and time. The "then" half is the plan's own step.
// Times are kept as the phone's local wall-clock text, not UTC: "8:30 after
// breakfast" means 8:30 wherever the user is.

export const CUE_MAX = 240;

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^(\d{2}):(\d{2})$/;

const pad = (n: number) => String(n).padStart(2, "0");

/** A local Date as "YYYY-MM-DD". */
export const localDay = (at: Date) =>
  `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;

/** A local Date as "HH:mm". */
export const localTime = (at: Date) =>
  `${pad(at.getHours())}:${pad(at.getMinutes())}`;

/** "YYYY-MM-DD" as local midnight, or null if no such day exists. */
export function parseDay(text: string): Date | null {
  const m = DATE.exec(text);
  if (!m) return null;
  const at = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return localDay(at) === text ? at : null;
}

function parseTime(text: string): [number, number] | null {
  const m = TIME.exec(text);
  if (!m) return null;
  const [h, min] = [Number(m[1]), Number(m[2])];
  return h < 24 && min < 60 ? [h, min] : null;
}

/** The local date-time a saved cue points at, for showing it. */
export function cueDate(cueAt: string): { day: Date; time: boolean } | null {
  const [dayText, timeText] = cueAt.split("T");
  const day = parseDay(dayText);
  if (!day) return null;
  if (!timeText) return { day, time: false };
  const time = parseTime(timeText);
  if (!time) return null;
  day.setHours(time[0], time[1]);
  return { day, time: true };
}

/**
 * Joins the picked date and time into the text saved as cue_at.
 * - A date alone is that whole day: today counts.
 * - A time alone is the next time the clock reads it: today, else tomorrow.
 * - Anything already gone is refused, so a reminder can never be in the past.
 */
export function cueAtFor(
  date: string | null,
  time: string | null,
  now: Date,
): Validated<string | null, "in_past" | "invalid"> {
  if (date === null && time === null) return { ok: true, value: null };
  const clock = time === null ? null : parseTime(time);
  if (time !== null && !clock) return { ok: false, error: "invalid" };

  let day: Date;
  if (date === null) {
    day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const at = new Date(day);
    at.setHours(clock![0], clock![1]);
    if (at.getTime() <= now.getTime()) day.setDate(day.getDate() + 1);
  } else {
    const parsed = parseDay(date);
    if (!parsed) return { ok: false, error: "invalid" };
    day = parsed;
  }

  if (!clock) {
    if (localDay(day) < localDay(now)) return { ok: false, error: "in_past" };
    return { ok: true, value: localDay(day) };
  }
  const at = new Date(day);
  at.setHours(clock[0], clock[1]);
  if (at.getTime() <= now.getTime()) return { ok: false, error: "in_past" };
  return { ok: true, value: `${localDay(day)}T${time}` };
}

/** The situation as typed, without the comma the sentence adds itself. */
export const tidySituation = (text: string) =>
  text.trim().replace(/[\s,]+$/u, "");

/** The step as the "then" half: "Open the report." → "open the report". */
export function thenPart(action: string): string {
  const step = action.trim().replace(/[\s.]+$/u, "");
  const first = step.split(/\s/u)[0] ?? "";
  // "PR review" keeps its capitals; "Open the report" reads on in lower case.
  const shout = first.length > 1 && first === first.toUpperCase();
  return shout ? step : step.charAt(0).toLowerCase() + step.slice(1);
}

/** "After breakfast" + "Open the report." → "After breakfast, I will open the report." */
export const describeCue = (situation: string, action: string) =>
  `${tidySituation(situation)}, I will ${thenPart(action)}.`;
