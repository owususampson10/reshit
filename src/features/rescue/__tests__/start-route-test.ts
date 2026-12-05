import { rescueEpisode } from "../../../db/schema";
import { createTestDb } from "../../../db/testing/test-db";
import { startAsGuest } from "../../../domain/guest";
import { setSupportLevel } from "../../../domain/support";
import { captureDuty, chooseBarrier, type Ctx } from "../../../domain/usecases";
import { startFromNow } from "../startRoute";

// Where Start now leads at each support level (RS11).

let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
let ctx: Ctx;
let duty: ReturnType<typeof makeDuty>;
beforeEach(async () => {
  const created = await createTestDb();
  sqlite = created.sqlite;
  let n = 0;
  const base = { db: created.db, now: () => new Date(2026, 11, 5, 9), newId: () => `id-${++n}` };
  ctx = { ...base, ownerId: startAsGuest(base) };
  duty = makeDuty();
});
afterEach(() => sqlite.close());

function makeDuty() {
  const made = captureDuty(ctx, { title: "Report" });
  if (!made.ok) throw new Error(made.error);
  return made.value;
}
const episodes = () => ctx.db.select().from(rescueEpisode).all();

test("Guided asks what's in the way first", () => {
  expect(startFromNow(ctx, duty)).toBe("/barrier");
  expect(episodes()).toEqual([]);
});

test.each(["light", "independent"] as const)(
  "%s skips the barrier questions and goes to the first action",
  (level) => {
    setSupportLevel(ctx, { level, origin: "user" });
    expect(startFromNow(ctx, duty)).toBe("/first-action");
    expect(episodes()).toMatchObject([{ state: "DRAFT", barrier: null }]);
  },
);

test("below Guided, an attempt already open goes to its first action, not the questions", () => {
  chooseBarrier(ctx, { dutyId: duty.id, barrier: "too_large" });
  setSupportLevel(ctx, { level: "light", origin: "user" });
  expect(startFromNow(ctx, duty)).toBe("/first-action");
  expect(episodes()).toHaveLength(1);
});
