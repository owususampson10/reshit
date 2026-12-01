import { sql } from "drizzle-orm";
import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { ScrollView, Text } from "react-native";

import { db } from "@/db/client";
import migrations from "@/db/migrations/migrations";

// TEMPORARY (Task 5): shows that the real tables exist on a phone.
function tableNames() {
  return db
    .all<{ name: string }>(
      sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%' ORDER BY name`,
    )
    .map((row) => row.name);
}

export default function Index() {
  const { success, error } = useMigrations(db, migrations);
  const tables = success ? tableNames() : [];

  return (
    <ScrollView
      contentContainerClassName="gap-2 p-6"
      contentInsetAdjustmentBehavior="automatic"
    >
      <Text className="text-3xl text-teal-800">Tables: {tables.length}</Text>
      {error ? (
        <Text className="text-red-700">Migration failed: {error.message}</Text>
      ) : null}
      {tables.map((name) => (
        <Text key={name} className="text-lg">
          {name}
        </Text>
      ))}
    </ScrollView>
  );
}
