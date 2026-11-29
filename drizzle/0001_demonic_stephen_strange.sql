CREATE INDEX "formulas_paper_id_idx" ON "formulas" USING btree ("paper_id");--> statement-breakpoint
CREATE INDEX "formulas_question_id_idx" ON "formulas" USING btree ("question_id");--> statement-breakpoint
CREATE INDEX "notes_question_id_idx" ON "notes" USING btree ("question_id");--> statement-breakpoint
CREATE INDEX "notes_paper_id_idx" ON "notes" USING btree ("paper_id");--> statement-breakpoint
CREATE INDEX "papers_exam_year_idx" ON "papers" USING btree ("exam_year");--> statement-breakpoint
CREATE INDEX "papers_subject_idx" ON "papers" USING btree ("subject");--> statement-breakpoint
CREATE INDEX "papers_user_id_idx" ON "papers" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "questions_paper_id_idx" ON "questions" USING btree ("paper_id");--> statement-breakpoint
CREATE INDEX "questions_status_idx" ON "questions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "questions_page_num_idx" ON "questions" USING btree ("page_number");