import { useState } from "react";
import { AccessibilityInfo, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { useProfile } from "@/features/profile/ProfileProvider";
import { heroSize } from "@/features/welcome/hero";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Button } from "@/ui/Button";
import { Decorative } from "@/ui/Decorative";
import { Wordmark } from "@/ui/Logo";
import { Screen } from "@/ui/Screen";
import { useDesignScale } from "@/ui/scale";
import { HIDE_ART_FROM } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";
import { useScreen } from "@/ui/textSize";

// Traced from 01_Welcome.png: 404 wide, edge to edge.
const BLOB =
  "M0 28C30 8 85 8 130 14C190 20 215 -2 275 2C345 6 404 45 404 100C404 150 345 165 345 215C345 250 360 285 350 310C335 340 280 330 255 352C235 362 130 345 95 330C60 315 60 300 25 280C10 270 0 262 0 250Z";

export default function Welcome() {
  const { start } = useProfile();
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const screen = useScreen();
  const scale = useDesignScale();
  const hero = heroSize(screen);
  const tall = Math.min(1, screen.height / Math.min(screen.width, 480) / 2.2);

  function onStart() {
    try {
      // Saving the guest opens the tabs: the root layout is watching.
      start();
    } catch (error) {
      if (__DEV__) console.error("Guest didn't save", error);
      setFailed(true);
      AccessibilityInfo.announceForAccessibility(strings.common.notSaved);
    }
  }

  return (
    <Screen
      bleed
      footer={
        <>
          {failed ? (
            <Text className="text-center">{strings.common.notSaved}</Text>
          ) : null}
          <Button label={strings.welcome.start} onPress={onStart} />
          <Text variant="caption" color="text-subtle" className="text-center">
            {strings.welcome.noSignUp}
          </Text>
        </>
      }
    >
      <View className="pl-8" style={{ paddingTop: 20 * scale * tall }}>
        <Wordmark width={156 * scale} tagline="welcome" />
      </View>
      <View style={{ marginTop: 20 * scale * tall }}>
        <Decorative className="absolute inset-0">
          <Svg
            testID="welcome-blob"
            width="100%"
            height="100%"
            viewBox="0 0 404 358"
            preserveAspectRatio="none"
          >
            <Path d={BLOB} fill={colors.lilac} />
          </Svg>
        </Decorative>
        <View
          className="px-8"
          style={{
            paddingTop: 44 * scale * tall,
            paddingBottom: 30 * scale,
          }}
        >
          <Text
            heading
            variant="display-hero"
            color="ink"
            style={{ fontSize: hero, lineHeight: hero }}
          >
            {strings.welcome.title}
          </Text>
          <Text variant="lead" color="ink" className="mt-4 pr-8">
            {strings.welcome.subtitle}
          </Text>
        </View>
      </View>
      {screen.fontScale < HIDE_ART_FROM ? (
        <View className="items-center" style={{ marginTop: -34 * scale }}>
          <Art name="thinking" shrink={Math.max(0.6, tall)} />
        </View>
      ) : null}
    </Screen>
  );
}
