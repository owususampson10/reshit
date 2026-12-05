// The import plugin can't see these enums through the package's re-exports;
// TypeScript checks them.
/* eslint-disable import/namespace */
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { Linking, Platform } from "react-native";

/** The browser has no reminders; everything here quietly does nothing there. */
export const remindersSupported = Platform.OS !== "web";

const CHANNEL = "reminders";

// While the app is open, a reminder still shows, quietly.
if (remindersSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export type Permission = { granted: boolean; canAskAgain: boolean };

function read(status: Notifications.NotificationPermissionsStatus): Permission {
  const ios = status.ios?.status;
  const granted =
    Platform.OS === "ios"
      ? ios === Notifications.IosAuthorizationStatus.AUTHORIZED ||
        ios === Notifications.IosAuthorizationStatus.PROVISIONAL
      : status.granted;
  return { granted, canAskAgain: status.canAskAgain };
}

/** Android needs a channel before it will even ask. */
async function ensureChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: "Reminders",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/**
 * Asks for permission only if the phone hasn't been asked yet. Called when
 * the user switches a reminder on, never before.
 */
export async function askForReminders(): Promise<Permission> {
  if (!remindersSupported) return { granted: false, canAskAgain: false };
  await ensureChannel();
  const now = read(await Notifications.getPermissionsAsync());
  if (now.granted || !now.canAskAgain) return now;
  return read(await Notifications.requestPermissionsAsync());
}

export const openPhoneSettings = () => Linking.openSettings();

/**
 * Schedules one reminder. The words are the same for every reminder, so
 * nothing about the task shows on a locked phone; only ids go in data.
 */
export async function scheduleReminder(episodeId: string, at: Date): Promise<string> {
  await ensureChannel();
  return Notifications.scheduleNotificationAsync({
    content: { title: "Reshit", body: "You have something planned.", data: { episodeId } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
  });
}

export type Scheduled = { id: string; episodeId: string | null; kind?: "return" };

export async function scheduledReminders(): Promise<Scheduled[]> {
  if (!remindersSupported) return [];
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all.map((request) => {
    const id = request.content.data?.episodeId;
    const episodeId = typeof id === "string" ? id : null;
    return request.content.data?.kind === "return"
      ? { id: request.identifier, episodeId, kind: "return" }
      : { id: request.identifier, episodeId };
  });
}

/** One fixed id, so a new return message always replaces the old one. */
const RETURN_ID = "return-message";

/** Whether reminders are already allowed. Never asks. */
export async function remindersAllowed(): Promise<boolean> {
  if (!remindersSupported) return false;
  return read(await Notifications.getPermissionsAsync()).granted;
}

/**
 * The one gentle message after a quiet week. Same plain words for everyone,
 * nothing about the task, and no repeat: it is set again only when the app
 * is opened.
 */
export async function scheduleReturnMessage(at: Date): Promise<void> {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    identifier: RETURN_ID,
    content: { title: "Reshit", body: "Whenever you're ready, one small step is waiting.", data: { kind: "return" } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
  });
}

export async function cancelReturnMessage(): Promise<void> {
  if (!remindersSupported) return;
  await Notifications.cancelScheduledNotificationAsync(RETURN_ID);
}

export async function cancelReminders(ids: readonly string[]) {
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
}

/*
 * Calls onTap with the attempt a tapped reminder was for (or null if it
 * carried none), once per tap, including a tap that opened the app.
 */
function useReminderTapOnPhone(ready: boolean, onTap: (episodeId: string | null) => void) {
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!ready || !last) return;
    if (last.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = last.notification.request.content.data?.episodeId;
    Notifications.clearLastNotificationResponse();
    onTap(typeof id === "string" ? id : null);
  }, [ready, last, onTap]);
}

/** The browser has no notifications to tap (and the library throws there). */
export const useReminderTap: typeof useReminderTapOnPhone = remindersSupported
  ? useReminderTapOnPhone
  : () => {};
