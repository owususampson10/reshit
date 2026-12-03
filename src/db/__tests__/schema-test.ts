import { eq } from "drizzle-orm";

import {
  actionPlan,
  outcome,
  rescueEpisode,
  responsibility,
  supportPref,
} from "../schema";
import { createTestDb } from "../testing/test-db";

const NOW = "2026-12-01T10:00:00.000Z";
const base = (id: string) => ({
  id,
  ownerId: "guest",
  createdAt: NOW,
  updatedAt: NOW,
});
const duty = (id: string, status: "current" | "archived" = "current") => ({
  ...base(id),
  title: "Report",
  status,
});
const episode = (
  id: string,
  state: "DRAFT" | "CLOSED" = "DRAFT",
  responsibilityId = "d1",
) => ({ ...base(id), responsibilityId, state, openedAt: NOW, ruleVersion: 1 });
const result = (id: string, episodeId = "e1") => ({
  ...base(id),
  episodeId,
  type: "deferred" as const,
  promptSource: "none" as const,
  recordedAt: NOW,
});

let db: Awaited<ReturnType<typeof createTestDb>>["db"];
let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
beforeEach(async () => {
  ({ db, sqlite } = await createTestDb());
});
afterEach(() => sqlite.close());

test("the migration creates exactly these tables", () => {
  const rows = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%'",
    )
    .all();
  expect(rows.map((r) => r.name).sort()).toEqual([
    "action_plan",
    "consent",
    "draft",
    "outbox",
    "outcome",
    "reminder",
    "rescue_episode",
    "responsibility",
    "support_pref",
  ]);
});

describe("one current duty", () => {
  test("a second one is refused", () => {
    db.insert(responsibility).values(duty("d1")).run();
    expect(() => db.insert(responsibility).values(duty("d2")).run()).toThrow(
      /UNIQUE/,
    );
  });

  test("archived, deleted and other owners' duties don't count", () => {
    db.insert(responsibility)
      .values([
        duty("a", "archived"),
        { ...duty("b"), deletedAt: NOW },
        { ...duty("c"), ownerId: "someone else" },
        duty("d"),
      ])
      .run();
    expect(db.select().from(responsibility).all()).toHaveLength(4);
  });
});

describe("one open episode per duty", () => {
  beforeEach(() => {
    db.insert(responsibility)
      .values([duty("d1"), duty("d2", "archived")])
      .run();
  });

  test("a second one is refused", () => {
    db.insert(rescueEpisode).values(episode("e1")).run();
    expect(() => db.insert(rescueEpisode).values(episode("e2")).run()).toThrow(
      /UNIQUE/,
    );
  });

  test("closed, deleted and other duties' episodes don't count", () => {
    db.insert(rescueEpisode)
      .values([
        episode("e1", "CLOSED"),
        episode("e2", "CLOSED"),
        { ...episode("e3"), deletedAt: NOW },
        episode("e4", "DRAFT", "d2"),
        episode("e5"),
      ])
      .run();
    expect(db.select().from(rescueEpisode).all()).toHaveLength(5);
  });
});

test("one outcome per episode", () => {
  db.insert(responsibility).values(duty("d1")).run();
  db.insert(rescueEpisode).values(episode("e1", "CLOSED")).run();
  db.insert(outcome).values(result("o1")).run();
  expect(() => db.insert(outcome).values(result("o2")).run()).toThrow(/UNIQUE/);
});

test("an episode needs a real duty", () => {
  expect(() => db.insert(rescueEpisode).values(episode("e1")).run()).toThrow(
    /FOREIGN KEY/,
  );
});

test("one plan per episode", () => {
  db.insert(responsibility).values(duty("d1")).run();
  db.insert(rescueEpisode).values(episode("e1")).run();
  const plan = (id: string) => ({
    ...base(id),
    episodeId: "e1",
    actionText: "Open it",
    startSignal: "It's open",
  });
  db.insert(actionPlan).values(plan("p1")).run();
  expect(() => db.insert(actionPlan).values(plan("p2")).run()).toThrow(
    /UNIQUE/,
  );
});

test("support starts as Guided with reminders off", () => {
  // Raw SQL, because Drizzle fills in defaults itself and would hide a wrong one.
  sqlite.exec(
    `INSERT INTO support_pref (id, owner_id, created_at, updated_at) VALUES ('s1', 'guest', '${NOW}', '${NOW}')`,
  );
  expect(
    db.select().from(supportPref).where(eq(supportPref.id, "s1")).get(),
  ).toMatchObject({
    level: "guided",
    supportOrigin: "default",
    reminders: false,
    probeOptIn: false,
    quietHours: null,
    revision: 1,
  });
});

test("one support setting per owner", () => {
  db.insert(supportPref).values(base("s1")).run();
  expect(() => db.insert(supportPref).values(base("s2")).run()).toThrow(
    /UNIQUE/,
  );
});

test("a failed transaction saves nothing", () => {
  expect(() =>
    db.transaction((tx) => {
      tx.insert(responsibility).values(duty("d1")).run();
      throw new Error("stop");
    }),
  ).toThrow("stop");
  expect(db.select().from(responsibility).all()).toEqual([]);
});
