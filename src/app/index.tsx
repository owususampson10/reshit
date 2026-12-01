import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { db } from "@/db/client";
import migrations from "@/db/migrations/migrations";
import { probe, probeChild } from "@/db/schema";

// TEMPORARY (Task 4): checks the database on a real phone.

function addRow() {
  db.insert(probe).values({ note: "saved" }).run();
}

function checkRollback() {
  const before = db.select().from(probe).all().length;
  try {
    db.transaction((tx) => {
      tx.insert(probe).values({ note: "should vanish" }).run();
      throw new Error("stop on purpose");
    });
  } catch {
    // Expected.
  }
  return db.select().from(probe).all().length === before;
}

function checkForeignKeys() {
  try {
    db.insert(probeChild).values({ probeId: -1 }).run();
    return false;
  } catch {
    return true;
  }
}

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

function Probe() {
  const { data, error } = useLiveQuery(db.select().from(probe));
  const [result, setResult] = useState("not run yet");

  return (
    <ScrollView
      contentContainerClassName="gap-4 p-6"
      contentInsetAdjustmentBehavior="automatic"
    >
      <Text className="text-3xl text-teal-800">Saved rows: {data.length}</Text>
      {error ? <Text className="text-red-700">{error.message}</Text> : null}
      <Button label="1. Add a row" onPress={addRow} />
      <Button
        label="2. Run safety checks"
        onPress={() =>
          setResult(
            `Rollback: ${checkRollback() ? "PASS" : "FAIL"}\n` +
              `Foreign keys: ${checkForeignKeys() ? "PASS" : "FAIL"}`,
          )
        }
      />
      <Text className="text-lg">{result}</Text>
    </ScrollView>
  );
}

export default function Index() {
  const { success, error } = useMigrations(db, migrations);

  if (error) {
    return (
      <View className="flex-1 justify-center p-6">
        <Text className="text-red-700">Migration failed: {error.message}</Text>
      </View>
    );
  }
  return success ? <Probe /> : <Text className="p-6">Setting up…</Text>;
}
