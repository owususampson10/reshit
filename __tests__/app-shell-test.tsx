import {
  act,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { router } from "expo-router";
import { AccessibilityInfo, Dimensions } from "react-native";
import { renderRouter, testRouter } from "expo-router/testing-library";

import { openDb } from "../src/db/client";
import {
  draft,
  outbox,
  outcome,
  rescueEpisode,
  responsibility,
  supportPref,
} from "../src/db/schema";
import { createTestDb } from "../src/db/testing/test-db";

// root-layout-test covers how long the splash stays.
jest.mock("../src/ui/splash-time", () => ({ SPLASH_MS: 0 }));
// transition-test covers the blur.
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

const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");

let created: Awaited<ReturnType<typeof createTestDb>>;
beforeEach(async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  created = await createTestDb();
  jest.mocked(openDb).mockResolvedValue(created.db as never);
});
afterEach(() => created.sqlite.close());


const START = "Get started as guest";
const press = (role: "button" | "tab", name: string) =>
  fireEvent.press(screen.getByRole(role, { name }));
/** iOS announces tabs as buttons, because its "tab" role is unreliable. */
const tab = (name: string) => screen.getByRole("button", { name });

async function open(initialUrl = "/") {
  await renderRouter("./src/app", { initialUrl });
  await waitFor(() => expect(screen.queryByTestId("splash")).toBeNull());
}
async function openAsGuest() {
  await open();
  await press("button", START);
  await screen.findByText("What have you been putting off?");
}

test("a new user sees Welcome, with no tabs and no permission prompt", async () => {
  await open();
  expect(screen).toHavePathname("/welcome");
  expect(screen.getByRole("button", { name: START })).toBeOnTheScreen();
  expect(screen.getByText("No sign-up required.")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Settings" })).toBeNull();
});

test.each(["/reflection", "/settings", "/responsibility"])(
  "a new user can't jump past Welcome to %s",
  async (url) => {
    await open(url);
    expect(screen).toHavePathname("/welcome");
  },
);

test("starting creates the guest and opens Now", async () => {
  await openAsGuest();
  expect(screen).toHavePathname("/");
  expect(created.db.select().from(supportPref).all()).toHaveLength(1);
});

describe("the Now banner", () => {
  const BACK = "Welcome back.\nNo backlog to clear.";
  const FIRST = "Welcome.\nNo backlog to clear.";

  test("a first visit isn't greeted as a return", async () => {
    await openAsGuest();
    expect(screen.getByText(FIRST)).toBeOnTheScreen();
    expect(screen.getByText("Start with one small thing.")).toBeOnTheScreen();
    expect(screen.queryByText(BACK)).toBeNull();
    expect(screen.queryByText("Continue where you left off.")).toBeNull();
  });

  test("once a task has been added, it says welcome back", async () => {
    await addTask("Prepare client report");
    await press("button", "Save");
    expect(await screen.findByText(BACK)).toBeOnTheScreen();
    expect(screen.getByText("Continue where you left off.")).toBeOnTheScreen();
  });

  test("a finished task still counts, so an empty Now says welcome back", async () => {
    const now = "2026-12-01T10:00:00.000Z";
    created.db
      .insert(supportPref)
      .values({ id: "s", ownerId: "me", createdAt: now, updatedAt: now })
      .run();
    created.db
      .insert(responsibility)
      .values({
        id: "r",
        ownerId: "me",
        createdAt: now,
        updatedAt: now,
        title: "Old task",
        status: "archived",
        archivedAt: now,
      })
      .run();
    await open();
    expect(
      await screen.findByText("What have you been putting off?"),
    ).toBeOnTheScreen();
    expect(screen.getByText(BACK)).toBeOnTheScreen();
  });
});

test("there's no way back to Welcome after starting", async () => {
  await openAsGuest();
  expect(testRouter.canGoBack()).toBe(false);
});

test("a returning user goes straight to Now", async () => {
  const now = "2026-12-01T10:00:00.000Z";
  created.db
    .insert(supportPref)
    .values({ id: "s", ownerId: "me", createdAt: now, updatedAt: now })
    .run();
  await open();
  expect(
    await screen.findByText("What have you been putting off?"),
  ).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: START })).toBeNull();
});

