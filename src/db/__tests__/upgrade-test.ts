/// <reference types="node" />
import { drizzle } from "drizzle-orm/expo-sqlite/driver";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { DatabaseSync } from "node:sqlite";

import migrations from "../migrations/migrations";
import * as schema from "../schema";
import { createTestDb, fakeExpoClient } from "../testing/test-db";

// Task 26: a phone that installed the very first version (only 0000) must
// update to today's database without losing anything, and end up with the
// same tables, indexes and rules as a fresh install.

const all = migrations.migrations as Record<string, string>;
const entries = migrations.journal.entries;

function firstVersionOnly() {
  return {
    journal: { ...migrations.journal, entries: entries.slice(0, 1) },
    migrations: { m0000: all.m0000 },
  };
}

type MigrationConfig = Parameters<typeof migrate>[1];

async function openAt(sqlite: DatabaseSync, config: MigrationConfig) {
  const db = drizzle(fakeExpoClient(sqlite) as never, { schema });
  await migrate(db, config);
}

// Rows written with plain SQL in the 0000 shape: schema.ts describes today's
// tables, so Drizzle inserts can't be used here.
function seedFirstVersion(sqlite: DatabaseSync) {
  const t = "2026-12-01T09:00:00.000Z";
  sqlite.exec(`
    INSERT INTO responsibility VALUES ('r1','me','${t}','${t}',1,NULL,'Tax return',NULL,'current',NULL);
    INSERT INTO responsibility VALUES ('r0','me','${t}','${t}',2,NULL,'Old duty',NULL,'archived','${t}');
    INSERT INTO rescue_episode VALUES ('e0','me','${t}','${t}',1,NULL,'r0','unclear','s','CLOSED','${t}','${t}',1);
    INSERT INTO rescue_episode VALUES ('e1','me','${t}','${t}',1,NULL,'r1','too_big',NULL,'READY','${t}',NULL,1);
    INSERT INTO action_plan VALUES ('a1','me','${t}','${t}',1,NULL,'e1','Open the form','Kettle on','After coffee','${t}',5);
    INSERT INTO outcome VALUES ('o0','me','${t}','${t}',1,NULL,'e0','finished',NULL,'Post it','none','${t}');
    INSERT INTO support_pref (id, owner_id, created_at, updated_at, quiet_hours, reminders)
      VALUES ('p1','me','${t}','${t}','{"start":"22:00","end":"07:00"}',1);
    INSERT INTO consent VALUES ('c1','me','${t}','${t}',1,NULL,'export',1,NULL,NULL);
    INSERT INTO draft VALUES ('me','capture','{"title":"half typed"}','${t}');
    INSERT INTO outbox VALUES ('m1','action_plan','a1',0,'{"v":1}','${t}',NULL);
    INSERT INTO outbox VALUES ('m2','action_plan','a1',1,'{"v":2}','${t}',NULL);
    INSERT INTO outbox VALUES ('m3','outcome','o0',0,'{"v":1}','${t}','${t}');
  `);
}

const shape = (sqlite: DatabaseSync) => {
  const tables = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name <> '__drizzle_migrations' ORDER BY name",
    )
    .all()
    .map((r) => String(r.name));
  return tables.map((name) => ({
    name,
    columns: sqlite.prepare(`PRAGMA table_info('${name}')`).all(),
    foreignKeys: sqlite.prepare(`PRAGMA foreign_key_list('${name}')`).all(),
    indexes: sqlite
      .prepare(`PRAGMA index_list('${name}')`)
      .all()
      .map((i) => ({
        name: String(i.name),
        unique: i.unique,
        origin: i.origin,
        partial: i.partial,
        columns: sqlite.prepare(`PRAGMA index_info('${String(i.name)}')`).all(),
        // Partial indexes: only the WHERE part is compared, not the SQL text.
        where:
          String(
            (
              sqlite
                .prepare("SELECT sql FROM sqlite_master WHERE type='index' AND name=?")
                .get(String(i.name)) as { sql: string | null } | undefined
            )?.sql ?? "",
          ).split(" WHERE ")[1] ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  }));
};

let old: DatabaseSync;
beforeEach(async () => {
  old = new DatabaseSync(":memory:");
  old.exec("PRAGMA foreign_keys = ON");
  await openAt(old, firstVersionOnly());
  seedFirstVersion(old);
  await openAt(old, migrations);
});
afterEach(() => old.close());

test("the journal's times only go up, so a phone never skips an update", () => {
  const times = entries.map((e) => e.when);
  expect([...times].sort((a, b) => a - b)).toEqual(times);
  expect(new Set(times).size).toBe(times.length);
});

test("every update after the first one runs on an old phone", () => {
  const applied = old.prepare("SELECT created_at FROM __drizzle_migrations ORDER BY created_at").all();
  expect(applied.map((r) => Number(r.created_at))).toEqual(entries.map((e) => e.when));
});

test("an updated phone has the same tables, indexes and rules as a fresh install", async () => {
  const fresh = await createTestDb();
  try {
    expect(shape(old)).toEqual(shape(fresh.sqlite));
  } finally {
    fresh.sqlite.close();
  }
});

test("nothing is lost, and old rows get the new columns' defaults", () => {
  const count = (t: string) => Number((old.prepare(`SELECT count(*) AS n FROM ${t}`).get() as { n: number }).n);
  expect({
    responsibility: count("responsibility"),
    rescue_episode: count("rescue_episode"),
    action_plan: count("action_plan"),
    outcome: count("outcome"),
    support_pref: count("support_pref"),
    consent: count("consent"),
    draft: count("draft"),
  }).toEqual({
    responsibility: 2,
    rescue_episode: 2,
    action_plan: 1,
    outcome: 1,
    support_pref: 1,
    consent: 1,
    draft: 1,
  });
  expect(old.prepare("SELECT action_text, cue_text FROM action_plan").get()).toEqual({
    action_text: "Open the form",
    cue_text: "After coffee",
  });
  expect(
    old.prepare("SELECT level, reminders, quiet_hours, return_message, level_set_at, offer_declined_at FROM support_pref").get(),
  ).toEqual({
    level: "guided",
    reminders: 1,
    quiet_hours: '{"start":"22:00","end":"07:00"}',
    return_message: 0,
    level_set_at: null,
    offer_declined_at: null,
  });
  expect(count("reminder")).toBe(0);
});

test("old outbox copies fold per record; sent ones stay", () => {
  expect(
    old.prepare("SELECT mutation_id, record_id, base_revision, sent_at FROM outbox ORDER BY mutation_id").all(),
  ).toEqual([
    { mutation_id: "m2", record_id: "a1", base_revision: 0, sent_at: null },
    { mutation_id: "m3", record_id: "o0", base_revision: 0, sent_at: "2026-12-01T09:00:00.000Z" },
  ]);
});

test("the updated file is sound and still enforces its rules", () => {
  expect(old.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(old.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  const t = "2026-12-02T09:00:00.000Z";
  // One current duty per owner.
  expect(() =>
    old.exec(`INSERT INTO responsibility VALUES ('r2','me','${t}','${t}',1,NULL,'Another',NULL,'current',NULL)`),
  ).toThrow(/UNIQUE/);
  // A reminder must point at a real attempt.
  expect(() => old.exec(`INSERT INTO reminder VALUES ('nope','me','n1','${t}',NULL)`)).toThrow(/FOREIGN KEY/);
});
