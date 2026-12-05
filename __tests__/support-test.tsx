import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { AccessibilityInfo } from "react-native";

import { openDb } from "../src/db/client";
import { supportPref } from "../src/db/schema";
import { createTestDb } from "../src/db/testing/test-db";
import { startAsGuest } from "../src/domain/guest";
import { scheduleReminder } from "../src/device/notifications";
import { setSupportLevel } from "../src/domain/support";
import {
  captureDuty,
  chooseBarrier,
  chooseCue,
  confirmStart,
  keepReminder,
  recordOutcome,
  savePlan,
  setReturnMessage,
  startNow,
  type Ctx,
} from "../src/domain/usecases";
import { strings } from "../src/strings/en";

// The whole app with the real router and a real database, as in reflection-test.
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

const t = strings.support;
const STEP = { action: "Open the report", startSignal: "It is open" };
const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
// The fake phone in __mocks__/expo-notifications.ts.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { phone } = require("expo-notifications");
const returnMessages = () =>
  phone.scheduled.filter((r: { content: { data: { kind?: string } } }) => r.content.data.kind === "return");

let created: Awaited<ReturnType<typeof createTestDb>>;
let ctx: Ctx;
let dutyId: string;
let clock = Date.now() - 10 * 60 * 60 * 1000;
beforeEach(async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  created = await createTestDb();
  jest.mocked(openDb).mockResolvedValue(created.db as never);
  clock = Date.now() - 10 * 60 * 60 * 1000;
  let n = 0;
  const base = { db: created.db, now: () => new Date(clock), newId: () => `seed-${++n}` };
  ctx = { ...base, ownerId: startAsGuest(base) };
  dutyId = must(captureDuty(ctx, { title: "Report" })).id;
});
afterEach(() => created.sqlite.close());

function must<T>(result: { ok: true; value: T } | { ok: false; error: string }) {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.value;
}
function confirmedStarts(n: number) {
  for (let i = 0; i < n; i++) {
    clock += 60 * 1000;
    const e = must(chooseBarrier(ctx, { dutyId, barrier: null }));
    must(savePlan(ctx, { episodeId: e.id, ...STEP }));
    must(startNow(ctx, { episodeId: e.id }));
    must(confirmStart(ctx, { episodeId: e.id }));
    must(recordOutcome(ctx, { episodeId: e.id, type: "started_only" }));
  }
}
async function open(url: string) {
  await renderRouter("./src/app", { initialUrl: url });
  await waitFor(() => expect(screen.queryByTestId("splash")).toBeNull());
}
const profile = () => created.db.select().from(supportPref).get()!;
const radio = (name: string) => screen.getByRole("radio", { name: new RegExp(`^${name}`) });
const press = (name: string) =>
  act(async () => fireEvent.press(screen.getByRole("button", { name })));

describe("Support level", () => {
  test("shows the three levels with the current one chosen", async () => {
    await open("/support");
    expect(screen.getByRole("header", { name: t.title })).toBeOnTheScreen();
    expect(radio(t.levels.guided.name)).toBeChecked();
    expect(radio(t.levels.light.name)).not.toBeChecked();
    expect(radio(t.levels.independent.name)).not.toBeChecked();
    expect(screen.getByText(t.anyTime)).toBeOnTheScreen();
  });

  test("saving a new level keeps it, says so, and records that the user chose it", async () => {
    await open("/support");
    await fireEvent.press(radio(t.levels.light.name));
    expect(radio(t.levels.light.name)).toBeChecked();
    await press(t.save);
    expect(profile()).toMatchObject({ level: "light", supportOrigin: "user" });
    expect(announce).toHaveBeenCalledWith(t.saved);
  });

  test("leaving Guided cancels the return message straight away", async () => {
    phone.reset();
    phone.status = "granted";
    must(setReturnMessage(ctx, { on: true }));
    await open("/support");
    await waitFor(() => expect(returnMessages()).toHaveLength(1));
    await fireEvent.press(radio(t.levels.light.name));
    await press(t.save);
    await waitFor(() => expect(returnMessages()).toEqual([]));
  });

  test("leaving Guided takes a waiting cue's reminder off the phone", async () => {
    phone.reset();
    phone.status = "granted";
    const e = must(chooseBarrier(ctx, { dutyId, barrier: null }));
    must(chooseCue(ctx, { episodeId: e.id, ...STEP, cueText: "After lunch", date: null, time: null }));
    const fireAt = new Date(Date.now() + 60 * 60 * 1000);
    const notificationId = await scheduleReminder(e.id, fireAt);
    must(keepReminder(ctx, { episodeId: e.id, notificationId, fireAt }));
    await open("/support");
    expect(phone.scheduled).toHaveLength(1);
    await fireEvent.press(radio(t.levels.light.name));
    await press(t.save);
    await waitFor(() => expect(phone.scheduled).toEqual([]));
  });

  test("Back without saving keeps the old level", async () => {
    await open("/support");
    await fireEvent.press(radio(t.levels.independent.name));
    await press(strings.common.back);
    expect(profile().level).toBe("guided");
  });

  test("a save that fails says so and stays", async () => {
    await open("/support");
    await fireEvent.press(radio(t.levels.light.name));
    const support = require("../src/domain/support");
    const spy = jest.spyOn(support, "setSupportLevel").mockImplementation(() => {
      throw new Error("disk");
    });
    await press(t.save);
    expect(screen.getByText(strings.common.notSaved)).toBeOnTheScreen();
    expect(radio(t.levels.light.name)).toBeChecked();
    spy.mockRestore();
    await press(t.save);
    expect(profile().level).toBe("light");
  });

  test("Settings shows the level and opens Support level", async () => {
    must(setSupportLevel(ctx, { level: "light", origin: "user" }));
    await open("/settings");
    await press(`${strings.settings.supportLevel}, ${t.levels.light.name}`);
    expect(screen).toHavePathname("/support");
  });
});

