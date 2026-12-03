CREATE TABLE `reminder` (
	`episode_id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`notification_id` text NOT NULL,
	`fire_at` text NOT NULL,
	`tapped_at` text,
	FOREIGN KEY (`episode_id`) REFERENCES `rescue_episode`(`id`) ON UPDATE no action ON DELETE no action
);
