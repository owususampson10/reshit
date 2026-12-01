import {
  validateAction,
  validateReminderAt,
  validateStartSignal,
  validateTitle,
} from "../validation";

describe.each([
  ["title", validateTitle, 160],
  ["action", validateAction, 240],
  ["start signal", validateStartSignal, 240],
] as const)("%s", (_name, validate, max) => {
  test("is trimmed", () => {
    expect(validate("  \n Write it \t")).toEqual({ ok: true, value: "Write it" });
  });

  test.each(["", "   ", "\n\t", "\u200B", " \u2060\u200D "])("blank %j is rejected", (text) => {
    expect(validate(text)).toEqual({ ok: false, error: "blank" });
  });

  test("invisible characters inside visible text are kept", () => {
    expect(validate("👩\u200D💻")).toEqual({ ok: true, value: "👩\u200D💻" });
  });

  test("one character is fine", () => {
    expect(validate("a").ok).toBe(true);
  });

  test("the longest allowed text is fine, with spaces around it", () => {
    expect(validate(` ${"a".repeat(max)} `).ok).toBe(true);
  });

  test("one character too many is rejected", () => {
    expect(validate("a".repeat(max + 1))).toEqual({
      ok: false,
      error: "too_long",
    });
  });

  test("an emoji counts as one character", () => {
    expect(validate("🌱".repeat(max)).ok).toBe(true);
    expect(validate("🌱".repeat(max + 1)).ok).toBe(false);
  });
});

describe("reminder time", () => {
  const now = new Date("2026-12-01T10:00:00Z");
  const at = (ms: number) => new Date(now.getTime() + ms);

  test("a future time is fine", () => {
    expect(validateReminderAt(at(1), now)).toEqual({ ok: true, value: at(1) });
  });

  test.each([0, -1, -86_400_000])("now or the past (%i ms) is rejected", (ms) => {
    expect(validateReminderAt(at(ms), now)).toEqual({
      ok: false,
      error: "in_past",
    });
  });

  test("a date that isn't real is rejected", () => {
    expect(validateReminderAt(new Date("nope"), now)).toEqual({
      ok: false,
      error: "invalid_date",
    });
  });
});
