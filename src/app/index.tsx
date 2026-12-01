import { sql } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useState } from "react";
import { Pressable, ScrollView, Text } from "react-native";

import { useDb } from "@/db/provider";
import { draft, rescueEpisode } from "@/db/schema";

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
      <Button label="Run safety checks" onPress={runChecks} />
      <Text className="text-lg">{checks}</Text>
    </ScrollView>
  );
}
