import { createTestDb } from "../../../db/testing/test-db";
import { startAsGuest } from "../../../domain/guest";
import { setReturnMessage, type Ctx } from "../../../domain/usecases";
import { refreshReturnMessage, syncReminders } from "../reminders";

// The fake phone in __mocks__/expo-notifications.ts.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Notifications = require("expo-notifications");
const { phone } = Notifications;

let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
let ctx: Ctx;
const NOW = new Date(2026, 11, 5, 10, 0);

beforeEach(async () => {
  phone.reset();
  jest.clearAllMocks();
  const created = await createTestDb();
  sqlite = created.sqlite;
  let n = 0;
  const base = { db: created.db, now: () => NOW, newId: () => `id-${++n}` };
  ctx = { ...base, ownerId: startAsGuest(base) };
});
afterEach(() => sqlite.close());

const returnMessages = () =>
  phone.scheduled.filter((r: { content: { data: { kind?: string } } }) => r.content.data.kind === "return");

test("opted in and allowed: one plain message, a week ahead", async () => {
  phone.status = "granted";
  setReturnMessage(ctx, { on: true });
  await refreshReturnMessage(ctx);
  expect(returnMessages()).toEqual([
    expect.objectContaining({
      content: expect.objectContaining({ title: "Reshit", body: expect.not.stringContaining("Report") }),
      trigger: expect.objectContaining({ date: new Date(2026, 11, 12, 10, 0) }),
    }),
  ]);
});

test("opening the app again replaces it, never adds a second", async () => {
  phone.status = "granted";
  setReturnMessage(ctx, { on: true });
  await refreshReturnMessage(ctx);
  await refreshReturnMessage(ctx);
  expect(returnMessages()).toHaveLength(1);
});

test("not opted in: nothing, even with permission", async () => {
  phone.status = "granted";
  await refreshReturnMessage(ctx);
  expect(returnMessages()).toEqual([]);
});

test("opted in but not allowed: nothing, and the phone is never asked", async () => {
  setReturnMessage(ctx, { on: true });
  await refreshReturnMessage(ctx);
  expect(returnMessages()).toEqual([]);
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
});

test("opting out cancels the one already set", async () => {
  phone.status = "granted";
  setReturnMessage(ctx, { on: true });
  await refreshReturnMessage(ctx);
  setReturnMessage(ctx, { on: false });
  await refreshReturnMessage(ctx);
  expect(returnMessages()).toEqual([]);
});

test("the reminder clean-up leaves it alone", async () => {
  phone.status = "granted";
  setReturnMessage(ctx, { on: true });
  await refreshReturnMessage(ctx);
  await syncReminders(ctx);
  expect(returnMessages()).toHaveLength(1);
});
