import { useState } from "react";
import { AccessibilityInfo, useWindowDimensions, View } from "react-native";

import { useProfile } from "@/features/profile/ProfileProvider";
import { heroVariant } from "@/features/welcome/hero";
import { strings } from "@/strings/en";
import { Blob } from "@/ui/Blob";
import { Button } from "@/ui/Button";
import { Illustration } from "@/ui/Illustration";
import { Logo } from "@/ui/Logo";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";

export default function Welcome() {
  const { start } = useProfile();
  const [failed, setFailed] = useState(false);
  const hero = heroVariant(useWindowDimensions());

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
      {/* Closer together than other screens, so it all fits on one. */}
      <View className="gap-3">
        <View className="items-center">
          <Logo height={104} />
        </View>
        <Blob color="lilac">
          <View className="gap-2">
            <Text heading variant={hero} color="ink">
              {strings.welcome.title}
            </Text>
            <Text variant="body-lg" color="text-muted">
              {strings.welcome.subtitle}
            </Text>
          </View>
        </Blob>
        <Illustration name="thinking" height={160} />
      </View>
    </Screen>
  );
}
