CREATE TABLE `feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`created` text NOT NULL,
	`kind` text NOT NULL,
	`summary` text NOT NULL,
	`details` text NOT NULL,
	`contact` text NOT NULL,
	`context` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `feedback_created` ON `feedback` (`created`);--> statement-breakpoint
CREATE TABLE `limits` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`expires` text NOT NULL
);
