// An in-memory phone for tests: what's scheduled, what permission says, and
// a way to pretend the user tapped a reminder.
import { useSyncExternalStore } from "react";

type Request = { identifier: string; content: { title: string; body: string; data: Record<string, unknown> }; trigger: unknown };
type Response = { actionIdentifier: string; notification: { request: Request } };

export const DEFAULT_ACTION_IDENTIFIER = "expo.modules.notifications.actions.DEFAULT";
export const IosAuthorizationStatus = { NOT_DETERMINED: 0, DENIED: 1, AUTHORIZED: 2, PROVISIONAL: 3, EPHEMERAL: 4 };
export const AndroidImportance = { DEFAULT: 5 };
export const SchedulableTriggerInputTypes = { DATE: "date" };

export const phone = {
  scheduled: [] as Request[],
  /** What the user answers when asked. */
  answer: "granted" as "granted" | "denied",
  status: "undetermined" as "undetermined" | "granted" | "denied",
  failNextSchedule: false,
  last: null as Response | null,
  listeners: new Set<() => void>(),
  next: 0,
  reset() {
    this.scheduled = [];
    this.answer = "granted";
    this.status = "undetermined";
    this.failNextSchedule = false;
    this.last = null;
    this.next = 0;
  },
  tap(episodeId: unknown) {
    this.last = {
      actionIdentifier: DEFAULT_ACTION_IDENTIFIER,
      notification: { request: { identifier: "tapped", content: { title: "", body: "", data: { episodeId } }, trigger: null } },
    };
    this.listeners.forEach((l) => l());
  },
};

const permission = () => ({
  status: phone.status,
  granted: phone.status === "granted",
  canAskAgain: phone.status === "undetermined",
  expires: "never",
  ios: {
    status:
      phone.status === "granted" ? 2 : phone.status === "denied" ? 1 : 0,
  },
});

export const setNotificationHandler = jest.fn();
export const setNotificationChannelAsync = jest.fn(async () => null);
export const getPermissionsAsync = jest.fn(async () => permission());
export const requestPermissionsAsync = jest.fn(async () => {
  phone.status = phone.answer;
  return permission();
});
export const scheduleNotificationAsync = jest.fn(
  async (request: Omit<Request, "identifier"> & { identifier?: string }) => {
    if (phone.failNextSchedule) {
      phone.failNextSchedule = false;
      throw new Error("could not schedule");
    }
    // Like the phone: a given id replaces whatever was scheduled under it.
    const identifier = request.identifier ?? `n${++phone.next}`;
    phone.scheduled = phone.scheduled.filter((r) => r.identifier !== identifier);
    phone.scheduled.push({ ...request, identifier });
    return identifier;
  },
);
export const getAllScheduledNotificationsAsync = jest.fn(async () => [...phone.scheduled]);
export const cancelScheduledNotificationAsync = jest.fn(async (id: string) => {
  phone.scheduled = phone.scheduled.filter((r) => r.identifier !== id);
});
export const cancelAllScheduledNotificationsAsync = jest.fn(async () => {
  phone.scheduled = [];
});
export const dismissAllNotificationsAsync = jest.fn(async () => {});
export const clearLastNotificationResponse = jest.fn(() => {
  phone.last = null;
  phone.listeners.forEach((l) => l());
});
export function useLastNotificationResponse() {
  return useSyncExternalStore(
    (l) => {
      phone.listeners.add(l);
      return () => phone.listeners.delete(l);
    },
    () => phone.last,
  );
}
