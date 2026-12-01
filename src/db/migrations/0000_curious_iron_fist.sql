CREATE TABLE `probe` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`note` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `probe_child` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`probe_id` integer NOT NULL,
	FOREIGN KEY (`probe_id`) REFERENCES `probe`(`id`) ON UPDATE no action ON DELETE no action
);
