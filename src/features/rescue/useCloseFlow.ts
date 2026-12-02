import { useRouter } from "expo-router";
import { useCallback } from "react";

/** Back and Cancel for rescue screens, and the way home once an episode closes. */
export function useCloseFlow() {
  const router = useRouter();
  const goBack = useCallback(() => {
    // Opened from a link, there is nothing to go back to.
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);
  // Back must not lead to a screen for an episode that has closed.
  const goHome = useCallback(() => router.dismissTo("/"), [router]);
  return { goBack, goHome };
}
