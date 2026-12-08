import migrations from "../migrations/migrations";
import { createTestDb } from "../testing/test-db";

// 0005 folds outbox copies saved before Task 25 into the newest unsent one,
// keeping the oldest unsent base revision. Run again here on rows made the
// old way, as a phone that ran 0000 to 0004 would have them.
const SQL = (migrations.migrations as Record<string, string>).m0005;

let created: Awaited<ReturnType<typeof createTestDb>>;
beforeEach(async () => {
  created = await createTestDb();
});
afterEach(() => created.sqlite.close());

const add = (id: string, record: string, base: number, text: string, sent: string | null = null) =>
  created.sqlite
    .prepare(
      "INSERT INTO outbox (mutation_id, entity, record_id, base_revision, payload, created_at, sent_at) VALUES (?, 'action_plan', ?, ?, ?, 'x', ?)",
    )
    .run(id, record, base, JSON.stringify({ text }), sent);
const rows = () =>
  created.sqlite
    .prepare("SELECT mutation_id, record_id, base_revision, payload, sent_at FROM outbox ORDER BY rowid")
    .all();

test("keeps the newest unsent copy of each record, with the oldest unsent base", () => {
  add("m1", "a", 0, "old private words");
  add("m2", "a", 1, "middle");
  add("m3", "b", 0, "other record");
  add("m4", "a", 2, "newest");
  created.sqlite.exec(SQL);
  expect(rows()).toEqual([
    { mutation_id: "m3", record_id: "b", base_revision: 0, payload: '{"text":"other record"}', sent_at: null },
    { mutation_id: "m4", record_id: "a", base_revision: 0, payload: '{"text":"newest"}', sent_at: null },
  ]);
});

test("never touches copies already sent", () => {
  add("m1", "a", 0, "sent", "2026-12-01");
  add("m2", "a", 1, "unsent old");
  add("m3", "a", 2, "unsent new");
  created.sqlite.exec(SQL);
  expect(rows()).toEqual([
    { mutation_id: "m1", record_id: "a", base_revision: 0, payload: '{"text":"sent"}', sent_at: "2026-12-01" },
    { mutation_id: "m3", record_id: "a", base_revision: 1, payload: '{"text":"unsent new"}', sent_at: null },
  ]);
});
