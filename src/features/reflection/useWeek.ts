import { useCallback } from "react";

import { weekSummary, type WeekSummary } from "@/domain/reflection";
import { useCtx } from "@/features/profile/useCtx";
import { useFreshRead } from "@/ui/useFreshRead";

export type WeekState = { kind: "ready"; week: WeekSummary } | { kind: "error" } | { kind: "none" };

/**
 * The last seven days, read again each time Reflection is shown and when the
 * app comes back, since the day may have changed. A failed read says so
 * instead of showing zeros, which would be a false report.
 */
export function useWeek(): [WeekState, () => void] {
  const ctx = useCtx();
  const ownerId = ctx?.ownerId;
  const read = useCallback((): WeekState => {
    if (!ctx) return { kind: "none" };
    try {
      return { kind: "ready", week: weekSummary(ctx) };
    } catch (cause) {
      if (__DEV__) console.error("Couldn't read the week", cause);
      return { kind: "error" };
    }
    // ctx is rebuilt each render; the owner is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);

  return useFreshRead(read);
}
