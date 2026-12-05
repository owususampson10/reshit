import { Redirect, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";

import { clearNeedDraft, loadNeedDraft, saveNeedDraft } from "@/domain/drafts";
import { markBlocked } from "@/domain/usecases";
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
import { TextField } from "@/ui/TextField";
import { TopBar } from "@/ui/TopBar";
import { useScreen } from "@/ui/textSize";

const t = strings.blocked;

// "Missing something": saves what the user needs and closes as blocked.
// No design picture exists; this follows 05_First_Action's layout.
export default function Blocked() {
  const router = useRouter();
  const ctx = useCtx();
  const duty = useCurrentDuty();
  const [episode] = useOpenEpisode(duty);
  const { goBack, goHome } = useCloseFlow();
  const { fontScale } = useScreen();
  // Half-typed words from before the app closed, for this attempt only.
  const [need, setNeed] = useState(() =>
    ctx && episode
      ? (loadNeedDraft(ctx.db, ctx.ownerId, episode.id) ?? "")
      : "",
  );
  const [error, setError] = useState<string>();
  const saving = useRef(false);

  if (!ctx || !duty || !episode) return <Redirect href="/" />;
  if (episode.barrier !== "missing_resource")
    return <Redirect href="/barrier" />;

  function keep(text: string) {
    if (!ctx || !episode) return;
    try {
      saveNeedDraft(ctx.db, ctx.ownerId, ctx.now, {
        episodeId: episode.id,
        need: text,
      });
    } catch (cause) {
      // Typing carries on; only the safety copy is missed.
      if (__DEV__) console.error("Draft didn't save", cause);
    }
  }

  function save() {
    if (!ctx || !episode || saving.current) return;
    saving.current = true;
    try {
      const result = markBlocked(ctx, { episodeId: episode.id, need });
      if (result.ok) {
        clearNeedDraft(ctx.db, ctx.ownerId);
        return goHome();
      }
      saving.current = false;
      setError(
        result.error === "need_blank" || result.error === "need_too_long"
          ? t.errors[result.error]
          : strings.common.notSaved,
      );
    } catch (cause) {
      saving.current = false;
      if (__DEV__) console.error("Blocked didn't save", cause);
      setError(strings.common.notSaved);
    }
  }

  return (
    <Screen
      bleed
      top={<TopBar onBack={goBack} onCancel={goBack} />}
      footer={
        <>
          <Button label={t.save} onPress={save} />
          <OnwardButtons onPress={(href) => router.push(href)} />
        </>
      }
    >
      {fontScale < HIDE_ART_FROM ? (
        <View className="items-center">
          <Art name="barrier" />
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
      <View className="gap-6 px-2 pt-6">
        <View className="px-1">
          <SuggestionNote
            ctx={ctx}
            episodeId={episode.id}
            wording={t.suggestions}
          />
        </View>
        <TextField
          label={t.need}
          value={need}
          multiline
          onChangeText={(text) => {
            setNeed(text);
            setError(undefined);
            keep(text);
          }}
          helper={t.limit}
          error={error}
        />
      </View>
    </Screen>
  );
}
