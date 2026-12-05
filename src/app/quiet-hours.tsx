import { router } from "expo-router";
import { useState } from "react";
import { AccessibilityInfo, View } from "react-native";

import { DEFAULT_QUIET_HOURS, setQuietHours } from "@/domain/settings";
import { CueTimeRow } from "@/features/cue/CueTimeRow";
import { refreshReturnMessage } from "@/features/cue/reminders";
import { useCtx } from "@/features/profile/useCtx";
import { dateToTime, timeToDate } from "@/features/settings/time";
import { useQuietHours } from "@/features/settings/useQuietHours";
import { strings } from "@/strings/en";
import { SMOOTH } from "@/ui/corners";
import { haptic } from "@/ui/feedback";
import { Icon } from "@/ui/Icon";
import { Panel } from "@/ui/Panel";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { Toggle } from "@/ui/Toggle";
import { TopBar } from "@/ui/TopBar";

const t = strings.quietHours;

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace("/settings");
}

/**
 * RS12. No picture: it follows Support level's layout. Each change is kept
 * at once, like the phone's own settings, so there is no Save button.
 */
export default function QuietHoursScreen() {
  const ctx = useCtx();
  const [hours, refresh] = useQuietHours();
  const [open, setOpen] = useState<"start" | "end" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  function tell(message: string) {
    setProblem(message);
    haptic("error");
    AccessibilityInfo.announceForAccessibility(message);
  }

  function save(next: { start: string; end: string } | null) {
    if (!ctx) return;
    try {
      const result = setQuietHours(ctx, next);
      if (!result.ok) {
        if (result.error === "same_times") return tell(t.errors.same_times);
        throw new Error(result.error);
      }
      setProblem(null);
      // A return message already set may now fall inside them: move it now.
      refreshReturnMessage(ctx).catch((cause) => {
        if (__DEV__) console.error("Return message didn't update", cause);
      });
    } catch (cause) {
      if (__DEV__) console.error("Quiet hours didn't save", cause);
      tell(strings.common.notSaved);
    } finally {
      // Always show what is really kept.
      refresh();
    }
  }

  const time = (edge: "start" | "end", label: string) =>
    hours ? (
      <CueTimeRow
        kind="time"
        testID={`quiet-${edge}`}
        label={label}
        placeholder=""
        doneLabel={t.done}
        value={timeToDate(hours[edge])}
        suggested={timeToDate(hours[edge])}
        open={open === edge}
        onOpenChange={(on) => setOpen(on ? edge : null)}
        onChange={(at) => {
          if (at) save({ ...hours, [edge]: dateToTime(at) });
        }}
      />
    ) : null;

  return (
    <Screen bleed top={<TopBar onBack={leave} title={t.bar} />}>
      <View className="gap-1 px-6 pt-4">
        <Text heading variant="display-title" color="ink">
          {t.title}
        </Text>
        <Text variant="subtitle-lg" color="text">
          {t.subtitle}
        </Text>
      </View>
      <View className="gap-3 px-2 pt-6">
        <Panel>
          <View className="min-h-row flex-row items-center gap-5 py-2 pl-6 pr-4">
            <Icon name="moon" size={32} />
            <Text variant="label" color="ink" className="flex-1" aria-hidden>
              {t.toggle}
            </Text>
            <Toggle
              label={t.toggle}
              on={hours !== null}
              onChange={(on) => save(on ? DEFAULT_QUIET_HOURS : null)}
            />
          </View>
        </Panel>
        {time("start", t.from)}
        {time("end", t.to)}
        {problem ? (
          <View className="flex-row items-start gap-2 px-3">
            <Icon name="info" size={20} />
            <Text selectable variant="caption" className="flex-1">
              {problem}
            </Text>
          </View>
        ) : null}
      </View>
      <View
        style={SMOOTH}
        className="mx-2 mt-6 flex-row items-center gap-5 rounded-lg bg-lilac py-3 pl-6 pr-8"
      >
        <Icon name="info" size={24} />
        <Text variant="subtitle" color="text" className="flex-1">
          {t.kept}
        </Text>
      </View>
    </Screen>
  );
}
