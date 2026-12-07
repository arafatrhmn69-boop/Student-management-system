CREATE TABLE "activities" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" varchar(32) NOT NULL,
	"title" varchar(160) NOT NULL,
	"description" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance" (
	"id" serial PRIMARY KEY NOT NULL,
	"student_id" integer NOT NULL,
	"course_id" integer NOT NULL,
	"attendance_date" date NOT NULL,
	"status" varchar(20) NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "courses" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(120) NOT NULL,
	"code" varchar(24) NOT NULL,
	"instructor" varchar(120) NOT NULL,
	"instructor_email" varchar(160) NOT NULL,
	"color" varchar(24) DEFAULT 'violet' NOT NULL,
	"credits" integer DEFAULT 3 NOT NULL,
	"schedule" varchar(120) NOT NULL,
	"room" varchar(60) NOT NULL,
	"capacity" integer DEFAULT 40 NOT NULL,
	"enrolled" integer DEFAULT 0 NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "courses_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(160) NOT NULL,
	"description" text NOT NULL,
	"event_date" date NOT NULL,
	"start_time" varchar(12) NOT NULL,
	"end_time" varchar(12) NOT NULL,
	"location" varchar(120) NOT NULL,
	"category" varchar(40) NOT NULL,
	"color" varchar(24) DEFAULT 'violet' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"student_id" integer NOT NULL,
	"amount" integer NOT NULL,
	"method" varchar(32) NOT NULL,
	"status" varchar(20) DEFAULT 'paid' NOT NULL,
	"reference" varchar(60) NOT NULL,
	"paid_at" date NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "school_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"school_name" varchar(160) DEFAULT 'Northstar Academy' NOT NULL,
	"email" varchar(160) DEFAULT 'admin@northstar.edu' NOT NULL,
	"phone" varchar(32) DEFAULT '+1 (555) 100-2026' NOT NULL,
	"address" text DEFAULT '128 Education Lane, Springfield' NOT NULL,
	"academic_year" varchar(24) DEFAULT '2026–2027' NOT NULL,
	"currency" varchar(12) DEFAULT 'USD' NOT NULL,
	"timezone" varchar(64) DEFAULT 'America/New_York' NOT NULL,
	"attendance_threshold" integer DEFAULT 85 NOT NULL,
	"fee_due_day" integer DEFAULT 10 NOT NULL,
	"email_notifications" integer DEFAULT 1 NOT NULL,
	"sms_notifications" integer DEFAULT 0 NOT NULL,
	"weekly_reports" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "students" (
	"id" serial PRIMARY KEY NOT NULL,
	"student_id" varchar(24) NOT NULL,
	"first_name" varchar(80) NOT NULL,
	"last_name" varchar(80) NOT NULL,
	"email" varchar(160) NOT NULL,
	"phone" varchar(32) NOT NULL,
	"gender" varchar(20) NOT NULL,
	"date_of_birth" date NOT NULL,
	"grade" varchar(40) NOT NULL,
	"section" varchar(20) NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"address" text NOT NULL,
	"guardian_name" varchar(120) NOT NULL,
	"guardian_phone" varchar(32) NOT NULL,
	"enrollment_date" date NOT NULL,
	"total_fees" integer DEFAULT 0 NOT NULL,
	"paid_fees" integer DEFAULT 0 NOT NULL,
	"avatar_color" varchar(24) DEFAULT 'violet' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "students_student_id_unique" UNIQUE("student_id"),
	CONSTRAINT "students_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_unique_record_idx" ON "attendance" USING btree ("student_id","course_id","attendance_date");--> statement-breakpoint
CREATE UNIQUE INDEX "students_student_id_idx" ON "students" USING btree ("student_id");