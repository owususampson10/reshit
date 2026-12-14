import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { useDb } from "@/db/provider";
import { hasAnyDuty } from "@/db/repositories";
import { lastAction } from "@/domain/usecases";
import { TaskCard } from "@/features/duty/TaskCard";
import { useCurrentDuty } from "@/features/duty/useCurrentDuty";
import { useCtx } from "@/features/profile/useCtx";
import { startOrBarrier } from "@/features/rescue/startRoute";
import { Resume } from "@/features/resume/Resume";
import { useReturnView } from "@/features/resume/useReturnView";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Banner } from "@/ui/Banner";
import { Button } from "@/ui/Button";
import { TabScreen } from "@/ui/TabScreen";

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
  const readReturning = useCallback(
    () => duty !== null || (ownerId ? hasAnyDuty(db, ownerId) : false),
    [db, ownerId, duty],
  );
  const [last, setLast] = useState(readLast);
  const [returning, setReturning] = useState(readReturning);
  // Read again each time Now is shown, as the duty is.
  useFocusEffect(
    useCallback(() => {
      setLast(readLast());
      setReturning(readReturning());
    }, [readLast, readReturning]),
  );
  const [view, refreshView] = useReturnView(duty);

  if (ctx && duty && view.kind === "resume") {
    return <Resume ctx={ctx} duty={duty} view={view} onChanged={refreshView} />;
  }

  return (
    <TabScreen
      art={<Art name="now" />}
      panelTop={146}
      wordmarkWidth={115}
      tagline="now"
    >
      <View className="gap-3 px-1">
        <Banner
          title={returning ? strings.now.welcomeBack : strings.now.welcomeFirst}
          body={returning ? strings.now.continue : strings.now.firstBody}
          spark
        />
        <TaskCard
          caption={duty ? strings.now.yourTask : undefined}
          title={duty ? duty.title : strings.now.emptyTitle}
          label={duty ? strings.now.lastAction : undefined}
          body={duty ? (last ?? strings.now.nothingYet) : strings.now.emptyBody}
        >
          <View className="gap-2 px-4 pb-4 pt-8">
            {duty ? (
              <>
                <Button
                  label={strings.now.start}
                  onPress={() => {
                    if (ctx) router.push(startOrBarrier(ctx, duty));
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
        </TaskCard>
      </View>
    </TabScreen>
  );
}
