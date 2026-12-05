import { dayName } from "../week";

test("names a saved local day", () => {
  // 6 December 2026 is a Sunday, as in the design.
  expect(dayName("2026-12-06")).toBe("Sun");
  expect(dayName("2026-11-30")).toBe("Mon");
  expect(dayName("not a day")).toBe("");
});
