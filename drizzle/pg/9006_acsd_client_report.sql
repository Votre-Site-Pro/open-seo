-- ACSD - monthly client report settings per project.
CREATE TABLE "acsd_client_report" (
	"project_id" text PRIMARY KEY NOT NULL REFERENCES "projects"("id") ON DELETE cascade,
	"enabled" boolean DEFAULT false NOT NULL,
	"emails" text DEFAULT '' NOT NULL,
	"language" text DEFAULT 'fr' NOT NULL,
	"logo" text,
	"logo_source" text,
	"updated_at" text NOT NULL
);
