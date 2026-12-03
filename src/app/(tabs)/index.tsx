import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useWindowDimensions, View } from "react-native";

import { useDb } from "@/db/provider";
import { lastAction } from "@/domain/usecases";
import { useCurrentDuty } from "@/features/duty/useCurrentDuty";
import { useCtx } from "@/features/profile/useCtx";
import { startFromNow } from "@/features/rescue/startRoute";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Banner } from "@/ui/Banner";
import { Button } from "@/ui/Button";
import { Panel } from "@/ui/Panel";
import { HIDE_ART_FROM, TabScreen } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";

export default function Now() {
  const router = useRouter();
  const db = useDb();
  const ctx = useCtx();
  const ownerId = ctx?.ownerId;
  const duty = useCurrentDuty();
  const readLast = useCallback(
    () =>
      ownerId && duty
        ? (lastAction({ db, ownerId }, { dutyId: duty.id })?.text ?? null)
        : null,
    [db, ownerId, duty],
  );
  const [last, setLast] = useState(readLast);
  // Read again each time Now is shown, as the duty is.
  useFocusEffect(useCallback(() => setLast(readLast()), [readLast]));
  const showArt = useWindowDimensions().fontScale < HIDE_ART_FROM;

  return (
    <TabScreen
      art={<Art name="now" />}
      panelTop={146}
      wordmarkWidth={115}
      tagline="now"
    >
      <View className="gap-3 px-1">
        <Banner
          title={strings.now.welcomeBack}
          body={strings.now.continue}
          spark
        />
        <Panel>
          <View className="min-h-art justify-start">
            {showArt ? (
              <View className="absolute right-0 top-0">
                <Art name="task" />
              </View>
            ) : null}
            <View className="gap-1 px-6 pb-5 pt-6">
              {duty ? (
                <Text variant="caption" color="text-subtle">
                  {strings.now.yourTask}
                </Text>
              ) : null}
              <Text
                heading
                variant="title"
                color="ink"
                className={showArt ? "max-w-title" : ""}
              >
                {duty ? duty.title : strings.now.emptyTitle}
              </Text>
            </View>
          </View>
          <View className="mx-6 border-t border-border-subtle" />
          <View className="gap-1 px-6 pt-4">
            {duty ? (
              <Text variant="caption" color="text-subtle">
                {strings.now.lastAction}
              </Text>
            ) : null}
            <Text variant="body-lg" color="ink">
              {duty ? (last ?? strings.now.nothingYet) : strings.now.emptyBody}
            </Text>
          </View>
          <View className="gap-2 px-4 pb-4 pt-8">
            {duty ? (
              <>
                <Button
                  label={strings.now.start}
                  onPress={() => {
                    if (!ctx) return;
                    try {
                      router.push(startFromNow(ctx, duty));
                    } catch (cause) {
                      // Nothing was saved; the barrier questions still work.
                      if (__DEV__) console.error("Start now didn't save", cause);
                      router.push("/barrier");
                    }
                  }}
                />
                <Button
                  kind="secondary"
                  label={strings.now.chooseAnother}
                  onPress={() => router.push("/responsibility")}
                />
              </>
            ) : (
              <Button
                label={strings.now.add}
                onPress={() => router.push("/responsibility")}
              />
            )}
            <Button
              kind="link"
              chevron
              label={strings.now.reflection}
              onPress={() => router.navigate("/reflection")}
            />
          </View>
        </Panel>
      </View>
    </TabScreen>
  );
}
