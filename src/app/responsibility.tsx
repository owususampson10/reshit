import { randomUUID } from "expo-crypto";
import { useRouter } from "expo-router";
import { useState } from "react";
import { AccessibilityInfo, View } from "react-native";

import { useDb } from "@/db/provider";
import { clearDutyDraft, loadDutyDraft, saveDutyDraft } from "@/domain/drafts";
import { captureDuty } from "@/domain/usecases";
import { validateTitle } from "@/domain/validation";
import { useCurrentDuty } from "@/features/duty/useCurrentDuty";
import { useProfile } from "@/features/profile/ProfileProvider";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Banner } from "@/ui/Banner";
import { Button } from "@/ui/Button";
import { haptic } from "@/ui/feedback";
import { Screen } from "@/ui/Screen";
import { SelectField } from "@/ui/SelectField";
import { HIDE_ART_FROM } from "@/ui/TabScreen";
import { TextField } from "@/ui/TextField";
import { TopBar } from "@/ui/TopBar";
import { useScreen } from "@/ui/textSize";

const t = strings.responsibility;
export default function Responsibility() {
  const router = useRouter();
  const db = useDb();
  const { ownerId } = useProfile();
  const { fontScale } = useScreen();
  const current = useCurrentDuty();
  // Whatever was half-typed before the app closed.
  const [saved] = useState(() => (ownerId ? loadDutyDraft(db, ownerId) : null));
  const [title, setTitle] = useState(saved?.title ?? "");
  const [category, setCategory] = useState(saved?.category ?? null);
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);

  function keep(next: { title: string; category: string | null }) {
    if (!ownerId) return;
    try {
      saveDutyDraft(db, ownerId, () => new Date(), next);
    } catch (cause) {
      // Typing carries on; only the safety copy is missed.
      if (__DEV__) console.error("Draft didn't save", cause);
    }
  }

  function goBack() {
    // Opened from a link, there is nothing to go back to.
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  function cancel() {
    if (ownerId) clearDutyDraft(db, ownerId);
    goBack();
  }

  function save(replacing?: string) {
    if (!ownerId) return;
    // Putting the current task away needs a yes first, once the title is fine.
    const checked = validateTitle(title);
    if (!checked.ok) {
      setError(t.errors[`title_${checked.error}`]);
      return;
    }
    if (current && !replacing) {
      setConfirming(true);
      AccessibilityInfo.announceForAccessibility(
        `${t.replaceTitle} ${t.replaceBody(current.title)}`,
      );
      return;
    }
    setConfirming(false);
    try {
      const result = captureDuty(
        { db, ownerId, now: () => new Date(), newId: randomUUID },
        { title, category: category ?? undefined, replacing },
      );
      if (result.ok) {
        clearDutyDraft(db, ownerId);
        haptic("tap");
        goBack();
      } else setError(t.errors[result.error]);
    } catch (cause) {
      if (__DEV__) console.error("Duty didn't save", cause);
      haptic("error");
      setError(strings.common.notSaved);
    }
  }

  return (
    <Screen
      bleed
      top={<TopBar title={t.title} onBack={goBack} onCancel={cancel} />}
      footer={
        confirming && current ? (
          <Banner
            title={t.replaceTitle}
            body={t.replaceBody(current.title)}
            action={
              <View className="gap-2">
                <Button
                  label={t.replaceConfirm}
                  onPress={() => save(current.id)}
                />
                <Button
                  kind="secondary"
                  label={t.replaceCancel}
                  onPress={() => setConfirming(false)}
                />
              </View>
            }
          />
        ) : (
          <Button label={t.save} onPress={() => save()} />
        )
      }
    >
      {fontScale < HIDE_ART_FROM ? (
        <View className="items-center pt-5">
          <Art name="writing" />
        </View>
      ) : null}
      <View className="mt-4 gap-8 px-2 pt-6">
        <TextField
          label={t.taskTitle}
          value={title}
          onChangeText={(text) => {
            setTitle(text);
            setError(undefined);
            keep({ title: text, category });
          }}
          helper={t.limit}
          error={error}
        />
        <SelectField
          label={t.category}
          optional={t.optional}
          icon="briefcase"
          placeholder={t.none}
          options={strings.categories}
          value={category}
          onChange={(choice) => {
            setCategory(choice);
            keep({ title, category: choice });
          }}
        />
      </View>
    </Screen>
  );
}
