import { useWindowDimensions, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import { strings } from "@/strings/en";

import logo from "./art/logo.json";
import { Text } from "./Text";
import { useTheme } from "./theme";

// The logo's own colours, the same in light and dark. Only the letters change,
// because plum can't be seen on a dark screen.
const BRAND = {
  teal: "#0F766E",
  cream: "#FCF5F2",
  coral: "#FF896B",
  lilac: "#F5E1FA",
  yellow: "#FFC451",
};

/** The full logo: the R with its road, and the name. From assets/brand. */
export function Logo({ height }: { height: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={strings.brand.name}
      style={{ height, aspectRatio: 680 / 600 }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 680 600">
        <Path d={logo.blob} fill={BRAND.lilac} />
        <Path d={logo.letterR} fill={BRAND.teal} />
        {/* The road covers exactly what the source file masks out of the R. */}
        <Path d={logo.road} fill={BRAND.cream} fillRule="evenodd" />
        <Path
          d={logo.flagPole}
          stroke={BRAND.cream}
          strokeWidth={7}
          strokeLinecap="round"
        />
        <Path d={logo.flagPennant} fill={BRAND.coral} />
        <G fill="none" strokeLinecap="round">
          <Path d={logo.tealRays} stroke={BRAND.teal} strokeWidth={18} />
          <Path d={logo.yellowRays} stroke={BRAND.yellow} strokeWidth={15} />
        </G>
        <Path d={logo.wordmark} fill={colors.ink} fillRule="evenodd" />
      </Svg>
    </View>
  );
}

const WORDMARK_HEIGHT = 40;
/** The name stops growing here, so it can't push content off the screen. */
const MAX_GROWTH = 1.5;

/** The name alone, for the top of tab screens. */
export function Wordmark({ tagline = false }: { tagline?: boolean }) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const height =
    WORDMARK_HEIGHT * Math.min(Math.max(fontScale, 1), MAX_GROWTH);

  return (
    <View className="items-start gap-1">
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={strings.brand.name}
        style={{ height, aspectRatio: 535 / 160 }}
      >
        <Svg width="100%" height="100%" viewBox="85 430 535 160">
          <Path d={logo.wordmark} fill={colors.ink} fillRule="evenodd" />
        </Svg>
      </View>
      {tagline ? (
        <Text variant="caption" color="ink">
          {strings.brand.tagline}
        </Text>
      ) : null}
    </View>
  );
}
