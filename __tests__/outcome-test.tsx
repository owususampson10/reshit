import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import * as Haptics from "expo-haptics";
import { AccessibilityInfo, Dimensions } from "react-native";

import { openDb } from "../src/db/client";
import { draft, outbox, outcome, rescueEpisode } from "../src/db/schema";
import { createTestDb } from "../src/db/testing/test-db";
import { strings } from "../src/strings/en";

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

const t = strings.outcome;
const a = strings.action;
const outcomes = () => created.db.select().from(outcome).all();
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

async function toOutcome() {
  await toAction();
  await press(a.started);
  await press(a.finish);
  expect(screen).toHavePathname("/outcome");
}

const choice = (name: string) => screen.getByRole("radio", { name });
const CHOICES = ["Finished", "Started only", "Blocked", "Deferred", "Rested"];

test("Finish for now asks what happened, with five equal choices and none picked", async () => {
  await toOutcome();
  expect(screen.getByRole("header", { name: t.title })).toBeOnTheScreen();
  expect(screen.getByText(t.subtitle)).toBeOnTheScreen();
  for (const name of CHOICES) {
    expect(choice(name)).not.toBeChecked();
  }
  // Nothing to save until a choice is made.
  await press(t.save);
  expect(outcomes()).toHaveLength(0);
  expect(screen).toHavePathname("/outcome");
});

test("choosing shows a tick and the optional note and next action", async () => {
  await toOutcome();
  expect(screen.queryByLabelText(t.nextAction)).toBeNull();
  await fireEvent.press(choice("Started only"));
  expect(choice("Started only")).toBeChecked();
  expect(
    screen.getByTestId("outcome-tick", { includeHiddenElements: true }),
  ).toBeOnTheScreen();
  expect(field(t.nextAction)).toBeOnTheScreen();
  expect(field(t.note)).toBeOnTheScreen();
});

test("Save outcome saves once, closes the attempt and goes to Now with no way back", async () => {
  await toOutcome();
  await fireEvent.press(choice("Finished"));
  await fireEvent.changeText(field(t.nextAction), "Write the summary");
  await fireEvent.changeText(field(t.note), "Went well");
  const save = screen.getByRole("button", { name: t.save });
  await fireEvent.press(save);
  await fireEvent.press(save);

  expect(outcomes()).toMatchObject([
    { type: "finished", nextAction: "Write the summary", note: "Went well" },
  ]);
  expect(episodes()).toMatchObject([{ state: "CLOSED" }]);
  const closeRows = outboxRows().filter((row) =>
    JSON.stringify(row.payload).includes('"finished"'),
  );
  expect(closeRows).toHaveLength(1);
  expect(screen).toHavePathname("/");
  expect(router.canGoBack()).toBe(false);
  expect(jest.mocked(Haptics.notificationAsync)).toHaveBeenCalledWith("success");
});

test("Back returns to Action mode with nothing saved", async () => {
  await toOutcome();
  await fireEvent.press(choice("Deferred"));
  await press("Back");
  expect(screen).toHavePathname("/action");
  expect(outcomes()).toHaveLength(0);
  expect(episodes()).toMatchObject([{ state: "STARTED" }]);
});

describe("Finished or Started only before a confirmed start", () => {
  async function unstartedOutcome() {
    await toAction();
    await open("/outcome");
    expect(screen).toHavePathname("/outcome");
  }

  test("asks to confirm the start, and saves nothing without it", async () => {
    await unstartedOutcome();
    await fireEvent.press(choice("Finished"));
    const confirm = screen.getByRole("checkbox", { name: t.confirmStart });
    expect(confirm).not.toBeChecked();
    await press(t.save);
    expect(outcomes()).toHaveLength(0);
    expect(screen.getByText(t.needsStart)).toBeOnTheScreen();
  });

  test("with the start confirmed, both are saved in one step", async () => {
    await unstartedOutcome();
    await fireEvent.press(choice("Started only"));
    await fireEvent.press(screen.getByRole("checkbox", { name: t.confirmStart }));
    await press(t.save);
    expect(outcomes()).toMatchObject([{ type: "started_only" }]);
    const [episode] = episodes();
    expect(episode.state).toBe("CLOSED");
    expect(episode.startedAt).not.toBeNull();
  });

  test("other choices need no start", async () => {
    await unstartedOutcome();
    await fireEvent.press(choice("Deferred"));
    expect(screen.queryByRole("checkbox", { name: t.confirmStart })).toBeNull();
    await press(t.save);
    expect(outcomes()).toMatchObject([{ type: "deferred" }]);
    expect(episodes()[0].startedAt).toBeNull();
  });
});

