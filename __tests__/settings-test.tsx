import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { StyleSheet } from "react-native";

import { openDb } from "../src/db/client";
import { supportPref } from "../src/db/schema";
import { createTestDb } from "../src/db/testing/test-db";
import { startAsGuest } from "../src/domain/guest";
import { setQuietHours } from "../src/domain/settings";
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

// The phone's own picker can't run in tests: this stand-in lets a test pick.
jest.mock("@expo/ui/community/datetime-picker", () => {
  const { View } = require("react-native");
  return { DateTimePicker: (props: object) => <View {...props} /> };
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

describe("Quiet hours", () => {
  const q = strings.quietHours;
  const stored = () => created.db.select().from(supportPref).get()!.quietHours;
  const at = (h: number, m = 0) => new Date(2026, 11, 5, h, m);
  const time = (h: number, m = 0) =>
    at(h, m).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const quietSwitch = () => screen.getByRole("switch", { name: q.toggle });
  const row = (label: string) => screen.getByRole("button", { name: new RegExp(`^${label}, `) });
  async function pick(label: string, testID: string, when: Date) {
    await fireEvent.press(row(label));
    await act(async () => screen.getByTestId(testID).props.onValueChange({}, when));
    await press(q.done);
  }

  test("Settings shows them off, and opens the page", async () => {
    await open("/settings");
    await press(`${t.quietHours}, ${t.off}`);
    expect(screen).toHavePathname("/quiet-hours");
    expect(quietSwitch()).not.toBeChecked();
    expect(screen.queryByRole("button", { name: new RegExp(`^${q.from}, `) })).toBeNull();
  });

  test("switching on keeps 22:00 to 07:00 straight away", async () => {
    await open("/quiet-hours");
    await act(async () => fireEvent(quietSwitch(), "valueChange", true));
    expect(stored()).toEqual({ start: "22:00", end: "07:00" });
    expect(row(q.from)).toHaveAccessibleName(`${q.from}, ${time(22)}`);
    expect(row(q.to)).toHaveAccessibleName(`${q.to}, ${time(7)}`);
  });

  test("a new time is kept, and Settings shows the range", async () => {
    setQuietHours(ctx, { start: "22:00", end: "07:00" });
    await open("/quiet-hours");
    await pick(q.from, "quiet-start-picker", at(21, 30));
    expect(stored()).toEqual({ start: "21:30", end: "07:00" });
    await press(strings.common.back);
    expect(
      screen.getByRole("button", { name: `${t.quietHours}, ${q.range(time(21, 30), time(7))}` }),
    ).toBeOnTheScreen();
  });

  test("the same start and end is refused, and says why", async () => {
    setQuietHours(ctx, { start: "22:00", end: "07:00" });
    await open("/quiet-hours");
    await pick(q.to, "quiet-end-picker", at(22));
    expect(screen.getByText(q.errors.same_times)).toBeOnTheScreen();
    expect(stored()).toEqual({ start: "22:00", end: "07:00" });
  });

  test("switching off clears them", async () => {
    setQuietHours(ctx, { start: "22:00", end: "07:00" });
    await open("/quiet-hours");
    await act(async () => fireEvent(quietSwitch(), "valueChange", false));
    expect(stored()).toBeNull();
  });

  test("a save that fails says so and shows what is really kept", async () => {
    await open("/quiet-hours");
    const settings = require("../src/domain/settings");
    const spy = jest.spyOn(settings, "setQuietHours").mockImplementation(() => {
      throw new Error("disk");
    });
    await act(async () => fireEvent(quietSwitch(), "valueChange", true));
    expect(screen.getByText(strings.common.notSaved)).toBeOnTheScreen();
    expect(quietSwitch()).not.toBeChecked();
    spy.mockRestore();
  });

  test("the return message is moved out of the new quiet hours straight away", async () => {
    const reminders = require("../src/features/cue/reminders");
    const spy = jest.spyOn(reminders, "refreshReturnMessage");
    await open("/quiet-hours");
    spy.mockClear();
    await act(async () => fireEvent(quietSwitch(), "valueChange", true));
    expect(spy).toHaveBeenCalled();
  });

  test("it says what happens to reminders already set", async () => {
    await open("/quiet-hours");
    expect(screen.getByText(q.kept)).toBeOnTheScreen();
  });
});