describe("the offer on Reflection", () => {
  test("isn't there before 3 confirmed starts", async () => {
    confirmedStarts(2);
    await open("/reflection");
    expect(screen.queryByText(strings.reflection.support)).toBeNull();
  });

  test("after 3, it opens Support level with the current level still chosen", async () => {
    confirmedStarts(3);
    await open("/reflection");
    await press(strings.reflection.review);
    expect(screen).toHavePathname("/support");
    expect(radio(t.levels.guided.name)).toBeChecked();
    expect(profile().level).toBe("guided");
  });

  test("at Light it offers fewer prompts, not fewer reminders", async () => {
    must(setSupportLevel(ctx, { level: "light", origin: "user" }));
    confirmedStarts(3);
    await open("/reflection");
    expect(screen.getByText(strings.reflection.supportPrompts)).toBeOnTheScreen();
    expect(screen.queryByText(strings.reflection.support)).toBeNull();
  });

  test("accepting records that the level came from the offer, and the offer goes", async () => {
    confirmedStarts(3);
    await open("/reflection");
    await press(strings.reflection.review);
    await fireEvent.press(radio(t.levels.light.name));
    await press(t.save);
    expect(profile()).toMatchObject({ level: "light", supportOrigin: "offer" });
    await act(async () => router.navigate("/reflection"));
    expect(screen.queryByText(strings.reflection.support)).toBeNull();
  });

  test("saving the same level is a no thanks: the level stays and the offer goes", async () => {
    confirmedStarts(3);
    await open("/reflection");
    await press(strings.reflection.review);
    await press(t.save);
    expect(profile()).toMatchObject({ level: "guided", supportOrigin: "default" });
    expect(profile().offerDeclinedAt).not.toBeNull();
    await act(async () => router.navigate("/reflection"));
    expect(screen.queryByText(strings.reflection.support)).toBeNull();
  });

  test("Back is no answer: the offer stays", async () => {
    confirmedStarts(3);
    await open("/reflection");
    await press(strings.reflection.review);
    await press(strings.common.back);
    expect(profile().offerDeclinedAt).toBeNull();
    expect(await screen.findByText(strings.reflection.support)).toBeOnTheScreen();
  });
});

describe("what each level shows", () => {
  async function toFirstAction() {
    await open("/");
    await press(strings.now.start);
  }

  test("Light skips the barrier questions, and the cue has no reminder", async () => {
    must(setSupportLevel(ctx, { level: "light", origin: "user" }));
    await toFirstAction();
    expect(screen).toHavePathname("/first-action");
    expect(screen.getByRole("button", { name: strings.firstAction.cue })).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText(strings.firstAction.action), STEP.action);
    await fireEvent.changeText(screen.getByLabelText(strings.firstAction.startSignal), STEP.startSignal);
    await press(strings.firstAction.cue);
    expect(screen).toHavePathname("/cue");
    expect(screen.queryByRole("switch", { name: strings.cue.reminder })).toBeNull();
  });

  test("Independent skips the questions and the cue step too", async () => {
    must(setSupportLevel(ctx, { level: "independent", origin: "user" }));
    await toFirstAction();
    expect(screen).toHavePathname("/first-action");
    expect(screen.queryByRole("button", { name: strings.firstAction.cue })).toBeNull();
  });

  test("Guided still asks what's in the way first", async () => {
    await toFirstAction();
    expect(screen).toHavePathname("/barrier");
  });
});
