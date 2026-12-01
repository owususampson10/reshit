import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { useDb } from "@/db/provider";
import { findCurrentDuty, type Duty } from "@/db/repositories";
import { useProfile } from "@/features/profile/ProfileProvider";

/** The one current duty. Read again each time the screen is shown. */
export function useCurrentDuty(): Duty | null {
  const db = useDb();
  const { ownerId } = useProfile();
  const read = useCallback(
    () => (ownerId ? (findCurrentDuty(db, ownerId) ?? null) : null),
    [db, ownerId],
  );
  const [duty, setDuty] = useState(read);
  useFocusEffect(useCallback(() => setDuty(read()), [read]));
  return duty;
}
