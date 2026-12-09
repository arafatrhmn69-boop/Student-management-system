import {
  date,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

export const students = pgTable(
  "students",
  {
    id: serial("id").primaryKey(),
    studentId: varchar("student_id", { length: 24 }).notNull().unique(),
    firstName: varchar("first_name", { length: 80 }).notNull(),
    lastName: varchar("last_name", { length: 80 }).notNull(),
    email: varchar("email", { length: 160 }).notNull().unique(),
    phone: varchar("phone", { length: 32 }).notNull(),
    gender: varchar("gender", { length: 20 }).notNull(),
    dateOfBirth: date("date_of_birth").notNull(),
    grade: varchar("grade", { length: 40 }).notNull(),
    section: varchar("section", { length: 20 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    address: text("address").notNull(),
    guardianName: varchar("guardian_name", { length: 120 }).notNull(),
    guardianPhone: varchar("guardian_phone", { length: 32 }).notNull(),
    enrollmentDate: date("enrollment_date").notNull(),
    totalFees: integer("total_fees").notNull().default(0),
    paidFees: integer("paid_fees").notNull().default(0),
    avatarColor: varchar("avatar_color", { length: 24 }).notNull().default("violet"),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("students_student_id_idx").on(table.studentId)],
);

export const courses = pgTable("courses", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  code: varchar("code", { length: 24 }).notNull().unique(),
  instructor: varchar("instructor", { length: 120 }).notNull(),
  instructorEmail: varchar("instructor_email", { length: 160 }).notNull(),
  color: varchar("color", { length: 24 }).notNull().default("violet"),
  credits: integer("credits").notNull().default(3),
  schedule: varchar("schedule", { length: 120 }).notNull(),
  room: varchar("room", { length: 60 }).notNull(),
  capacity: integer("capacity").notNull().default(40),
  enrolled: integer("enrolled").notNull().default(0),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  description: text("description").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const attendance = pgTable(
  "attendance",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    attendanceDate: date("attendance_date").notNull(),
    status: varchar("status", { length: 20 }).notNull(),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("attendance_unique_record_idx").on(
      table.studentId,
      table.courseId,
      table.attendanceDate,
    ),
  ],
);

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  method: varchar("method", { length: 32 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("paid"),
  reference: varchar("reference", { length: 60 }).notNull(),
  paidAt: date("paid_at").notNull(),
  description: text("description").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description").notNull(),
  eventDate: date("event_date").notNull(),
  startTime: varchar("start_time", { length: 12 }).notNull(),
  endTime: varchar("end_time", { length: 12 }).notNull(),
  location: varchar("location", { length: 120 }).notNull(),
  category: varchar("category", { length: 40 }).notNull(),
  color: varchar("color", { length: 24 }).notNull().default("violet"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  type: varchar("type", { length: 32 }).notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const schoolSettings = pgTable("school_settings", {
  id: integer("id").primaryKey().default(1),
  schoolName: varchar("school_name", { length: 160 }).notNull().default("Northstar Academy"),
  email: varchar("email", { length: 160 }).notNull().default("admin@northstar.edu"),
  phone: varchar("phone", { length: 32 }).notNull().default("+1 (555) 100-2026"),
  address: text("address").notNull().default("128 Education Lane, Springfield"),
  academicYear: varchar("academic_year", { length: 24 }).notNull().default("2026–2027"),
  currency: varchar("currency", { length: 12 }).notNull().default("USD"),
  timezone: varchar("timezone", { length: 64 }).notNull().default("America/New_York"),
  attendanceThreshold: integer("attendance_threshold").notNull().default(85),
  feeDueDay: integer("fee_due_day").notNull().default(10),
  emailNotifications: integer("email_notifications").notNull().default(1),
  smsNotifications: integer("sms_notifications").notNull().default(0),
  weeklyReports: integer("weekly_reports").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Student = typeof students.$inferSelect;
export type Course = typeof courses.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type SchoolEvent = typeof events.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type Attendance = typeof attendance.$inferSelect;

export const authUsers = pgTable(
  "auth_users",
  {
    id: serial("id").primaryKey(),
    email: varchar("email", { length: 160 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    role: varchar("role", { length: 20 }).notNull().default("student"),
    title: varchar("title", { length: 120 }).notNull().default(""),
    avatarColor: varchar("avatar_color", { length: 24 }).notNull().default("violet"),
    studentId: integer("student_id").references(() => students.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("auth_users_email_idx").on(table.email)],
);

export const enrollments = pgTable(
  "enrollments",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 20 }).notNull().default("enrolled"),
    enrolledAt: date("enrolled_at").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("enrollments_unique_idx").on(table.studentId, table.courseId)],
);

export const grades = pgTable(
  "grades",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    assignment: varchar("assignment", { length: 120 }).notNull(),
    score: integer("score").notNull(),
    maxScore: integer("max_score").notNull().default(100),
    term: varchar("term", { length: 32 }).notNull().default("Term 1"),
    feedback: text("feedback").notNull().default(""),
    recordedBy: varchar("recorded_by", { length: 160 }).notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("grades_unique_idx").on(
      table.studentId,
      table.courseId,
      table.assignment,
      table.term,
    ),
  ],
);

export type AuthUser = typeof authUsers.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
export type Grade = typeof grades.$inferSelect;
