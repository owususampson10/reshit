import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import shapes from "./art/shapes.json";
import { Decorative } from "./Decorative";
import { useTheme } from "./theme";

type Props = {
  color: "lilac" | "primary-tint" | "pink" | "sun";
  children: ReactNode;
};

/** A soft shape behind a headline. It stretches, so the text is never cut off. */
export function Blob({ color, children }: Props) {
  const { colors } = useTheme();
  return (
    <View className="px-8 py-8">
      <Decorative className="absolute inset-0">
        <Svg
          testID="blob-shape"
          width="100%"
          height="100%"
          viewBox="0 0 360 170"
          preserveAspectRatio="none"
        >
          <Path d={shapes.blob} fill={colors[color]} />
        </Svg>
      </Decorative>
      {children}
    </View>
  );
}
