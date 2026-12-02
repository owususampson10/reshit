/** Below this width, at normal text size, two tiles side by side get cramped. */
const TWO_COLUMN_WIDTH = 300;

/** Barrier tiles sit two to a row, or one per row at very large text. */
export function barrierColumns(screen: {
  width: number;
  fontScale: number;
}): 1 | 2 {
  return screen.width / screen.fontScale >= TWO_COLUMN_WIDTH ? 2 : 1;
}
