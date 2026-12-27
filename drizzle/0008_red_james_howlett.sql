CREATE TABLE "hierarchy_route_aliases" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"level" varchar(16) NOT NULL,
	"node_id" text NOT NULL,
	"parent_id" text NOT NULL,
	"slug" varchar(180) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "hierarchy_route_aliases_scope_slug_uq" UNIQUE("user_id","level","parent_id","slug"),
	CONSTRAINT "hierarchy_route_aliases_level_check" CHECK ("hierarchy_route_aliases"."level" in ('course', 'year', 'semester', 'subject', 'unit', 'lesson'))
);
--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "slug" varchar(180);--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "slug" varchar(180);--> statement-breakpoint
ALTER TABLE "semesters" ADD COLUMN "slug" varchar(180);--> statement-breakpoint
ALTER TABLE "subjects" ADD COLUMN "slug" varchar(180);--> statement-breakpoint
ALTER TABLE "units" ADD COLUMN "slug" varchar(180);--> statement-breakpoint
ALTER TABLE "years" ADD COLUMN "slug" varchar(180);--> statement-breakpoint
WITH source AS (SELECT id, user_id, trim(both '-' from regexp_replace(lower(course || ' ' || exam), '[^a-z0-9]+', '-', 'g')) AS base FROM programs), ranked AS (SELECT id, user_id, coalesce(nullif(base, ''), 'item') AS base, row_number() OVER (PARTITION BY user_id, coalesce(nullif(base, ''), 'item') ORDER BY id) AS n FROM source) UPDATE programs AS target SET slug = CASE WHEN ranked.n = 1 THEN ranked.base ELSE ranked.base || '-' || ranked.n END FROM ranked WHERE target.id = ranked.id;--> statement-breakpoint
WITH source AS (SELECT id, program_id, trim(both '-' from regexp_replace(lower(label), '[^a-z0-9]+', '-', 'g')) AS base FROM years), ranked AS (SELECT id, program_id, coalesce(nullif(base, ''), 'item') AS base, row_number() OVER (PARTITION BY program_id, coalesce(nullif(base, ''), 'item') ORDER BY id) AS n FROM source) UPDATE years AS target SET slug = CASE WHEN ranked.n = 1 THEN ranked.base ELSE ranked.base || '-' || ranked.n END FROM ranked WHERE target.id = ranked.id;--> statement-breakpoint
WITH source AS (SELECT id, year_id, trim(both '-' from regexp_replace(lower(label), '[^a-z0-9]+', '-', 'g')) AS base FROM semesters), ranked AS (SELECT id, year_id, coalesce(nullif(base, ''), 'item') AS base, row_number() OVER (PARTITION BY year_id, coalesce(nullif(base, ''), 'item') ORDER BY id) AS n FROM source) UPDATE semesters AS target SET slug = CASE WHEN ranked.n = 1 THEN ranked.base ELSE ranked.base || '-' || ranked.n END FROM ranked WHERE target.id = ranked.id;--> statement-breakpoint
WITH source AS (SELECT id, semester_id, trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')) AS base FROM subjects), ranked AS (SELECT id, semester_id, coalesce(nullif(base, ''), 'item') AS base, row_number() OVER (PARTITION BY semester_id, coalesce(nullif(base, ''), 'item') ORDER BY id) AS n FROM source) UPDATE subjects AS target SET slug = CASE WHEN ranked.n = 1 THEN ranked.base ELSE ranked.base || '-' || ranked.n END FROM ranked WHERE target.id = ranked.id;--> statement-breakpoint
WITH source AS (SELECT id, subject_id, trim(both '-' from regexp_replace(lower(title), '[^a-z0-9]+', '-', 'g')) AS base FROM units), ranked AS (SELECT id, subject_id, coalesce(nullif(base, ''), 'item') AS base, row_number() OVER (PARTITION BY subject_id, coalesce(nullif(base, ''), 'item') ORDER BY id) AS n FROM source) UPDATE units AS target SET slug = CASE WHEN ranked.n = 1 THEN ranked.base ELSE ranked.base || '-' || ranked.n END FROM ranked WHERE target.id = ranked.id;--> statement-breakpoint
WITH source AS (SELECT id, subject_id, trim(both '-' from regexp_replace(lower(title), '[^a-z0-9]+', '-', 'g')) AS base FROM lessons), ranked AS (SELECT id, subject_id, coalesce(nullif(base, ''), 'item') AS base, row_number() OVER (PARTITION BY subject_id, coalesce(nullif(base, ''), 'item') ORDER BY id) AS n FROM source) UPDATE lessons AS target SET slug = CASE WHEN ranked.n = 1 THEN ranked.base ELSE ranked.base || '-' || ranked.n END FROM ranked WHERE target.id = ranked.id;--> statement-breakpoint
ALTER TABLE "lessons" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "programs" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "semesters" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "subjects" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "units" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "years" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "hierarchy_route_aliases" ADD CONSTRAINT "hierarchy_route_aliases_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "hierarchy_route_aliases_node_idx" ON "hierarchy_route_aliases" USING btree ("user_id","node_id");--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_subject_slug_uq" UNIQUE("subject_id","slug");--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_user_slug_uq" UNIQUE("user_id","slug");--> statement-breakpoint
ALTER TABLE "semesters" ADD CONSTRAINT "semesters_year_slug_uq" UNIQUE("year_id","slug");--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_semester_slug_uq" UNIQUE("semester_id","slug");--> statement-breakpoint
ALTER TABLE "units" ADD CONSTRAINT "units_subject_slug_uq" UNIQUE("subject_id","slug");--> statement-breakpoint
ALTER TABLE "years" ADD CONSTRAINT "years_program_slug_uq" UNIQUE("program_id","slug");
