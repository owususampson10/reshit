import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { StyleSheet } from "react-native";

import { openDb } from "../src/db/client";
import { createTestDb } from "../src/db/testing/test-db";
import { startAsGuest } from "../src/domain/guest";
import { type Ctx } from "../src/domain/usecases";
import { strings } from "../src/strings/en";
import { type } from "../src/ui/tokens";

// The whole app with the real router and a real database, as in support-test.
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

const t = strings.settings;

let created: Awaited<ReturnType<typeof createTestDb>>;
let ctx: Ctx;
beforeEach(async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  created = await createTestDb();
  jest.mocked(openDb).mockResolvedValue(created.db as never);
  let n = 0;
  const base = { db: created.db, now: () => new Date(), newId: () => `seed-${++n}` };
  ctx = { ...base, ownerId: startAsGuest(base) };
});
afterEach(() => created.sqlite.close());

async function open(url: string) {
  const app = await renderRouter("./src/app", { initialUrl: url });
  await waitFor(() => expect(screen.queryByTestId("splash")).toBeNull());
  return app;
}
const press = (name: string) =>
  act(async () => fireEvent.press(screen.getByRole("button", { name })));

describe("Text size", () => {
  // Jest's pretend phone has a text scale of 2: the top stop.
  const slider = () => screen.getByTestId("text-size");
  const slide = (position: number) =>
    act(async () =>
      fireEvent(slider(), "valueChanged", { nativeEvent: { value: position, eventCount: 1 } }),
    );
  const titleSize = () =>
    StyleSheet.flatten(screen.getByRole("header", { name: strings.tabs.settings }).props.style)
      ?.fontSize;
  const NORMAL = 2; // the stop at 100%

  test("follows the phone until moved", async () => {
    await open("/settings");
    expect(slider().props.value).toBe(7);
    expect(screen.queryByRole("button", { name: t.usePhoneSize })).toBeNull();
    expect(titleSize()).toBeUndefined();
  });

  test("moving it sets the size of every text at once", async () => {
    await open("/settings");
    await slide(NORMAL);
    expect(titleSize()).toBe(type["display-title"].fontSize);
    expect(slider().props.value).toBe(NORMAL);
    expect(screen.getByRole("button", { name: t.usePhoneSize })).toBeOnTheScreen();
  });

  test("the size is kept after a restart", async () => {
    const first = await open("/settings");
    await slide(NORMAL);
    await first.unmount();
    await open("/settings");
    expect(titleSize()).toBe(type["display-title"].fontSize);
  });

  test("Use my phone's text size goes back to following it", async () => {
    await open("/settings");
    await slide(0);
    await press(t.usePhoneSize);
    expect(titleSize()).toBeUndefined();
    expect(slider().props.value).toBe(7);
    expect(screen.queryByRole("button", { name: t.usePhoneSize })).toBeNull();
  });

  test("its label and what it is set to are spoken", async () => {
    await open("/settings");
    await slide(NORMAL);
    const said = JSON.stringify(slider().props.modifiers);
    expect(said).toContain(t.textSize);
    expect(said).toContain(t.textSizeNow(100, false));
  });
});
