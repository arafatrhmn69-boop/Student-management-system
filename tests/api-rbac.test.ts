import test from "node:test";
import assert from "node:assert/strict";
import { canAccessStudent, hasRoleAccess } from "../src/lib/access-control";
import { attendanceCreateSchema, eventUpdateSchema, idParamSchema, paymentCreateSchema, studentCreateSchema, studentUpdateSchema } from "../src/lib/validation";
import type { SessionUser } from "../src/lib/roles";

const admin: SessionUser = { id: 1, name: "Admin", email: "admin@example.test", role: "admin", title: "", avatarColor: "violet", studentId: null };
const teacher: SessionUser = { id: 2, name: "Teacher", email: "teacher@example.test", role: "teacher", title: "", avatarColor: "blue", studentId: null };
const student: SessionUser = { id: 3, name: "Student", email: "student@example.test", role: "student", title: "", avatarColor: "green", studentId: 33 };

test("API role guard allows only explicitly permitted roles", () => {
  assert.equal(hasRoleAccess(admin, ["admin"]), true);
  assert.equal(hasRoleAccess(teacher, ["admin", "teacher"]), true);
  assert.equal(hasRoleAccess(student, ["admin", "teacher"]), false);
  assert.equal(hasRoleAccess(null, ["admin", "teacher", "student"]), false);
});

test("student resource policy scopes students to self and teacher rosters", () => {
  assert.equal(canAccessStudent(admin, 900, [], []), true);
  assert.equal(canAccessStudent(student, 33, [], []), true);
  assert.equal(canAccessStudent(student, 34, [], []), false);
  assert.equal(canAccessStudent(teacher, 34, [10, 20], [20, 30]), true);
  assert.equal(canAccessStudent(teacher, 35, [10], [20]), false);
});

test("student API schemas reject invalid and ledger-breaking payloads", () => {
  const valid = { firstName: "Jamie", lastName: "Lee", email: "jamie@example.test", grade: "Grade 9", totalFees: 1000, paidFees: 1000 };
  assert.equal(studentCreateSchema.safeParse(valid).success, true);
  assert.equal(studentCreateSchema.safeParse({ ...valid, email: "not-an-email" }).success, false);
  assert.equal(studentCreateSchema.safeParse({ ...valid, totalFees: 100, paidFees: 101 }).success, false);
  assert.equal(studentUpdateSchema.safeParse({ paidFees: 20 }).success, false);
});

test("resource ID and event update API schemas validate path and time fields", () => {
  assert.equal(idParamSchema.safeParse("42").success, true);
  assert.equal(idParamSchema.safeParse("0").success, false);
  assert.equal(eventUpdateSchema.safeParse({ title: "Field trip" }).success, true);
  assert.equal(eventUpdateSchema.safeParse({ startTime: "15:00", endTime: "09:00" }).success, false);
});

test("attendance and payment API schemas reject invalid values", () => {
  const attendance = { courseId: 4, date: "2026-12-12", records: [{ studentId: 2, status: "present" }] };
  assert.equal(attendanceCreateSchema.safeParse(attendance).success, true);
  assert.equal(attendanceCreateSchema.safeParse({ ...attendance, records: [{ studentId: 2, status: "holiday" }] }).success, false);
  assert.equal(paymentCreateSchema.safeParse({ studentId: 2, amount: 50, method: "Cash" }).success, true);
  assert.equal(paymentCreateSchema.safeParse({ studentId: 2, amount: -50, method: "Cash" }).success, false);
});
