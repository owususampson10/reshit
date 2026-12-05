import { useCallback } from "react";

import { supportLevel, supportOffer, type SupportLevel } from "@/domain/support";
import { useCtx } from "@/features/profile/useCtx";
import { useFreshRead } from "@/ui/useFreshRead";

export type Support = { level: SupportLevel; offer: SupportLevel | null };

const DEFAULT: Support = { level: "guided", offer: null };

/**
 * The support level and any offer of less help, read again each time the
 * screen is shown. If it can't be read, the app behaves as Guided with
 * nothing offered: the most help, and never a prompt to change.
 */
export function useSupport(): [Support, () => void] {
  const ctx = useCtx();
  const ownerId = ctx?.ownerId;
  const read = useCallback((): Support => {
    if (!ctx) return DEFAULT;
    try {
      return { level: supportLevel(ctx), offer: supportOffer(ctx) };
    } catch (cause) {
      if (__DEV__) console.error("Couldn't read the support level", cause);
      return DEFAULT;
    }
    // ctx is rebuilt each render; the owner is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);

  return useFreshRead(read);
}
