import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Pressable, Text, View } from "react-native";

import { openDb, type Db } from "./client";

const DbContext = createContext<Db | null>(null);

export function useDb(): Db {
  const db = useContext(DbContext);
  if (!db) throw new Error("useDb needs a DbProvider above it");
  return db;
}

/** Shows the app only once the database is open and up to date. */
export function DbProvider({
  children,
  onSettled,
}: {
  children: ReactNode;
  /** Called once there is something to show: the app, or the error. */
  onSettled?: () => void;
}) {
  const [db, setDb] = useState<Db | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    openDb().then(
      (opened) => {
        if (!cancelled) setDb(opened);
      },
      (error: unknown) => {
        if (__DEV__) console.error("Database failed to open", error);
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const settled = db !== null || failed;
  useEffect(() => {
    if (settled) onSettled?.();
  }, [settled, onSettled]);

  if (db) return <DbContext value={db}>{children}</DbContext>;
  if (!failed) return null;

  // Plain styling and wording for now; Task 10 gives this the real design.
  return (
    <View className="flex-1 items-center justify-center gap-4 p-6">
      <Text className="type-body-lg text-center text-text">
        Reshit couldn&apos;t open your saved data.
      </Text>
      <Pressable
        accessibilityRole="button"
        className="min-h-touch justify-center px-6"
        onPress={() => {
          setFailed(false);
          setAttempt((n) => n + 1);
        }}
      >
        <Text className="type-button-secondary text-primary-text">Try again</Text>
      </Pressable>
    </View>
  );
}