test("if starting fails, it says so and can be tried again", async () => {
  created.sqlite.exec(
    "CREATE TRIGGER refuse BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT, 'disk'); END",
  );
  await open();
  await press("button", START);
  expect(
    screen.getByText("That didn't save. Please try again."),
  ).toBeOnTheScreen();
  expect(screen.queryByText(/disk/)).toBeNull();
  // Spoken too, on both platforms.
  expect(announce).toHaveBeenCalledWith("That didn't save. Please try again.");

  created.sqlite.exec("DROP TRIGGER refuse");
  await press("button", START);
  expect(
    await screen.findByText("What have you been putting off?"),
  ).toBeOnTheScreen();
});

test("the three tabs work and say which one is open", async () => {
  await openAsGuest();
  for (const [name, path] of [
    ["Reflection", "/reflection"],
    ["Settings", "/settings"],
    ["Now", "/"],
  ]) {
    await press("button", name);
    expect(screen).toHavePathname(path);
    expect(tab(name)).toBeSelected();
  }
  expect(tab("Settings")).not.toBeSelected();
});

test("flow screens have no tabs, and Back returns to Now", async () => {
  await openAsGuest();
  await press("button", "Add a responsibility");
  expect(screen).toHavePathname("/responsibility");
  expect(screen.queryByRole("button", { name: "Settings" })).toBeNull();

  await press("button", "Back");
  expect(screen).toHavePathname("/");
  // Nothing piles up behind Now.
  expect(testRouter.canGoBack()).toBe(false);
});

test("opening a flow screen directly still has a way back", async () => {
  const now = "2026-12-01T10:00:00.000Z";
  created.db
    .insert(supportPref)
    .values({ id: "s", ownerId: "me", createdAt: now, updatedAt: now })
    .run();
  await open("/responsibility");
  await press("button", "Back");
  expect(screen).toHavePathname("/");
});

test("a broken link opens Now for a guest", async () => {
  const now = "2026-12-01T10:00:00.000Z";
  created.db
    .insert(supportPref)
    .values({ id: "s", ownerId: "me", createdAt: now, updatedAt: now })
    .run();
  await open("/no/such/screen");
  expect(screen).toHavePathname("/");
});

test("a broken link opens Welcome for a new user", async () => {
  await open("/no/such/screen");
  expect(screen).toHavePathname("/welcome");
});

async function addTask(title: string) {
  await openAsGuest();
  await press("button", "Add a responsibility");
  await fireEvent.changeText(screen.getByLabelText("Task title"), title);
}

test("saving a task shows it on Now, with its category kept", async () => {
  await addTask("Prepare client report");
  await press("button", "Category, Choose one");
  await fireEvent.press(screen.getByRole("radio", { name: "Work" }));
  await press("button", "Save");

  expect(screen).toHavePathname("/");
  expect(
    await screen.findByRole("header", { name: "Prepare client report" }),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Start now" })).toBeOnTheScreen();
  expect(created.db.select().from(responsibility).all()).toMatchObject([
    { title: "Prepare client report", category: "Work", status: "current" },
  ]);
});

test("at very large text the task's title gets the picture's space", async () => {
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 2 });
  await openAsGuest();
  expect(
    screen.queryByTestId("art-task", { includeHiddenElements: true }),
  ).toBeNull();
  jest.mocked(Dimensions.get).mockRestore();
});

test("a blank title is explained, stays on the screen and saves nothing", async () => {
  await addTask("   ");
  await press("button", "Save");
  expect(screen).toHavePathname("/responsibility");
  expect(screen.getByText("Type a title first.")).toBeOnTheScreen();
  expect(created.db.select().from(responsibility).all()).toEqual([]);
});

test("if saving a task fails, the words are kept and the reason isn't technical", async () => {
  await addTask("Report");
  created.sqlite.exec(
    "CREATE TRIGGER refuse BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT, 'disk'); END",
  );
  await press("button", "Save");
  expect(
    screen.getByText("That didn't save. Please try again."),
  ).toBeOnTheScreen();
  expect(screen.queryByText(/disk/)).toBeNull();
  expect(screen.getByLabelText("Task title")).toHaveDisplayValue("Report");
});

