import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { AccessibilityInfo, View, type TextInputInstance } from "react-native";

import {
  clearPlanDraft,
  loadPlanDraft,
  savePlanDraft,
  type PlanDraft,
} from "@/domain/drafts";
import { planFor, startPlan } from "@/domain/usecases";
import { validateAction, validateStartSignal } from "@/domain/validation";
import { useCurrentDuty } from "@/features/duty/useCurrentDuty";
import { useCtx } from "@/features/profile/useCtx";
import { useSupport } from "@/features/support/useSupport";
import { SuggestionNote } from "@/features/rescue/SuggestionNote";
import { useCloseFlow } from "@/features/rescue/useCloseFlow";
import { useOpenEpisode } from "@/features/rescue/useOpenEpisode";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Button } from "@/ui/Button";
import { haptic } from "@/ui/feedback";
import { Screen } from "@/ui/Screen";
import { HIDE_ART_FROM } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { TextField } from "@/ui/TextField";
import { TopBar } from "@/ui/TopBar";
import { useScreen } from "@/ui/textSize";

const t = strings.firstAction;
type Errors = { action?: string; startSignal?: string; form?: string };

// RS05.
export default function FirstAction() {
  const ctx = useCtx();
  const [support] = useSupport();
  const duty = useCurrentDuty();
  const [episode] = useOpenEpisode(duty);
  const { goBack, goHome } = useCloseFlow();
  const router = useRouter();
  const { fontScale } = useScreen();
  // Only the exact value from "Do a smaller part" turns the prompt on.
  const { smaller } = useLocalSearchParams<{ smaller?: string }>();
  const [asking, setAsking] = useState(smaller === "1");
  // This attempt's half-typed words, else its saved step, else nothing.
  const [text, setText] = useState<PlanDraft>(() => {
    if (!ctx || !episode) return { action: "", startSignal: "" };
    const kept = loadPlanDraft(ctx.db, ctx.ownerId, episode.id);
    if (kept) return kept;
    const plan = planFor(ctx, { episodeId: episode.id });
    return {
      action: plan?.actionText ?? "",
      startSignal: plan?.startSignal ?? "",
    };
  });
  const [errors, setErrors] = useState<Errors>({});
  const actionRef = useRef<TextInputInstance>(null);
  const signalRef = useRef<TextInputInstance>(null);
  const saving = useRef(false);

  if (!ctx || !duty || !episode) return <Redirect href="/" />;
  // A confirmed start can't be re-planned.
  if (episode.state === "STARTED") return <Redirect href="/action" />;

  function edit(field: keyof PlanDraft, value: string) {
    if (!ctx || !episode) return;
    const next = { ...text, [field]: value };
    setText(next);
    setErrors((now) => ({ ...now, [field]: undefined, form: undefined }));
    try {
      savePlanDraft(ctx.db, ctx.ownerId, ctx.now, {
        episodeId: episode.id,
        ...next,
      });
    } catch (cause) {
      // Typing carries on; only the safety copy is missed.
      if (__DEV__) console.error("Draft didn't save", cause);
    }
  }

  function cancel() {
    if (ctx) clearPlanDraft(ctx.db, ctx.ownerId);
    goHome();
  }

  function askSmaller() {
    setAsking(true);
    actionRef.current?.focus();
    AccessibilityInfo.announceForAccessibility(t.smallerPrompt);
  }

  /** Both fields are checked, so both messages show at once. */
  function checked(): boolean {
    const action = validateAction(text.action);
    const signal = validateStartSignal(text.startSignal);
    if (action.ok && signal.ok) return true;
    setErrors({
      action: action.ok ? undefined : t.errors[`action_${action.error}`],
      startSignal: signal.ok
        ? undefined
        : t.errors[`start_signal_${signal.error}`],
    });
    // A quiet message under a box is easy to miss: buzz, and jump to the
    // first one that needs words.
    haptic("error");
    (action.ok ? signalRef : actionRef).current?.focus();
    return false;
  }

  /** The step goes with the cue, so the Cue screen saves both together. */
  function chooseCue() {
    if (!ctx || !episode || !checked()) return;
    try {
      savePlanDraft(ctx.db, ctx.ownerId, ctx.now, {
        episodeId: episode.id,
        ...text,
      });
    } catch (cause) {
      if (__DEV__) console.error("Draft didn't save", cause);
      setErrors({ form: strings.common.notSaved });
      return;
    }
    router.push("/cue");
  }

  function start() {
    if (!ctx || !episode || saving.current) return;
    if (!checked()) return;
    saving.current = true;
    try {
      const began = __DEV__ ? performance.now() : 0;
      const result = startPlan(ctx, { episodeId: episode.id, ...text });
      if (__DEV__)
        console.log(
          `Start now saved in ${Math.round(performance.now() - began)} ms`,
        );
      if (!result.ok) throw new Error(result.error);
      // The step is saved, so its words aren't a draft any more. A "what you
      // need" note stays: starting anyway doesn't mean it's no longer missing.
      clearPlanDraft(ctx.db, ctx.ownerId);
      haptic("tap");
      // Back from Action mode goes to Now, not through the planning screens.
      router.dismissTo("/");
      router.push("/action");
    } catch (cause) {
      saving.current = false;
      if (__DEV__) console.error("Start didn't save", cause);
      haptic("error");
      setErrors({ form: strings.common.notSaved });
      AccessibilityInfo.announceForAccessibility(strings.common.notSaved);
    }
  }

  return (
    <Screen
      bleed
      top={<TopBar onBack={goBack} onCancel={cancel} />}
      footer={
        <>
          {errors.form ? (
            <Text className="text-center">{errors.form}</Text>
          ) : null}
          <Button label={t.start} onPress={start} />
          <Button kind="secondary" label={t.smaller} onPress={askSmaller} />
          {/* Independent has no prompts, so no cue step (RS11). */}
          {support.level === "independent" ? null : (
            <Button kind="secondary" label={t.cue} onPress={chooseCue} />
          )}
        </>
      }
    >
      {fontScale < HIDE_ART_FROM ? (
        <View className="items-center">
          <Art name="doable" />
        </View>
      ) : null}
      <View className="gap-1 px-3 pt-3">
        <Text heading variant="question" color="ink">
          {t.title}
        </Text>
        <Text variant="subtitle" color="text-muted">
          {t.subtitle}
        </Text>
      </View>
      <View className="gap-6 px-2 pt-6">
        {asking ? (
          // askSmaller reads this out, so it isn't a live region too.
          <View className="px-1">
            <Text variant="body-lg" color="ink">
              {t.smallerPrompt}
            </Text>
          </View>
        ) : null}
        <View className="gap-2">
          <TextField
            label={t.action}
            value={text.action}
            multiline
            inputRef={actionRef}
            onChangeText={(value) => edit("action", value)}
            error={errors.action}
          />
          <View className="px-1">
            <SuggestionNote
              ctx={ctx}
              episodeId={episode.id}
              wording={t.hints}
              look="hint"
            />
          </View>
        </View>
        <TextField
          label={t.startSignal}
          value={text.startSignal}
          inputRef={signalRef}
          onChangeText={(value) => edit("startSignal", value)}
          error={errors.startSignal}
        />
      </View>
    </Screen>
  );
}
