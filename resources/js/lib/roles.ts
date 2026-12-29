export const ROLES = ["admin", "teacher", "student"] as const;

export type Role = (typeof ROLES)[number];

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  title: string;
  avatarColor: string;
  /** Linked student record for the student portal. */
  studentId: number | null;
  /** Account status — inactive accounts are blocked from signing in. */
  status?: "active" | "inactive" | string;
  /** Permission keys granted to this user (admins implicitly have every key). */
  permissions?: string[];
};

export type DemoCredential = {
  role: Role;
  name: string;
  title: string;
  email: string;
  password: string;
  blurb: string;
  highlights: string[];
};

/** Seeded demo accounts, surfaced on the login screen so the app can be explored instantly. */
export const DEMO_CREDENTIALS: DemoCredential[] = [
  {
    role: "admin",
    name: "Alex Morgan",
    title: "School Administrator",
    email: "admin@northstar.edu",
    password: "admin123",
    blurb: "Full control of the school workspace — people, curriculum, finance, and reporting.",
    highlights: ["Manage students & staff", "Oversee fees and reports", "Configure the workspace"],
  },
  {
    role: "teacher",
    name: "Dr. Sarah Mitchell",
    title: "Mathematics Faculty",
    email: "teacher@northstar.edu",
    password: "teacher123",
    blurb: "Your teaching cockpit — take the register, review your classes, and publish grades.",
    highlights: ["Mark daily attendance", "Manage assigned courses", "Update student grades"],
  },
  {
    role: "student",
    name: "Olivia Rhye",
    title: "Grade 10 · Section A",
    email: "student@northstar.edu",
    password: "student123",
    blurb: "Your personal school portal — attendance, fees, courses, and what's coming up.",
    highlights: ["See your attendance", "Track fee balance", "Follow upcoming events"],
  },
];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function roleLabel(role: Role) {
  return role === "admin" ? "Administrator" : role === "teacher" ? "Teacher" : "Student";
}

/** Landing page for each role after sign in. */
export function homePageFor(role: Role) {
  return role === "teacher" ? "/teacher" : role === "student" ? "/student" : "/admin";
}
