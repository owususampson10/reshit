import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { AccessibilityInfo, Dimensions } from "react-native";
import { renderRouter, testRouter } from "expo-router/testing-library";

import { openDb } from "../src/db/client";
import { responsibility, supportPref } from "../src/db/schema";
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
