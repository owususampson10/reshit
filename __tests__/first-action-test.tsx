import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { AccessibilityInfo, Dimensions, TextInput } from "react-native";

import { openDb } from "../src/db/client";
import { actionPlan, draft, rescueEpisode } from "../src/db/schema";
import { createTestDb } from "../src/db/testing/test-db";
import { strings } from "../src/strings/en";

// The whole app with the real router and a real database, as in app-shell-test.
jest.mock("../src/ui/splash-time", () => ({ SPLASH_MS: 0 }));
jest.mock("../src/ui/motion", () => ({ FADE_MS: 0 }));
jest.mock("../src/global.css", () => ({}));
jest.mock("../src/db/client", () => ({ openDb: jest.fn() }));
jest.mock("expo-font", () => ({ useFonts: () => [true, null] }));
jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: jest.fn(),
  hide: jest.fn(),
}));
jest.mock("expo-crypto", () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

const t = strings.firstAction;
const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");

let created: Awaited<ReturnType<typeof createTestDb>>;
beforeEach(async () => {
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
const plans = () => created.db.select().from(actionPlan).all();
const drafts = () => created.db.select().from(draft).all();

/** Opening again is like a force-quit: everything is rebuilt from the database. */
async function open(initialUrl = "/") {
  await renderRouter("./src/app", { initialUrl });
  await waitFor(() => expect(screen.queryByTestId("splash")).toBeNull());
}

/** Opens the app as a guest with a task, then goes to the Barrier screen. */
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

async function toFirstAction(barrier = "Unclear") {
  await toBarrier();
  await fireEvent.press(tile(barrier));
  expect(screen).toHavePathname("/first-action");
}

async function fill(action: string, signal: string) {
  await fireEvent.changeText(field(t.action), action);
  await fireEvent.changeText(field(t.startSignal), signal);
}

test("asks for one doable step, with the barrier's hint and all three buttons", async () => {
  await toFirstAction("Unclear");
  expect(screen.getByRole("header", { name: t.title })).toBeOnTheScreen();
  expect(screen.getByText(t.subtitle)).toBeOnTheScreen();
  expect(screen.getByText(t.hints.visible_output)).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: t.start })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: t.smaller })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: t.cue })).toBeOnTheScreen();
});

test("at very large text the picture goes and both buttons stay", async () => {
  await toBarrier();
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 2 });
  await fireEvent.press(tile("Unclear"));
  expect(screen.queryByTestId("art-doable", { includeHiddenElements: true })).toBeNull();
  expect(screen.getByRole("button", { name: t.start })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: t.smaller })).toBeOnTheScreen();
  jest.mocked(Dimensions.get).mockRestore();
});

test("Skip leads here too, with no hint", async () => {
  await toBarrier();
  await press("Skip");
  expect(screen).toHavePathname("/first-action");
  for (const hint of Object.values(t.hints)) {
    expect(screen.queryByText(hint)).toBeNull();
  }
});

test("Start now saves the step, starts it and opens Action mode, with Now behind it", async () => {
  await toFirstAction();
  await fill(" Open the report ", "Three headings exist");
  const start = screen.getByRole("button", { name: t.start });
  await fireEvent.press(start);
  await fireEvent.press(start);

  expect(screen).toHavePathname("/action");
  await act(async () => router.back());
  expect(screen).toHavePathname("/");
  expect(episodes()).toMatchObject([{ state: "ACTIVE", startedAt: null }]);
  expect(plans()).toMatchObject([
    { actionText: "Open the report", startSignal: "Three headings exist" },
  ]);
  expect(drafts()).toEqual([]);
});

test("after starting, Continue on Now reopens the step instead of an error", async () => {
  await toFirstAction();
  await fill("Open the report", "It is open");
  await press(t.start);
  await act(async () => router.back());
  // Interrupted: Now shows Resume (RS09), whose Continue reopens the step.
  await press(strings.resume.continue);
  expect(screen).toHavePathname("/action");
  expect(screen.getByText("Open the report")).toBeOnTheScreen();
  expect(screen.queryByText(strings.common.notSaved)).toBeNull();
});

test("blank fields are explained under each one, and nothing is saved", async () => {
  await toFirstAction();
  await fill("  ", "");
  await press(t.start);
  expect(screen.getByText(t.errors.action_blank)).toBeOnTheScreen();
  expect(screen.getByText(t.errors.start_signal_blank)).toBeOnTheScreen();
  expect(screen).toHavePathname("/first-action");
  expect(plans()).toEqual([]);
  expect(episodes()).toMatchObject([{ state: "DRAFT" }]);
});

test("too long is refused and the words are kept", async () => {
  await toFirstAction();
  const long = "a".repeat(241);
  await fill(long, "It is open");
  await press(t.start);
  expect(screen.getByText(t.errors.action_too_long)).toBeOnTheScreen();
  expect(screen.queryByText(t.errors.start_signal_blank)).toBeNull();
  expect(field(t.action).props.value).toBe(long);
});

