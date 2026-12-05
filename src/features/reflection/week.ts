import { parseDay } from "@/domain/cue";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2026-12-06" as its short day name, "Sun". */
export function dayName(day: string): string {
  const at = parseDay(day);
  return at ? DAYS[at.getDay()] : "";
}
