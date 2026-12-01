export const TITLE_MAX = 160;
export const ACTION_MAX = 240;
export const START_SIGNAL_MAX = 240;

export type Validated<T, E extends string> =
  | { ok: true; value: T }
  | { ok: false; error: E };

type TextResult = Validated<string, "blank" | "too_long">;

function validateText(input: string, max: number): TextResult {
  const value = input.trim();
  if (value === "") return { ok: false, error: "blank" };
  // Spread counts whole characters, so one emoji isn't counted as two.
  if ([...value].length > max) return { ok: false, error: "too_long" };
  return { ok: true, value };
}

export const validateTitle = (input: string) => validateText(input, TITLE_MAX);

export const validateAction = (input: string) =>
  validateText(input, ACTION_MAX);

export const validateStartSignal = (input: string) =>
  validateText(input, START_SIGNAL_MAX);

/** `now` is passed in so tests and use-cases control the clock. */
export function validateReminderAt(
  at: Date,
  now: Date,
): Validated<Date, "in_past" | "invalid_date"> {
  if (Number.isNaN(at.getTime())) return { ok: false, error: "invalid_date" };
  if (at.getTime() <= now.getTime()) return { ok: false, error: "in_past" };
  return { ok: true, value: at };
}