test("typing clears that field's message", async () => {
  await toFirstAction();
  await press(t.start);
  await fireEvent.changeText(field(t.action), "Open it");
  expect(screen.queryByText(t.errors.action_blank)).toBeNull();
  expect(screen.getByText(t.errors.start_signal_blank)).toBeOnTheScreen();
});

test("if starting fails, it says so plainly and keeps the words", async () => {
  await toFirstAction();
  await fill("Open the report", "It is open");
  created.sqlite.exec(
    "CREATE TRIGGER refuse BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT, 'disk'); END",
  );
  await press(t.start);
  expect(screen.getByText(strings.common.notSaved)).toBeOnTheScreen();
  expect(screen.queryByText(/disk/)).toBeNull();
  expect(field(t.action).props.value).toBe("Open the report");
  expect(episodes()).toMatchObject([{ state: "DRAFT" }]);
});

describe("autosave", () => {
  test("half-typed words come back after the app closes", async () => {
    await toFirstAction();
    await fill("Open the rep", "");
    await open("/first-action");
    expect(field(t.action).props.value).toBe("Open the rep");
    expect(field(t.startSignal).props.value).toBe("");
  });

  test("Back keeps them", async () => {
    await toFirstAction();
    await fill("Open the rep", "It is");
    await press("Back");
    await fireEvent.press(tile("Unclear"));
    expect(field(t.startSignal).props.value).toBe("It is");
  });

  test("Cancel throws them away and goes home", async () => {
    await toFirstAction();
    await fill("Open the rep", "It is");
    await press("Cancel");
    expect(screen).toHavePathname("/");
    expect(drafts()).toEqual([]);
  });

  test("a new attempt doesn't show an old attempt's words", async () => {
    await toFirstAction();
    await fill("Old words", "");
    created.sqlite.exec("UPDATE draft SET payload = json_set(payload, '$.episodeId', 'gone')");
    await press("Back");
    await fireEvent.press(tile("Unclear"));
    expect(field(t.action).props.value).toBe("");
  });
});

describe("Make it smaller", () => {
  test("asks for a smaller version, keeps the words and puts the cursor there", async () => {
    const focus = jest.spyOn(TextInput.prototype, "focus");
    await toFirstAction();
    await fill("Write the whole report", "");
    announce.mockClear();
    await press(t.smaller);
    expect(screen.getByText(t.smallerPrompt)).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith(t.smallerPrompt);
    expect(field(t.action).props.value).toBe("Write the whole report");
    expect(focus).toHaveBeenCalled();
    focus.mockRestore();
  });
});

describe("from Need rest and Missing something", () => {
  test("Do a smaller part opens First action already asking for less", async () => {
    await toBarrier();
    await fireEvent.press(tile("Need rest"));
    await press(strings.paths.smaller);
    expect(screen).toHavePathname("/first-action");
    expect(screen.getByText(t.smallerPrompt)).toBeOnTheScreen();
    expect(screen.getByText(t.hints.pause)).toBeOnTheScreen();
  });

  test("Start now anyway opens it plainly, and the attempt stays open", async () => {
    await toBarrier();
    await fireEvent.press(tile("Missing something"));
    await fireEvent.changeText(field(strings.blocked.need), "The login");
    await press(strings.paths.startAnyway);
    expect(screen).toHavePathname("/first-action");
    expect(screen.queryByText(t.smallerPrompt)).toBeNull();
    expect(screen.getByText(t.hints.request_resource)).toBeOnTheScreen();
    await fill("Do the part I can", "One line written");
    await press(t.start);
    expect(episodes()).toMatchObject([
      { barrier: "missing_resource", state: "ACTIVE" },
    ]);
    // The step's words are gone, but what's still missing is kept for later.
    expect(drafts()).toHaveLength(1);
    await act(async () => router.push("/blocked"));
    expect(field(strings.blocked.need).props.value).toBe("The login");
  });

  test("an unknown link value doesn't turn the prompt on", async () => {
    await toFirstAction();
    await act(async () => router.push("/first-action?smaller=yes"));
    expect(screen).toHavePathname("/first-action");
    expect(screen.queryByText(t.smallerPrompt)).toBeNull();
  });

  test("what's typed in 'What you need' survives the app closing", async () => {
    await toBarrier();
    await fireEvent.press(tile("Missing something"));
    await fireEvent.changeText(field(strings.blocked.need), "The log");
    await open("/blocked");
    expect(field(strings.blocked.need).props.value).toBe("The log");
  });

  test("saving as blocked clears that draft", async () => {
    await toBarrier();
    await fireEvent.press(tile("Missing something"));
    await fireEvent.changeText(field(strings.blocked.need), "The login");
    await press(strings.blocked.save);
    expect(drafts()).toEqual([]);
  });
});

test("with no attempt open, it goes back to Now", async () => {
  await open();
  await press("Get started as guest");
  await act(async () => router.push("/first-action"));
  expect(screen).toHavePathname("/");
});
