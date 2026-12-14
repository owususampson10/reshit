import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter, testRouter } from "expo-router/testing-library";
import { Appearance, StyleSheet } from "react-native";

import { openDb } from "../src/db/client";
import { createTestDb } from "../src/db/testing/test-db";
import { startAsGuest } from "../src/domain/guest";
import {
  captureDuty,
  chooseBarrier,
  chooseCue,
  keepReminder,
  type Ctx,
} from "../src/domain/usecases";
import { keepTimer, keptEndsAt } from "../src/features/rescue/timerMemory";
import { strings } from "../src/strings/en";

// The whole app with the real router and a real database, as in settings-test.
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

/* eslint-disable @typescript-eslint/no-require-imports */
// The fakes in __mocks__: a phone's notifications, files and share sheet.
const { phone } = require("expo-notifications");
const { disk } = require("expo-file-system");
const { sheet } = require("expo-sharing");
const { store } = require("expo-sqlite/kv-store");
/* eslint-enable @typescript-eslint/no-require-imports */

let created: Awaited<ReturnType<typeof createTestDb>>;
let ctx: Ctx;
let errors: jest.SpyInstance;
beforeEach(async () => {
  errors = jest.spyOn(console, "error").mockImplementation(() => {});
  errors.mockClear();
  created = await createTestDb();
  jest.mocked(openDb).mockResolvedValue(created.db as never);
  let n = 0;
  const base = { db: created.db, now: () => new Date(), newId: () => `seed-${++n}` };
  ctx = { ...base, ownerId: startAsGuest(base) };
  phone.reset();
  disk.reset();
  sheet.reset();
});
afterEach(() => created.sqlite.close());

function must<T>(result: { ok: true; value: T } | { ok: false; error: string }) {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.value;
}

/** A task with a cue and a reminder set, waiting. */
function fill() {
  const duty = must(captureDuty(ctx, { title: "Tax, \"the big one\"" }));
  const episode = must(chooseBarrier(ctx, { dutyId: duty.id, barrier: "fear" }));
  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
  const pad = (x: number) => String(x).padStart(2, "0");
  must(
    chooseCue(ctx, {
      episodeId: episode.id,
      action: "Open the form",
      startSignal: "It is open",
      cueText: "After lunch",
      date: `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`,
      time: "13:00",
    }),
  );
  must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: tomorrow }));
  return { duty, episode };
}

