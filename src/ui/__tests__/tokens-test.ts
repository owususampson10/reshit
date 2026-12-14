import postcss from "postcss";
import tailwindcss from "tailwindcss";

import tailwindConfig from "../../../tailwind.config";
import { colors, type ColorName, type ThemeName } from "../tokens";

const THEMES: ThemeName[] = ["light", "dark"];

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const PLAIN: ColorName[] = ["bg-screen", "bg-surface"];
const TINTED: ColorName[] = [
  "primary-tint",
  "primary-tint-strong",
  "lilac",
  "lilac-soft",
  "lilac-strong",
  "sun",
  "sun-soft",
  "peach",
  "pink",
  "mint",
];

describe.each(THEMES)("%s contrast", (theme) => {
  const c = colors[theme];

  test.each<[ColorName, ColorName[]]>([
    ["ink", [...PLAIN, ...TINTED]],
    ["text", [...PLAIN, ...TINTED]],
    ["text-muted", [...PLAIN, ...TINTED]],
    ["primary-text", [...PLAIN, ...TINTED]],
    // Too faint for tinted panels: use text-muted there.
    ["text-subtle", PLAIN],
    ["tab-inactive", PLAIN],
    ["on-primary", ["primary", "primary-pressed", "danger", "danger-pressed"]],
  ])("%s text is readable (4.5:1)", (text, backgrounds) => {
    for (const background of backgrounds) {
      expect(contrast(c[text], c[background])).toBeGreaterThanOrEqual(4.5);
    }
  });

  test.each<ColorName>(["border-control", "chart-line", "purple"])(
    "%s shapes are visible (3:1)",
    (shape) => {
      for (const background of PLAIN) {
        expect(contrast(c[shape], c[background])).toBeGreaterThanOrEqual(3);
      }
    },
  );
});

test("light and dark have the same colour names", () => {
  expect(Object.keys(colors.dark)).toEqual(Object.keys(colors.light));
});

describe("classes", () => {
  async function css(classes: string) {
    const result = await postcss([
      tailwindcss({
        ...tailwindConfig,
        content: [{ raw: `<a class="${classes}">`, extension: "html" }],
      }),
    ]).process("@tailwind utilities;", { from: undefined });
    return result.css;
  }

  test("colours come from the theme's variables", async () => {
    expect(await css("bg-bg-screen")).toContain(
      "background-color: var(--color-bg-screen)",
    );
  });

  test("spacing, radius and sizes are the design's measured pixels", async () => {
    const out = await css("p-6 rounded-lg min-h-touch min-h-button");
    expect(out).toContain("padding: 24px");
    expect(out).toContain("border-radius: 22px");
    expect(out).toContain("min-height: 48px");
    expect(out).toContain("min-height: 63px");
  });

  test("a type style sets family, size, line height and spacing", async () => {
    const out = await css("type-display-title");
    expect(out).toContain("font-family: Nunito_900Black");
    expect(out).toContain("font-size: 40px");
    expect(out).toContain("line-height: 43px");
    expect(out).toContain("letter-spacing: -0.5px");
  });

  test.each(["bg-red-500", "text-teal-800", "font-bold", "p-7", "text-xl"])(
    "%s doesn't exist, so off-design values can't be used",
    async (name) => {
      expect((await css(name)).trim()).toBe("");
    },
  );
});
