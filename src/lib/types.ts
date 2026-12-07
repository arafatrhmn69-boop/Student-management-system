import type {
  Activity,
  Attendance,
  Course,
  Payment,
  SchoolEvent,
  Student,
} from "@/db/schema";

export type StudentData = Omit<Student, "createdAt"> & { createdAt: string };
export type CourseData = Omit<Course, "createdAt"> & { createdAt: string };
export type PaymentData = Omit<Payment, "createdAt"> & {
  createdAt: string;
  studentName?: string;
  studentCode?: string;
};
export type EventData = Omit<SchoolEvent, "createdAt"> & { createdAt: string };
export type ActivityData = Omit<Activity, "createdAt"> & { createdAt: string };
export type AttendanceData = Omit<Attendance, "createdAt"> & {
  createdAt: string;
  studentName?: string;
  studentCode?: string;
  courseName?: string;
};

export type DashboardStats = {
  totalStudents: number;
  activeStudents: number;
  totalCourses: number;
  attendanceRate: number;
  feeCollectionRate: number;
  totalFees: number;
  collectedFees: number;
  pendingFees: number;
  newEnrollments: number;
};

export type TrendPoint = {
  label: string;
  students: number;
  attendance: number;
};

export type DashboardData = {
  stats: DashboardStats;
  recentStudents: StudentData[];
  upcomingEvents: EventData[];
  recentActivities: ActivityData[];
  enrollmentTrend: TrendPoint[];
  gradeDistribution: { label: string; value: number; color: string }[];
  attendanceBreakdown: { present: number; late: number; absent: number };
  attendanceTrend: { label: string; value: number }[];
};

export type PageKey =
  | "overview"
  | "students"
  | "courses"
  | "attendance"
  | "fees"
  | "calendar"
  | "reports"
  | "settings";
