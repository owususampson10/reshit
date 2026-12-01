import { randomUUID } from "expo-crypto";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";

import { useDb } from "@/db/provider";
import { captureDuty } from "@/domain/usecases";
import { useProfile } from "@/features/profile/ProfileProvider";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { SelectField } from "@/ui/SelectField";
import { HIDE_ART_FROM } from "@/ui/TabScreen";
import { TextField } from "@/ui/TextField";
import { TopBar } from "@/ui/TopBar";

const t = strings.responsibility;
// Task 13 adds the saved draft and "Choose another".
export default function Responsibility() {
  const router = useRouter();
  const db = useDb();
  const { ownerId } = useProfile();
  const { fontScale } = useWindowDimensions();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [error, setError] = useState<string>();

  function goBack() {
    // Opened from a link, there is nothing to go back to.
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  function save() {
    if (!ownerId) return;
    try {
      const saved = captureDuty(
        { db, ownerId, now: () => new Date(), newId: randomUUID },
        { title, category: category ?? undefined },
      );
      if (saved.ok) goBack();
      else setError(t.errors[saved.error]);
    } catch (cause) {
      if (__DEV__) console.error("Duty didn't save", cause);
      setError(strings.common.notSaved);
    }
  }

  return (
    <Screen
      bleed
      top={<TopBar title={t.title} onBack={goBack} onCancel={goBack} />}
      footer={<Button label={t.save} onPress={save} />}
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
          onChangeText={setTitle}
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
          onChange={setCategory}
        />
      </View>
    </Screen>
  );
}