async function open(url: string) {
  const app = await renderRouter("./src/app", { initialUrl: url });
  await waitFor(() => expect(screen.queryByTestId("splash")).toBeNull());
  return app;
}
const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => act(async () => fireEvent.press(button(name)));
const count = (table: string) =>
  (created.sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

describe("Settings", () => {
  test.each([
    [strings.settings.privacy, "/privacy"],
    [strings.settings.export, "/export"],
    [strings.settings.delete, "/delete"],
  ])("%s opens its page, and Back returns", async (row, path) => {
    await open("/settings");
    await press(row);
    expect(screen).toHavePathname(path);
    await press("Back");
    expect(screen).toHavePathname("/settings");
  });

  test.each(["/privacy", "/export", "/delete"])(
    "%s can't be reached before Welcome",
    async (path) => {
      created.sqlite.exec("DELETE FROM outbox; DELETE FROM support_pref");
      await open(path);
      expect(screen).toHavePathname("/welcome");
    },
  );
});

describe("Privacy", () => {
  const t = strings.privacy;

  test("says what is kept and where, and that analytics and sync are off", async () => {
    await open("/privacy");
    expect(screen.getByText(t.sections[0].a)).toBeOnTheScreen();
    expect(screen.getByText(t.sections[1].a)).toBeOnTheScreen();
    expect(screen.getByLabelText(`${t.analytics}, ${t.off}`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`${t.sync}, ${t.off}`)).toBeOnTheScreen();
    expect(count("consent")).toBe(0);
  });

  test("leads to Export and Delete", async () => {
    await open("/privacy");
    await press(strings.settings.export);
    expect(screen).toHavePathname("/export");
  });
});

describe("Export", () => {
  const t = strings.exportData;

  test("JSON: the share sheet gets a readable copy, and the file is removed after", async () => {
    fill();
    await open("/export");
    await press(t.shareJson);
    expect(sheet.shared).toHaveLength(1);
    const [{ url, contents, options }] = sheet.shared;
    expect(url).toMatch(/^file:\/\/\/cache\/export\/reshit-\d{4}-\d\d-\d\d\.json$/);
    expect(options).toMatchObject({ mimeType: "application/json", UTI: "public.json" });
    const data = JSON.parse(contents);
    expect(data.tasks).toMatchObject([{ title: 'Tax, "the big one"' }]);
    expect(data.attempts).toMatchObject([{ barrier: "fear", step: { cue: "After lunch" } }]);
    expect(contents).toContain('\n  "tasks"');
    expect(disk.files.size).toBe(0);
    expect(screen.queryByText(t.failed)).toBeNull();
  });

  test("CSV: one row per attempt, opened by a spreadsheet", async () => {
    fill();
    await open("/export");
    await press(t.shareCsv);
    const [{ url, contents, options }] = sheet.shared;
    expect(url).toMatch(/\.csv$/);
    expect(options).toMatchObject({ mimeType: "text/csv" });
    const lines = contents.replace(/^﻿/, "").split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"Tax, ""the big one"""');
    expect(disk.files.size).toBe(0);
  });

  test("nothing in the data changes", async () => {
    fill();
    const before = created.sqlite.prepare("SELECT * FROM outbox").all();
    await open("/export");
    await press(t.shareJson);
    expect(created.sqlite.prepare("SELECT * FROM outbox").all()).toEqual(before);
  });

  test("a phone that can't share says so", async () => {
    sheet.available = false;
    await open("/export");
    await press(t.shareJson);
    expect(screen.getByText(t.unavailable)).toBeOnTheScreen();
    expect(sheet.shared).toEqual([]);
  });

  test("a file that can't be written says so, and leaves nothing behind", async () => {
    disk.failNextWrite = true;
    await open("/export");
    await press(t.shareCsv);
    expect(screen.getByText(t.failed)).toBeOnTheScreen();
    expect(sheet.shared).toEqual([]);
    expect(disk.files.size).toBe(0);
    await press(t.shareCsv);
    expect(sheet.shared).toHaveLength(1);
    expect(screen.queryByText(t.failed)).toBeNull();
  });

  test("a second tap while the sheet is open shares once", async () => {
    await open("/export");
    await act(async () => {
      fireEvent.press(button(t.shareJson));
      fireEvent.press(button(t.shareJson));
    });
    expect(sheet.shared).toHaveLength(1);
  });
});

describe("Delete all data", () => {
  const t = strings.deleteData;

  test("asks first; Keep my data changes nothing", async () => {
    fill();
    await open("/delete");
    await press(t.delete);
    expect(screen.getByText(t.confirmTitle)).toBeOnTheScreen();
    // The one button that destroys data doesn't wear the encouraging green.
    expect(screen.getByRole("button", { name: t.confirm }).props.className).toContain("bg-danger");
    expect(screen.getByRole("button", { name: t.confirm }).props.className).not.toContain("bg-primary");
    await press(t.keep);
    expect(screen.queryByText(t.confirmTitle)).toBeNull();
    expect(count("responsibility")).toBe(1);
  });

  test("wipes everything, cancels every reminder, and returns to Welcome in Light", async () => {
    fill();
    phone.scheduled.push(
      { identifier: "n1", content: { title: "", body: "", data: { episodeId: "x" } }, trigger: null },
      { identifier: "return-message", content: { title: "", body: "", data: { kind: "return" } }, trigger: null },
      { identifier: "test-reminder", content: { title: "", body: "", data: { kind: "test" } }, trigger: null },
    );
    store.values.set("theme", "dark");
    store.values.set("textScale", "1.5");
    keepTimer("x", Date.now() + 60_000);
    disk.dirs.add("file:///cache/export");
    disk.files.set("file:///cache/export/old.csv", "left over");

    const scheme = jest.spyOn(Appearance, "setColorScheme");
    const app = await open("/settings");
    expect(scheme).toHaveBeenLastCalledWith("dark");
    await press(strings.settings.delete);
    await press(t.delete);
    await press(t.confirm);

    expect(screen).toHavePathname("/welcome");
    // Light again, and text the size it is on a first start.
    expect(scheme).toHaveBeenLastCalledWith("light");
    const sizes = () =>
      screen
        .getAllByText(strings.welcome.title)
        .map((text) => StyleSheet.flatten(text.props.style)?.fontSize);
    const afterDelete = sizes();
    for (const table of [
      "responsibility", "rescue_episode", "action_plan", "outcome",
      "support_pref", "consent", "outbox", "draft", "reminder",
    ])
      expect([table, count(table)]).toEqual([table, 0]);
    expect(phone.scheduled).toEqual([]);
    expect(store.values.size).toBe(0);
    expect(keptEndsAt("x")).toBeNull();
    expect(disk.files.size).toBe(0);
    expect(testRouter.canGoBack()).toBe(false);
    // Nothing crashed while the old screens still held the deleted data.
    expect(errors).not.toHaveBeenCalled();

    await app.unmount();
    await open("/welcome");
    expect(sizes()).toEqual(afterDelete);
  });

  test("a fresh start works afterwards", async () => {
    fill();
    await open("/delete");
    await press(t.delete);
    await press(t.confirm);
    await press(strings.welcome.start);
    expect(screen).toHavePathname("/");
    expect(await screen.findByText("What have you been putting off?")).toBeOnTheScreen();
    expect(count("support_pref")).toBe(1);
    expect(count("responsibility")).toBe(0);
  });

  test("if the database can't be emptied, nothing is deleted and it says so", async () => {
    const { episode } = fill();
    created.sqlite.exec(
      "CREATE TRIGGER refuse BEFORE DELETE ON support_pref BEGIN SELECT RAISE(ABORT, 'locked'); END",
    );
    // The waiting attempt's reminder: kept, because nothing was deleted.
    phone.scheduled.push({ identifier: "n1", content: { title: "", body: "", data: { episodeId: episode.id } }, trigger: null });
    await open("/delete");
    await press(t.delete);
    await press(t.confirm);
    expect(screen.getByText(t.failed)).toBeOnTheScreen();
    expect(screen).toHavePathname("/delete");
    expect(count("responsibility")).toBe(1);
    expect(phone.scheduled).toHaveLength(1);

    created.sqlite.exec("DROP TRIGGER refuse");
    await press(t.confirm);
    expect(screen).toHavePathname("/welcome");
  });
});

describe("screen readers", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { AccessibilityInfo } = require("react-native");

  test("hear what went wrong on Export", async () => {
    const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    sheet.available = false;
    await open("/export");
    await press(strings.exportData.shareJson);
    expect(said).toHaveBeenLastCalledWith(strings.exportData.unavailable);
  });

  test("hear the Delete question when it appears", async () => {
    const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await open("/delete");
    await press(strings.deleteData.delete);
    expect(said).toHaveBeenLastCalledWith(strings.deleteData.confirmTitle);
  });
});
