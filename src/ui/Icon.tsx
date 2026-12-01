import Svg, { Circle, Path, Rect } from "react-native-svg";

import icons from "./art/icons.json";
import { Decorative } from "./Decorative";
import { useTheme } from "./theme";
import type { ColorName } from "./tokens";

export type IconName = keyof typeof icons;
export const ICON_NAMES = Object.keys(icons) as IconName[];

type Shape =
  | ["path", string]
  | ["circle", { cx: number; cy: number; r: number }]
  | [
      "rect",
      { x: number; y: number; width: number; height: number; rx: number },
    ];
const SHAPES = icons as unknown as Record<IconName, Shape[]>;

type Props = {
  name: IconName;
  color?: ColorName;
  size?: number;
  /** Solid, for the open tab. */
  filled?: boolean;
  /** Behind a filled icon, so its inner detail still shows. */
  background?: ColorName;
};

/** The book's fold, which filling would hide. */
const BOOK_FOLD = "M12 6v14";

/** Always decorative: the control around it carries the label. */
export function Icon({
  name,
  color = "ink",
  size = 24,
  filled = false,
  background = "primary-tint-strong",
}: Props) {
  const { colors } = useTheme();
  const pathFill = filled ? colors[color] : "none";
  const holeFill = filled ? colors[background] : "none";
  return (
    <Decorative>
      <Svg
        testID={`icon-${name}`}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={colors[color]}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {SHAPES[name].map((shape, i) => {
          if (shape[0] === "path") {
            return <Path key={i} d={shape[1]} fill={pathFill} />;
          }
          if (shape[0] === "circle") {
            return <Circle key={i} {...shape[1]} fill={holeFill} />;
          }
          return <Rect key={i} {...shape[1]} />;
        })}
        {filled && name === "reflection" ? (
          <Path d={BOOK_FOLD} stroke={colors[background]} />
        ) : null}
      </Svg>
    </Decorative>
  );
}
