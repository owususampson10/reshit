import { Redirect, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { AccessibilityInfo, View } from "react-native";

import { recordOutcome } from "@/domain/usecases";
import { useCurrentDuty } from "@/features/duty/useCurrentDuty";
import { useCtx } from "@/features/profile/useCtx";
import { SuggestionNote } from "@/features/rescue/SuggestionNote";
import { OnwardButtons } from "@/features/rescue/OnwardButtons";
import { useCloseFlow } from "@/features/rescue/useCloseFlow";
import { useOpenEpisode } from "@/features/rescue/useOpenEpisode";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { HIDE_ART_FROM } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { TopBar } from "@/ui/TopBar";
import { useScreen } from "@/ui/textSize";

const t = strings.rest;

// "Need rest": closes the episode as rested. Rest is neutral, never a failure.
// No design picture exists; this follows 05_First_Action's layout.
export default function Rest() {
  const router = useRouter();
  const ctx = useCtx();
  const duty = useCurrentDuty();
  const [episode] = useOpenEpisode(duty);
  const { goBack, goHome } = useCloseFlow();
  const { fontScale } = useScreen();
  const [failed, setFailed] = useState(false);
  const saving = useRef(false);

  if (!ctx || !duty || !episode) return <Redirect href="/" />;
  if (episode.barrier !== "need_rest") return <Redirect href="/barrier" />;

  function rest() {
    if (!ctx || !episode || saving.current) return;
    saving.current = true;
    try {
      const result = recordOutcome(ctx, {
        episodeId: episode.id,
        type: "rested",
      });
      if (!result.ok) throw new Error(result.error);
      goHome();
    } catch (cause) {
      saving.current = false;
      if (__DEV__) console.error("Rest didn't save", cause);
      setFailed(true);
      AccessibilityInfo.announceForAccessibility(strings.common.notSaved);
    }
  }

  return (
    <Screen
      bleed
      top={<TopBar onBack={goBack} onCancel={goBack} />}
      footer={
        <>
          {failed ? (
            <Text className="text-center">{strings.common.notSaved}</Text>
          ) : null}
          <Button label={t.rest} onPress={rest} />
          <OnwardButtons onPress={(href) => router.push(href)} />
        </>
      }
    >
      {fontScale < HIDE_ART_FROM ? (
        // This picture's shape is cut to meet the right edge, as on Now.
        <View className="items-end pt-2">
          <Art name="now" />
        </View>
      ) : null}
      <View className="gap-1 px-3 pt-4">
        <Text heading variant="question" color="ink">
          {t.title}
        </Text>
        <Text variant="subtitle" color="text-muted">
          {t.subtitle}
        </Text>
      </View>
      <View className="px-3 pt-6">
        <SuggestionNote
          ctx={ctx}
          episodeId={episode.id}
          wording={t.suggestions}
        />
      </View>
    </Screen>
  );
}
