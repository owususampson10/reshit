import { useRef, useState } from "react";

import { useDb } from "@/db/provider";
import { clearExports } from "@/device/exportFile";
import { cancelEverything } from "@/device/notifications";
import { clearPrefs } from "@/device/prefs";
import { deleteAllData } from "@/domain/privacy";
import { useProfile } from "@/features/profile/ProfileProvider";
import { forgetTimer } from "@/features/rescue/timerMemory";
import { useTextSize } from "@/ui/textSize";
import { useTheme } from "@/ui/theme";

/**
 * Delete all data. The database goes first and all at once: if that fails,
 * nothing is deleted and the user can try again. Then everything else the
 * app keeps: reminders, export files, the timer, theme and text size. Last,
 * the guest is forgotten, so the app goes back to Welcome, in Light.
 */
export function useDeleteAll() {
  const db = useDb();
  const { forget } = useProfile();
  const { setPreference } = useTheme();
  const { choose } = useTextSize();
  const [failed, setFailed] = useState(false);
  const running = useRef(false);

  function deleteAll() {
    if (running.current) return;
    running.current = true;
    setFailed(false);
    try {
      deleteAllData(db);
    } catch (cause) {
      if (__DEV__) console.error("Delete all data failed", cause);
      running.current = false;
      setFailed(true);
      return;
    }
    // Started now, finishes on its own. If it fails, a reminder left behind
    // says only "You have something planned." and opens Welcome.
    cancelEverything().catch((cause: unknown) => {
      if (__DEV__) console.error("Couldn't cancel every reminder", cause);
    });
    clearExports();
    forgetTimer();
    setPreference("light");
    choose(null);
    clearPrefs();
    forget();
  }

  return { deleteAll, failed };
}
