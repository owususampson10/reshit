const DESIGN_WIDTH = 404;
/** The headline's size in the design. */
const DESIGN_SIZE = 64;
/** Margins on both sides of the headline. */
const MARGINS = 72;
/** "matters.", the longest word, is this many times as wide as its size. */
const LONGEST_WORD = 4.2;
/** The design is taller than most phones, so shorter ones use less. */
const FULL_HEIGHT = 2.2;
const SMALLEST = 22;

/** The design's headline size, but never breaking a word or hiding the button. */
export function heroSize(screen: {
  width: number;
  height: number;
  fontScale: number;
}): number {
  const width = Math.min(screen.width, 480);
  const tall = Math.min(1, screen.height / width / FULL_HEIGHT);
  const asDesigned = (DESIGN_SIZE * width * tall) / DESIGN_WIDTH;
  const fits = (width - MARGINS) / LONGEST_WORD / screen.fontScale;
  return Math.max(SMALLEST, Math.floor(Math.min(asDesigned, fits)));
}
