import { lastSevenDays } from "../week";

test("ends on today", () => {
  // 6 December 2026 is a Sunday, as in the design.
  expect(lastSevenDays(new Date(2026, 11, 6))).toEqual([
    "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun",
  ]);
  expect(lastSevenDays(new Date(2026, 11, 2))[6]).toBe("Wed");
});
