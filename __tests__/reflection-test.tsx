import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { Dimensions, StyleSheet } from "react-native";

import { openDb } from "../src/db/client";
import { createTestDb } from "../src/db/testing/test-db";
import { startAsGuest } from "../src/domain/guest";
import {
  captureDuty,
  chooseBarrier,
  confirmStart,
  recordOutcome,
  savePlan,
  startNow,
  type Ctx,
} from "../src/domain/usecases";
import { dayName } from "../src/features/reflection/week";
import { strings } from "../src/strings/en";
import { type } from "../src/ui/tokens";

// The whole app with the real router and a real database, as in resume-test.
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

const t = strings.reflection;
const STEP = { action: "Open the report", startSignal: "It is open" };

let created: Awaited<ReturnType<typeof createTestDb>>;
let ctx: Ctx;
let dutyId: string;
beforeEach(async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  created = await createTestDb();
  jest.mocked(openDb).mockResolvedValue(created.db as never);
  let n = 0;
  const base = { db: created.db, now: () => new Date(), newId: () => `seed-${++n}` };
  ctx = { ...base, ownerId: startAsGuest(base) };
  dutyId = must(captureDuty(ctx, { title: "Report" })).id;
});
afterEach(() => created.sqlite.close());

function must<T>(result: { ok: true; value: T } | { ok: false; error: string }) {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.value;
}
function start() {
  const e = must(chooseBarrier(ctx, { dutyId, barrier: null }));
  must(savePlan(ctx, { episodeId: e.id, ...STEP }));
  must(startNow(ctx, { episodeId: e.id }));
  must(confirmStart(ctx, { episodeId: e.id }));
  return e.id;
}
async function openReflection() {
  await renderRouter("./src/app", { initialUrl: "/reflection" });
  await waitFor(() => expect(screen.queryByTestId("splash")).toBeNull());
}

test("an empty week says so kindly, with no extra row", async () => {
  await openReflection();
  expect(screen.getByText(t.empty)).toBeOnTheScreen();
  expect(screen.getByLabelText("0 confirmed starts")).toBeOnTheScreen();
  expect(screen.queryByLabelText(/no outcome yet/)).toBeNull();
});

test("shows the real counts, and today's starts in the chart's words", async () => {
  must(recordOutcome(ctx, { episodeId: start(), type: "finished" }));
  must(recordOutcome(ctx, { episodeId: start(), type: "started_only" }));
  await openReflection();

  expect(screen.getByLabelText("2 confirmed starts")).toBeOnTheScreen();
  expect(screen.getByLabelText("1 finished step")).toBeOnTheScreen();
  expect(screen.getByLabelText("2 starts without a reminder")).toBeOnTheScreen();
  const today = dayName(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}`,
  );
  expect(screen.getByLabelText(new RegExp(`${today} 2$`))).toBeOnTheScreen();
  expect(screen.queryByText(t.empty)).toBeNull();
  // Counts only: no scores or praise.
  expect(screen.queryByText(/great|well done|score|streak|%/i)).toBeNull();
});

test("a start with no outcome yet gets its own row", async () => {
  start();
  await openReflection();
  expect(screen.getByLabelText("1 start with no outcome yet")).toBeOnTheScreen();
});

test("counts are read again when Reflection is shown again", async () => {
  await openReflection();
  expect(screen.getByLabelText("0 confirmed starts")).toBeOnTheScreen();
  await act(async () => router.navigate("/"));
  must(recordOutcome(ctx, { episodeId: start(), type: "finished" }));
  await act(async () => router.navigate("/reflection"));
  expect(await screen.findByLabelText("1 confirmed start")).toBeOnTheScreen();
});

test("a failed read says so and offers to try again, never false zeros", async () => {
  const reflection = require("../src/domain/reflection");
  const spy = jest.spyOn(reflection, "weekSummary").mockImplementation(() => {
    throw new Error("disk");
  });
  await openReflection();
  expect(screen.getByText(t.notLoaded)).toBeOnTheScreen();
  expect(screen.queryByLabelText(/confirmed start/)).toBeNull();
  spy.mockRestore();
  await act(async () => fireEvent.press(screen.getByRole("button", { name: strings.common.tryAgain })));
  expect(screen.getByLabelText("0 confirmed starts")).toBeOnTheScreen();
});

test("a finish this week from an older start isn't called an empty week", async () => {
  let at = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
  ctx = { ...ctx, now: () => at };
  const id = start();
  at = new Date();
  must(recordOutcome(ctx, { episodeId: id, type: "finished" }));
  await openReflection();
  expect(screen.getByLabelText("1 finished step")).toBeOnTheScreen();
  expect(screen.queryByText(t.empty)).toBeNull();
});

// The violet card and the picture beside it scale with the screen width; the
// words in it must too, or on a narrower phone they spill past the card's
// curved edge and push its bottom below the picture's (10_Reflection.png).
describe("the violet card", () => {
  const phone = (width: number, fontScale = 1) =>
    jest.spyOn(Dimensions, "get").mockReturnValue({ width, height: 844, scale: 3, fontScale });
  const size = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style)?.fontSize;
  afterEach(() => jest.mocked(Dimensions.get).mockRestore());

  test("at the picture's width, the words are the picture's size", async () => {
    phone(404);
    await openReflection();
    expect(size(t.title)).toBe(type["display-title"].fontSize);
    expect(size(t.body)).toBe(type.body.fontSize);
  });

  test("on a narrower phone, the words shrink with the card and the picture", async () => {
    phone(360);
    await openReflection();
    expect(size(t.title)).toBeCloseTo((type["display-title"].fontSize * 360) / 404);
    expect(size(t.body)).toBeCloseTo((type.body.fontSize * 360) / 404);
  });

  test("the card is as tall as the picture, so their bottoms line up", async () => {
    phone(360);
    await openReflection();
    const card = StyleSheet.flatten(screen.getByTestId("reflection-card").props.style);
    expect(card.minHeight).toBeCloseTo((166 * 360) / 404);
  });

  // The shape dips in to 75% of its width beside the title. Bigger text makes
  // the card taller and the words longer, so they wrap before that dip.
  const card = () => StyleSheet.flatten(screen.getByTestId("reflection-card").props.style);

  test("with bigger text, the words wrap before the curve", async () => {
    phone(393, 1.25);
    await openReflection();
    expect(card().paddingRight).toBe("17%");
  });

  test("at normal size the card keeps its own right padding", async () => {
    phone(393, 1);
    await openReflection();
    // No key at all: on iPhone an undefined paddingRight wiped out pr-3.
    expect(Object.keys(card())).not.toContain("paddingRight");
  });

  // On the iPhone, its narrower drawing of Nunito fitted "and" on the first
  // line, right up to the curve. The picture wraps before "and"; a fixed
  // width keeps that on any phone's font metrics.
  test("the line under the title wraps as in the picture, before 'and'", async () => {
    phone(393);
    await openReflection();
    const body = StyleSheet.flatten((await screen.findByText(t.body)).props.style);
    expect(body.maxWidth).toBeCloseTo((232 * 393) / 404);
  });
});
