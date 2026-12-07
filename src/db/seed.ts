import { count } from "drizzle-orm";
import { db } from "@/db";
import { activities, attendance, courses, events, payments, students } from "@/db/schema";

const avatarColors = ["violet", "blue", "green", "amber", "rose", "cyan"];

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function daysFromNow(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

const studentProfiles = [
  ["Olivia", "Rhye", "olivia.rhye@northstar.edu", "Grade 10", "A"],
  ["Phoenix", "Baker", "phoenix.baker@northstar.edu", "Grade 11", "B"],
  ["Lana", "Steiner", "lana.steiner@northstar.edu", "Grade 9", "A"],
  ["Demi", "Wilkinson", "demi.wilkinson@northstar.edu", "Grade 12", "C"],
  ["Drew", "Cano", "drew.cano@northstar.edu", "Grade 10", "B"],
  ["Natali", "Craig", "natali.craig@northstar.edu", "Grade 11", "A"],
  ["Orlando", "Diggs", "orlando.diggs@northstar.edu", "Grade 9", "C"],
  ["Andi", "Lane", "andi.lane@northstar.edu", "Grade 12", "A"],
  ["Kate", "Morrison", "kate.morrison@northstar.edu", "Grade 10", "B"],
  ["Koray", "Okumus", "koray.okumus@northstar.edu", "Grade 11", "C"],
  ["Mia", "Chen", "mia.chen@northstar.edu", "Grade 9", "A"],
  ["Noah", "Williams", "noah.williams@northstar.edu", "Grade 12", "B"],
  ["Ava", "Thompson", "ava.thompson@northstar.edu", "Grade 10", "A"],
  ["Liam", "Anderson", "liam.anderson@northstar.edu", "Grade 11", "B"],
  ["Sophia", "Martinez", "sophia.martinez@northstar.edu", "Grade 9", "C"],
  ["Ethan", "Taylor", "ethan.taylor@northstar.edu", "Grade 12", "A"],
  ["Isabella", "Moore", "isabella.moore@northstar.edu", "Grade 10", "B"],
  ["Mason", "Jackson", "mason.jackson@northstar.edu", "Grade 11", "A"],
  ["Amelia", "Martin", "amelia.martin@northstar.edu", "Grade 9", "B"],
  ["Lucas", "Lee", "lucas.lee@northstar.edu", "Grade 12", "C"],
  ["Harper", "Perez", "harper.perez@northstar.edu", "Grade 10", "A"],
  ["Elijah", "Thompson", "elijah.thompson@northstar.edu", "Grade 11", "B"],
  ["Evelyn", "White", "evelyn.white@northstar.edu", "Grade 9", "A"],
  ["James", "Harris", "james.harris@northstar.edu", "Grade 12", "B"],
  ["Aria", "Clark", "aria.clark@northstar.edu", "Grade 10", "C"],
  ["Benjamin", "Lewis", "benjamin.lewis@northstar.edu", "Grade 11", "A"],
  ["Ella", "Robinson", "ella.robinson@northstar.edu", "Grade 9", "B"],
  ["Henry", "Walker", "henry.walker@northstar.edu", "Grade 12", "A"],
  ["Scarlett", "Young", "scarlett.young@northstar.edu", "Grade 10", "B"],
  ["Alexander", "Allen", "alexander.allen@northstar.edu", "Grade 11", "C"],
  ["Grace", "King", "grace.king@northstar.edu", "Grade 9", "A"],
  ["Daniel", "Wright", "daniel.wright@northstar.edu", "Grade 12", "B"],
] as const;

const courseProfiles = [
  ["Mathematics", "MATH-101", "Dr. Sarah Mitchell", "violet", "Mon, Wed · 09:00", "Room 204", 42, 36],
  ["English Literature", "ENG-201", "Prof. James Wilson", "blue", "Tue, Thu · 10:30", "Room 108", 38, 31],
  ["Physics", "PHY-301", "Dr. Emily Carter", "cyan", "Mon, Wed · 11:00", "Science Lab 2", 32, 28],
  ["Computer Science", "CS-210", "Michael Roberts", "green", "Tue, Thu · 13:00", "Tech Lab 1", 36, 34],
  ["History", "HIST-110", "Dr. Amanda Brooks", "amber", "Fri · 09:30", "Room 302", 40, 27],
  ["Biology", "BIO-150", "Dr. Kevin Patel", "rose", "Mon, Thu · 14:00", "Science Lab 1", 34, 29],
  ["Art & Design", "ART-100", "Sofia Rodriguez", "violet", "Wed · 14:30", "Art Studio", 24, 19],
  ["Physical Education", "PE-100", "Coach Marcus Lee", "green", "Tue, Fri · 08:00", "Sports Complex", 48, 41],
] as const;

const globalForSeed = globalThis as typeof globalThis & {
  __northstarSeedPromise?: Promise<void>;
};

async function runSeed() {
  const [existing] = await db.select({ value: count() }).from(students);
  if ((existing?.value ?? 0) > 0) return;

  const insertedCourses = await db
    .insert(courses)
    .values(
      courseProfiles.map(([name, code, instructor, color, schedule, room, capacity, enrolled]) => ({
        name,
        code,
        instructor,
        instructorEmail: `${instructor.toLowerCase().replace(/[^a-z]+/g, ".").replace(/\.$/, "")}@northstar.edu`,
        color,
        credits: code.startsWith("PE") || code.startsWith("ART") ? 2 : 3,
        schedule,
        room,
        capacity,
        enrolled,
        status: "active",
        description: `A comprehensive ${name.toLowerCase()} program focused on practical learning, critical thinking, and academic excellence.`,
      })),
    )
    .returning();

  const insertedStudents = await db
    .insert(students)
    .values(
      studentProfiles.map(([firstName, lastName, email, grade, section], index) => {
        const totalFees = grade === "Grade 12" ? 2400 : 1800;
        const feePattern = index % 7;
        const paidFees = feePattern === 0 ? Math.round(totalFees * 0.45) : feePattern < 3 ? totalFees : Math.round(totalFees * 0.75);
        return {
          studentId: `STU-2026-${String(index + 1).padStart(3, "0")}`,
          firstName,
          lastName,
          email,
          phone: `+1 (555) ${String(210 + index).padStart(3, "0")}-${String(8400 + index * 17).padStart(4, "0")}`,
          gender: index % 2 === 0 ? "Female" : "Male",
          dateOfBirth: `${2008 + (index % 5)}-${String((index % 12) + 1).padStart(2, "0")}-${String((index % 24) + 1).padStart(2, "0")}`,
          grade,
          section,
          status: index === 29 || index === 31 ? "inactive" : "active",
          address: `${120 + index * 7} Maple Avenue, Springfield`,
          guardianName: `${index % 2 === 0 ? "Robert" : "Susan"} ${lastName}`,
          guardianPhone: `+1 (555) ${String(310 + index).padStart(3, "0")}-${String(9200 + index * 13).padStart(4, "0")}`,
          enrollmentDate: daysFromNow(-(index * 6 + 4)),
          totalFees,
          paidFees,
          avatarColor: avatarColors[index % avatarColors.length],
          notes: index % 4 === 0 ? "Honor roll student and active club member." : "",
        };
      }),
    )
    .returning();

  const attendanceRows: (typeof attendance.$inferInsert)[] = [];
  for (let dayOffset = 1; dayOffset <= 7; dayOffset += 1) {
    const date = new Date();
    date.setDate(date.getDate() - dayOffset);
    if (date.getDay() === 0 || date.getDay() === 6) continue;
    insertedStudents.forEach((student, studentIndex) => {
      const course = insertedCourses[(studentIndex + dayOffset) % insertedCourses.length];
      const marker = (studentIndex * 3 + dayOffset) % 17;
      const status = marker === 0 ? "absent" : marker < 4 ? "late" : "present";
      attendanceRows.push({
        studentId: student.id,
        courseId: course.id,
        attendanceDate: isoDate(date),
        status,
        note: status === "late" ? "Arrived 10 minutes after class started." : "",
      });
    });
  }
  await db.insert(attendance).values(attendanceRows);

  const paymentRows: (typeof payments.$inferInsert)[] = [];
  insertedStudents.forEach((student, index) => {
    if (student.paidFees > 0) {
      paymentRows.push({
        studentId: student.id,
        amount: student.paidFees,
        method: ["Credit Card", "Bank Transfer", "Cash", "Online"][index % 4],
        status: student.paidFees === student.totalFees ? "paid" : "partial",
        reference: `PAY-${26000 + index}`,
        paidAt: daysFromNow(-(index % 18)),
        description: `Tuition fee payment for ${student.grade}`,
      });
    }
  });
  await db.insert(payments).values(paymentRows);

  await db.insert(events).values([
    {
      title: "Parent–teacher conference",
      description: "Meet faculty and discuss student progress for the current term.",
      eventDate: daysFromNow(2),
      startTime: "09:00",
      endTime: "15:00",
      location: "Main Auditorium",
      category: "Meeting",
      color: "violet",
    },
    {
      title: "Science & innovation fair",
      description: "Student projects, live experiments, and awards ceremony.",
      eventDate: daysFromNow(5),
      startTime: "10:00",
      endTime: "16:00",
      location: "Science Wing",
      category: "Academic",
      color: "cyan",
    },
    {
      title: "Inter-school basketball",
      description: "Northstar Lions take on Riverside High in the regional semifinal.",
      eventDate: daysFromNow(8),
      startTime: "15:30",
      endTime: "18:00",
      location: "Sports Complex",
      category: "Sports",
      color: "amber",
    },
    {
      title: "Spring arts showcase",
      description: "An evening of music, visual art, and student performances.",
      eventDate: daysFromNow(12),
      startTime: "17:00",
      endTime: "20:00",
      location: "Arts Center",
      category: "Cultural",
      color: "rose",
    },
  ]);

  await db.insert(activities).values([
    { type: "student", title: "New student enrolled", description: "Grace King was enrolled in Grade 9, Section A.", createdAt: new Date(Date.now() - 12 * 60 * 1000) },
    { type: "payment", title: "Fee payment received", description: "Olivia Rhye completed a $1,800 tuition payment.", createdAt: new Date(Date.now() - 48 * 60 * 1000) },
    { type: "course", title: "Course schedule updated", description: "Computer Science moved to Tech Lab 1.", createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
    { type: "attendance", title: "Attendance synchronized", description: "Today’s attendance was updated for 6 courses.", createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000) },
    { type: "event", title: "New event published", description: "Parent–teacher conference added to the calendar.", createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000) },
  ]);
}

export async function ensureSeed() {
  if (!globalForSeed.__northstarSeedPromise) {
    globalForSeed.__northstarSeedPromise = runSeed().catch((error) => {
      globalForSeed.__northstarSeedPromise = undefined;
      throw error;
    });
  }
  await globalForSeed.__northstarSeedPromise;
}
