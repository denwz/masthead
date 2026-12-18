CREATE TABLE "edition" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "edition_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"paper_id" text NOT NULL,
	"date" text NOT NULL,
	"cutoff" timestamp with time zone NOT NULL,
	"built_at" timestamp with time zone NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"path" text NOT NULL,
	CONSTRAINT "edition_paper_date" UNIQUE("paper_id","date"),
	CONSTRAINT "edition_date_format" CHECK ("edition"."date" ~ '^\d{4}-\d{2}-\d{2}$')
);
