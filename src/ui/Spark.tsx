import Svg, { Path } from "react-native-svg";

import shapes from "./art/shapes.json";
import { Decorative } from "./Decorative";
import { useTheme } from "./theme";

/** The brand's three strokes. At most once per area. */
export function Spark({ size = 32 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Decorative>
      <Svg testID="spark" width={size} height={size} viewBox="0 0 40 40">
        <Path
          d={shapes.spark}
          fill="none"
          stroke={colors["primary-text"]}
          strokeWidth={5}
          strokeLinecap="round"
        />
      </Svg>
    </Decorative>
  );
}
