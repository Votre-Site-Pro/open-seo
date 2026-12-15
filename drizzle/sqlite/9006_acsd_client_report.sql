-- ACSD - monthly client report settings per project.
CREATE TABLE `acsd_client_report` (
	`project_id` text PRIMARY KEY NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`emails` text DEFAULT '' NOT NULL,
	`language` text DEFAULT 'fr' NOT NULL,
	`logo` text,
	`logo_source` text,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
