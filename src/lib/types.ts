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

export type GradeData = {
  id: number;
  studentId: number;
  courseId: number;
  assignment: string;
  score: number;
  maxScore: number;
  term: string;
  feedback: string;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
};

export type TeacherCourse = CourseData & {
  studentCount: number;
  attendanceRate: number;
  gradedCount: number;
  averageScore: number;
};

export type TeacherWorkspace = {
  courses: TeacherCourse[];
  stats: {
    courses: number;
    students: number;
    attendanceRate: number;
    gradesRecorded: number;
    pendingGrades: number;
  };
  todayAttendance: { courseId: number; courseName: string; taken: number; total: number }[];
  recentActivity: ActivityData[];
  upcomingEvents: EventData[];
};

export type StudentPortalCourse = CourseData & {
  average: number | null;
  letter: string;
  gradeCount: number;
  attendanceRate: number;
};

export type StudentPortal = {
  profile: StudentData | null;
  attendance: {
    overall: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
    total: number;
    threshold: number;
    byCourse: { id: number; name: string; code: string; rate: number; total: number }[];
    recent: AttendanceData[];
  };
  fees: {
    total: number;
    paid: number;
    balance: number;
    status: "paid" | "partial" | "pending";
    dueDay: number;
    currency: string;
    payments: PaymentData[];
  };
  courses: StudentPortalCourse[];
  grades: (GradeData & { courseName: string; courseCode: string })[];
  events: EventData[];
  activities: ActivityData[];
};
