CREATE INDEX "activities_created_at_idx" ON "activities" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "attendance_course_date_idx" ON "attendance" USING btree ("course_id","attendance_date");--> statement-breakpoint
CREATE INDEX "attendance_student_date_idx" ON "attendance" USING btree ("student_id","attendance_date");--> statement-breakpoint
CREATE INDEX "auth_users_role_status_idx" ON "auth_users" USING btree ("role","status");--> statement-breakpoint
CREATE INDEX "courses_status_idx" ON "courses" USING btree ("status");--> statement-breakpoint
CREATE INDEX "courses_instructor_email_idx" ON "courses" USING btree ("instructor_email");--> statement-breakpoint
CREATE INDEX "enrollments_course_status_idx" ON "enrollments" USING btree ("course_id","status","student_id");--> statement-breakpoint
CREATE INDEX "events_date_idx" ON "events" USING btree ("event_date");--> statement-breakpoint
CREATE INDEX "grades_course_term_idx" ON "grades" USING btree ("course_id","term");--> statement-breakpoint
CREATE INDEX "grades_student_updated_idx" ON "grades" USING btree ("student_id","updated_at");--> statement-breakpoint
CREATE INDEX "payments_student_paid_idx" ON "payments" USING btree ("student_id","paid_at");--> statement-breakpoint
CREATE INDEX "payments_paid_at_idx" ON "payments" USING btree ("paid_at");--> statement-breakpoint
CREATE INDEX "students_status_grade_idx" ON "students" USING btree ("status","grade","id");--> statement-breakpoint
CREATE INDEX "students_name_idx" ON "students" USING btree ("last_name","first_name");--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_status_check" CHECK ("attendance"."status" IN ('present', 'late', 'absent', 'excused'));--> statement-breakpoint
ALTER TABLE "auth_users" ADD CONSTRAINT "auth_users_role_check" CHECK ("auth_users"."role" IN ('admin', 'teacher', 'student'));--> statement-breakpoint
ALTER TABLE "auth_users" ADD CONSTRAINT "auth_users_status_check" CHECK ("auth_users"."status" IN ('active', 'inactive'));--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_capacity_check" CHECK ("courses"."capacity" > 0 AND "courses"."credits" > 0);--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_status_check" CHECK ("courses"."status" IN ('active', 'inactive', 'archived'));--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_status_check" CHECK ("enrollments"."status" IN ('enrolled', 'dropped', 'completed'));--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_time_order_check" CHECK ("events"."start_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND "events"."end_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND "events"."end_time" > "events"."start_time");--> statement-breakpoint
ALTER TABLE "grades" ADD CONSTRAINT "grades_score_range_check" CHECK ("grades"."max_score" > 0 AND "grades"."score" >= 0 AND "grades"."score" <= "grades"."max_score");--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_positive_check" CHECK ("payments"."amount" > 0);--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_status_check" CHECK ("payments"."status" IN ('paid', 'partial', 'pending', 'refunded'));--> statement-breakpoint
ALTER TABLE "school_settings" ADD CONSTRAINT "school_settings_id_singleton_check" CHECK ("school_settings"."id" = 1);--> statement-breakpoint
ALTER TABLE "school_settings" ADD CONSTRAINT "school_settings_ranges_check" CHECK ("school_settings"."attendance_threshold" BETWEEN 0 AND 100 AND "school_settings"."fee_due_day" BETWEEN 1 AND 31);--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_fees_nonnegative_check" CHECK ("students"."total_fees" >= 0 AND "students"."paid_fees" >= 0 AND "students"."paid_fees" <= "students"."total_fees");--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_status_check" CHECK ("students"."status" IN ('active', 'inactive', 'graduated', 'transferred'));