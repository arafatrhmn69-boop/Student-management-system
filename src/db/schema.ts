import { sql } from "drizzle-orm";
import {
  date,
  integer,
  check,
  index,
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
  (table) => [
    uniqueIndex("students_student_id_idx").on(table.studentId),
    index("students_status_grade_idx").on(table.status, table.grade, table.id),
    index("students_name_idx").on(table.lastName, table.firstName),
    check("students_fees_nonnegative_check", sql`${table.totalFees} >= 0 AND ${table.paidFees} >= 0 AND ${table.paidFees} <= ${table.totalFees}`),
    check("students_status_check", sql`${table.status} IN ('active', 'inactive', 'graduated', 'transferred')`),
  ],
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
}, (table) => [
  index("courses_status_idx").on(table.status),
  index("courses_instructor_email_idx").on(table.instructorEmail),
  check("courses_capacity_check", sql`${table.capacity} > 0 AND ${table.credits} > 0`),
  check("courses_status_check", sql`${table.status} IN ('active', 'inactive', 'archived')`),
]);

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
    uniqueIndex("attendance_unique_record_idx").on(table.studentId, table.courseId, table.attendanceDate),
    index("attendance_course_date_idx").on(table.courseId, table.attendanceDate),
    index("attendance_student_date_idx").on(table.studentId, table.attendanceDate),
    check("attendance_status_check", sql`${table.status} IN ('present', 'late', 'absent', 'excused')`),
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
}, (table) => [
  index("payments_student_paid_idx").on(table.studentId, table.paidAt),
  index("payments_paid_at_idx").on(table.paidAt),
  check("payments_amount_positive_check", sql`${table.amount} > 0`),
  check("payments_status_check", sql`${table.status} IN ('paid', 'partial', 'pending', 'refunded')`),
]);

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
}, (table) => [
  index("events_date_idx").on(table.eventDate),
  check("events_time_order_check", sql`${table.startTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND ${table.endTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND ${table.endTime} > ${table.startTime}`),
]);

export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  type: varchar("type", { length: 32 }).notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("activities_created_at_idx").on(table.createdAt)]);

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
}, (table) => [
  check("school_settings_id_singleton_check", sql`${table.id} = 1`),
  check("school_settings_ranges_check", sql`${table.attendanceThreshold} BETWEEN 0 AND 100 AND ${table.feeDueDay} BETWEEN 1 AND 31`),
]);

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
  (table) => [
    uniqueIndex("auth_users_email_idx").on(table.email),
    index("auth_users_role_status_idx").on(table.role, table.status),
    check("auth_users_role_check", sql`${table.role} IN ('admin', 'teacher', 'student')`),
    check("auth_users_status_check", sql`${table.status} IN ('active', 'inactive')`),
  ],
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
  (table) => [
    uniqueIndex("enrollments_unique_idx").on(table.studentId, table.courseId),
    index("enrollments_course_status_idx").on(table.courseId, table.status, table.studentId),
    check("enrollments_status_check", sql`${table.status} IN ('enrolled', 'dropped', 'completed')`),
  ],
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
    uniqueIndex("grades_unique_idx").on(table.studentId, table.courseId, table.assignment, table.term),
    index("grades_course_term_idx").on(table.courseId, table.term),
    index("grades_student_updated_idx").on(table.studentId, table.updatedAt),
    check("grades_score_range_check", sql`${table.maxScore} > 0 AND ${table.score} >= 0 AND ${table.score} <= ${table.maxScore}`),
  ],
);

export type AuthUser = typeof authUsers.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
export type Grade = typeof grades.$inferSelect;
