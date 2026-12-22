ALTER TABLE "edition" DROP CONSTRAINT "edition_paper_date";--> statement-breakpoint
ALTER TABLE "edition" ADD COLUMN "hour" text;--> statement-breakpoint
ALTER TABLE "edition" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "edition" ADD CONSTRAINT "edition_paper_hour" UNIQUE("paper_id","hour");--> statement-breakpoint
ALTER TABLE "edition" ADD CONSTRAINT "edition_hour_format" CHECK ("edition"."hour" ~ '^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3])$');