CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"window_start" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "formulas" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "session" ADD COLUMN "impersonated_by" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "role" text DEFAULT 'user' NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "banned" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "ban_reason" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "ban_expires" timestamp;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "target_exam" text DEFAULT 'GATE CSE 2025';--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "target_score" text DEFAULT 'Top 100 Rank / 85+ Marks';--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "exam_date" timestamp;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_question_id_unique" UNIQUE("question_id");--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_paper_number_unique" UNIQUE("paper_id","question_number");