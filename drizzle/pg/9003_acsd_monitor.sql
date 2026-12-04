-- ACSD - site alerts (src/acsd/monitor).
CREATE TABLE "acsd_monitor_state" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "acsd_alert" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text REFERENCES "projects"("id") ON DELETE cascade,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "acsd_alert_created_idx" ON "acsd_alert" ("created_at");