test("if saving fails, it says so and keeps the choice and words", async () => {
  await toOutcome();
  await fireEvent.press(choice("Blocked"));
  await fireEvent.changeText(field(t.note), "Waiting on Sam");
  created.sqlite.exec(
    "CREATE TRIGGER refuse BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT, 'disk'); END",
  );
  await press(t.save);
  expect(screen.getByText(strings.common.notSaved)).toBeOnTheScreen();
  expect(screen.queryByText(/disk/)).toBeNull();
  expect(outcomes()).toHaveLength(0);
  expect(screen).toHavePathname("/outcome");
  expect(choice("Blocked")).toBeChecked();
  expect(field(t.note).props.value).toBe("Waiting on Sam");
});

test("with no open attempt, Outcome goes to Now", async () => {
  await toOutcome();
  await fireEvent.press(choice("Deferred"));
  await press(t.save);
  await open("/outcome");
  expect(screen).toHavePathname("/");
});

test("a next action that is too long is refused before saving", async () => {
  await toOutcome();
  await fireEvent.press(choice("Finished"));
  await fireEvent.changeText(field(t.nextAction), "x".repeat(241));
  await press(t.save);
  expect(outcomes()).toHaveLength(0);
  expect(screen.getByText(t.nextActionTooLong)).toBeOnTheScreen();
});

describe("back on Now", () => {
  async function closeWith(name: string, next?: string) {
    await toOutcome();
    await fireEvent.press(choice(name));
    if (next) await fireEvent.changeText(field(t.nextAction), next);
    await press(t.save);
    expect(screen).toHavePathname("/");
  }

  test("before any step, Last action says Nothing yet", async () => {
    await toBarrier();
    await act(async () => router.back());
    expect(screen.getByText(strings.now.nothingYet)).toBeOnTheScreen();
  });

  test("shows the next action written on Outcome, right away", async () => {
    await closeWith("Finished", "Write the summary");
    expect(screen.getByText("Write the summary")).toBeOnTheScreen();
    expect(screen.queryByText(strings.now.nothingYet)).toBeNull();
  });

  test("Start now on a next action skips the barrier and asks only how you'll know you started", async () => {
    await closeWith("Started only", "Write the summary");
    await press("Start now");
    expect(screen).toHavePathname("/first-action");
    expect(field(strings.firstAction.action).props.value).toBe("Write the summary");
    expect(field(strings.firstAction.startSignal).props.value).toBe("");
    const open = episodes().find((e) => e.state !== "CLOSED");
    expect(open).toMatchObject({ barrier: null });
  });

  test("Start now on a step that wasn't finished goes straight to Action mode", async () => {
    await closeWith("Deferred");
    expect(screen.getByText("Open the report")).toBeOnTheScreen();
    await press("Start now");
    expect(screen).toHavePathname("/action");
    expect(screen.getByText("Open the report")).toBeOnTheScreen();
    expect(button(a.started)).toBeOnTheScreen();
    expect(episodes().filter((e) => e.state === "ACTIVE")).toMatchObject([{ barrier: null }]);
  });

  test("Start now after a finished step asks about the barrier again", async () => {
    await closeWith("Finished");
    expect(screen.getByText("Open the report")).toBeOnTheScreen();
    await press("Start now");
    expect(screen).toHavePathname("/barrier");
  });
});
