CREATE TABLE `action_plan` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`deleted_at` text,
	`episode_id` text NOT NULL,
	`action_text` text NOT NULL,
	`start_signal` text NOT NULL,
	`cue_text` text,
	`cue_at` text,
	`estimate_min` integer,
	FOREIGN KEY (`episode_id`) REFERENCES `rescue_episode`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `action_plan_episode_id_unique` ON `action_plan` (`episode_id`);--> statement-breakpoint
CREATE TABLE `consent` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`deleted_at` text,
	`scope` text NOT NULL,
	`version` integer NOT NULL,
	`granted_at` text,
	`withdrawn_at` text
);
--> statement-breakpoint
CREATE INDEX `consent_owner_scope` ON `consent` (`owner_id`,`scope`);--> statement-breakpoint
CREATE TABLE `draft` (
	`owner_id` text NOT NULL,
	`key` text NOT NULL,
	`payload` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner_id`, `key`)
);
--> statement-breakpoint
CREATE TABLE `outbox` (
	`mutation_id` text PRIMARY KEY NOT NULL,
	`entity` text NOT NULL,
	`record_id` text NOT NULL,
	`base_revision` integer NOT NULL,
	`payload` text NOT NULL,
	`created_at` text NOT NULL,
	`sent_at` text
);
--> statement-breakpoint
CREATE INDEX `outbox_sent_at` ON `outbox` (`sent_at`);--> statement-breakpoint
CREATE TABLE `outcome` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`deleted_at` text,
	`episode_id` text NOT NULL,
	`type` text NOT NULL,
	`note` text,
	`next_action` text,
	`prompt_source` text NOT NULL,
	`recorded_at` text NOT NULL,
	FOREIGN KEY (`episode_id`) REFERENCES `rescue_episode`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `outcome_episode_id_unique` ON `outcome` (`episode_id`);--> statement-breakpoint
CREATE INDEX `outcome_owner_recorded` ON `outcome` (`owner_id`,`recorded_at`);--> statement-breakpoint
CREATE TABLE `rescue_episode` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`deleted_at` text,
	`responsibility_id` text NOT NULL,
	`barrier` text,
	`suggestion` text,
	`state` text NOT NULL,
	`opened_at` text NOT NULL,
	`started_at` text,
	`rule_version` integer NOT NULL,
	FOREIGN KEY (`responsibility_id`) REFERENCES `responsibility`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_open_episode` ON `rescue_episode` (`responsibility_id`) WHERE state <> 'CLOSED' AND deleted_at IS NULL;--> statement-breakpoint
CREATE INDEX `rescue_episode_owner_opened` ON `rescue_episode` (`owner_id`,`opened_at`);--> statement-breakpoint
CREATE TABLE `responsibility` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`deleted_at` text,
	`title` text NOT NULL,
	`category` text,
	`status` text NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_current_duty` ON `responsibility` (`owner_id`) WHERE status = 'current' AND deleted_at IS NULL;--> statement-breakpoint
CREATE INDEX `responsibility_owner_status` ON `responsibility` (`owner_id`,`status`);--> statement-breakpoint
CREATE TABLE `support_pref` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`deleted_at` text,
	`level` text DEFAULT 'guided' NOT NULL,
	`support_origin` text DEFAULT 'default' NOT NULL,
	`probe_opt_in` integer DEFAULT false NOT NULL,
	`quiet_hours` text,
	`reminders` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `support_pref_owner_id_unique` ON `support_pref` (`owner_id`);