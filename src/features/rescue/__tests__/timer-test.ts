import { clock, spokenTime, timeLeft, TIMER_MS } from "../timer";
import { forgetTimer, keepTimer, keptEndsAt } from "../timerMemory";

test("the timer is five minutes", () => {
  expect(TIMER_MS).toBe(5 * 60 * 1000);
});

test("time left counts from the end time, never below zero", () => {
  expect(timeLeft(10_000, 4_000)).toBe(6_000);
  expect(timeLeft(10_000, 10_000)).toBe(0);
  expect(timeLeft(10_000, 99_000)).toBe(0);
});

test.each([
  [TIMER_MS, "05:00"],
  // A part-second still counts, so the clock shows 05:00 when it starts and
  // 00:00 only at the very end.
  [TIMER_MS - 1, "05:00"],
  [TIMER_MS - 1000, "04:59"],
  [61_000, "01:01"],
  [999, "00:01"],
  [0, "00:00"],
])("%d ms shows as %s", (ms, shown) => {
  expect(clock(ms)).toBe(shown);
});

test.each([
  [TIMER_MS, "5 minutes left"],
  [61_000, "1 minute 1 second left"],
  [125_000, "2 minutes 5 seconds left"],
  [30_000, "30 seconds left"],
  [0, "Time's up"],
])("%d ms is read out as %s", (ms, spoken) => {
  expect(spokenTime(ms)).toBe(spoken);
});

describe("the timer is remembered for its start, while the app is open", () => {
  afterEach(() => forgetTimer());

  test("nothing is remembered at first", () => {
    expect(keptEndsAt("e1")).toBeNull();
  });

  test("a running timer is kept for the same start only", () => {
    keepTimer("e1", 9_000);
    expect(keptEndsAt("e1")).toBe(9_000);
    expect(keptEndsAt("e2")).toBeNull();
  });

  test("turning it off, or forgetting, clears it", () => {
    keepTimer("e1", 9_000);
    keepTimer("e1", null);
    expect(keptEndsAt("e1")).toBeNull();
    keepTimer("e1", 9_000);
    forgetTimer();
    expect(keptEndsAt("e1")).toBeNull();
  });
});
