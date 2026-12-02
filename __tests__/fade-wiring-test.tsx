import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { AccessibilityInfo } from "react-native";

import { openDb } from "../src/db/client";
import { supportPref } from "../src/db/schema";
import { createTestDb } from "../src/db/testing/test-db";
import { FADE_MS } from "../src/ui/motion";

jest.mock("../src/ui/splash-time", () => ({ SPLASH_MS: 0 }));
jest.mock("../src/global.css", () => ({}));
jest.mock("../src/db/client", () => ({ openDb: jest.fn() }));
jest.mock("expo-font", () => ({ useFonts: () => [true, null] }));
jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: jest.fn(),
  hide: jest.fn(),
}));

let created: Awaited<ReturnType<typeof createTestDb>>;
beforeEach(async () => {
  jest.useFakeTimers();
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  created = await createTestDb();
  const now = "2026-12-01T10:00:00.000Z";
  created.db
    .insert(supportPref)
    .values({ id: "s", ownerId: "me", createdAt: now, updatedAt: now })
    .run();
  jest.mocked(openDb).mockResolvedValue(created.db as never);
  await renderRouter("./src/app", { initialUrl: "/" });
  await wait(100);
});
afterEach(() => {
  created.sqlite.close();
  jest.useRealTimers();
});

const wait = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const veil = () =>
  screen.queryByTestId("transition-veil", { includeHiddenElements: true });

test("a tab changes behind the blur", async () => {
  await fireEvent.press(screen.getByRole("button", { name: "Settings" }));
  expect(veil()).not.toBeNull();
  expect(screen).toHavePathname("/");

  await wait(FADE_MS * 4);
  expect(screen).toHavePathname("/settings");
  expect(veil()).toBeNull();
});

test("the theme changes behind the blur", async () => {
  await fireEvent.press(screen.getByRole("button", { name: "Settings" }));
  await wait(FADE_MS * 4);
  await fireEvent.press(screen.getByRole("radio", { name: "Dark" }));
  expect(veil()).not.toBeNull();
  expect(screen.getByRole("radio", { name: "Dark" })).not.toBeChecked();

  await wait(FADE_MS * 4);
  expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
});
