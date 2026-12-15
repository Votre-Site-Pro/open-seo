-- ACSD - which pages the client report has (traffic, rankings or both).
ALTER TABLE "acsd_client_report" ADD COLUMN "contents" text DEFAULT 'both' NOT NULL;
