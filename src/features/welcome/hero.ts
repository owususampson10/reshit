import type { TypeName } from "@/ui/tokens";

/** Screen margins plus the blob's padding, both sides. */
const USED_WIDTH = 112;

// How wide "matters.", the longest word, is in each style at normal text size.
const CHOICES: [TypeName, number][] = [
  ["display-hero", 216],
  ["display-title", 150],
  ["title", 116],
];

/** Shorter than this, the biggest headline would push the button off screen. */
const SHORT_PHONE = 700;

/** The biggest headline that fits without breaking a word or hiding the button. */
export function heroVariant(screen: {
  width: number;
  height: number;
  fontScale: number;
}): TypeName {
  const room = (screen.width - USED_WIDTH) / screen.fontScale;
  const choices = screen.height < SHORT_PHONE ? CHOICES.slice(1) : CHOICES;
  return choices.find(([, needed]) => needed <= room)?.[0] ?? "heading";
}
