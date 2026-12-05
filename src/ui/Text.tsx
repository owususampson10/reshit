import { Text as NativeText, type TextProps } from "react-native";

import { useChosenTextStyle } from "./textSize";
import type { TypeName } from "./tokens";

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

type Props = TextProps & {
  variant?: TypeName;
  color?: keyof typeof COLORS;
  /** Announced as a heading. */
  heading?: boolean;
};

export function Text({
  variant = "body",
  color = "text",
  heading,
  className = "",
  style,
  ...rest
}: Props) {
  // A size chosen in Settings replaces the phone's scaling (see textSize).
  const chosen = useChosenTextStyle(
    variant,
    rest.maxFontSizeMultiplier ?? undefined,
  );
  return (
    <NativeText
      accessibilityRole={heading ? "header" : undefined}
      {...rest}
      allowFontScaling={chosen ? false : rest.allowFontScaling}
      style={chosen ? [chosen, style] : style}
      className={`${VARIANTS[variant]} ${COLORS[color]} ${className}`}
    />
  );
}
