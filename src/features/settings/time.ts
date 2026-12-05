import { formatCueValue } from "@/features/cue/CueTimeRow";

const pad = (n: number) => String(n).padStart(2, "0");

/** A local "HH:mm" as today at that time, for the phone's picker. */
export function timeToDate(time: string): Date {
  const [h, m] = time.split(":").map(Number);
  const at = new Date();
  at.setHours(h, m, 0, 0);
  return at;
}

/** The picker's time as a local "HH:mm". */
export const dateToTime = (at: Date) =>
  `${pad(at.getHours())}:${pad(at.getMinutes())}`;

/** "10:00 PM" or "22:00", as the phone writes times. */
export const showTime = (time: string) =>
  formatCueValue("time", timeToDate(time));
