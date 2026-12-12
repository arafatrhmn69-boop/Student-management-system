import { z } from "zod";

const boundedText = (max: number, min = 0) => z.string().trim().min(min).max(max);
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}, "Use a valid YYYY-MM-DD date.");
const positiveId = z.coerce.number().int().positive();
const optionalSearch = z.string().trim().max(120).optional().default("");
const studentStatus = z.enum(["active", "inactive", "graduated", "transferred"]);
const courseStatus = z.enum(["active", "inactive", "archived"]);
const attendanceStatus = z.enum(["present", "late", "absent", "excused"]);
const color = z.enum(["violet", "blue", "green", "amber", "rose", "cyan"]);

export const loginSchema = z.object({ email: z.string().trim().email().max(160).transform((v) => v.toLowerCase()), password: z.string().min(1).max(256), role: z.enum(["admin", "teacher", "student"]).optional() }).strict();
export const studentQuerySchema = z.object({ search: optionalSearch, grade: z.string().trim().max(40).optional().default(""), status: z.union([studentStatus, z.literal("")]).optional().default(""), page: z.coerce.number().int().min(1).max(1_000_000).optional().default(1), limit: z.coerce.number().int().min(1).max(50).optional().default(8) }).strict();
export const studentCreateSchema = z.object({ firstName: boundedText(80, 1), lastName: boundedText(80, 1), email: z.string().trim().email().max(160).transform(v => v.toLowerCase()), phone: boundedText(32).optional().default("+1 (555) 000-0000"), gender: boundedText(20).optional().default("Female"), dateOfBirth: dateSchema.optional().default("2009-01-01"), grade: boundedText(40, 1), section: boundedText(20).optional().default("A"), status: studentStatus.optional().default("active"), address: boundedText(4000).optional().default("Address not provided"), guardianName: boundedText(120).optional(), guardianPhone: boundedText(32).optional().default("+1 (555) 000-0000"), enrollmentDate: dateSchema.optional(), totalFees: z.coerce.number().int().min(0).max(2_000_000_000).optional().default(1800), paidFees: z.coerce.number().int().min(0).max(2_000_000_000).optional().default(0), notes: boundedText(10000).optional().default("") }).strict().refine(value => value.paidFees <= value.totalFees, { path: ["paidFees"], message: "Paid fees cannot exceed total fees." });
export const courseQuerySchema = z.object({ search: optionalSearch, status: z.union([courseStatus, z.literal("")]).optional().default("") }).strict();
export const courseCreateSchema = z.object({ name: boundedText(120, 1), code: boundedText(24, 1).transform(v => v.toUpperCase()), instructor: boundedText(120, 1), instructorEmail: z.union([z.string().trim().email().max(160), z.literal("")]).optional().default(""), color: color.optional().default("violet"), credits: z.coerce.number().int().min(1).max(30).optional().default(3), schedule: boundedText(120).optional().default("Schedule to be announced"), room: boundedText(60).optional().default("Room TBA"), capacity: z.coerce.number().int().min(1).max(10000).optional().default(40), enrolled: z.coerce.number().int().min(0).max(10000).optional().default(0), status: courseStatus.optional().default("active"), description: boundedText(10000).optional().default("") }).strict();
export const eventsQuerySchema = z.object({ upcoming: z.enum(["true", "false", "1", "0"]).optional() }).strict();
export const eventCreateSchema = z.object({ title: boundedText(160, 1), description: boundedText(10000).optional().default(""), eventDate: dateSchema, startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().default("09:00"), endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().default("10:00"), location: boundedText(120).optional().default("Location TBA"), category: boundedText(40).optional().default("Academic"), color: color.optional().default("violet") }).strict();
export const attendanceQuerySchema = z.object({ date: dateSchema.optional(), courseId: z.union([z.literal(""), z.coerce.number().int().positive()]).optional(), grade: z.string().trim().max(40).optional().default("") }).strict();
export const attendanceCreateSchema = z.object({ courseId: positiveId, date: dateSchema, records: z.array(z.object({ studentId: positiveId, status: attendanceStatus, note: boundedText(2000).optional().default("") }).strict()).min(1).max(500) }).strict().refine(value => new Set(value.records.map(row => row.studentId)).size === value.records.length, "Duplicate student records are not allowed.");
export const paymentsQuerySchema = z.object({ search: optionalSearch, status: z.union([z.enum(["paid", "partial", "pending", "refunded"]), z.literal("")]).optional().default("") }).strict();
export const paymentCreateSchema = z.object({ studentId: positiveId, amount: z.coerce.number().int().positive().max(2_000_000_000), method: boundedText(32, 1), reference: boundedText(60).optional().default(""), paidAt: dateSchema.optional(), description: boundedText(2000).optional().default("Tuition fee payment") }).strict();
export const settingsPatchSchema = z.object({ schoolName: boundedText(160).optional(), email: z.string().trim().email().max(160).optional(), phone: boundedText(32).optional(), address: boundedText(4000).optional(), academicYear: boundedText(24).optional(), currency: z.string().trim().regex(/^[A-Z]{3}$/).optional(), timezone: boundedText(64).optional(), attendanceThreshold: z.coerce.number().int().min(0).max(100).optional(), feeDueDay: z.coerce.number().int().min(1).max(31).optional(), emailNotifications: z.coerce.number().int().min(0).max(1).optional(), smsNotifications: z.coerce.number().int().min(0).max(1).optional(), weeklyReports: z.coerce.number().int().min(0).max(1).optional() }).strict().refine(value => Object.keys(value).length > 0, "Provide at least one setting to update.");

export function queryObject(url: string) { return Object.fromEntries(new URL(url).searchParams.entries()); }
export async function readJson(request: Request): Promise<unknown> {
  try { return await request.json(); } catch { return null; }
}
export function validationError(error: z.ZodError) { return Response.json({ error: "Invalid request data.", details: error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message })) }, { status: 400 }); }
