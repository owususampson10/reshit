import { sql } from "drizzle-orm";
import { randomUUID } from "expo-crypto";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { useDb } from "@/db/provider";
import { draft, outbox, outcome, rescueEpisode } from "@/db/schema";
import { useTheme } from "@/ui/theme";
import { type as typeStyles } from "@/ui/tokens";
import {
  captureDuty,
  chooseBarrier,
  confirmStart,
  recordOutcome,
  savePlan,
  startNow,
} from "@/domain/usecases";

// TEMPORARY (Tasks 5 and 9): checks the database and the theme.
// Replaced by the Now screen in Task 13.

function Button({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      className="min-h-button justify-center rounded-md bg-primary p-4 active:bg-primary-pressed"
      onPress={onPress}
    >
      <Text className="type-button text-center text-on-primary">{label}</Text>
    </Pressable>
  );
}

export default function Index() {
  const db = useDb();
  const { theme, preference, setPreference } = useTheme();
  const { data: drafts } = useLiveQuery(db.select().from(draft));
  const [checks, setChecks] = useState("not run yet");
  const tables = db.all<{ name: string }>(
    sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%' ORDER BY name`,
  );

  const row = (key: string) => ({
    ownerId: "probe",
    key,
    payload: "saved",
    updatedAt: new Date().toISOString(),
  });

  function runChecks() {
    const before = db.select().from(draft).all().length;
    try {
      db.transaction((tx) => {
        tx.insert(draft).values(row("should vanish")).run();
        throw new Error("stop on purpose");
      });
    } catch {
      // Expected.
    }
    const rolledBack = db.select().from(draft).all().length === before;

    let refused = false;
    try {
      const now = new Date().toISOString();
      db.insert(rescueEpisode)
        .values({
          id: "probe",
          ownerId: "probe",
          createdAt: now,
          updatedAt: now,
          responsibilityId: "missing",
          state: "DRAFT",
          openedAt: now,
          ruleVersion: 1,
        })
        .run();
    } catch {
      refused = true;
    }
    setChecks(
      `Rollback: ${rolledBack ? "PASS" : "FAIL"}\nForeign keys: ${refused ? "PASS" : "FAIL"}`,
    );
  }

  function runFlow() {
    const counts = () =>
      [rescueEpisode, outcome, outbox].map((t) => db.select().from(t).all().length);
    const before = counts();
    const ctx = {
      db,
      ownerId: `probe-${randomUUID()}`,
      now: () => new Date(),
      newId: randomUUID,
    };
    const duty = captureDuty(ctx, { title: "Probe" });
    if (!duty.ok) return setChecks(duty.error);
    const episode = chooseBarrier(ctx, { dutyId: duty.value.id, barrier: null });
    if (!episode.ok) return setChecks(episode.error);
    const episodeId = episode.value.id;
    const steps = [
      savePlan(ctx, { episodeId, action: "Open it", startSignal: "Open" }),
      startNow(ctx, { episodeId }),
      confirmStart(ctx, { episodeId }),
      confirmStart(ctx, { episodeId }),
      recordOutcome(ctx, { episodeId, type: "finished" }),
      recordOutcome(ctx, { episodeId, type: "finished" }),
      recordOutcome(ctx, { episodeId, type: "rested" }),
    ].map((r) => (r.ok ? "ok" : r.error));
    const added = counts().map((n, i) => n - before[i]);
    setChecks(
      `Steps: ${steps.join(", ")}\nAdded episodes, outcomes, queued: ${added.join(", ")}`,
    );
  }

  return (
    <ScrollView
      contentContainerClassName="gap-4 p-6"
      contentInsetAdjustmentBehavior="automatic"
    >
      <Text className="type-body text-text-muted">
        Theme: {preference}, showing {theme}
      </Text>
      <Button label="Light" onPress={() => setPreference("light")} />
      <Button label="Dark" onPress={() => setPreference("dark")} />
      <Button label="System" onPress={() => setPreference("system")} />
      <View className="gap-2 rounded-lg border border-border-subtle bg-bg-surface p-5">
        <Text className="type-display-hero text-ink">display-hero</Text>
        <Text className="type-title text-ink">title</Text>
        <Text className="type-heading text-ink">heading</Text>
        <Text className="type-label text-text">label</Text>
        <Text className="type-caption text-text-subtle">caption</Text>
        <Text className="type-tab text-tab-inactive">tab</Text>
        <Text className="type-caption text-text-subtle">
          {Object.keys(typeStyles).length} type styles
        </Text>
      </View>
      <Text className="type-display-title text-ink">Tables: {tables.length}</Text>
      <Text className="type-body text-text">{tables.map((t) => t.name).join(", ")}</Text>
      <Text className="type-body text-text">Saved drafts: {drafts.length}</Text>
      <Button
        label="Add a draft"
        onPress={() => db.insert(draft).values(row(`${Date.now()}`)).run()}
      />
      <Button label="Run rescue flow" onPress={runFlow} />
      <Button label="Run safety checks" onPress={runChecks} />
      <Text className="type-body text-text">{checks}</Text>
    </ScrollView>
  );
}
