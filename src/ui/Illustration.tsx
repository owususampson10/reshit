import { Image, useWindowDimensions } from "react-native";

import { Decorative } from "./Decorative";

// Placeholder quality: replace with 3x exports before release.
const SCENES = {
  thinking: { source: require("../../assets/illustrations/thinking.png"), aspectRatio: 413 / 245 },
  writing: { source: require("../../assets/illustrations/writing.png"), aspectRatio: 408 / 198 },
  rest: { source: require("../../assets/illustrations/rest.png"), aspectRatio: 393 / 185 },
};

/** Text this large needs the whole screen. */
const HIDDEN_FROM = 2;
const SHORT_PHONE = 640;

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

  const { source, aspectRatio } = SCENES[name];
  return (
    <Decorative className="items-center">
      <Image
        testID={`illustration-${name}`}
        source={source}
        accessible={false}
        resizeMode="contain"
        style={{ height, aspectRatio, maxWidth: "100%" }}
      />
    </Decorative>
  );
}
