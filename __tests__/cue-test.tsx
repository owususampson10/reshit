import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import * as Haptics from "expo-haptics";
import { AccessibilityInfo, Dimensions, Platform, StyleSheet, TextInput } from "react-native";

import { openDb } from "../src/db/client";
import { actionPlan, draft, outcome, reminder, rescueEpisode } from "../src/db/schema";
import { createTestDb } from "../src/db/testing/test-db";
import { strings } from "../src/strings/en";
import { BIG_TEXT_MAX } from "../src/ui/Text";
import { type } from "../src/ui/tokens";

// The whole app with the real router and a real database, as in action-test.
jest.mock("../src/ui/splash-time", () => ({ SPLASH_MS: 0 }));
jest.mock("../src/ui/motion", () => ({ FADE_MS: 0 }));
jest.mock("../src/global.css", () => ({}));
jest.mock("../src/db/client", () => ({ openDb: jest.fn() }));
jest.mock("expo-font", () => ({ useFonts: () => [true, null] }));
jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: jest.fn(),
  hide: jest.fn(),
}));
jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success", Error: "error" },
}));
jest.mock("expo-crypto", () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

// The phone's own picker can't run in tests: this stand-in lets a test pick.
jest.mock("@expo/ui/community/datetime-picker", () => {
  const { View } = require("react-native");
  return { DateTimePicker: (props: object) => <View {...props} /> };
});

const t = strings.cue;
const f = strings.firstAction;
const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");

// The fake phone in __mocks__/expo-notifications.ts (the same copy the app gets).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Notifications = require("expo-notifications");
const { phone } = Notifications;

let created: Awaited<ReturnType<typeof createTestDb>>;
beforeEach(async () => {
  phone.reset();
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  created = await createTestDb();
  jest.mocked(openDb).mockResolvedValue(created.db as never);
});
afterEach(() => created.sqlite.close());

const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const tile = (name: string) => screen.getByRole("radio", { name });
const field = (label: string) => screen.getByLabelText(label);
const episodes = () => created.db.select().from(rescueEpisode).all();
const reminders = () => created.db.select().from(reminder).all();
const outcomes = () => created.db.select().from(outcome).all();
const reminderSwitch = () => screen.getByRole("switch", { name: t.reminder });
const flip = (on: boolean) => fireEvent(reminderSwitch(), "valueChange", on);
const plans = () => created.db.select().from(actionPlan).all();
const drafts = () => created.db.select().from(draft).all();
const row = (label: string) =>
  screen.getByRole("button", { name: new RegExp(`^${label} \\(optional\\)`) });

async function open(initialUrl = "/") {
  await renderRouter("./src/app", { initialUrl });
  await waitFor(() => expect(screen.queryByTestId("splash")).toBeNull());
}

async function toFirstAction() {
  await open();
  await press("Get started as guest");
  await press("Add a responsibility");
  await fireEvent.changeText(field("Task title"), "Prepare client report");
  await press("Save");
  await screen.findByRole("header", { name: "Prepare client report" });
  await press("Start now");
  await fireEvent.press(tile("Unpleasant"));
  expect(screen).toHavePathname("/first-action");
}

async function toCue(action = "Open the report", signal = "It is open") {
  await toFirstAction();
  await fireEvent.changeText(field(f.action), action);
  await fireEvent.changeText(field(f.startSignal), signal);
  await press(f.cue);
  expect(screen).toHavePathname("/cue");
}

/** Opens a row, picks on the stand-in picker, then taps Done. */
async function pick(label: string, testID: string, at: Date) {
  await fireEvent.press(row(label));
  await act(async () => screen.getByTestId(testID).props.onValueChange({}, at));
  await press(t.done);
}

const tomorrow = () => {
  const at = new Date();
  at.setDate(at.getDate() + 1);
  at.setHours(8, 30, 0, 0);
  return at;
};
const day = (at: Date) =>
  `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;

test("First action checks the step before choosing a cue", async () => {
  await toFirstAction();
  await press(f.cue);
  expect(screen).toHavePathname("/first-action");
  expect(screen.getByText(f.errors.action_blank)).toBeOnTheScreen();
  expect(screen.getByText(f.errors.start_signal_blank)).toBeOnTheScreen();
});

test("with only the step filled in, Choose a cue says what's missing, buzzes and jumps there", async () => {
  await toFirstAction();
  await fireEvent.changeText(field(f.action), "Write the summary");
  const focus = jest.spyOn(TextInput.prototype, "focus");
  announce.mockClear();
  await press(f.cue);
  expect(screen).toHavePathname("/first-action");
  expect(screen.getByText(f.errors.start_signal_blank)).toBeOnTheScreen();
  expect(announce).toHaveBeenCalledWith(f.errors.start_signal_blank);
  expect(Haptics.notificationAsync).toHaveBeenCalledWith("error");
  expect(focus).toHaveBeenCalled();
  focus.mockRestore();

  // Once it's filled in, the same tap opens Cue.
  await fireEvent.changeText(field(f.startSignal), "The file is open");
  await press(f.cue);
  expect(screen).toHavePathname("/cue");
});

test("the cue screen reads as an if/then plan with the step as the 'then'", async () => {
  await toCue();
  expect(screen.getByRole("header", { name: t.title })).toBeOnTheScreen();
  expect(screen.getByText(t.subtitle)).toBeOnTheScreen();
  expect(screen.getByText("I will open the report.")).toBeOnTheScreen();
  expect(field(t.situation).props.placeholder).toBe("After breakfast");
  expect(row(t.date)).toHaveAccessibleName(`${t.date} ${t.optional}, ${t.noDate}`);
  expect(row(t.time)).toHaveAccessibleName(`${t.time} ${t.optional}, ${t.noTime}`);
  // The picture shows it on; the rule says reminders start off.
  expect(reminderSwitch().props.value).toBe(false);
  // Nothing is asked until the user switches it on.
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
});

test("tapping anywhere on the card puts the cursor in the cue box (a 48 target)", async () => {
  await toCue();
  const focus = jest.spyOn(TextInput.prototype, "focus");
  await fireEvent.press(screen.getByText("I will open the report."));
  expect(focus).toHaveBeenCalled();
  focus.mockRestore();
});

test("at 200% text, the typed cue is the same size as the step under it, and stops at the big-type limit", async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("expo-sqlite/kv-store").store.values.set("textScale", "2");
  await toCue();
  const size = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never)?.fontSize;
  const typed = field(t.situation);
  expect(size(typed)).toBe(BIG_TEXT_MAX);
  expect(size(typed)).toBe(size(screen.getByText("I will open the report.")));
  expect(typed.props.maxFontSizeMultiplier).toBeCloseTo(BIG_TEXT_MAX / type.heading.fontSize);
});

describe("Reminder", () => {
  async function withTime() {
    await toCue();
    await fireEvent.changeText(field(t.situation), "After breakfast");
    const at = tomorrow();
    await pick(t.date, "cue-date-picker", at);
    await pick(t.time, "cue-time-picker", at);
    return at;
  }

  test("switching it on asks the phone once, then a save schedules one plain reminder", async () => {
    const at = await withTime();
    await flip(true);
    await waitFor(() => expect(reminderSwitch().props.value).toBe(true));
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);

    await press(t.save);
    await waitFor(() => expect(screen).toHavePathname("/"));
    expect(phone.scheduled).toHaveLength(1);
    const [scheduled] = phone.scheduled;
    // Nothing about the task on a locked phone; only the attempt's id inside.
    expect(scheduled.content).toEqual({
      title: "Reshit",
      body: "You have something planned.",
      data: { episodeId: episodes()[0].id },
    });
    expect(scheduled.trigger).toMatchObject({ type: "date", date: at });
    expect(reminders()).toMatchObject([{ notificationId: scheduled.identifier, tappedAt: null }]);
  });

  test("if the phone says no, the switch stays off, says why, and the cue still saves", async () => {
    phone.answer = "denied";
    await withTime();
    await flip(true);
    await screen.findByText(t.reminderDenied);
    expect(reminderSwitch().props.value).toBe(false);
    expect(screen.getByRole("button", { name: t.openSettings })).toBeOnTheScreen();

    await press(t.save);
    await waitFor(() => expect(screen).toHavePathname("/"));
    expect(plans()).toMatchObject([{ cueText: "After breakfast" }]);
    expect(phone.scheduled).toEqual([]);
  });

  test("a reminder needs a time", async () => {
    await toCue();
    await fireEvent.changeText(field(t.situation), "After breakfast");
    await flip(true);
    await waitFor(() => expect(reminderSwitch().props.value).toBe(true));
    await press(t.save);
    expect(await screen.findByText(t.errors.reminder_needs_time)).toBeOnTheScreen();
    expect(plans()).toEqual([]);
    expect(phone.scheduled).toEqual([]);
  });

  test("if the phone can't schedule it, the cue is kept and trying again works", async () => {
    await withTime();
    await flip(true);
    await waitFor(() => expect(reminderSwitch().props.value).toBe(true));
    phone.failNextSchedule = true;
    await press(t.save);
    expect(await screen.findByText(t.reminderNotSet)).toBeOnTheScreen();
    expect(screen).toHavePathname("/cue");
    expect(plans()).toHaveLength(1);

    await press(t.save);
    await waitFor(() => expect(screen).toHavePathname("/"));
    expect(phone.scheduled).toHaveLength(1);
    expect(reminders()).toHaveLength(1);
  });

  test("starting the attempt cancels its reminder; the start is counted as from the reminder only if tapped", async () => {
    await withTime();
    await flip(true);
    await waitFor(() => expect(reminderSwitch().props.value).toBe(true));
    await press(t.save);
    await waitFor(() => expect(phone.scheduled).toHaveLength(1));

    // The user taps the reminder; the app opens on Now.
    await act(async () => phone.tap(episodes()[0].id));
    await waitFor(() => expect(reminders()[0].tappedAt).not.toBeNull());
    expect(screen).toHavePathname("/");

    await press("Start now");
    expect(screen).toHavePathname("/action");
    await waitFor(() => expect(phone.scheduled).toEqual([]));

    await press("I've started");
    await press("Finish for now");
    await fireEvent.press(tile("Finished"));
    await press("Save outcome");
    await waitFor(() => expect(screen).toHavePathname("/"));
    expect(outcomes()).toMatchObject([{ promptSource: "reminder" }]);
  });

  test("a tap that opens a closed app lands on Now and is remembered", async () => {
    await withTime();
    await flip(true);
    await waitFor(() => expect(reminderSwitch().props.value).toBe(true));
    await press(t.save);
    await waitFor(() => expect(reminders()).toHaveLength(1));

    // The app is closed; the tap is waiting when it starts again.
    phone.tap(episodes()[0].id);
    await open("/");
    await waitFor(() => expect(reminders()[0].tappedAt).not.toBeNull());
    expect(screen).toHavePathname("/");
    expect(phone.last).toBeNull();
  });

  test("a tap carrying an unknown attempt just opens Now", async () => {
    await open();
    await press("Get started as guest");
    await act(async () => phone.tap("made-up"));
    await waitFor(() => expect(screen).toHavePathname("/"));
    expect(reminders()).toEqual([]);
  });
});

test("an empty cue isn't saved, and says why", async () => {
  await toCue();
  await press(t.save);
  expect(screen).toHavePathname("/cue");
  expect(screen.getByText(t.errors.cue_empty)).toBeOnTheScreen();
  expect(announce).toHaveBeenCalledWith(t.errors.cue_empty);
  expect(plans()).toEqual([]);
});

test("Use this cue saves the step and cue together, then goes home with no way back", async () => {
  await toCue();
  await fireEvent.changeText(field(t.situation), "After breakfast");
  const at = tomorrow();
  await pick(t.date, "cue-date-picker", at);
  await pick(t.time, "cue-time-picker", at);
  expect(row(t.date)).toHaveAccessibleName(
    new RegExp(`, ${at.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}$`),
  );
  // A double tap saves once.
  const save = screen.getByRole("button", { name: t.save });
  await fireEvent.press(save);
  await fireEvent.press(save);

  expect(screen).toHavePathname("/");
  expect(router.canGoBack()).toBe(false);
  expect(plans()).toMatchObject([
    {
      actionText: "Open the report",
      startSignal: "It is open",
      cueText: "After breakfast",
      cueAt: `${day(at)}T08:30`,
    },
  ]);
  expect(episodes()).toMatchObject([{ state: "READY", startedAt: null }]);
  expect(drafts()).toEqual([]);
  expect(Haptics.notificationAsync).toHaveBeenCalledWith("success");
});

test("later, Start now on Now goes straight to Action mode, cue kept", async () => {
  await toCue();
  await fireEvent.changeText(field(t.situation), "After lunch");
  await press(t.save);
  expect(screen.getByText("Open the report")).toBeOnTheScreen();
  await press("Start now");
  expect(screen).toHavePathname("/action");
  expect(episodes()).toMatchObject([{ state: "ACTIVE" }]);
  expect(plans()).toMatchObject([{ cueText: "After lunch" }]);
});

test("a time that has already gone is refused", async () => {
  await toCue();
  const earlier = new Date();
  earlier.setMinutes(earlier.getMinutes() - 5);
  // Today, a few minutes ago: the date row only offers today onwards.
  await pick(t.date, "cue-date-picker", earlier);
  await pick(t.time, "cue-time-picker", earlier);
  await press(t.save);
  if (day(earlier) === day(new Date())) {
    expect(screen.getByText(t.errors.cue_in_past)).toBeOnTheScreen();
    expect(plans()).toEqual([]);
  }
});

test("a picked date can be removed again", async () => {
  await toCue();
  await pick(t.date, "cue-date-picker", tomorrow());
  await fireEvent.press(row(t.date));
  await press(t.clear(t.date));
  expect(row(t.date)).toHaveAccessibleName(`${t.date} ${t.optional}, ${t.noDate}`);
});

test("Back keeps the step's words; the half-done cue survives a force-quit", async () => {
  await toCue();
  await fireEvent.changeText(field(t.situation), "After breakf");
  await press("Back");
  expect(screen).toHavePathname("/first-action");
  expect(field(f.action).props.value).toBe("Open the report");

  await open("/cue");
  expect(field(t.situation).props.value).toBe("After breakf");
  expect(screen.getByText("I will open the report.")).toBeOnTheScreen();
});

test("Cancel goes home and forgets the half-done cue", async () => {
  await toCue();
  await fireEvent.changeText(field(t.situation), "After breakfast");
  await press("Cancel");
  expect(screen).toHavePathname("/");
  expect(drafts()).toEqual([]);
  expect(plans()).toEqual([]);
});

test("Android shows a × to remove a picked date", async () => {
  const os = jest.replaceProperty(Platform, "OS", "android");
  try {
    await toCue();
    await fireEvent.press(row(t.date));
    await act(async () =>
      screen.getByTestId("cue-date-dialog").props.onValueChange({}, tomorrow()),
    );
    // The dialog closes itself once a day is picked.
    expect(screen.queryByTestId("cue-date-dialog")).toBeNull();
    await press(t.clear(t.date));
    expect(row(t.date)).toHaveAccessibleName(`${t.date} ${t.optional}, ${t.noDate}`);
  } finally {
    os.restore();
  }
});

test("if saving fails, the words stay and trying again works", async () => {
  await toCue();
  await fireEvent.changeText(field(t.situation), "After breakfast");
  created.sqlite.exec(
    "CREATE TRIGGER refuse BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT, 'disk'); END",
  );
  await press(t.save);
  expect(screen).toHavePathname("/cue");
  expect(screen.getByText(strings.common.notSaved)).toBeOnTheScreen();
  expect(field(t.situation).props.value).toBe("After breakfast");
  expect(plans()).toEqual([]);

  created.sqlite.exec("DROP TRIGGER refuse");
  await press(t.save);
  expect(screen).toHavePathname("/");
  expect(plans()).toMatchObject([{ cueText: "After breakfast" }]);
});
