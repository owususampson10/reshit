import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import * as Haptics from "expo-haptics";
import { AccessibilityInfo, Dimensions } from "react-native";

import { openDb } from "../src/db/client";
import { draft, outbox, rescueEpisode } from "../src/db/schema";
import { createTestDb } from "../src/db/testing/test-db";
import { strings } from "../src/strings/en";

// The whole app with the real router and a real database, as in first-action-test.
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

const t = strings.action;
const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");

let created: Awaited<ReturnType<typeof createTestDb>>;
beforeEach(async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  created = await createTestDb();
  jest.mocked(openDb).mockResolvedValue(created.db as never);
});
afterEach(() => {
  jest.useRealTimers();
  created.sqlite.close();
});

const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const button = (name: string) => screen.queryByRole("button", { name });
const tile = (name: string) => screen.getByRole("radio", { name });
const field = (label: string) => screen.getByLabelText(label);
const timer = () => screen.getByRole("switch", { name: t.timer });
const episodes = () => created.db.select().from(rescueEpisode).all();
const outboxRows = () => created.db.select().from(outbox).all();
const drafts = () => created.db.select().from(draft).all();

/** Opening again is like a force-quit: everything is rebuilt from the database. */
async function open(initialUrl = "/") {
  await renderRouter("./src/app", { initialUrl });
  await waitFor(() => expect(screen.queryByTestId("splash")).toBeNull());
}

async function toBarrier() {
  await open();
  await press("Get started as guest");
  await press("Add a responsibility");
  await fireEvent.changeText(field("Task title"), "Prepare client report");
  await press("Save");
  await screen.findByRole("header", { name: "Prepare client report" });
  await press("Start now");
  expect(screen).toHavePathname("/barrier");
}

async function startStep(action = "Open the report", signal = "It is open") {
  await fireEvent.changeText(field(strings.firstAction.action), action);
  await fireEvent.changeText(field(strings.firstAction.startSignal), signal);
  await press(strings.firstAction.start);
}

async function toAction(action?: string) {
  await toBarrier();
  await fireEvent.press(tile("Unclear"));
  await startStep(action);
  expect(screen).toHavePathname("/action");
}

test("Start now opens Action mode with the step, and only I've started confirms", async () => {
  await toAction();
  expect(screen.getByRole("header", { name: t.title })).toBeOnTheScreen();
  expect(screen.getByText(t.yourAction)).toBeOnTheScreen();
  expect(screen.getByText("Open the report")).toBeOnTheScreen();
  expect(button(t.started)).toBeOnTheScreen();
  expect(button(t.changePlan)).toBeOnTheScreen();
  expect(button(t.finish)).toBeNull();
  expect(episodes()).toMatchObject([{ state: "ACTIVE", startedAt: null }]);
});

describe("Back from Action mode goes to Now", () => {
  async function expectBackToNow() {
    expect(router.canGoBack()).toBe(true);
    await act(async () => router.back());
    expect(screen).toHavePathname("/");
  }

  test("from the barrier", async () => {
    await toAction();
    await expectBackToNow();
  });

  test("from Need rest", async () => {
    await toBarrier();
    await fireEvent.press(tile("Need rest"));
    await press(strings.paths.smaller);
    await startStep();
    expect(screen).toHavePathname("/action");
    await expectBackToNow();
  });

  test("from Missing something", async () => {
    await toBarrier();
    await fireEvent.press(tile("Missing something"));
    await press(strings.paths.startAnyway);
    await startStep();
    expect(screen).toHavePathname("/action");
    await expectBackToNow();
  });

  test("after Change plan and starting again", async () => {
    await toAction();
    await press(t.changePlan);
    await press(strings.firstAction.start);
    expect(screen).toHavePathname("/action");
    await expectBackToNow();
  });
});

test("I've started confirms once; then Finish for now replaces it and Change plan goes", async () => {
  await toAction();
  const started = screen.getByRole("button", { name: t.started });
  announce.mockClear();
  jest.mocked(Haptics.notificationAsync).mockClear();
  await fireEvent.press(started);
  await fireEvent.press(started);

  const [episode] = episodes();
  expect(episode).toMatchObject({ state: "STARTED" });
  expect(episode.startedAt).not.toBeNull();
  expect(outboxRows().filter((row) => JSON.stringify(row.payload).includes('"STARTED"'))).toHaveLength(1);
  expect(button(t.started)).toBeNull();
  expect(button(t.changePlan)).toBeNull();
  expect(button(t.finish)).toBeOnTheScreen();
  expect(announce).toHaveBeenCalledWith(t.startedNote);
  // One buzz on iPhone for the one start, alongside what the screen shows.
  expect(jest.mocked(Haptics.notificationAsync).mock.calls).toEqual([["success"]]);
});

test("Change plan goes back to First action with the words, before a start", async () => {
  await toAction("Open the report");
  await press(t.changePlan);
  expect(screen).toHavePathname("/first-action");
  expect(field(strings.firstAction.action).props.value).toBe("Open the report");
  expect(episodes()).toMatchObject([{ state: "READY", startedAt: null }]);
  // Back doesn't lead to Action mode for a step that isn't active.
  await act(async () => router.back());
  expect(screen).toHavePathname("/");
});

test("Finish for now asks what happened, and the attempt stays started until then", async () => {
  await toAction();
  await press(t.started);
  await press(t.finish);
  expect(screen).toHavePathname("/outcome");
  expect(episodes()).toMatchObject([{ state: "STARTED" }]);
});

