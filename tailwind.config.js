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

const spacing = {
  0: "0px",
  px: "1px",
  0.5: "2px",
  2.5: "10px",
  // TextField's helper sits 6 below the field, off the 4-point grid on purpose.
  helper: "6px",
  ...px(tokens.spacing, "space-"),
};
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
    borderWidth: {
      0: "0px",
      DEFAULT: "1px",
      field: "1.5px",
      2: "2px",
      "tile-chosen": "2.5px",
    },
    borderRadius: { none: "0px", ...px(tokens.radius, "radius-") },
    minHeight: {
      0: "0px",
      full: "100%",
      ...sizes,
      // Measured from the screen designs.
      art: "143px",
      row: "52px",
      stat: "54px",
      tile: "113px",
      // 06_Cue.png: the date and time rows.
      "cue-row": "64px",
      // 08_Outcome.png
      choice: "68px",
      // 12_Settings.png: the theme control; taller only for large text.
      segment: "42px",
    },
    minWidth: { 0: "0px", full: "100%", ...sizes },
    height: {
      auto: "auto",
      full: "100%",
      // 08_Outcome.png: the icon circle on each choice.
      chip: "52px",
      // 11_Support_Level.png: the radio circle.
      radio: "28px",
      ...spacing,
      ...sizes,
    },
    width: {
      auto: "auto",
      full: "100%",
      half: "50%",
      lilac: "66%",
      chip: "52px",
      radio: "28px",
      ...spacing,
      ...sizes,
    },
    maxWidth: { full: "100%", title: "71%" },
    extend: { inset: { half: "46%" } },
    fontSize: {},
    fontFamily: {},
    fontWeight: {},
  },
  plugins: [
    // type-title and so on: family, size, line height and spacing together.
    plugin(({ addUtilities }) => {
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
      );
      // body-lg without its line height, which shifts text inside iOS fields.
      addUtilities({
        ".type-input": {
          fontFamily: tokens.type["body-lg"].fontFamily,
          fontSize: `${tokens.type["body-lg"].fontSize}px`,
        },
      });
    }),
  ],
};
