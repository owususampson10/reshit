import { heroVariant } from "../hero";

test.each([
  [375, 667, "display-title"],
  [375, 700, "display-hero"],
])("a short phone (%d x %d) uses %s, so the button fits", (width, height, variant) => {
  expect(heroVariant({ width, height, fontScale: 1 })).toBe(variant);
});

test.each([
  [430, 1, "display-hero"],
  [360, 1, "display-hero"],
  [320, 1, "display-title"],
  [390, 1.5, "display-title"],
  [320, 1.5, "title"],
  [390, 2, "title"],
  [320, 2, "heading"],
])("%d wide at text size %d uses %s", (width, fontScale, variant) => {
  expect(heroVariant({ width, height: 844, fontScale })).toBe(variant);
});
