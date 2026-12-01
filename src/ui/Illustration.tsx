import {
  Image,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from "react-native";
import Svg, { Path } from "react-native-svg";

import shapes from "./art/shapes.json";
import { Decorative } from "./Decorative";
import { colors } from "./tokens";

type Scene = {
  source: ImageSourcePropType;
  aspectRatio: number;
  /**
   * A soft shape behind the scene. It stays light in dark mode, because dark
   * hair would disappear against a dark one. "thinking" has its own.
   */
  backdrop?: "primary-tint" | "sun" | "lilac";
};

const SCENES = {
  thinking: {
    source: require("../../assets/illustrations/thinking.webp"),
    aspectRatio: 1220 / 824,
  },
  rest: {
    source: require("../../assets/illustrations/rest.webp"),
    aspectRatio: 1203 / 925,
    backdrop: "primary-tint",
  },
  writing: {
    source: require("../../assets/illustrations/writing.webp"),
    aspectRatio: 1217 / 740,
    backdrop: "sun",
  },
  cosy: {
    source: require("../../assets/illustrations/cosy.webp"),
    aspectRatio: 995 / 1177,
    backdrop: "lilac",
  },
  "laptop-books": {
    source: require("../../assets/illustrations/laptop-books.webp"),
    aspectRatio: 1160 / 917,
  },
  "plant-books": {
    source: require("../../assets/illustrations/plant-books.webp"),
    aspectRatio: 888 / 1003,
  },
} satisfies Record<string, Scene>;

/** Text this large needs the whole screen. */
const HIDDEN_FROM = 2;
const SHORT_PHONE = 700;

/** Pictures give up their space before text does. Zero means hidden. */
export function illustrationHeight(
  base: number,
  screen: { height: number; fontScale: number },
): number {
  if (screen.fontScale >= HIDDEN_FROM) return 0;
  const forScreen = screen.height < SHORT_PHONE ? base * 0.75 : base;
  return Math.round(forScreen / Math.max(screen.fontScale, 1));
}

type Props = { name: keyof typeof SCENES; height: number };

export function Illustration({ name, height: base }: Props) {
  const height = illustrationHeight(base, useWindowDimensions());
  if (height === 0) return null;

  const { source, aspectRatio, backdrop }: Scene = SCENES[name];
  return (
    <Decorative className="items-center">
      <View style={{ height, aspectRatio, maxWidth: "100%" }}>
        {backdrop ? (
          <View className="absolute inset-0">
            <Svg
              testID="illustration-backdrop"
              width="100%"
              height="100%"
              viewBox="0 0 360 170"
              preserveAspectRatio="none"
            >
              <Path d={shapes.blob} fill={colors.light[backdrop]} />
            </Svg>
          </View>
        ) : null}
        <Image
          testID={`illustration-${name}`}
          source={source}
          accessible={false}
          resizeMode="contain"
          style={{ width: "100%", height: "100%" }}
        />
      </View>
    </Decorative>
  );
}
