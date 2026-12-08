import { Redirect } from "expo-router";
import { useRef, useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  TextInput,
  View,
  type TextInputInstance,
} from "react-native";

import { cueDate, localDay, localTime, parseDay, thenPart } from "@/domain/cue";
import {
  clearCueDraft,
  clearPlanDraft,
  loadCueDraft,
  loadPlanDraft,
  saveCueDraft,
  type CueDraft,
} from "@/domain/drafts";
import {
  askForReminders,
  cancelReminders,
  openPhoneSettings,
  remindersSupported,
  scheduleReminder,
} from "@/device/notifications";
import { cuePassed } from "@/domain/resume";
import {
  chooseCue,
  hasReminder,
  keepReminder,
  planFor,
  reminderAt,
} from "@/domain/usecases";
import { useCurrentDuty } from "@/features/duty/useCurrentDuty";
import { CueTimeRow } from "@/features/cue/CueTimeRow";
import { ReminderRow } from "@/features/cue/ReminderRow";
import { useCtx } from "@/features/profile/useCtx";
import { useSupport } from "@/features/support/useSupport";
import { useCloseFlow } from "@/features/rescue/useCloseFlow";
import { useOpenEpisode } from "@/features/rescue/useOpenEpisode";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Button } from "@/ui/Button";
import { SMOOTH } from "@/ui/corners";
import { haptic } from "@/ui/feedback";
import { Icon } from "@/ui/Icon";
import { Screen } from "@/ui/Screen";
import { useDesignScale } from "@/ui/scale";
import { Spark } from "@/ui/Spark";
import { HIDE_ART_FROM } from "@/ui/TabScreen";
import { growthLimit, Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";
import { TopBar } from "@/ui/TopBar";
import { useChosenTextStyle, useScreen } from "@/ui/textSize";

const t = strings.cue;
type CueError = keyof typeof t.errors;
type Open = "date" | "time" | null;

function timeOf(text: string): Date | null {
  const m = /^(\d{2}):(\d{2})$/.exec(text);
  if (!m) return null;
  const at = new Date();
  at.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return at;
}

/** The next half hour, for the time picker to start on. */
function nextHalfHour(): Date {
  const at = new Date();
  at.setSeconds(0, 0);
  at.setMinutes(at.getMinutes() < 30 ? 30 : 60);
  return at;
}

// RS06. The "if" half is typed in the bubble; the "then" half is the step from
// First action. The Reminder switch starts off (the picture shows it on; the
// rule wins) and asks the phone for permission only when switched on.
export default function Cue() {
  const ctx = useCtx();
  const [support] = useSupport();
  const duty = useCurrentDuty();
  const [episode] = useOpenEpisode(duty);
  const { goBack, goHome } = useCloseFlow();
  const { fontScale } = useScreen();
  // Same size and limit as "I will…" under it (Text's big-type limit).
  const situationCap = growthLimit("heading");
  const situationSize = useChosenTextStyle("heading", situationCap);
  const scale = useDesignScale();
  const theme = useTheme();
  // The step comes from First action: its half-typed words, else its saved plan.
  const [step] = useState(() => {
    if (!ctx || !episode) return null;
    const kept = loadPlanDraft(ctx.db, ctx.ownerId, episode.id);
    if (kept) return kept;
    const plan = planFor(ctx, { episodeId: episode.id });
    return plan
      ? { action: plan.actionText, startSignal: plan.startSignal }
      : null;
  });
  // This cue's half-done answers, else the one saved before, else nothing.
  const [cue, setCue] = useState<CueDraft>(() => {
    const empty = { cueText: "", date: "", time: "", reminder: "" };
    if (!ctx || !episode) return empty;
    const kept = loadCueDraft(ctx.db, ctx.ownerId, episode.id);
    if (kept) return kept;
    const plan = planFor(ctx, { episodeId: episode.id });
    // A time that has passed can't be saved again: the user picks a new one.
    const cueAt =
      plan?.cueAt && !cuePassed(plan.cueAt, ctx.now()) ? plan.cueAt : null;
    const at = cueAt ? cueDate(cueAt) : null;
    return {
      cueText: plan?.cueText ?? "",
      date: at ? localDay(at.day) : "",
      time: at?.time ? localTime(at.day) : "",
      reminder:
        cueAt && hasReminder(ctx, { episodeId: episode.id }) ? "on" : "",
    };
  });
  const [open, setOpen] = useState<Open>(null);
  const [error, setError] = useState<
    CueError | "notSaved" | "reminderNotSet" | null
  >(null);
  const [reminderNotice, setReminderNotice] = useState<"denied" | "web" | null>(
    null,
  );
  const [suggestedTime] = useState(nextHalfHour);
  const saving = useRef(false);
  const situation = useRef<TextInputInstance>(null);

  if (!ctx || !duty || !episode || !step) return <Redirect href="/" />;
  // A confirmed start can't be re-planned.
  if (episode.state === "STARTED") return <Redirect href="/action" />;

  function edit(next: Partial<CueDraft>) {
    if (!ctx || !episode) return;
    const value = { ...cue, ...next };
    setCue(value);
    setError(null);
    try {
      saveCueDraft(ctx.db, ctx.ownerId, ctx.now, {
        episodeId: episode.id,
        ...value,
      });
    } catch (cause) {
      if (__DEV__) console.error("Draft didn't save", cause);
    }
  }

  async function switchReminder(on: boolean) {
    setReminderNotice(null);
    if (!on) return edit({ reminder: "" });
    if (!remindersSupported) return setReminderNotice("web");
    try {
      const permission = await askForReminders();
      if (!permission.granted) {
        haptic("error");
        setReminderNotice("denied");
        AccessibilityInfo.announceForAccessibility(t.reminderDenied);
        return;
      }
      haptic("select");
      edit({ reminder: "on" });
    } catch (cause) {
      if (__DEV__) console.error("Couldn't ask for reminders", cause);
      setReminderNotice("denied");
    }
  }

  /** Schedules the saved cue's reminder, then remembers it. Throws if either fails. */
  async function setReminder(episodeId: string, cueAt: string | null) {
    if (!ctx) throw new Error("no ctx");
    const at = reminderAt(ctx, cueAt);
    if (!at.ok) throw new Error(at.error);
    const id = await scheduleReminder(episodeId, at.value);
    const kept = keepReminder(ctx, {
      episodeId,
      notificationId: id,
      fireAt: at.value,
    });
    if (!kept.ok) {
      await cancelReminders([id]);
      throw new Error(kept.error);
    }
  }

  function cancel() {
    if (ctx) {
      clearCueDraft(ctx.db, ctx.ownerId);
      clearPlanDraft(ctx.db, ctx.ownerId);
    }
    goHome();
  }

  async function save() {
    if (!ctx || !episode || !step || saving.current) return;
    saving.current = true;
    try {
      const result = chooseCue(ctx, {
        episodeId: episode.id,
        ...step,
        cueText: cue.cueText,
        date: cue.date || null,
        time: cue.time || null,
        reminder: support.level === "guided" && cue.reminder === "on",
      });
      if (!result.ok) {
        saving.current = false;
        if (result.error in t.errors) {
          const problem = result.error as CueError;
          haptic("error");
          setError(problem);
          AccessibilityInfo.announceForAccessibility(t.errors[problem]);
          return;
        }
        throw new Error(result.error);
      }
      if (support.level === "guided" && cue.reminder === "on") {
        try {
          await setReminder(episode.id, result.value.cueAt);
        } catch (cause) {
          // The cue is saved; only the reminder is missing. Staying here
          // lets the user try again or switch it off.
          saving.current = false;
          if (__DEV__) console.error("Reminder not set", cause);
          haptic("error");
          setError("reminderNotSet");
          AccessibilityInfo.announceForAccessibility(t.reminderNotSet);
          return;
        }
      }
      clearCueDraft(ctx.db, ctx.ownerId);
      clearPlanDraft(ctx.db, ctx.ownerId);
      haptic("success");
      AccessibilityInfo.announceForAccessibility(t.saved);
      goHome();
    } catch (cause) {
      saving.current = false;
      // The cause only: never the user's words.
      if (__DEV__) console.error("Cue didn't save", cause);
      haptic("error");
      setError("notSaved");
      AccessibilityInfo.announceForAccessibility(strings.common.notSaved);
    }
  }

  const message =
    error === "notSaved"
      ? strings.common.notSaved
      : error === "reminderNotSet"
        ? t.reminderNotSet
        : error
          ? t.errors[error]
          : null;

  return (
    <Screen
      bleed
      footer={
        <>
          {message ? (
            <View className="flex-row items-start justify-center gap-2">
              <Icon name="info" size={20} />
              <Text selectable className="shrink">
                {message}
              </Text>
            </View>
          ) : null}
          <Button label={t.save} onPress={save} />
        </>
      }
    >
      {fontScale < HIDE_ART_FROM ? (
        <View>
          <View className="items-center" style={{ paddingTop: 31 * scale }}>
            <Art name="cue" />
            <View
              className="absolute"
              style={{
                left: 93 * scale,
                top: 51 * scale,
                transform: [{ scaleX: -1 }],
              }}
            >
              <Spark size={40 * scale} />
            </View>
          </View>
          <View className="absolute left-0 right-0 top-0">
            <TopBar onBack={goBack} onCancel={cancel} />
          </View>
        </View>
      ) : (
        <TopBar onBack={goBack} onCancel={cancel} />
      )}
      <View className="gap-2 px-3 pt-8">
        <Text heading variant="display-title" color="ink">
          {t.title}
        </Text>
        <Text variant="subtitle" color="text">
          {t.subtitle}
        </Text>
      </View>
      <View className="px-2 pt-6">
        {/* The whole card taps into the one-line box, so the target is the
            card's height, not one line's (QA: 48 minimum). Screen readers
            reach the box itself. */}
        <Pressable
          accessible={false}
          onPress={() => situation.current?.focus()}
          style={SMOOTH}
          className="rounded-xl bg-lilac-strong px-6 py-6"
        >
          <TextInput
            ref={situation}
            accessibilityLabel={t.situation}
            accessibilityHint={
              error === "cue_empty" || error === "cue_too_long"
                ? t.errors[error]
                : undefined
            }
            value={cue.cueText}
            onChangeText={(cueText) => edit({ cueText })}
            placeholder={t.situationPlaceholder}
            placeholderTextColor={theme.colors["text-muted"]}
            autoComplete="off"
            importantForAutofill="no"
            multiline
            // One line to start with; it grows as the words wrap.
            numberOfLines={1}
            scrollEnabled={false}
            allowFontScaling={!situationSize}
            maxFontSizeMultiplier={situationCap}
            style={situationSize ?? undefined}
            className="type-heading p-0 text-ink"
          />
          <Text variant="heading" color="ink">
            {t.then(thenPart(step.action))}
          </Text>
        </Pressable>
        <View className="absolute right-2" style={{ top: 6 * scale }}>
          <Spark size={40 * scale} />
        </View>
      </View>
      <View className="gap-4 px-2 pt-6">
        <CueTimeRow
          kind="date"
          label={t.date}
          optional={t.optional}
          placeholder={t.noDate}
          clearLabel={t.clear(t.date)}
          doneLabel={t.done}
          value={cue.date ? parseDay(cue.date) : null}
          suggested={new Date()}
          open={open === "date"}
          onOpenChange={(on) => setOpen(on ? "date" : null)}
          onChange={(at) => edit({ date: at ? localDay(at) : "" })}
        />
        <CueTimeRow
          kind="time"
          label={t.time}
          optional={t.optional}
          placeholder={t.noTime}
          clearLabel={t.clear(t.time)}
          doneLabel={t.done}
          value={cue.time ? timeOf(cue.time) : null}
          suggested={suggestedTime}
          open={open === "time"}
          onOpenChange={(on) => setOpen(on ? "time" : null)}
          onChange={(at) => edit({ time: at ? localTime(at) : "" })}
        />
        {/* Reminders are part of Guided only (RS11). */}
        {support.level === "guided" ? (
          <ReminderRow
            label={t.reminder}
            on={cue.reminder === "on"}
            onChange={switchReminder}
            notice={
              reminderNotice === "denied"
                ? t.reminderDenied
                : reminderNotice === "web"
                  ? t.reminderWeb
                  : null
            }
            action={
              reminderNotice === "denied"
                ? {
                    label: t.openSettings,
                    onPress: () => void openPhoneSettings(),
                  }
                : null
            }
          />
        ) : null}
      </View>
    </Screen>
  );
}
