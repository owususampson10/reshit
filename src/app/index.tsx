import { sql } from "drizzle-orm";
import { randomUUID } from "expo-crypto";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useState } from "react";
import { Pressable, ScrollView, Text } from "react-native";

import { useDb } from "@/db/provider";
import { draft, outbox, outcome, rescueEpisode } from "@/db/schema";
import {
  captureDuty,
  chooseBarrier,
  confirmStart,
  recordOutcome,
  savePlan,
  startNow,
} from "@/domain/usecases";

// TEMPORARY (Task 5): checks the real database in the browser and on a phone.
// Replaced by the Now screen in Task 13.

function Button({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      className="rounded-2xl bg-teal-700 p-4"
      onPress={onPress}
    >
      <Text className="text-center text-lg text-white">{label}</Text>
    </Pressable>
  );
}

export default function Index() {
  const db = useDb();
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
      <Text className="text-3xl text-teal-800">Tables: {tables.length}</Text>
      <Text className="text-lg">{tables.map((t) => t.name).join(", ")}</Text>
      <Text className="text-lg">Saved drafts: {drafts.length}</Text>
      <Button
        label="Add a draft"
        onPress={() => db.insert(draft).values(row(`${Date.now()}`)).run()}
      />
      <Button label="Run rescue flow" onPress={runFlow} />
      <Button label="Run safety checks" onPress={runChecks} />
      <Text className="text-lg">{checks}</Text>
    </ScrollView>
  );
}
