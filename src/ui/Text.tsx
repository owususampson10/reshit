import { Text as NativeText, type TextProps } from "react-native";

import { useChosenTextStyle } from "./textSize";
import { type, type TypeName } from "./tokens";

// Written out in full so Tailwind can find the class names.
const VARIANTS: Record<TypeName, string> = {
  "display-hero": "type-display-hero",
  "display-title": "type-display-title",
  title: "type-title",
  "banner-title": "type-banner-title",
  heading: "type-heading",
  button: "type-button",
  "button-large": "type-button-large",
  "button-secondary": "type-button-secondary",
  "body-lg": "type-body-lg",
  body: "type-body",
  label: "type-label",
  caption: "type-caption",
  lead: "type-lead",
  subtitle: "type-subtitle",
  "subtitle-lg": "type-subtitle-lg",
  question: "type-question",
  tagline: "type-tagline",
  "tagline-small": "type-tagline-small",
  tab: "type-tab",
  "tab-open": "type-tab-open",
};

const COLORS = {
  ink: "text-ink",
  text: "text-text",
  "text-muted": "text-text-muted",
  /** Only on bg-screen and bg-surface. Too faint for tinted panels. */
  "text-subtle": "text-text-subtle",
  "primary-text": "text-primary-text",
  "brand-deep": "text-brand-deep",
  "on-primary": "text-on-primary",
  "tab-inactive": "text-tab-inactive",
};

/**
 * Big type (titles, headings, buttons) grows only to this many px. At 200% on a
 * 360-wide phone a doubled title broke words in two (Task 26). iOS's own
 * large titles also grow less than body text. Smaller type grows in full.
 */
export const BIG_TEXT_MAX = 48;

/** The most a variant may grow, or undefined for no limit. */
export function growthLimit(variant: TypeName): number | undefined {
  const base = type[variant].fontSize;
  return base * 2 > BIG_TEXT_MAX ? Math.max(1, BIG_TEXT_MAX / base) : undefined;
}

type Props = TextProps & {
  variant?: TypeName;
  color?: keyof typeof COLORS;
  /** Announced as a heading. */
  heading?: boolean;
  /**
   * Grows or shrinks the style with something drawn to the screen's width
   * (useDesignScale), on top of the text size. For words inside a shape that
   * scales, like Reflection's violet card.
   */
  scaleBy?: number;
};

export function Text({
  variant = "body",
  color = "text",
  heading,
  className = "",
  style,
  scaleBy,
  ...rest
}: Props) {
  // A screen's own cap wins over the big-type limit.
  const cap = rest.maxFontSizeMultiplier ?? growthLimit(variant);
  // A size chosen in Settings replaces the phone's scaling (see textSize).
  const chosen = useChosenTextStyle(variant, cap);
  const base = chosen ?? type[variant];
  const sized =
    scaleBy === undefined
      ? chosen
      : { fontSize: base.fontSize * scaleBy, lineHeight: (base.lineHeight ?? 0) * scaleBy || undefined };
  return (
    <NativeText
      accessibilityRole={heading ? "header" : undefined}
      {...rest}
      maxFontSizeMultiplier={cap}
      allowFontScaling={chosen ? false : rest.allowFontScaling}
      style={sized ? [sized, style] : style}
      className={`${VARIANTS[variant]} ${COLORS[color]} ${className}`}
    />
  );
}
