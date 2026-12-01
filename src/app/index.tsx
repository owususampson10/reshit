import { sql } from "drizzle-orm";
import { randomUUID } from "expo-crypto";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useState } from "react";
import { View } from "react-native";

import { useDb } from "@/db/provider";
import { draft, outbox, outcome, rescueEpisode } from "@/db/schema";
import { Banner } from "@/ui/Banner";
import { Blob } from "@/ui/Blob";
import { Button } from "@/ui/Button";
import { Icon, ICON_NAMES } from "@/ui/Icon";
import { Illustration } from "@/ui/Illustration";
import { Logo, Wordmark } from "@/ui/Logo";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { TextField } from "@/ui/TextField";
import { useTheme } from "@/ui/theme";
import { TopBar } from "@/ui/TopBar";
import {
  captureDuty,
  chooseBarrier,
  confirmStart,
  recordOutcome,
  savePlan,
  startNow,
} from "@/domain/usecases";

// TEMPORARY (Tasks 5 to 10): checks the database, theme and components.
// Replaced by the Now screen in Task 13.

export default function Index() {
  const db = useDb();
  const { theme, preference, setPreference } = useTheme();
  const { data: drafts } = useLiveQuery(db.select().from(draft));
  const [title, setTitle] = useState("");
  const [action, setAction] = useState("");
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
    <Screen
      top={
        <TopBar
          title="Responsibility"
          onBack={() => setChecks("Back tapped")}
          onCancel={() => setChecks("Cancel tapped")}
        />
      }
      footer={
        <>
          <Button label="Start now" onPress={runFlow} />
          <Button kind="secondary" label="Make it smaller" onPress={runChecks} />
          <Button
            label="Save outcome"
            onPress={() => {}}
            disabledReason="Choose what happened first."
          />
          <Button
            kind="link"
            label="Finish for now"
            onPress={() =>
              db.insert(draft).values(row(`${Date.now()}`)).run()
            }
          />
        </>
      }
    >
      <Wordmark tagline />
      <View className="items-center">
        <Logo height={150} />
      </View>
      <Illustration name="rest" height={120} />
      <Blob color="lilac">
        <Text heading variant="display-title" color="ink">
          Go do the work.
        </Text>
      </Blob>
      <Banner
        title="Welcome back."
        body="No backlog to clear."
        spark
        action={
          <Button
            kind="link"
            label="Go to Reflection"
            chevron
            onPress={() => {}}
          />
        }
      />
      <Banner tone="words" title="If lunch ends, then I open the report." />
      <View className="flex-row flex-wrap gap-2">
        {ICON_NAMES.map((name) => (
          <Icon key={name} name={name} />
        ))}
      </View>
      <Illustration name="thinking" height={160} />
      <Illustration name="writing" height={160} />
      <TextField
        label="Task title"
        value={title}
        onChangeText={setTitle}
        helper="Up to 160 characters."
        error={title.trim() ? undefined : "Type a title first."}
      />
      <TextField
        label="What will you actually do?"
        value={action}
        onChangeText={setAction}
        multiline
      />
      <View className="gap-2 rounded-lg border border-border-subtle bg-bg-surface p-5">
        <Text color="text-muted">
          Theme: {preference}, showing {theme}
        </Text>
        <Text variant="caption" color="text-subtle">
          {tables.length} tables, {drafts.length} drafts
        </Text>
        <Text>{checks}</Text>
      </View>
      <View className="gap-2">
        {(["light", "dark", "system"] as const).map((p) => (
          <Button
            key={p}
            kind="secondary"
            label={p}
            onPress={() => setPreference(p)}
          />
        ))}
      </View>
    </Screen>
  );
}
