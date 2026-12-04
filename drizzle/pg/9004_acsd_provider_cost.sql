-- ACSD - DataForSEO spend per project and month (src/acsd/costs).
CREATE TABLE "acsd_provider_cost" (
	"month" text NOT NULL,
	"organization_id" text NOT NULL,
	"project_id" text NOT NULL,
	"feature" text NOT NULL,
	"calls" integer NOT NULL,
	"cost_usd" double precision NOT NULL,
	PRIMARY KEY ("month", "organization_id", "project_id", "feature")
);
