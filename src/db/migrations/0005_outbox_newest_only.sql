-- Task 25: keep only the newest unsent copy of each record, as queue() now
-- does, for copies saved before it. The kept copy takes the oldest unsent
-- base revision: the last one the cloud could have seen.
UPDATE `outbox` SET `base_revision` = (
	SELECT min(o.`base_revision`) FROM `outbox` o
	WHERE o.`entity` = `outbox`.`entity` AND o.`record_id` = `outbox`.`record_id` AND o.`sent_at` IS NULL
) WHERE `sent_at` IS NULL;--> statement-breakpoint
DELETE FROM `outbox` WHERE `sent_at` IS NULL AND rowid NOT IN (
	SELECT max(rowid) FROM `outbox` WHERE `sent_at` IS NULL GROUP BY `entity`, `record_id`
);
