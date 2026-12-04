-- ACSD - emails the app wants sent (password resets), sent by the mailer.
CREATE TABLE "acsd_outbox" (
	"id" text PRIMARY KEY NOT NULL,
	"to_email" text NOT NULL,
	"subject" text NOT NULL,
	"text" text NOT NULL,
	"html" text NOT NULL,
	"created_at" text NOT NULL
);