describe("after the app closes", () => {
  test("an active step reopens in Action mode from Now", async () => {
    await toAction();
    await open("/");
    // Interrupted: Now shows Resume (RS09).
    await press(strings.resume.continue);
    expect(screen).toHavePathname("/action");
    expect(button(t.started)).toBeOnTheScreen();
  });

  test("a started step reopens started", async () => {
    await toAction();
    await press(t.started);
    await open("/");
    // Interrupted: Now shows Resume (RS09).
    await press(strings.resume.continue);
    expect(screen).toHavePathname("/action");
    expect(button(t.started)).toBeNull();
    expect(button(t.finish)).toBeOnTheScreen();
  });

  test("First action for a started step leads here instead", async () => {
    await toAction();
    await press(t.started);
    await open("/first-action");
    expect(screen).toHavePathname("/action");
  });
});

describe("the timer", () => {
  test("is off at first and shows five minutes", async () => {
    await toAction();
    expect(timer().props.value).toBe(false);
    expect(screen.getByText("05:00")).toBeOnTheScreen();
  });

  test("counts down, reaches zero once, and saves nothing or counts as a start", async () => {
    await toAction();
    const before = {
      episodes: episodes(),
      outbox: outboxRows(),
      drafts: drafts(),
    };
    // Only now: waitFor in open() can hang under fake timers.
    jest.useFakeTimers();
    await fireEvent(timer(), "valueChange", true);
    await act(async () => jest.advanceTimersByTime(61_000));
    expect(screen.getByText("03:59")).toBeOnTheScreen();

    announce.mockClear();
    await act(async () => jest.advanceTimersByTime(5 * 60_000));
    expect(screen.getByText("00:00")).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith(t.timeUp);

    expect(episodes()).toEqual(before.episodes);
    expect(outboxRows()).toEqual(before.outbox);
    expect(drafts()).toEqual(before.drafts);
    expect(button(t.started)).toBeOnTheScreen();
  });

  test("turning it off puts it back to five minutes", async () => {
    await toAction();
    jest.useFakeTimers();
    await fireEvent(timer(), "valueChange", true);
    await act(async () => jest.advanceTimersByTime(30_000));
    await fireEvent(timer(), "valueChange", false);
    expect(screen.getByText("05:00")).toBeOnTheScreen();
  });

  test("leaving and coming back keeps the countdown going", async () => {
    await toAction();
    jest.useFakeTimers();
    await fireEvent(timer(), "valueChange", true);
    await act(async () => jest.advanceTimersByTime(30_000));
    await act(async () => router.back());
    expect(screen).toHavePathname("/");
    await act(async () => jest.advanceTimersByTime(60_000));
    // Interrupted: Now shows Resume (RS09).
    await press(strings.resume.continue);
    expect(screen).toHavePathname("/action");
    expect(timer().props.value).toBe(true);
    expect(screen.getByText("03:30")).toBeOnTheScreen();
  });

  test("once time is up and seen, the next visit starts fresh", async () => {
    await toAction();
    jest.useFakeTimers();
    await fireEvent(timer(), "valueChange", true);
    await act(async () => jest.advanceTimersByTime(5 * 60_000));
    expect(screen.getByText("00:00")).toBeOnTheScreen();
    await act(async () => router.back());
    // Interrupted: Now shows Resume (RS09).
    await press(strings.resume.continue);
    expect(timer().props.value).toBe(false);
    expect(screen.getByText("05:00")).toBeOnTheScreen();
  });

  test("a new step after Change plan starts fresh", async () => {
    await toAction();
    jest.useFakeTimers();
    await fireEvent(timer(), "valueChange", true);
    await act(async () => jest.advanceTimersByTime(30_000));
    await press(t.changePlan);
    await press(strings.firstAction.start);
    expect(screen).toHavePathname("/action");
    expect(timer().props.value).toBe(false);
    expect(screen.getByText("05:00")).toBeOnTheScreen();
  });

  test("Back from Outcome finds it still running", async () => {
    await toAction();
    jest.useFakeTimers();
    await fireEvent(timer(), "valueChange", true);
    await press(t.started);
    await press(t.finish);
    await press("Back");
    expect(screen).toHavePathname("/action");
    expect(timer().props.value).toBe(true);
  });

  test("its time is read out in words, not as a live region", async () => {
    await toAction();
    const time = screen.getByLabelText("5 minutes left");
    expect(time.props.accessibilityLiveRegion).toBeUndefined();
  });
});

test("a long step wraps in full", async () => {
  const long = "Open the report and write ".repeat(9).slice(0, 240);
  await toAction(long);
  expect(screen.getByText(long)).toBeOnTheScreen();
});

test("if I've started doesn't save, it says so and nothing changes", async () => {
  await toAction();
  created.sqlite.exec(
    "CREATE TRIGGER refuse BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT, 'disk'); END",
  );
  await press(t.started);
  expect(screen.getByText(strings.common.notSaved)).toBeOnTheScreen();
  expect(screen.queryByText(/disk/)).toBeNull();
  expect(button(t.started)).toBeOnTheScreen();
  expect(episodes()).toMatchObject([{ state: "ACTIVE", startedAt: null }]);
});

test("at very large text the picture goes and the buttons stay", async () => {
  await toBarrier();
  await fireEvent.press(tile("Unclear"));
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 2 });
  await startStep();
  expect(screen.queryByTestId("art-focus", { includeHiddenElements: true })).toBeNull();
  expect(button(t.started)).toBeOnTheScreen();
  expect(button(t.changePlan)).toBeOnTheScreen();
  jest.mocked(Dimensions.get).mockRestore();
});

describe("with no step to do", () => {
  test("no attempt goes back to Now", async () => {
    await open();
    await press("Get started as guest");
    await act(async () => router.push("/action"));
    expect(screen).toHavePathname("/");
  });

  test("an attempt with no started step goes to First action", async () => {
    await toBarrier();
    await fireEvent.press(tile("Unclear"));
    await act(async () => router.push("/action"));
    expect(screen).toHavePathname("/first-action");
  });
});
