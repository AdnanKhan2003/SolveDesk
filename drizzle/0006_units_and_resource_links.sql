CREATE TABLE "resource_links" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"resource_id" text NOT NULL,
	"semester_id" text,
	"subject_id" text,
	"unit_id" text,
	"lesson_id" text,
	"start_page" integer,
	"end_page" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "resource_links_resource_semester_uq" UNIQUE("resource_id","semester_id"),
	CONSTRAINT "resource_links_resource_subject_uq" UNIQUE("resource_id","subject_id"),
	CONSTRAINT "resource_links_resource_unit_uq" UNIQUE("resource_id","unit_id"),
	CONSTRAINT "resource_links_resource_lesson_uq" UNIQUE("resource_id","lesson_id"),
	CONSTRAINT "resource_links_one_target" CHECK (num_nonnulls("resource_links"."semester_id", "resource_links"."subject_id", "resource_links"."unit_id", "resource_links"."lesson_id") = 1),
	CONSTRAINT "resource_links_pages" CHECK (("resource_links"."start_page" is null or "resource_links"."start_page" >= 1) and ("resource_links"."end_page" is null or ("resource_links"."start_page" is not null and "resource_links"."end_page" >= "resource_links"."start_page")))
);
--> statement-breakpoint
CREATE TABLE "units" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"subject_id" text NOT NULL,
	"title" varchar(160) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "units_subject_title_uq" UNIQUE("subject_id","title")
);
--> statement-breakpoint
ALTER TABLE "resources" ALTER COLUMN "subject_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "unit_id" text;--> statement-breakpoint
ALTER TABLE "resources" ADD COLUMN "semester_id" text;--> statement-breakpoint
ALTER TABLE "resource_links" ADD CONSTRAINT "resource_links_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_links" ADD CONSTRAINT "resource_links_resource_id_resources_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."resources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_links" ADD CONSTRAINT "resource_links_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_links" ADD CONSTRAINT "resource_links_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_links" ADD CONSTRAINT "resource_links_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_links" ADD CONSTRAINT "resource_links_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "units" ADD CONSTRAINT "units_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "units" ADD CONSTRAINT "units_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "resource_links_user_id_idx" ON "resource_links" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "resource_links_resource_id_idx" ON "resource_links" USING btree ("resource_id");--> statement-breakpoint
CREATE INDEX "resource_links_semester_id_idx" ON "resource_links" USING btree ("semester_id");--> statement-breakpoint
CREATE INDEX "resource_links_subject_id_idx" ON "resource_links" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "resource_links_unit_id_idx" ON "resource_links" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "resource_links_lesson_id_idx" ON "resource_links" USING btree ("lesson_id");--> statement-breakpoint
CREATE INDEX "units_user_id_idx" ON "units" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "units_subject_id_idx" ON "units" USING btree ("subject_id");--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lessons_unit_id_idx" ON "lessons" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "resources_semester_id_idx" ON "resources" USING btree ("semester_id");--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_one_home" CHECK (num_nonnulls("resources"."subject_id", "resources"."semester_id") = 1);--> statement-breakpoint
INSERT INTO "resource_links" ("id", "user_id", "resource_id", "subject_id")
SELECT gen_random_uuid()::text, "user_id", "id", "subject_id" FROM "resources" WHERE "subject_id" IS NOT NULL;
