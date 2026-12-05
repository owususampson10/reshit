import { Redirect } from "expo-router";
import { useRef, useState } from "react";
import { AccessibilityInfo, View } from "react-native";

import { OUTCOME_TYPES, type OutcomeType } from "@/domain/episode";
import { recordOutcome } from "@/domain/usecases";
import { useCurrentDuty } from "@/features/duty/useCurrentDuty";
import { useCtx } from "@/features/profile/useCtx";
import { OutcomeChoice } from "@/features/rescue/OutcomeChoice";
import { StartConfirm } from "@/features/rescue/StartConfirm";
import { forgetTimer } from "@/features/rescue/timerMemory";
import { useCloseFlow } from "@/features/rescue/useCloseFlow";
import { useOpenEpisode } from "@/features/rescue/useOpenEpisode";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Button } from "@/ui/Button";
import { haptic } from "@/ui/feedback";
import { Screen } from "@/ui/Screen";
import { useDesignScale } from "@/ui/scale";
import { HIDE_ART_FROM } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { TextField } from "@/ui/TextField";
import { TopBar } from "@/ui/TopBar";
import { useScreen } from "@/ui/textSize";

const t = strings.outcome;

/** These two say the user began, so they need a confirmed start. */
const NEEDS_START: readonly OutcomeType[] = ["finished", "started_only"];

type Problem = "needsStart" | "nextAction" | "note" | "notSaved" | null;

// RS08. Saved once, in one step: the choice, an optional note and next action,
// and (only if the user ticks it) a start they hadn't confirmed yet. The
// picture has no note or next action; the brief asks for both, so they appear
// under the choices once one is picked.
export default function Outcome() {
  const ctx = useCtx();
  const duty = useCurrentDuty();
  const [episode] = useOpenEpisode(duty);
  const { goBack, goHome } = useCloseFlow();
  const { fontScale } = useScreen();
  const scale = useDesignScale();
  const [type, setType] = useState<OutcomeType | null>(null);
  const [nextAction, setNextAction] = useState("");
  const [note, setNote] = useState("");
  const [startConfirmed, setStartConfirmed] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const saving = useRef(false);

  if (!ctx || !duty || !episode) return <Redirect href="/" />;
  if (episode.state !== "ACTIVE" && episode.state !== "STARTED") {
    return <Redirect href="/" />;
  }
  const askStart =
    type !== null && NEEDS_START.includes(type) && episode.state !== "STARTED";

  function choose(next: OutcomeType) {
    setType(next);
    setProblem(null);
  }

  function save() {
    if (!ctx || !episode || !type || saving.current) return;
    if (askStart && !startConfirmed) {
      setProblem("needsStart");
      AccessibilityInfo.announceForAccessibility(t.needsStart);
      return;
    }
    saving.current = true;
    try {
      const result = recordOutcome(ctx, {
        episodeId: episode.id,
        type,
        nextAction,
        note,
        confirmStart: askStart && startConfirmed,
      });
      if (!result.ok) {
        saving.current = false;
        if (result.error === "next_action_too_long")
          return setProblem("nextAction");
        if (result.error === "note_too_long") return setProblem("note");
        throw new Error(result.error);
      }
      forgetTimer();
      haptic("success");
      AccessibilityInfo.announceForAccessibility(t.saved);
      goHome();
    } catch (cause) {
      saving.current = false;
      // The cause only: never the user's words.
      if (__DEV__) console.error("Outcome didn't save", cause);
      haptic("error");
      setProblem("notSaved");
      AccessibilityInfo.announceForAccessibility(strings.common.notSaved);
    }
  }

  return (
    <Screen
      bleed
      footer={
        <>
          {problem === "notSaved" ? (
            <Text selectable className="text-center">
              {strings.common.notSaved}
            </Text>
          ) : null}
          <Button label={t.save} onPress={save} />
        </>
      }
    >
      {fontScale < HIDE_ART_FROM ? (
        // In the picture the art starts beside Back, so Back sits over its
        // empty top-left corner instead of above it.
        <View>
          <View className="items-center" style={{ paddingTop: 9 * scale }}>
            <Art name="outcome" />
          </View>
          <View className="absolute left-0 right-0 top-0">
            <TopBar onBack={goBack} />
          </View>
        </View>
      ) : (
        <TopBar onBack={goBack} />
      )}
      <View className="gap-3 px-3 pt-5">
        <Text heading variant="display-title" color="ink">
          {t.title}
        </Text>
        <Text variant="subtitle" color="text">
          {t.subtitle}
        </Text>
      </View>
      <View role="radiogroup" aria-label={t.title} className="gap-3 px-2 pt-6">
        {OUTCOME_TYPES.map((option) => (
          <OutcomeChoice
            key={option}
            type={option}
            label={t.choices[option]}
            chosen={type === option}
            onPress={() => choose(option)}
          />
        ))}
      </View>
      {type ? (
        <View className="gap-5 px-2 pt-6">
          {askStart ? (
            <StartConfirm
              label={t.confirmStart}
              checked={startConfirmed}
              error={problem === "needsStart" ? t.needsStart : undefined}
              onChange={(on) => {
                setStartConfirmed(on);
                setProblem(null);
              }}
            />
          ) : null}
          <TextField
            label={t.nextAction}
            helper={t.nextActionHelper}
            value={nextAction}
            onChangeText={setNextAction}
            error={problem === "nextAction" ? t.nextActionTooLong : undefined}
            multiline
          />
          <TextField
            label={t.note}
            value={note}
            onChangeText={setNote}
            error={problem === "note" ? t.noteTooLong : undefined}
            multiline
          />
        </View>
      ) : null}
    </Screen>
  );
}
