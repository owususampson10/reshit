import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import { reminderPermission, type Permission } from "@/device/notifications";

/**
 * What the phone says about reminders, read without asking, again each time
 * the screen is shown and when the user comes back from the phone's settings.
 * Null until first read.
 */
export function usePermission(): [Permission | null, (p: Permission) => void] {
  const [permission, setPermission] = useState<Permission | null>(null);
  const check = useCallback(() => {
    reminderPermission()
      .then(setPermission)
      .catch((cause) => {
        if (__DEV__) console.error("Couldn't read reminder permission", cause);
      });
  }, []);
  useFocusEffect(check);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => sub.remove();
  }, [check]);
  return [permission, setPermission];
}
