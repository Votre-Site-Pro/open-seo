-- ACSD - form leads (src/acsd/leads).
CREATE TABLE `acsd_lead_inbox` (
	`project_id` text PRIMARY KEY NOT NULL,
	`token` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `acsd_lead_inbox_token_unique` ON `acsd_lead_inbox` (`token`);--> statement-breakpoint
CREATE TABLE `acsd_lead` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`form_name` text,
	`page_url` text,
	`name` text,
	`email` text,
	`phone` text,
	`message` text,
	`fields` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `acsd_lead_project_created_idx` ON `acsd_lead` (`project_id`,`created_at`);
