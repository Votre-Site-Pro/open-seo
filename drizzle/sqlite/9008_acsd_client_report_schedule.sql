-- ACSD - scheduled client reports: one row per report (template, weekly or monthly, day).
CREATE TABLE `acsd_client_report_schedule` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`template` text NOT NULL,
	`frequency` text NOT NULL,
	`day` integer NOT NULL,
	`language` text DEFAULT 'fr' NOT NULL,
	`emails` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `acsd_client_report_schedule_project_idx` ON `acsd_client_report_schedule` (`project_id`);
--> statement-breakpoint
-- Keep what was set before schedules existed: monthly on the 3rd.
INSERT INTO `acsd_client_report_schedule` (`id`, `project_id`, `template`, `frequency`, `day`, `language`, `emails`, `enabled`, `created_at`)
SELECT lower(hex(randomblob(16))), `project_id`, `contents`, 'monthly', 3, `language`, `emails`, `enabled`, `updated_at`
FROM `acsd_client_report` WHERE `emails` != '';