test("the title message goes away once you type", async () => {
  await addTask("  ");
  await press("button", "Save");
  expect(screen.getByText("Type a title first.")).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText("Task title"), "R");
  expect(screen.queryByText("Type a title first.")).toBeNull();
});

test("Cancel leaves without saving", async () => {
  await addTask("Report");
  await press("button", "Cancel");
  expect(screen).toHavePathname("/");
  expect(created.db.select().from(responsibility).all()).toEqual([]);
});

test("choosing the same category again clears it", async () => {
  await addTask("Report");
  await press("button", "Category, Choose one");
  await fireEvent.press(screen.getByRole("radio", { name: "Work" }));
  await press("button", "Category, Work");
  expect(screen.getByRole("radio", { name: "Work" })).toBeChecked();
  await fireEvent.press(screen.getByRole("radio", { name: "Work" }));
  expect(
    screen.getByRole("button", { name: "Category, Choose one" }),
  ).toBeOnTheScreen();
});

test("the theme switch starts on Light and changes", async () => {
  await openAsGuest();
  await press("button", "Settings");
  const radio = (name: string) => screen.getByRole("radio", { name });
  expect(radio("Light")).toBeChecked();
  await fireEvent.press(radio("Dark"));
  expect(radio("Dark")).toBeChecked();
  expect(radio("Light")).not.toBeChecked();
});

test("Reflection speaks real counts, not made-up ones", async () => {
  await openAsGuest();
  await press("button", "Reflection");
  for (const name of [
    "0 confirmed starts",
    "0 finished steps",
    "0 starts without a reminder",
  ]) {
    expect(screen.getByLabelText(name)).toBeOnTheScreen();
  }
  expect(screen.getByLabelText(/^Confirmed starts each day\./)).toBeOnTheScreen();
});

describe("drafts", () => {
  async function reopen() {
    // Like a force-quit: everything is rebuilt from the database.
    await renderRouter("./src/app", { initialUrl: "/responsibility" });
    await waitFor(() => expect(screen.queryByTestId("splash")).toBeNull());
  }

  test("half-typed text comes back after the app closes", async () => {
    await addTask("Prepare client");
    await press("button", "Category, Choose one");
    await fireEvent.press(screen.getByRole("radio", { name: "Work" }));
    await reopen();
    expect(screen.getByLabelText("Task title")).toHaveDisplayValue(
      "Prepare client",
    );
    expect(
      screen.getByRole("button", { name: "Category, Work" }),
    ).toBeOnTheScreen();
  });

  test("Back keeps the draft", async () => {
    await addTask("Prepare client");
    await press("button", "Back");
    await press("button", "Add a responsibility");
    expect(screen.getByLabelText("Task title")).toHaveDisplayValue(
      "Prepare client",
    );
  });

  test("Cancel throws the draft away", async () => {
    await addTask("Prepare client");
    await press("button", "Cancel");
    await press("button", "Add a responsibility");
    expect(screen.getByLabelText("Task title")).toHaveDisplayValue("");
  });

  test("saving clears the draft", async () => {
    await addTask("Report");
    await press("button", "Save");
    expect(created.db.select().from(draft).all()).toEqual([]);
  });
});

