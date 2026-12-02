import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AccessibilityInfo, useWindowDimensions, View } from "react-native";

import { BARRIERS, type Barrier } from "@/domain/barriers";
import { chooseBarrier } from "@/domain/usecases";
import { useCurrentDuty } from "@/features/duty/useCurrentDuty";
import { useCtx } from "@/features/profile/useCtx";
import { barrierColumns } from "@/features/rescue/columns";
import { useOpenEpisode } from "@/features/rescue/useOpenEpisode";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { BarrierTile } from "@/ui/BarrierTile";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { HIDE_ART_FROM } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { TopBar } from "@/ui/TopBar";

const t = strings.barrier;

// These two have their own path now. Task 16 moves the rest on to First action.
const NEXT: Partial<Record<Barrier, "/rest" | "/blocked">> = {
  need_rest: "/rest",
  missing_resource: "/blocked",
};

export default function BarrierScreen() {
  const router = useRouter();
  const ctx = useCtx();
  const duty = useCurrentDuty();
  const [episode, setEpisode] = useOpenEpisode(duty);
  const window = useWindowDimensions();
  const columns = barrierColumns(window);
  const [failed, setFailed] = useState(false);
  // A fast double tap must not push the next screen twice.
  const leaving = useRef(false);
  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
    }, []),
  );

  if (!duty || !ctx) return <Redirect href="/" />;

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  function choose(barrier: Barrier | null) {
    if (!duty || !ctx || leaving.current) return;
    try {
      const result = chooseBarrier(ctx, { dutyId: duty.id, barrier });
      if (!result.ok) throw new Error(result.error);
      setEpisode(result.value);
      setFailed(false);
      const next = barrier ? NEXT[barrier] : undefined;
      if (next) {
        leaving.current = true;
        router.push(next);
      }
    } catch (cause) {
      if (__DEV__) console.error("Barrier didn't save", cause);
      setFailed(true);
      AccessibilityInfo.announceForAccessibility(strings.common.notSaved);
    }
  }

  const rows: Barrier[][] = [];
  for (let i = 0; i < BARRIERS.length; i += columns) {
    rows.push(BARRIERS.slice(i, i + columns));
  }

  return (
    <Screen
      bleed
      top={<TopBar onBack={goBack} onCancel={goBack} />}
      footer={
        <>
          {failed ? (
            <Text className="text-center">{strings.common.notSaved}</Text>
          ) : null}
          <Button kind="link" label={t.skip} onPress={() => choose(null)} />
        </>
      }
    >
      {window.fontScale < HIDE_ART_FROM ? (
        <View className="items-center">
          <Art name="barrier" />
        </View>
      ) : null}
      {/* Measured from 04_Barrier.png: one line at the design's width. */}
      <View className="gap-1 px-3 pt-4">
        <Text heading variant="question" color="ink">
          {t.title}
        </Text>
        <Text variant="subtitle" color="text-muted">
          {t.subtitle}
        </Text>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t.title}
        className="gap-2.5 px-1 pt-5"
      >
        {rows.map((row) => (
          <View
            key={row.join()}
            testID="barrier-row"
            className="flex-row gap-2.5"
          >
            {row.map((barrier) => (
              <BarrierTile
                key={barrier}
                barrier={barrier}
                label={t.names[barrier]}
                lines={t.tileLines[barrier]}
                chosen={episode?.barrier === barrier}
                onPress={() => choose(barrier)}
              />
            ))}
          </View>
        ))}
      </View>
    </Screen>
  );
}
