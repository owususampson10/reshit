import { useCallback } from "react";

import type { QuietHours } from "@/domain/reminder";
import { quietHours } from "@/domain/usecases";
import { useCtx } from "@/features/profile/useCtx";
import { useFreshRead } from "@/ui/useFreshRead";

/** Quiet hours as kept, read again each time the screen is shown. */
export function useQuietHours(): [QuietHours, () => void] {
  const ctx = useCtx();
  const ownerId = ctx?.ownerId;
  const read = useCallback((): QuietHours => {
    if (!ctx) return null;
    try {
      return quietHours(ctx);
    } catch (cause) {
      if (__DEV__) console.error("Couldn't read quiet hours", cause);
      return null;
    }
    // ctx is rebuilt each render; the owner is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);
  return useFreshRead(read);
}
