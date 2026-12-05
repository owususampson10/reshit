import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

/**
 * A value read from the phone's database, read again each time the screen is
 * shown and each time the app comes back from the background (days can pass
 * there). `read` must be stable: wrap it in useCallback.
 */
export function useFreshRead<T>(read: () => T): [T, () => void] {
  const [value, setValue] = useState(read);
  const refresh = useCallback(() => setValue(read()), [read]);
  useFocusEffect(refresh);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => sub.remove();
  }, [refresh]);
  return [value, refresh];
}
