CREATE TABLE "article" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "article_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"source_id" text NOT NULL,
	"guid" text NOT NULL,
	"canonical_url" text NOT NULL,
	"title" text NOT NULL,
	"standfirst" text,
	"excerpt_truncated" boolean DEFAULT false NOT NULL,
	"byline" text,
	"image_url" text,
	"image_width" integer,
	"published_at" timestamp with time zone NOT NULL,
	"published_at_estimated" boolean DEFAULT false NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL,
	"full_text_words" integer,
	CONSTRAINT "article_source_guid" UNIQUE("source_id","guid"),
	CONSTRAINT "article_source_canonical_url" UNIQUE("source_id","canonical_url")
);
--> statement-breakpoint
CREATE TABLE "fetch_log" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "fetch_log_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"source_id" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"duration_ms" integer NOT NULL,
	"http_status" integer,
	"outcome" text NOT NULL,
	"item_count" integer DEFAULT 0 NOT NULL,
	"new_count" integer DEFAULT 0 NOT NULL,
	"error" text,
	CONSTRAINT "fetch_log_outcome" CHECK ("fetch_log"."outcome" in ('fetched', 'not_modified', 'skipped_robots', 'skipped_backoff', 'gone', 'error'))
);
--> statement-breakpoint
CREATE TABLE "source" (
	"id" text PRIMARY KEY NOT NULL,
	"publisher" text NOT NULL,
	"homepage" text NOT NULL,
	"feed_url" text NOT NULL,
	"papers" text[] NOT NULL,
	"language" text NOT NULL,
	"licence_mode" text NOT NULL,
	"licence_evidence" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"etag" text,
	"last_modified" text,
	"next_fetch_after" timestamp with time zone,
	"consecutive_failures" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "source_feedUrl_unique" UNIQUE("feed_url"),
	CONSTRAINT "source_licence_mode" CHECK ("source"."licence_mode" in ('link_only', 'feed_full_text', 'agreement')),
	CONSTRAINT "source_status" CHECK ("source"."status" in ('active', 'gone', 'paused'))
);
--> statement-breakpoint
ALTER TABLE "article" ADD CONSTRAINT "article_source_id_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fetch_log" ADD CONSTRAINT "fetch_log_source_id_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "article_first_seen_at" ON "article" USING btree ("first_seen_at");--> statement-breakpoint
CREATE INDEX "fetch_log_source_started_at" ON "fetch_log" USING btree ("source_id","started_at");