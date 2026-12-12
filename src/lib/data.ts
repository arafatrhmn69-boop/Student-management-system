import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  attendance,
  courses,
  enrollments,
  events,
  grades,
  payments,
  schoolSettings,
  students,
} from "@/db/schema";
import type { DashboardData } from "@/lib/types";

const monthFormatter = new Intl.DateTimeFormat("en-US", { month: "short" });

export async function getDashboardData(): Promise<DashboardData> {
  const [studentRows, courseRows, attendanceRows, paymentRows, eventRows, activityRows] =
    await Promise.all([
      db.select().from(students).orderBy(desc(students.id)),
      db.select().from(courses).orderBy(asc(courses.id)),
      db.select().from(attendance),
      db.select().from(payments),
      db.select().from(events).orderBy(asc(events.eventDate)),
      db.select().from(activities).orderBy(desc(activities.createdAt)).limit(5),
    ]);

  const activeStudents = studentRows.filter((student) => student.status === "active").length;
  const totalFees = studentRows.reduce((sum, student) => sum + student.totalFees, 0);
  const collectedFees = studentRows.reduce((sum, student) => sum + student.paidFees, 0);
  const present = attendanceRows.filter((row) => row.status === "present").length;
  const late = attendanceRows.filter((row) => row.status === "late").length;
  const absent = attendanceRows.filter((row) => row.status === "absent").length;
  const attendanceTotal = attendanceRows.length || 1;
  const attendanceRate = Math.round(((present + late) / attendanceTotal) * 1000) / 10;

  const now = new Date();
  const trend: DashboardData["enrollmentTrend"] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const year = date.getFullYear();
    const month = date.getMonth();
    const monthlyStudents = studentRows.filter((student) => {
      const enrolled = new Date(`${student.enrollmentDate}T12:00:00`);
      return enrolled.getFullYear() === year && enrolled.getMonth() === month;
    }).length;
    const monthlyAttendance = attendanceRows.filter((row) => {
      const attended = new Date(`${row.attendanceDate}T12:00:00`);
      return attended.getFullYear() === year && attended.getMonth() === month;
    });
    const attendedCount = monthlyAttendance.filter((row) => row.status !== "absent").length;
    trend.push({
      label: monthFormatter.format(date),
      students: monthlyStudents,
      attendance: monthlyAttendance.length
        ? Math.round((attendedCount / monthlyAttendance.length) * 100)
        : 0,
    });
  }

  const grades = ["Grade 9", "Grade 10", "Grade 11", "Grade 12"];
  const gradeColors = ["#7c5cfc", "#4f8cff", "#2fc6a2", "#ffb84d"];
  const gradeDistribution = grades.map((grade, index) => ({
    label: grade,
    value: studentRows.filter((student) => student.grade === grade).length,
    color: gradeColors[index],
  }));

  const attendanceTrend = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = date.toISOString().slice(0, 10);
    const dayRows = attendanceRows.filter((row) => row.attendanceDate === key);
    const value = dayRows.length
      ? Math.round(
          (dayRows.filter((row) => row.status !== "absent").length / dayRows.length) * 100,
        )
      : 0;
    return {
      label: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date),
      value,
    };
  });

  const upcomingEvents = eventRows
    .filter((event) => event.eventDate >= now.toISOString().slice(0, 10))
    .slice(0, 4)
    .map((event) => ({ ...event, createdAt: event.createdAt.toISOString() }));

  return {
    stats: {
      totalStudents: studentRows.length,
      activeStudents,
      totalCourses: courseRows.filter((course) => course.status === "active").length,
      attendanceRate,
      feeCollectionRate: totalFees ? Math.round((collectedFees / totalFees) * 1000) / 10 : 0,
      totalFees,
      collectedFees,
      pendingFees: totalFees - collectedFees,
      newEnrollments: trend[trend.length - 1]?.students ?? 0,
    },
    recentStudents: studentRows.slice(0, 5).map((student) => ({
      ...student,
      createdAt: student.createdAt.toISOString(),
    })),
    upcomingEvents,
    recentActivities: activityRows.map((activity) => ({
      ...activity,
      createdAt: activity.createdAt.toISOString(),
    })),
    enrollmentTrend: trend,
    gradeDistribution,
    attendanceBreakdown: { present, late, absent },
    attendanceTrend,
  };
}

export async function logActivity(type: string, title: string, description: string) {
  await db.insert(activities).values({ type, title, description });
}

/* ------------------------------------------------------------------ */
/* Role workspaces                                                     */
/* ------------------------------------------------------------------ */