describe("Choose another", () => {
  async function withTask() {
    await addTask("Prepare client report");
    await press("button", "Save");
    await screen.findByRole("header", { name: "Prepare client report" });
    await press("button", "Choose another");
    expect(screen).toHavePathname("/responsibility");
    await fireEvent.changeText(screen.getByLabelText("Task title"), "Taxes");
  }

  test("asks first, and saves nothing until you agree", async () => {
    await withTask();
    await press("button", "Save");
    expect(
      screen.getByText(/This puts away .Prepare client report./),
    ).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Choose another task?" })).toBeOnTheScreen();
    expect(
      created.db.select().from(responsibility).all().map((d) => d.status),
    ).toEqual(["current"]);
  });

  test("the question is spoken, so screen reader users know it's there", async () => {
    await withTask();
    announce.mockClear();
    await press("button", "Save");
    expect(announce).toHaveBeenCalledWith(
      expect.stringContaining("Choose another task?"),
    );
  });

  test("Keep it changes nothing and keeps your words", async () => {
    await withTask();
    await press("button", "Save");
    await press("button", "Keep it");
    expect(screen.queryByText(/This puts away/)).toBeNull();
    expect(screen.getByLabelText("Task title")).toHaveDisplayValue("Taxes");
    expect(
      created.db.select().from(responsibility).all().map((d) => d.status),
    ).toEqual(["current"]);
  });

  test("agreeing puts the old task away and shows the new one", async () => {
    await withTask();
    await press("button", "Save");
    await press("button", "Put it away and save");
    expect(screen).toHavePathname("/");
    expect(
      await screen.findByRole("header", { name: "Taxes" }),
    ).toBeOnTheScreen();
    expect(
      created.db
        .select()
        .from(responsibility)
        .all()
        .map((d) => `${d.title}:${d.status}`),
    ).toEqual(["Prepare client report:archived", "Taxes:current"]);
  });

  test("a blank title is pointed out before anything is asked", async () => {
    await withTask();
    await fireEvent.changeText(screen.getByLabelText("Task title"), "  ");
    await press("button", "Save");
    expect(screen.getByText("Type a title first.")).toBeOnTheScreen();
    expect(screen.queryByText(/This puts away/)).toBeNull();
  });

  test("a new task when there's none needs no question", async () => {
    await addTask("Report");
    await press("button", "Save");
    expect(screen).toHavePathname("/");
    expect(screen.queryByText(/This puts away/)).toBeNull();
  });
});

