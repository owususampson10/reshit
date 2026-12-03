import { Redirect, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { AccessibilityInfo, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { changePlan, confirmStart, planFor } from "@/domain/usecases";
import { useCurrentDuty } from "@/features/duty/useCurrentDuty";
import { useCtx } from "@/features/profile/useCtx";
import { FocusTimer } from "@/features/rescue/FocusTimer";
import { forgetTimer } from "@/features/rescue/timerMemory";
import { useCloseFlow } from "@/features/rescue/useCloseFlow";
import { useOpenEpisode } from "@/features/rescue/useOpenEpisode";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Button } from "@/ui/Button";
import { SMOOTH } from "@/ui/corners";
import { haptic } from "@/ui/feedback";
import { Decorative } from "@/ui/Decorative";
import { Wordmark } from "@/ui/Logo";
import { Screen } from "@/ui/Screen";
import { useDesignScale } from "@/ui/scale";
import { HIDE_ART_FROM } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";

const t = strings.action;

// Traced from 07_Action_Mode.png: the lilac shape behind the title.
const BLOB =
  "M0 22C40 4 110 0 200 6C290 12 360 0 404 18V112C380 140 320 136 270 132C200 126 150 146 90 142C40 138 10 128 0 116Z";

// RS07. Before a start only "I've started" confirms; after it, "Finish for now"
// takes its place. The picture shows both at once: the rule wins.
export default function ActionMode() {
  const ctx = useCtx();
  const duty = useCurrentDuty();
  const [episode, setEpisode] = useOpenEpisode(duty);
  const router = useRouter();
  const { goHome } = useCloseFlow();
  const { colors } = useTheme();
  const scale = useDesignScale();
  const { fontScale } = useWindowDimensions();
  const [plan] = useState(() =>
    ctx && episode ? planFor(ctx, { episodeId: episode.id }) : null,
  );
  const [failed, setFailed] = useState(false);
  const saving = useRef(false);

  if (!ctx || !duty || !episode) return <Redirect href="/" />;
  const started = episode.state === "STARTED";
  if (!plan || (episode.state !== "ACTIVE" && !started)) {
    return <Redirect href="/first-action" />;
  }

  function notSaved(cause: unknown) {
    saving.current = false;
    if (__DEV__) console.error("Action mode didn't save", cause);
    haptic("error");
    setFailed(true);
    AccessibilityInfo.announceForAccessibility(strings.common.notSaved);
  }

  function confirm() {
    if (!ctx || !episode || saving.current) return;
    saving.current = true;
    try {
      const result = confirmStart(ctx, { episodeId: episode.id });
      if (!result.ok) throw new Error(result.error);
      saving.current = false;
      setFailed(false);
      setEpisode(result.value);
      haptic("success");
      AccessibilityInfo.announceForAccessibility(t.startedNote);
    } catch (cause) {
      notSaved(cause);
    }
  }

  function rethink() {
    if (!ctx || !episode || saving.current) return;
    saving.current = true;
    try {
      const result = changePlan(ctx, { episodeId: episode.id });
      if (!result.ok) throw new Error(result.error);
      forgetTimer();
      // Replace, so Back can't return to Action mode for a step that isn't active.
      router.replace("/first-action");
    } catch (cause) {
      notSaved(cause);
    }
  }

  return (
    <Screen
      bleed
      footer={
        <>
          {failed ? (
            <Text selectable className="text-center">
              {strings.common.notSaved}
            </Text>
          ) : null}
          {started ? (
            // Outcome comes with Task 18. Until then the attempt stays started.
            <Button
              label={t.finish}
              onPress={() => {
                forgetTimer();
                goHome();
              }}
            />
          ) : (
            <>
              <Button label={t.started} onPress={confirm} />
              <Button kind="secondary" label={t.changePlan} onPress={rethink} />
            </>
          )}
        </>
      }
    >
      <View className="pl-4 pt-4">
        <Wordmark width={128 * scale} tagline="now" />
      </View>
      {fontScale < HIDE_ART_FROM ? (
        <View className="items-center" style={{ marginTop: 18 * scale }}>
          <Art name="focus" />
        </View>
      ) : null}
      <View style={{ marginTop: -16 * scale }}>
        <Decorative className="absolute inset-0">
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 404 146"
            preserveAspectRatio="none"
          >
            <Path d={BLOB} fill={colors.lilac} />
          </Svg>
        </Decorative>
        <View className="px-5" style={{ paddingVertical: 36 * scale }}>
          <Text heading variant="display-title" color="ink">
            {t.title}
          </Text>
        </View>
      </View>
      <View className="gap-4 px-2 pt-2">
        <View className="gap-2">
          <Text variant="subtitle" color="text-subtle" className="px-4">
            {t.yourAction}
          </Text>
          <View
            style={SMOOTH}
            className="rounded-md border-[1.5px] border-border-control bg-bg-surface px-5 py-4"
          >
            <Text selectable variant="heading" color="ink">
              {plan.actionText}
            </Text>
          </View>
        </View>
        <FocusTimer episodeId={episode.id} />
      </View>
    </Screen>
  );
}
