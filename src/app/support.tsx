import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { AccessibilityInfo, View } from "react-native";

import {
  declineSupportOffer,
  setSupportLevel,
  SUPPORT_LEVELS,
  type SupportLevel,
} from "@/domain/support";
import { refreshReturnMessage } from "@/features/cue/reminders";
import { useCtx } from "@/features/profile/useCtx";
import { LevelChoice } from "@/features/support/LevelChoice";
import { useSupport } from "@/features/support/useSupport";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Button } from "@/ui/Button";
import { SMOOTH } from "@/ui/corners";
import { haptic } from "@/ui/feedback";
import { Icon } from "@/ui/Icon";
import { Screen } from "@/ui/Screen";
import { HIDE_ART_FROM } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { TopBar } from "@/ui/TopBar";
import { useScreen } from "@/ui/textSize";

const t = strings.support;

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace("/settings");
}

// RS11. Opens with the current level chosen, even from the offer: the user
// picks a lighter one themselves. Back changes nothing.
export default function Support() {
  const ctx = useCtx();
  const [{ level: current, offer }] = useSupport();
  const { offer: fromOffer } = useLocalSearchParams<{ offer?: string }>();
  const { fontScale } = useScreen();
  const [picked, setPicked] = useState<SupportLevel | null>(null);
  const [notSaved, setNotSaved] = useState(false);
  const saving = useRef(false);
  const level = picked ?? current;

  function save() {
    if (!ctx || saving.current) return;
    saving.current = true;
    try {
      // From the offer: the level offered is an answer to it, and keeping the
      // same level is "no thanks". Anything else is the user's own choice.
      const answersOffer = fromOffer === "1" && offer !== null;
      if (answersOffer && level === current) {
        const result = declineSupportOffer(ctx);
        // "no_offer": it was already answered or isn't due; nothing to keep.
        if (!result.ok && result.error !== "no_offer")
          throw new Error(result.error);
      } else {
        const result = setSupportLevel(ctx, {
          level,
          origin: answersOffer && level === offer ? "offer" : "user",
        });
        if (!result.ok) throw new Error(result.error);
      }
      // Below Guided the return message goes now, not at the next launch.
      refreshReturnMessage(ctx).catch((cause) => {
        if (__DEV__) console.error("Return message didn't update", cause);
      });
      haptic("success");
      AccessibilityInfo.announceForAccessibility(t.saved);
      leave();
    } catch (cause) {
      saving.current = false;
      if (__DEV__) console.error("Support level didn't save", cause);
      haptic("error");
      setNotSaved(true);
      AccessibilityInfo.announceForAccessibility(strings.common.notSaved);
    }
  }

  return (
    <Screen
      bleed
      top={<TopBar onBack={leave} title={t.bar} />}
      footer={
        <>
          {notSaved ? (
            <Text selectable className="text-center">
              {strings.common.notSaved}
            </Text>
          ) : null}
          <Button label={t.save} onPress={save} />
        </>
      }
    >
      {fontScale < HIDE_ART_FROM ? (
        // In the picture the art starts just under Back.
        <View className="-mt-2 items-center">
          <Art name="support" />
        </View>
      ) : null}
      <View className="gap-1 px-6 pt-4">
        <Text heading variant="display-title" color="ink">
          {t.title}
        </Text>
        <Text variant="subtitle-lg" color="text">
          {t.subtitle}
        </Text>
      </View>
      <View role="radiogroup" aria-label={t.title} className="gap-3 px-2 pt-4">
        {SUPPORT_LEVELS.map((option) => (
          <LevelChoice
            key={option}
            name={t.levels[option].name}
            detail={t.levels[option].detail}
            chosen={level === option}
            onPress={() => {
              setPicked(option);
              setNotSaved(false);
            }}
          />
        ))}
      </View>
      <View
        style={SMOOTH}
        className="mx-2 mt-6 flex-row items-center gap-5 rounded-lg bg-lilac py-3 pl-6 pr-8"
      >
        <Icon name="info" size={24} />
        <Text variant="subtitle" color="text" className="flex-1">
          {t.anyTime}
        </Text>
      </View>
    </Screen>
  );
}
