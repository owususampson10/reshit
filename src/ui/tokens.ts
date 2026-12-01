import tokens from "./design-tokens.json";

// design-tokens.json is the design system's native/tokens.ts, with text and control
// sizes measured from Reshit_Individual_Screens, because pictures win. It is JSON so
// that tailwind.config.js can read the same file.
export const colors = tokens.colors;
export const type = tokens.type;

export type ThemeName = keyof typeof tokens.colors;
export type ColorName = keyof typeof tokens.colors.light;
export type TypeName = keyof typeof tokens.type;
