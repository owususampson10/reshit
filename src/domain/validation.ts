export const TITLE_MAX = 160;
export const CATEGORY_MAX = 60;
export const ACTION_MAX = 240;
export const START_SIGNAL_MAX = 240;
export const NEXT_ACTION_MAX = 240;
export const NOTE_MAX = 1000;
export const NEED_MAX = 240;

export type Validated<T, E extends string> =
  { ok: true; value: T } | { ok: false; error: E };

type TextResult = Validated<string, "blank" | "too_long">;

// Zero-width characters, which trim() leaves behind. Text made only of these
// looks empty.
const INVISIBLE = /[\u200B-\u200F\u2060\uFEFF]/gu;

function validateText(input: string, max: number): TextResult {
  const value = input.trim();
  if (value.replace(INVISIBLE, "").trim() === "")
    return { ok: false, error: "blank" };
  // Spread counts whole characters, so one emoji isn't counted as two.
  if ([...value].length > max) return { ok: false, error: "too_long" };
  return { ok: true, value };
}

export const validateTitle = (input: string) => validateText(input, TITLE_MAX);

export const validateAction = (input: string) =>
  validateText(input, ACTION_MAX);

export const validateStartSignal = (input: string) =>
  validateText(input, START_SIGNAL_MAX);

/** What a blocked user needs before they can begin. */
export const validateNeed = (input: string) => validateText(input, NEED_MAX);

/** Optional text: blank means the user left it out, so it is stored as null. */
function validateOptional(
  input: string | undefined,
  max: number,
): Validated<string | null, "too_long"> {
  const result = validateText(input ?? "", max);
  if (result.ok) return result;
  if (result.error === "blank") return { ok: true, value: null };
  return { ok: false, error: result.error };
}

export const validateCategory = (input?: string) =>
  validateOptional(input, CATEGORY_MAX);

export const validateNote = (input?: string) =>
  validateOptional(input, NOTE_MAX);

export const validateNextAction = (input?: string) =>
  validateOptional(input, NEXT_ACTION_MAX);

/** `now` is passed in so tests and use-cases control the clock. */
export function validateReminderAt(
  at: Date,
  now: Date,
): Validated<Date, "in_past" | "invalid_date"> {
  if (Number.isNaN(at.getTime())) return { ok: false, error: "invalid_date" };
  if (at.getTime() <= now.getTime()) return { ok: false, error: "in_past" };
  return { ok: true, value: at };
}
