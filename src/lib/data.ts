import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  attendance,
  courses,
  events,
  payments,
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
