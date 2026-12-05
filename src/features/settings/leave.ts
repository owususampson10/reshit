import { router } from "expo-router";

/**
 * Back from a page opened from Settings: to where the user came from, or
 * to Settings if the page was opened directly (a link, a restored state).
 */
export function backToSettings() {
  if (router.canGoBack()) router.back();
  else router.replace("/settings");
}
