import { heroSize } from "../hero";

test("is the design's size at the design's shape", () => {
  expect(heroSize({ width: 404, height: 920, fontScale: 1 })).toBe(64);
});

test.each([
  [393, 852, 1],
  [375, 667, 1],
  [320, 568, 1],
  [393, 852, 1.5],
  [320, 568, 2],
])("%d x %d at text size %d: the longest word fits", (width, height, fontScale) => {
  const size = heroSize({ width, height, fontScale });
  expect(size * 4.2 * fontScale).toBeLessThanOrEqual(width - 72 + 1);
});

test("a short phone gets a smaller headline, so the button fits", () => {
  const tall = heroSize({ width: 375, height: 830, fontScale: 1 });
  expect(heroSize({ width: 375, height: 667, fontScale: 1 })).toBeLessThan(tall);
});

test("a wide window doesn't blow it up", () => {
  expect(heroSize({ width: 1400, height: 900, fontScale: 1 })).toBeLessThan(80);
});
