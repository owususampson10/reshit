import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { AccessibilityInfo } from "react-native";

import { openDb } from "../src/db/client";
import { actionPlan, rescueEpisode } from "../src/db/schema";
import { createTestDb } from "../src/db/testing/test-db";
import { localDay, localTime } from "../src/domain/cue";
import { startAsGuest } from "../src/domain/guest";
import {
  captureDuty,
  chooseBarrier,
  chooseCue,
  confirmStart,
  keepReminder,
  recordOutcome,
  savePlan,
  startNow,
  type Ctx,
} from "../src/domain/usecases";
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
jest.mock("expo-crypto", () => {
  let n = 0;
  return { randomUUID: () => `uuid-${++n}` };
});

// The fake phone in __mocks__/expo-notifications.ts.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Notifications = require("expo-notifications");

const t = strings.resume;
const DAY = 24 * 60 * 60 * 1000;
const STEP = { action: "Open the report and write three headings.", startSignal: "It is open" };
const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");

let created: Awaited<ReturnType<typeof createTestDb>>;
let ctx: Ctx;
/** Seeds data as if saved this long ago. */
let ago = 0;
beforeEach(async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  created = await createTestDb();
  jest.mocked(openDb).mockResolvedValue(created.db as never);
  ago = 0;
  let n = 0;
  const base = { db: created.db, now: () => new Date(Date.now() - ago), newId: () => `seed-${++n}` };
  ctx = { ...base, ownerId: startAsGuest(base) };
});
afterEach(() => created.sqlite.close());

function must<T>(result: { ok: true; value: T } | { ok: false; error: string }) {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.value;
}
function attempt() {
  const duty = must(captureDuty(ctx, { title: "Prepare client report" }));
  const episode = must(chooseBarrier(ctx, { dutyId: duty.id, barrier: null }));
  return episode.id;
}
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const button = (name: string) => screen.queryByRole("button", { name });

async function open() {
  await renderRouter("./src/app", { initialUrl: "/" });
  await waitFor(() => expect(screen.queryByTestId("splash")).toBeNull());
}

test("an interrupted attempt opens on Resume, and Continue goes back to it", async () => {
  const id = attempt();
  must(savePlan(ctx, { episodeId: id, ...STEP }));
  must(startNow(ctx, { episodeId: id }));
  await open();

  expect(await screen.findByRole("header", { name: t.title })).toBeOnTheScreen();
  expect(screen.getByText(t.yourTask)).toBeOnTheScreen();
  expect(screen.getByText(t.nextAction)).toBeOnTheScreen();
  expect(screen.getByText(STEP.action)).toBeOnTheScreen();
  expect(screen.getByText(t.noBacklog)).toBeOnTheScreen();
  // Nothing to catch up on, no extra choices.
  expect(button(strings.now.chooseAnother)).toBeNull();
  expect(screen.queryByText(t.missedTitle)).toBeNull();

  await press(t.continue);
  expect(screen).toHavePathname("/action");
  expect(created.db.select().from(rescueEpisode).all()).toMatchObject([{ state: "ACTIVE" }]);
});

test("after a week away: one next action, and Continue picks it up", async () => {
  ago = 8 * DAY;
  const id = attempt();
  must(savePlan(ctx, { episodeId: id, ...STEP }));
  must(startNow(ctx, { episodeId: id }));
  must(confirmStart(ctx, { episodeId: id }));
  must(recordOutcome(ctx, { episodeId: id, type: "started_only", nextAction: "Write the summary" }));
  await open();

  expect(await screen.findByRole("header", { name: t.title })).toBeOnTheScreen();
  expect(screen.getByText("Write the summary")).toBeOnTheScreen();
  await press(t.continue);
  expect(screen).toHavePathname("/first-action");
});

test("a few days away is plain Now", async () => {
  ago = 3 * DAY;
  const id = attempt();
  must(savePlan(ctx, { episodeId: id, ...STEP }));
  must(startNow(ctx, { episodeId: id }));
  must(confirmStart(ctx, { episodeId: id }));
  must(recordOutcome(ctx, { episodeId: id, type: "started_only" }));
  await open();
  expect(await screen.findByRole("button", { name: strings.now.chooseAnother })).toBeOnTheScreen();
  expect(screen.queryByRole("header", { name: t.title })).toBeNull();
});

describe("a missed cue", () => {
  function missed() {
    ago = 3 * 60 * 60 * 1000;
    const id = attempt();
    const at = new Date(Date.now() - 2 * 60 * 60 * 1000);
    must(chooseCue(ctx, { episodeId: id, ...STEP, cueText: "After lunch", date: localDay(at), time: localTime(at) }));
    ago = 0;
    return id;
  }

  test("offers a new time or none; removing keeps the step and goes back to Now", async () => {
    missed();
    await open();
    expect(await screen.findByText(t.missedTitle)).toBeOnTheScreen();
    await press(t.removeTime);

    expect(await screen.findByRole("button", { name: strings.now.chooseAnother })).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith(t.removed);
    expect(created.db.select().from(actionPlan).all()).toMatchObject([
      { cueText: "After lunch", cueAt: null, actionText: STEP.action },
    ]);
  });

  test("a reminder tapped after its time opens plain Now, with no missed note", async () => {
    ago = 30 * 60 * 1000;
    const id = attempt();
    const at = new Date(Date.now() - 10 * 60 * 1000);
    must(chooseCue(ctx, { episodeId: id, ...STEP, cueText: "After lunch", date: localDay(at), time: localTime(at) }));
    must(keepReminder(ctx, { episodeId: id, notificationId: "n1", fireAt: at }));
    ago = 0;
    await open();
    Notifications.phone.tap(id);
    expect(await screen.findByRole("button", { name: strings.now.chooseAnother })).toBeOnTheScreen();
    expect(screen.queryByText(t.missedTitle)).toBeNull();
  });

  test("a new time opens the cue with the old time gone", async () => {
    missed();
    await open();
    await press(t.newTime);
    expect(screen).toHavePathname("/cue");
    expect(screen.getByText(strings.cue.noDate)).toBeOnTheScreen();
    expect(screen.getByText(strings.cue.noTime)).toBeOnTheScreen();
  });
});
