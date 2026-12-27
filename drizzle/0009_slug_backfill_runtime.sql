CREATE TEMP TABLE "_hierarchy_slug_map" (
	"level" varchar(16) NOT NULL,
	"node_id" text NOT NULL,
	"user_id" text NOT NULL,
	"parent_id" text NOT NULL,
	"old_slug" varchar(180) NOT NULL,
	"new_slug" varchar(180),
	"label" text NOT NULL,
	"created_at" timestamp NOT NULL,
	PRIMARY KEY ("level", "node_id")
) ON COMMIT DROP;--> statement-breakpoint

CREATE TEMP TABLE "_hierarchy_existing_aliases" (
	"level" varchar(16) NOT NULL,
	"user_id" text NOT NULL,
	"parent_id" text NOT NULL,
	"node_id" text NOT NULL,
	"slug" varchar(180) NOT NULL
) ON COMMIT DROP;--> statement-breakpoint

INSERT INTO "_hierarchy_existing_aliases" ("level", "user_id", "parent_id", "node_id", "slug")
SELECT "level", "user_id", "parent_id", "node_id", "slug" FROM "hierarchy_route_aliases";--> statement-breakpoint

CREATE FUNCTION pg_temp.slugify_hierarchy_label(input text) RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
	SELECT COALESCE(
		NULLIF(
			regexp_replace(
				left(
					regexp_replace(
						regexp_replace(
							replace(
								lower(
									regexp_replace(normalize(coalesce(input, ''), NFKD), U&'[\0300-\036F]', '', 'g')
								),
								'&', ' and '
							),
							'[^a-z0-9]+', '-', 'g'
						),
						'^-+|-+$', '', 'g'
					),
					160
				),
				'-+$', '', 'g'
			),
			''
		),
		'item'
	);
$$;--> statement-breakpoint

CREATE FUNCTION pg_temp.available_hierarchy_slug(base text, taken text[]) RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
	suffix integer := 2;
	tail text;
	candidate text;
BEGIN
	IF NOT (base = ANY(taken)) THEN
		RETURN base;
	END IF;

	LOOP
		tail := '-' || suffix::text;
		candidate := regexp_replace(left(base, GREATEST(180 - length(tail), 0)), '-+$', '', 'g') || tail;
		IF NOT (candidate = ANY(taken)) THEN
			RETURN candidate;
		END IF;
		suffix := suffix + 1;
	END LOOP;
END;
$$;--> statement-breakpoint

INSERT INTO "_hierarchy_slug_map" ("level", "node_id", "user_id", "parent_id", "old_slug", "label", "created_at")
SELECT 'course', "id", "user_id", 'root', "slug", "course" || ' ' || "exam", "created_at" FROM "programs"
UNION ALL
SELECT 'year', "id", "user_id", "program_id", "slug", "label", "created_at" FROM "years"
UNION ALL
SELECT 'semester', "id", "user_id", "year_id", "slug", "label", "created_at" FROM "semesters"
UNION ALL
SELECT 'subject', "id", "user_id", "semester_id", "slug", "name", "created_at" FROM "subjects"
UNION ALL
SELECT 'unit', "id", "user_id", "subject_id", "slug", "title", "created_at" FROM "units"
UNION ALL
SELECT 'lesson', "id", "user_id", "subject_id", "slug", "title", "created_at" FROM "lessons";--> statement-breakpoint

DO $$
DECLARE
	lvl text;
	rec record;
	taken text[];
	base text;
	candidate text;
BEGIN
	FOREACH lvl IN ARRAY ARRAY['course', 'year', 'semester', 'subject', 'unit', 'lesson']
	LOOP
		FOR rec IN
			SELECT m.node_id, m.user_id, m.parent_id, m.label
			FROM "_hierarchy_slug_map" AS m
			WHERE m.level = lvl
			ORDER BY m.user_id, m.parent_id, m.created_at, m.node_id
		LOOP
			SELECT COALESCE(array_agg(s.slug), '{}'::text[])
			INTO taken
			FROM (
				SELECT a.slug
				FROM "_hierarchy_existing_aliases" AS a
				WHERE a.level = lvl
					AND a.user_id = rec.user_id
					AND a.parent_id = rec.parent_id
					AND a.node_id <> rec.node_id
				UNION ALL
				SELECT m.new_slug
				FROM "_hierarchy_slug_map" AS m
				WHERE m.level = lvl
					AND m.user_id = rec.user_id
					AND m.parent_id = rec.parent_id
					AND m.new_slug IS NOT NULL
			) AS s;

			base := pg_temp.slugify_hierarchy_label(rec.label);
			candidate := pg_temp.available_hierarchy_slug(base, taken);

			UPDATE "_hierarchy_slug_map"
			SET new_slug = candidate
			WHERE level = lvl AND node_id = rec.node_id;
		END LOOP;
	END LOOP;
END $$;--> statement-breakpoint

UPDATE "programs" SET "slug" = '~' || "id";--> statement-breakpoint
UPDATE "years" SET "slug" = '~' || "id";--> statement-breakpoint
UPDATE "semesters" SET "slug" = '~' || "id";--> statement-breakpoint
UPDATE "subjects" SET "slug" = '~' || "id";--> statement-breakpoint
UPDATE "units" SET "slug" = '~' || "id";--> statement-breakpoint
UPDATE "lessons" SET "slug" = '~' || "id";--> statement-breakpoint

UPDATE "programs" AS target
SET "slug" = map."new_slug"
FROM "_hierarchy_slug_map" AS map
WHERE map."level" = 'course' AND map."node_id" = target."id";--> statement-breakpoint

UPDATE "years" AS target
SET "slug" = map."new_slug"
FROM "_hierarchy_slug_map" AS map
WHERE map."level" = 'year' AND map."node_id" = target."id";--> statement-breakpoint

UPDATE "semesters" AS target
SET "slug" = map."new_slug"
FROM "_hierarchy_slug_map" AS map
WHERE map."level" = 'semester' AND map."node_id" = target."id";--> statement-breakpoint

UPDATE "subjects" AS target
SET "slug" = map."new_slug"
FROM "_hierarchy_slug_map" AS map
WHERE map."level" = 'subject' AND map."node_id" = target."id";--> statement-breakpoint

UPDATE "units" AS target
SET "slug" = map."new_slug"
FROM "_hierarchy_slug_map" AS map
WHERE map."level" = 'unit' AND map."node_id" = target."id";--> statement-breakpoint

UPDATE "lessons" AS target
SET "slug" = map."new_slug"
FROM "_hierarchy_slug_map" AS map
WHERE map."level" = 'lesson' AND map."node_id" = target."id";--> statement-breakpoint

INSERT INTO "hierarchy_route_aliases" ("id", "user_id", "level", "node_id", "parent_id", "slug")
SELECT
	'0009-' || md5(map."level" || ':' || map."user_id" || ':' || map."parent_id" || ':' || map."node_id" || ':' || map."old_slug"),
	map."user_id",
	map."level",
	map."node_id",
	map."parent_id",
	map."old_slug"
FROM "_hierarchy_slug_map" AS map
WHERE map."old_slug" <> map."new_slug"
ON CONFLICT ("user_id", "level", "parent_id", "slug") DO NOTHING;--> statement-breakpoint

DROP FUNCTION pg_temp.available_hierarchy_slug(text, text[]);--> statement-breakpoint
DROP FUNCTION pg_temp.slugify_hierarchy_label(text);
