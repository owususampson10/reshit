import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import type { Duty } from "@/db/repositories";
import { returnView, type ReturnView } from "@/domain/resume";
import { useCtx } from "@/features/profile/useCtx";

const NOW: ReturnView = { kind: "now" };

/**
 * Whether Now shows itself or Resume. Read again each time Now is shown and
 * each time the app comes back from the background, where a week can pass.
 */
export function useReturnView(duty: Duty | null): [ReturnView, () => void] {
  const ctx = useCtx();
  const ownerId = ctx?.ownerId;
  const read = useCallback((): ReturnView => {
    if (!ctx || !duty) return NOW;
    try {
      return returnView(ctx, { dutyId: duty.id });
    } catch (cause) {
      // Plain Now still works if this can't be read.
      if (__DEV__) console.error("Couldn't read the return view", cause);
      return NOW;
    }
    // ctx is rebuilt each render; the owner and duty are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, duty]);

  const [view, setView] = useState(read);
  const refresh = useCallback(() => setView(read()), [read]);
  useFocusEffect(refresh);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => sub.remove();
  }, [refresh]);
  return [view, refresh];
}
