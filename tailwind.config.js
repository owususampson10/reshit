const plugin = require("tailwindcss/plugin");

const tokens = require("./src/ui/design-tokens.json");

/** { "space-6": 24 } becomes { 6: "24px" }. Pixels, because NativeWind's rem is 14. */
const px = (group, prefix) =>
  Object.fromEntries(
    Object.entries(group).map(([name, value]) => [
      name.replace(prefix, ""),
      `${value}px`,
    ]),
  );

const spacing = { 0: "0px", ...px(tokens.spacing, "space-") };
const sizes = px(tokens.size, "size-");

/** @type {import('tailwindcss').Config} */
module.exports = {
  // Every file that uses Nativewind classes lives under src/.
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  // Colours switch through variables set in src/ui/theme.tsx, not dark: classes.
  // NativeWind still crashes on web without this.
  darkMode: "class",
  presets: [require("nativewind/preset")],
  // Not "extend": only the design's own values exist.
  theme: {
    colors: {
      transparent: "transparent",
      ...Object.fromEntries(
        Object.keys(tokens.colors.light).map((name) => [
          name,
          `var(--color-${name})`,
        ]),
      ),
    },
    spacing,
    borderRadius: { none: "0px", ...px(tokens.radius, "radius-") },
    minHeight: { 0: "0px", full: "100%", ...sizes },
    minWidth: { 0: "0px", full: "100%", ...sizes },
    height: { auto: "auto", full: "100%", ...spacing, ...sizes },
    width: { auto: "auto", full: "100%", ...spacing, ...sizes },
    fontSize: {},
    fontFamily: {},
    fontWeight: {},
  },
  plugins: [
    // type-title and so on: family, size, line height and spacing together.
    plugin(({ addUtilities }) =>
      addUtilities(
        Object.fromEntries(
          Object.entries(tokens.type).map(([name, style]) => [
            `.type-${name}`,
            {
              fontFamily: style.fontFamily,
              fontSize: `${style.fontSize}px`,
              lineHeight: `${style.lineHeight}px`,
              letterSpacing: `${style.letterSpacing}px`,
            },
          ]),
        ),
      ),
    ),
  ],
};