const attendanceRateOf = (rows: { status: string }[]) => {
  if (!rows.length) return 0;
  const attended = rows.filter((row) => row.status === "present" || row.status === "late").length;
  return Math.round((attended / rows.length) * 1000) / 10;
};

const attendanceStatusOf = (row: { status: string }): "present" | "late" | "absent" | "excused" =>
  row.status === "late" || row.status === "absent" || row.status === "excused"
    ? row.status
    : "present";

export function letterGrade(percentage: number | null) {
  if (percentage === null) return "—";
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "B";
  if (percentage >= 70) return "C";
  if (percentage >= 60) return "D";
  return "F";
}

/** Courses assigned to a teacher (matched on the instructor email or name). */
export async function getTeacherWorkspace(email: string, name: string) {
  const today = new Date().toISOString().slice(0, 10);
  const [courseRows, attendanceRows, gradeRows, enrollmentRows, eventRows] =
    await Promise.all([
      db.select().from(courses).orderBy(asc(courses.id)),
      db.select().from(attendance),
      db.select().from(grades),
      db.select().from(enrollments),
      db.select().from(events).orderBy(asc(events.eventDate)),
      db.select().from(activities).orderBy(desc(activities.createdAt)).limit(6),
    ]);

  const normalizedEmail = email.toLowerCase();
  const normalizedName = name.toLowerCase();
  const assigned = courseRows.filter(
    (course) =>
      course.instructorEmail.toLowerCase() === normalizedEmail ||
      course.instructor.toLowerCase() === normalizedName,
  );
  const assignedIds = new Set(assigned.map((course) => course.id));
  const assignedEnrollments = enrollmentRows.filter(
    (row) => assignedIds.has(row.courseId) && row.status === "enrolled",
  );
  const enrolledIds = new Set<number>(assignedEnrollments.map((row) => row.studentId));

  const courseSummaries = assigned.map((course) => {
    const courseAttendance = attendanceRows.filter((row) => row.courseId === course.id);
    const courseGrades = gradeRows.filter((row) => row.courseId === course.id);
    const average = courseGrades.length
      ? Math.round(
          (courseGrades.reduce((sum, row) => sum + row.score / (row.maxScore || 100), 0) /
            courseGrades.length) *
            1000,
        ) / 10
      : 0;
    return {
      id: course.id,
      name: course.name,
      code: course.code,
      instructor: course.instructor,
      instructorEmail: course.instructorEmail,
      color: course.color,
      credits: course.credits,
      schedule: course.schedule,
      room: course.room,
      capacity: course.capacity,
      enrolled: assignedEnrollments.filter((row) => row.courseId === course.id).length,
      status: course.status,
      description: course.description,
      createdAt: course.createdAt.toISOString(),
      studentCount: assignedEnrollments.filter((row) => row.courseId === course.id).length,
      attendanceRate: attendanceRateOf(courseAttendance),
      gradedCount: new Set(courseGrades.map((row) => row.studentId)).size,
      averageScore: average,
    };
  });

  const rosterSize = enrolledIds.size;
  const assignedAttendance = attendanceRows.filter((row) => assignedIds.has(row.courseId));
  const assignedGrades = gradeRows.filter((row) => assignedIds.has(row.courseId));
  const gradedStudents = new Set(assignedGrades.map((row) => row.studentId)).size;

  return {
    courses: courseSummaries,
    stats: {
      courses: assigned.length,
      students: rosterSize,
      attendanceRate: attendanceRateOf(assignedAttendance),
      gradesRecorded: assignedGrades.length,
      pendingGrades: Math.max(0, rosterSize * 3 - gradedStudents * 3),
    },
    todayAttendance: assigned.map((course) => {
      const taken = attendanceRows.filter(
        (row) => row.courseId === course.id && row.attendanceDate === today,
      ).length;
      return {
        courseId: course.id,
        courseName: course.name,
        taken,
        total: assignedEnrollments.filter((row) => row.courseId === course.id).length,
      };
    }),
    // Activity descriptions may contain records belonging to other students; do not expose globally scoped entries in teacher workspaces.
    recentActivity: [],
    upcomingEvents: eventRows
      .filter((event) => event.eventDate >= today)
      .slice(0, 4)
      .map((event) => ({ ...event, createdAt: event.createdAt.toISOString() })),
  };
}

