import { useRouter } from "expo-router";
import { useState } from "react";
import { AccessibilityInfo, View } from "react-native";

import type { Duty } from "@/db/repositories";
import type { ReturnView } from "@/domain/resume";
import { removeCueTime, type Ctx } from "@/domain/usecases";
import { TaskCard } from "@/features/duty/TaskCard";
import { startOrBarrier } from "@/features/rescue/startRoute";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Banner } from "@/ui/Banner";
import { Button } from "@/ui/Button";
import { SMOOTH } from "@/ui/corners";
import { haptic } from "@/ui/feedback";
import { Icon } from "@/ui/Icon";
import { Panel } from "@/ui/Panel";
import { TabScreen } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";

const t = strings.resume;

type Props = {
  ctx: Ctx;
  duty: Duty;
  view: Extract<ReturnView, { kind: "resume" }>;
  /** Called after a change that may send Now back to its usual look. */
  onChanged: () => void;
};

/**
 * RS09, shown in place of Now after an interruption, a missed cue or a week
 * away: one next action, one Continue, nothing to catch up on.
 */
export function Resume({ ctx, duty, view, onChanged }: Props) {
  const router = useRouter();
  const [notSaved, setNotSaved] = useState(false);

  function removeTime() {
    try {
      const missed = view.missedCue;
      if (!missed || !removeCueTime(ctx, missed).ok) throw new Error("not removed");
      haptic("select");
      AccessibilityInfo.announceForAccessibility(t.removed);
      setNotSaved(false);
      onChanged();
    } catch (cause) {
      if (__DEV__) console.error("Cue time not removed", cause);
      haptic("error");
      setNotSaved(true);
    }
  }

  return (
    <TabScreen art={<Art name="now" />} panelTop={173} wordmarkWidth={115} tagline="now">
      <View className="gap-4 px-1">
        <Banner title={t.title} spark large />
        <TaskCard caption={t.yourTask} title={duty.title} label={t.nextAction} body={view.nextAction} />
        <View className="mt-2">
          <Button large label={t.continue} onPress={() => router.push(startOrBarrier(ctx, duty))} />
        </View>
        <View
          style={SMOOTH}
          accessible
          className="min-h-touch flex-row items-center justify-center gap-2 rounded-md bg-primary-tint px-4 py-2"
        >
          <Icon name="check" color="primary-text" size={22} />
          <Text variant="button-secondary" color="primary-text" className="shrink text-center">
            {t.noBacklog}
          </Text>
        </View>
        {view.missedCue ? (
          <Panel className="gap-1 px-4 pb-2 pt-4">
            <View className="gap-1 px-2">
              <Text variant="label" color="ink">
                {t.missedTitle}
              </Text>
              <Text variant="body" color="text-subtle">
                {t.missedBody}
              </Text>
            </View>
            <View className="gap-1 pt-3">
              <Button kind="secondary" label={t.newTime} onPress={() => router.push("/cue")} />
              <Button kind="link" label={t.removeTime} onPress={removeTime} />
            </View>
            {notSaved ? (
              <Text selectable variant="caption" color="ink" className="px-2 pb-2" accessibilityLiveRegion="polite">
                {strings.common.notSaved}
              </Text>
            ) : null}
          </Panel>
        ) : null}
        <View className="h-4" />
      </View>
    </TabScreen>
  );
}
