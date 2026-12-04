-- ACSD - form leads (src/acsd/leads).
CREATE TABLE "acsd_lead_inbox" (
	"project_id" text PRIMARY KEY NOT NULL REFERENCES "projects"("id") ON DELETE cascade,
	"token" text NOT NULL UNIQUE,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "acsd_lead" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL REFERENCES "projects"("id") ON DELETE cascade,
	"form_name" text,
	"page_url" text,
	"name" text,
	"email" text,
	"phone" text,
	"message" text,
	"fields" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "acsd_lead_project_created_idx" ON "acsd_lead" ("project_id","created_at");