describe("Barrier", () => {
  async function toBarrier() {
    await addTask("Prepare client report");
    await press("button", "Save");
    await screen.findByRole("header", { name: "Prepare client report" });
    await press("button", "Start now");
    expect(screen).toHavePathname("/barrier");
  }
  const tile = (name: string) => screen.getByRole("radio", { name });
  const episodes = () => created.db.select().from(rescueEpisode).all();
  const BARRIERS = [
    "Unclear",
    "Too big",
    "Unpleasant",
    "Fear",
    "Distracted",
    "Missing something",
    "Need rest",
    "Other",
  ];

  test("asks what is in the way, with the eight answers in order and Skip", async () => {
    await toBarrier();
    expect(
      screen.getByRole("header", { name: "What is in the way?" }),
    ).toBeOnTheScreen();
    expect(screen.getAllByRole("radio").map((r) => r.props.accessibilityLabel)).toEqual(
      BARRIERS,
    );
    expect(screen.getByRole("button", { name: "Skip" })).toBeOnTheScreen();
    for (const name of BARRIERS) expect(tile(name)).not.toBeChecked();
  });

  test("choosing one ticks it and saves it", async () => {
    await toBarrier();
    await fireEvent.press(tile("Unclear"));
    expect(screen).toHavePathname("/first-action");
    await press("button", "Back");
    expect(tile("Unclear")).toBeChecked();
    expect(episodes()).toMatchObject([
      { barrier: "unclear", suggestion: "visible_output", state: "DRAFT" },
    ]);
  });

  test("only one at a time, and changing it keeps one attempt", async () => {
    await toBarrier();
    await fireEvent.press(tile("Unclear"));
    await press("button", "Back");
    await fireEvent.press(tile("Fear"));
    await press("button", "Back");
    expect(tile("Fear")).toBeChecked();
    expect(tile("Unclear")).not.toBeChecked();
    expect(episodes()).toMatchObject([{ barrier: "fear" }]);
  });

  test("tapping the same one twice saves it once", async () => {
    await toBarrier();
    await fireEvent.press(tile("Unclear"));
    await press("button", "Back");
    await fireEvent.press(tile("Unclear"));
    expect(screen).toHavePathname("/first-action");
    expect(
      created.db.select().from(outbox).all().filter((r) => r.entity === "rescue_episode"),
    ).toHaveLength(1);
  });

  test("the chosen tile shows a tick, so colour isn't the only sign", async () => {
    await toBarrier();
    const ticks = () =>
      screen.queryAllByTestId("barrier-tick", { includeHiddenElements: true });
    expect(ticks()).toHaveLength(0);
    await fireEvent.press(tile("Fear"));
    await press("button", "Back");
    expect(ticks()).toHaveLength(1);
  });

  test("at very large text the tiles stack one per row", async () => {
    await toBarrier();
    expect(screen.getAllByTestId("barrier-row")).toHaveLength(4);
    jest
      .spyOn(Dimensions, "get")
      .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 2 });
    await press("button", "Back");
    await press("button", "Start now");
    expect(screen.getAllByTestId("barrier-row")).toHaveLength(8);
    jest.mocked(Dimensions.get).mockRestore();
  });

  test("if a choice doesn't save, it says so and nothing is ticked", async () => {
    await toBarrier();
    created.sqlite.exec(
      "CREATE TRIGGER refuse BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT, 'disk'); END",
    );
    announce.mockClear();
    await fireEvent.press(tile("Fear"));
    expect(screen.getByText("That didn't save. Please try again.")).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith("That didn't save. Please try again.");
    expect(tile("Fear")).not.toBeChecked();
    expect(screen.queryByText(/disk/)).toBeNull();
  });

  test("Missing something is always on two lines, chosen or not", async () => {
    await toBarrier();
    // Exact text: the usual matcher treats a line break as a space.
    const shown = () =>
      screen.getByText("Missing\nsomething", {
        includeHiddenElements: true,
        normalizer: (text) => text,
      });
    expect(shown()).toBeTruthy();
    await fireEvent.press(tile("Missing something"));
    expect(shown()).toBeTruthy();
  });

  test("Skip saves that nothing was chosen", async () => {
    await toBarrier();
    await press("button", "Skip");
    expect(screen).toHavePathname("/first-action");
    expect(episodes()).toMatchObject([{ barrier: null, suggestion: null }]);
  });

  test("the choice is still ticked when you come back", async () => {
    await toBarrier();
    await fireEvent.press(tile("Fear"));
    await press("button", "Back");
    await press("button", "Back");
    await press("button", "Start now");
    expect(tile("Fear")).toBeChecked();
  });

  test("Need rest moves on, and resting goes home with no way back", async () => {
    await toBarrier();
    await fireEvent.press(tile("Need rest"));
    expect(screen).toHavePathname("/rest");
    await press("button", "Rest for now");
    expect(screen).toHavePathname("/");
    expect(episodes()).toMatchObject([{ barrier: "need_rest", state: "CLOSED" }]);
    expect(created.db.select().from(outcome).all()).toMatchObject([
      { type: "rested", note: null },
    ]);
    // Back from Now must not reopen the closed attempt.
    expect(router.canGoBack()).toBe(false);
  });

  test("Missing something asks what is needed and saves it as blocked", async () => {
    await toBarrier();
    await fireEvent.press(tile("Missing something"));
    expect(screen).toHavePathname("/blocked");
    expect(
      screen.getByRole("header", { name: "What do you need before you can begin?" }),
    ).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("What you need"), "The login");
    await press("button", "Save as blocked");
    expect(screen).toHavePathname("/");
    expect(created.db.select().from(outcome).all()).toMatchObject([
      { type: "blocked", note: "The login" },
    ]);
  });

  test("Back from the rest path keeps the choice, so it can be changed", async () => {
    await toBarrier();
    await fireEvent.press(tile("Need rest"));
    await press("button", "Back");
    expect(screen).toHavePathname("/barrier");
    expect(tile("Need rest")).toBeChecked();
    await fireEvent.press(tile("Unclear"));
    expect(screen).toHavePathname("/first-action");
    expect(episodes()).toMatchObject([{ barrier: "unclear", state: "DRAFT" }]);
  });

  test("the new screens can't be reached before Welcome", async () => {
    await open("/rest");
    expect(screen).toHavePathname("/welcome");
  });

  test("with no task, it goes back to Now", async () => {
    await openAsGuest();
    await act(async () => router.push("/barrier"));
    expect(screen).toHavePathname("/");
  });
});
