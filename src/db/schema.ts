import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import { BARRIERS, SUGGESTION_IDS } from "../domain/barriers";
import { EPISODE_STATES, OUTCOME_TYPES } from "../domain/episode";
import { syncCols } from "./sync";

export const responsibility = sqliteTable(
  "responsibility",
  {
    ...syncCols(),
    title: text("title").notNull(),
    category: text("category"),
    status: text("status", { enum: ["current", "archived"] }).notNull(),
    archivedAt: text("archived_at"),
  },
  (t) => [
    uniqueIndex("one_current_duty")
      .on(t.ownerId)
      .where(sql`status = 'current' AND deleted_at IS NULL`),
    index("responsibility_owner_status").on(t.ownerId, t.status),
  ],
);

export const rescueEpisode = sqliteTable(
  "rescue_episode",
  {
    ...syncCols(),
    responsibilityId: text("responsibility_id")
      .notNull()
      .references(() => responsibility.id),
    /** Null means the user skipped the question. */
    barrier: text("barrier", { enum: BARRIERS }),
    /** The suggestion actually used. Needed to spot repeats. */
    suggestion: text("suggestion", { enum: SUGGESTION_IDS }),
    state: text("state", { enum: EPISODE_STATES }).notNull(),
    openedAt: text("opened_at").notNull(),
    /** Set only by "I've started". */
    startedAt: text("started_at"),
    ruleVersion: integer("rule_version").notNull(),
  },
  (t) => [
    uniqueIndex("one_open_episode")
      .on(t.responsibilityId)
      .where(sql`state <> 'CLOSED' AND deleted_at IS NULL`),
    index("rescue_episode_owner_opened").on(t.ownerId, t.openedAt),
  ],
);

export const actionPlan = sqliteTable("action_plan", {
  ...syncCols(),
  episodeId: text("episode_id")
    .notNull()
    .unique()
    .references(() => rescueEpisode.id),
  actionText: text("action_text").notNull(),
  startSignal: text("start_signal").notNull(),
  cueText: text("cue_text"),
  /** Local date-time, e.g. 2026-12-01T09:30. */
  cueAt: text("cue_at"),
  estimateMin: integer("estimate_min"),
});

export const outcome = sqliteTable(
  "outcome",
  {
    ...syncCols(),
    episodeId: text("episode_id")
      .notNull()
      .unique()
      .references(() => rescueEpisode.id),
    type: text("type", { enum: OUTCOME_TYPES }).notNull(),
    note: text("note"),
    nextAction: text("next_action"),
    promptSource: text("prompt_source", {
      enum: ["none", "cue", "reminder"],
    }).notNull(),
    recordedAt: text("recorded_at").notNull(),
  },
  (t) => [index("outcome_owner_recorded").on(t.ownerId, t.recordedAt)],
);

export const supportPref = sqliteTable("support_pref", {
  ...syncCols(),
  ownerId: text("owner_id").notNull().unique(),
  level: text("level", { enum: ["guided", "light", "independent"] })
    .notNull()
    .default("guided"),
  /** Where the current level came from. */
  supportOrigin: text("support_origin", { enum: ["default", "user", "offer"] })
    .notNull()
    .default("default"),
  /** When the level last changed (UTC). Null: never, so since the profile was made. */
  levelSetAt: text("level_set_at"),
  /** When the user said no to the offer of less help at this level (UTC). */
  offerDeclinedAt: text("offer_declined_at"),
  probeOptIn: integer("probe_opt_in", { mode: "boolean" })
    .notNull()
    .default(false),
  /** Local times, e.g. 22:00 to 07:00. Null means no quiet hours. */
  quietHours: text("quiet_hours", { mode: "json" }).$type<{
    start: string;
    end: string;
  }>(),
  reminders: integer("reminders", { mode: "boolean" }).notNull().default(false),
  /** At most one gentle message after a quiet week. Off until the user opts in. */
  returnMessage: integer("return_message", { mode: "boolean" })
    .notNull()
    .default(false),
});

export const consent = sqliteTable(
  "consent",
  {
    ...syncCols(),
    scope: text("scope", { enum: ["analytics", "sync"] }).notNull(),
    version: integer("version").notNull(),
    /** Null means consent was never given. */
    grantedAt: text("granted_at"),
    withdrawnAt: text("withdrawn_at"),
  },
  (t) => [index("consent_owner_scope").on(t.ownerId, t.scope)],
);

/** Changes waiting for cloud sync. Nothing sends them in v1.0. */
export const outbox = sqliteTable(
  "outbox",
  {
    mutationId: text("mutation_id").primaryKey(),
    entity: text("entity").notNull(),
    recordId: text("record_id").notNull(),
    baseRevision: integer("base_revision").notNull(),
    payload: text("payload", { mode: "json" }).notNull(),
    createdAt: text("created_at").notNull(),
    sentAt: text("sent_at"),
  },
  (t) => [
    index("outbox_sent_at").on(t.sentAt),
    // Each save looks up the record's older unsent copy to replace it.
    index("outbox_record").on(t.entity, t.recordId),
  ],
);

/** Half-typed text. Stays on this phone and never goes to the outbox. */
export const draft = sqliteTable(
  "draft",
  {
    ownerId: text("owner_id").notNull(),
    key: text("key").notNull(),
    payload: text("payload", { mode: "json" }).notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.key] })],
);

/**
 * A reminder scheduled on this phone for one waiting attempt. Local only:
 * the phone's notification id means nothing on another device, so this is
 * never queued for sync.
 */
export const reminder = sqliteTable("reminder", {
  episodeId: text("episode_id")
    .primaryKey()
    .references(() => rescueEpisode.id),
  ownerId: text("owner_id").notNull(),
  /** The phone's id for the scheduled notification. */
  notificationId: text("notification_id").notNull(),
  /** When it goes off, as an ISO time. */
  fireAt: text("fire_at").notNull(),
  /** Set when the user opened the app from it: the start came from a reminder. */
  tappedAt: text("tapped_at"),
});