/** Everything the student portal needs, scoped to a single student record. */
export async function getStudentPortal(studentId: number) {
  const today = new Date().toISOString().slice(0, 10);
  const [[profile], courseRows, attendanceRows, paymentRows, gradeRows, enrollmentRows, eventRows, activityRows, settingsRows] =
    await Promise.all([
      db.select().from(students).where(eq(students.id, studentId)).limit(1),
      db.select().from(courses).orderBy(asc(courses.id)),
      db.select().from(attendance).where(eq(attendance.studentId, studentId)).orderBy(desc(attendance.attendanceDate)),
      db.select().from(payments).where(eq(payments.studentId, studentId)).orderBy(desc(payments.paidAt)),
      db.select().from(grades).where(eq(grades.studentId, studentId)).orderBy(desc(grades.updatedAt)),
      db.select().from(enrollments).where(eq(enrollments.studentId, studentId)),
      db.select().from(events).orderBy(asc(events.eventDate)),
      db.select().from(activities).orderBy(desc(activities.createdAt)).limit(5),
      db.select().from(schoolSettings).where(eq(schoolSettings.id, 1)).limit(1),
    ]);

  if (!profile) return null;

  const settings = settingsRows[0];
  const courseById = new Map(courseRows.map((course) => [course.id, course]));
  const enrolledCourseIds = new Set(enrollmentRows.map((row) => row.courseId));
  // Fall back to the subjects this student has attendance for if enrollment seeding is absent.
  attendanceRows.forEach((row) => enrolledCourseIds.add(row.courseId));

  const present = attendanceRows.filter((row) => attendanceStatusOf(row) === "present").length;
  const late = attendanceRows.filter((row) => attendanceStatusOf(row) === "late").length;
  const absent = attendanceRows.filter((row) => attendanceStatusOf(row) === "absent").length;
  const excused = attendanceRows.filter((row) => attendanceStatusOf(row) === "excused").length;

  const byCourse = Array.from(enrolledCourseIds).map((courseId) => {
    const course = courseById.get(courseId);
    const courseAttendance = attendanceRows.filter((row) => row.courseId === courseId);
    return {
      id: courseId,
      name: course?.name ?? "Course",
      code: course?.code ?? "—",
      rate: attendanceRateOf(courseAttendance),
      total: courseAttendance.length,
    };
  });

  const portalCourses = Array.from(enrolledCourseIds)
    .map((courseId) => {
      const course = courseById.get(courseId);
      if (!course) return null;
      const courseGrades = gradeRows.filter((row) => row.courseId === courseId);
      const average = courseGrades.length
        ? Math.round(
            (courseGrades.reduce((sum, row) => sum + row.score / (row.maxScore || 100), 0) /
              courseGrades.length) *
              1000,
          ) / 10
        : null;
      return {
        ...course,
        createdAt: course.createdAt.toISOString(),
        average,
        letter: letterGrade(average),
        gradeCount: courseGrades.length,
        attendanceRate: attendanceRateOf(attendanceRows.filter((row) => row.courseId === courseId)),
      };
    })
    .filter((course): course is NonNullable<typeof course> => Boolean(course));

  const balance = Math.max(0, profile.totalFees - profile.paidFees);
  const feeStatus: "paid" | "partial" | "pending" =
    balance === 0 && profile.totalFees > 0 ? "paid" : profile.paidFees > 0 ? "partial" : "pending";

  return {
    profile: { ...profile, createdAt: profile.createdAt.toISOString() },
    attendance: {
      overall: attendanceRateOf(attendanceRows),
      present,
      late,
      absent,
      excused,
      total: attendanceRows.length,
      threshold: settings?.attendanceThreshold ?? 85,
      byCourse,
      recent: attendanceRows.slice(0, 8).map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
        courseName: courseById.get(row.courseId)?.name,
        courseCode: courseById.get(row.courseId)?.code,
        status: attendanceStatusOf(row),
      })),
    },
    fees: {
      total: profile.totalFees,
      paid: profile.paidFees,
      balance,
      status: feeStatus,
      dueDay: settings?.feeDueDay ?? 10,
      currency: settings?.currency ?? "USD",
      payments: paymentRows.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
        studentName: `${profile.firstName} ${profile.lastName}`,
        studentCode: profile.studentId,
      })),
    },
    courses: portalCourses,
    grades: gradeRows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      courseName: courseById.get(row.courseId)?.name ?? "Course",
      courseCode: courseById.get(row.courseId)?.code ?? "—",
    })),
    events: eventRows
      .filter((event) => event.eventDate >= today)
      .slice(0, 6)
      .map((event) => ({ ...event, createdAt: event.createdAt.toISOString() })),
    // Activity descriptions can include other students' details and are not scoped to this student.
    activities: [],
  };
}
