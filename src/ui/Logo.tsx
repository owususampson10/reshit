import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import { strings } from "@/strings/en";

import logo from "./art/logo.json";
import { Text } from "./Text";
import { useTheme } from "./theme";
import { useScreen } from "./textSize";

// The logo's own colours. The splash is always light, so they never change.
const BRAND = {
  plum: "#2A0E36",
  teal: "#0F766E",
  cream: "#FCF5F2",
  coral: "#FF896B",
  lilac: "#F5E1FA",
  yellow: "#FFC451",
};

/** The full logo with its tagline, for the splash only. From assets/brand. */
export function Logo({ size }: { size: number }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${strings.brand.name}. ${strings.brand.tagline}`}
      style={{ width: size, height: size }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 680 680">
        <Path d={logo.blob} fill={BRAND.lilac} />
        <Path d={logo.letterR} fill={BRAND.teal} />
        {/* The road covers exactly what the source file masks out of the R. */}
        <Path
          d={logo.road}
          fill={BRAND.cream}
          fillRule="evenodd"
          // Hides the hairline of teal along the road's edge.
          stroke={BRAND.cream}
          strokeWidth={2}
        />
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
        <Path d={logo.wordmark} fill={BRAND.plum} fillRule="evenodd" />
        <Path d={logo.tagline} fill={BRAND.plum} fillRule="evenodd" />
      </Svg>
    </View>
  );
}

/** Lettering only, inside the wordmark's own box. */
const LETTERS = 515 / 598;
const ASPECT = 598 / 224;
/** The three bars at the top right of the T. */
const BARS = "M592 428 L617 375 M625 447 L673 420 M631 486 L675 488";
/** The name stops growing here, so it can't push content off the screen. */
const MAX_GROWTH = 1.3;

const TAGLINES = {
  welcome: "tagline",
  tab: "caption",
  now: "tagline-small",
} as const;

type WordmarkProps = {
  /** Width of the lettering, measured from the design. */
  width: number;
  tagline?: keyof typeof TAGLINES;
};

/** The green name with three bars, at the top of Welcome and the tab screens. */
export function Wordmark({ width, tagline = "tab" }: WordmarkProps) {
  const { colors } = useTheme();
  const { fontScale } = useScreen();
  const full = (width * Math.min(Math.max(fontScale, 1), MAX_GROWTH)) / LETTERS;

  return (
    <View className="items-start">
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={strings.brand.name}
        style={{ width: full, aspectRatio: ASPECT }}
      >
        <Svg width="100%" height="100%" viewBox="90 362 598 224">
          <Path
            d={logo.wordmark}
            fill={colors["brand-deep"]}
            fillRule="evenodd"
          />
          <Path
            d={BARS}
            stroke={colors["primary-text"]}
            strokeWidth={17}
            strokeLinecap="round"
          />
        </Svg>
      </View>
      <Text variant={TAGLINES[tagline]} color="ink">
        {strings.brand.tagline}
      </Text>
    </View>
  );
}
