"use client";

import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Download,
  GraduationCap,
  LayoutDashboard,
  MapPin,
  Receipt,
  Sparkles,
  TrendingUp,
  Trophy,
  Wallet,
} from "lucide-react";
import type { StudentPortal } from "@/lib/types";
import type { SessionUser } from "@/lib/roles";
import { DashboardShell, type NavItem } from "@/components/shell/DashboardShell";
import { AttendanceDonut } from "@/components/charts";
import {
  Avatar,
  EmptyState,
  PageHeading,
  StatusBadge,
  formatCurrency,
  formatDate,
  timeAgo,
} from "@/components/ui";

type StudentPage = "overview" | "courses" | "attendance" | "fees" | "calendar";

const navigation: NavItem<StudentPage>[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "courses", label: "My courses", icon: BookOpen },
  { key: "attendance", label: "Attendance", icon: CalendarCheck2 },
  { key: "fees", label: "Fees", icon: Wallet },
  { key: "calendar", label: "Events", icon: CalendarDays },
];

const pageTitles: Record<StudentPage, string> = {
  overview: "My portal",
  courses: "My courses",
  attendance: "My attendance",
  fees: "Fees & payments",
  calendar: "Upcoming events",
};

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

function overallAverage(portal: StudentPortal) {
  const scored = portal.courses.filter((course) => course.average !== null);
  if (!scored.length) return null;
  return Math.round((scored.reduce((sum, course) => sum + (course.average ?? 0), 0) / scored.length) * 10) / 10;
}

export function StudentApp({ user, initialPortal }: { user: SessionUser; initialPortal: StudentPortal }) {
  const [page, setPage] = useState<StudentPage>(() => {
    const view = new URLSearchParams(window.location.search).get("view") as StudentPage | null;
    return view && view in pageTitles ? view : "overview";
  });
  const navigate = (next: StudentPage) => {
    setPage(next);
    window.history.replaceState(null, "", next === "overview" ? "/student" : `/student?view=${next}`);
  };
  const portal = initialPortal;
  const profile = portal.profile;

  return (
    <DashboardShell
      user={user}
      nav={navigation.map((item) =>
        item.key === "courses" ? { ...item, badge: portal.courses.length } : item,
      )}
      activePage={page}
      onNavigate={navigate}
      pageTitle={pageTitles[page]}
      breadcrumb="Student portal"
      activities={portal.activities}
      helpTitle="Need a hand?"
      helpCopy="Answers to the questions students ask most."
      helpOptions={[
        { icon: <CalendarCheck2 size={19} />, title: "Attendance questions", copy: `Your attendance target is ${portal.attendance.threshold}%. Contact your homeroom teacher if a mark looks wrong.` },
        { icon: <CircleDollarSign size={19} />, title: "Fees & receipts", copy: `Fees are due by the ${portal.fees.dueDay}th of each month. Download any receipt from the Fees page.` },
        { icon: <GraduationCap size={19} />, title: "Grades", copy: "Grades are published by your teachers and show up in My courses as soon as they are recorded." },
      ]}
    >
      {page === "overview" && <StudentOverview user={user} portal={portal} profileName={profile ? `${profile.firstName} ${profile.lastName}` : user.name} onNavigate={navigate} />}
      {page === "courses" && <StudentCourses portal={portal} />}
      {page === "attendance" && <StudentAttendance portal={portal} />}
      {page === "fees" && <StudentFees portal={portal} />}
      {page === "calendar" && <StudentEvents portal={portal} />}
    </DashboardShell>
  );
}

function StudentOverview({
  user,
  portal,
  profileName,
  onNavigate,
}: {
  user: SessionUser;
  portal: StudentPortal;
  profileName: string;
  onNavigate: (page: StudentPage) => void;
}) {
  const { attendance, fees, courses, events, profile } = portal;
  const average = overallAverage(portal);
  const attendanceTone = attendance.overall >= attendance.threshold ? "good" : attendance.overall >= attendance.threshold - 10 ? "warn" : "bad";
  const nextEvent = events[0];

  return (
    <div className="page-content overview-page">
      <PageHeading
        eyebrow={`${profile?.grade ?? ""}${profile?.section ? ` · Section ${profile.section}` : ""}${profile ? ` · ${profile.studentId}` : ""}`}
        title={`Good ${greeting()}, ${user.name.split(" ")[0]}`}
        description="Here’s your attendance, fees, courses, and what’s coming up this week."
        actions={<button className="button button-secondary" onClick={() => onNavigate("calendar")}><CalendarDays size={16} />My calendar</button>}
      />

      <section className="student-hero panel">
        <div className="student-hero-profile">
          <Avatar name={profileName} color={profile?.avatarColor ?? user.avatarColor} size="xl" />
          <div>
            <span className="student-hero-tag"><Sparkles size={13} />Student portal</span>
            <h2>{profileName}</h2>
            <p>{profile ? `${profile.grade} · Section ${profile.section} · ${profile.email}` : user.email}</p>
            <div className="student-hero-chips">
              <span><BookOpen size={13} />{courses.length} enrolled courses</span>
              <span><CalendarCheck2 size={13} />{attendance.total} classes tracked</span>
              <span><Trophy size={13} />{average !== null ? `${average}% average` : "Grades pending"}</span>
            </div>
          </div>
        </div>
        <div className="student-hero-next">
          <span className="student-hero-next-label">Next on the calendar</span>
          {nextEvent ? (
            <>
              <span className={`event-date event-${nextEvent.color}`}>
                <strong>{new Date(`${nextEvent.eventDate}T12:00:00`).getDate()}</strong>
                <small>{new Date(`${nextEvent.eventDate}T12:00:00`).toLocaleDateString("en-US", { month: "short" })}</small>
              </span>
              <div>
                <strong>{nextEvent.title}</strong>
                <span><Clock3 size={12} />{nextEvent.startTime} · {nextEvent.location}</span>
              </div>
            </>
          ) : <span className="student-hero-empty">Nothing scheduled</span>}
        </div>
      </section>

      <section className="kpi-grid student-kpi-grid">
        <article className={`kpi-card student-kpi student-kpi-${attendanceTone}`} onClick={() => onNavigate("attendance")}>
          <div className="kpi-top">
            <span className="kpi-icon icon-green"><CalendarCheck2 size={20} /></span>
            <span className={`trend-pill ${attendance.overall >= attendance.threshold ? "" : "trend-warn"}`}>
              {attendance.overall >= attendance.threshold ? <><ArrowUpRight size={12} />On target</> : <>Below target</>}
            </span>
          </div>
          <span className="kpi-label">Attendance</span>
          <div className="student-ring">
            <svg viewBox="0 0 84 84" aria-hidden="true">
              <circle cx="42" cy="42" r="34" />
              <circle cx="42" cy="42" r="34" style={{ strokeDasharray: `${(attendance.overall / 100) * 213.6} 213.6` }} />
            </svg>
            <strong>{attendance.overall}%</strong>
          </div>
          <span className="kpi-note">Target {attendance.threshold}% · {attendance.present + attendance.late} of {attendance.total} classes</span>
        </article>

        <article className="kpi-card student-kpi" onClick={() => onNavigate("fees")}>
          <div className="kpi-top">
            <span className="kpi-icon icon-amber"><Wallet size={20} /></span>
            <StatusBadge status={fees.status} />
          </div>
          <span className="kpi-label">Fee balance</span>
          <strong className="fee-kpi-value">{formatCurrency(fees.balance, fees.currency)}</strong>
          <div className="progress-track student-fee-track"><span style={{ width: `${fees.total ? Math.round((fees.paid / fees.total) * 100) : 0}%` }} /></div>
          <span className="kpi-note">{formatCurrency(fees.paid, fees.currency)} paid of {formatCurrency(fees.total, fees.currency)}</span>
        </article>

        <article className="kpi-card student-kpi" onClick={() => onNavigate("courses")}>
          <div className="kpi-top"><span className="kpi-icon icon-violet"><BookOpen size={20} /></span></div>
          <span className="kpi-label">Enrolled courses</span>
          <strong className="fee-kpi-value">{courses.length}</strong>
          <span className="kpi-note">{courses.map((course) => course.code).slice(0, 3).join(" · ") || "No courses yet"}</span>
        </article>

        <article className="kpi-card student-kpi" onClick={() => onNavigate("courses")}>
          <div className="kpi-top"><span className="kpi-icon icon-blue"><TrendingUp size={20} /></span></div>
          <span className="kpi-label">Current average</span>
          <strong className="fee-kpi-value">{average !== null ? `${average}%` : "—"}</strong>
          <span className="kpi-note">{portal.grades.length} assessment{portal.grades.length === 1 ? "" : "s"} recorded</span>
        </article>
      </section>

      <section className="dashboard-grid student-dashboard">
        <article className="panel student-courses-panel">
          <div className="panel-header"><div><h2>My courses</h2><p>Subjects you are enrolled in this term</p></div><button className="text-button" onClick={() => onNavigate("courses")}>View all<ArrowRight size={14} /></button></div>
          <div className="student-course-list">
            {courses.length ? courses.map((course) => (
              <button key={course.id} className="student-course-row" onClick={() => onNavigate("courses")}>
                <span className={`student-course-icon course-${course.color}`}><BookOpen size={17} /></span>
                <span className="student-course-info">
                  <strong>{course.name}</strong>
                  <small>{course.code} · {course.instructor} · {course.schedule}</small>
                </span>
                <span className="student-course-grades">
                  <span className="class-label">{course.average !== null ? `${course.average}%` : "—"}</span>
                  <span className={`grade-pill grade-${course.letter === "A" ? "a" : course.letter === "B" ? "b" : course.letter === "C" ? "c" : course.letter === "D" ? "d" : course.letter === "F" ? "f" : "none"}`}>{course.letter}</span>
                </span>
                <ChevronRight size={15} />
              </button>
            )) : <EmptyState icon={<BookOpen size={24} />} title="No courses yet" description="Your enrollment will appear here once it is confirmed." />}
          </div>
        </article>

        <article className="panel attendance-panel">
          <div className="panel-header"><div><h2>Attendance breakdown</h2><p>All recorded classes</p></div><CalendarCheck2 size={19} className="muted-icon" /></div>
          <AttendanceDonut data={{ present: attendance.present, late: attendance.late, absent: attendance.absent + attendance.excused }} />
          <div className={`attendance-summary ${attendanceTone === "good" ? "" : "summary-warn"}`}>
            <span className="summary-icon">{attendanceTone === "good" ? <CheckCircle2 size={17} /> : <TrendingUp size={17} />}</span>
            <div>
              <strong>{attendanceTone === "good" ? "Great attendance!" : "Attendance needs attention"}</strong>
              <p>{attendanceTone === "good" ? `You are above the ${attendance.threshold}% target.` : `Aim for ${attendance.threshold}% to stay in good standing.`}</p>
            </div>
          </div>
          <button className="panel-link" onClick={() => onNavigate("attendance")}>View attendance details<ArrowRight size={15} /></button>
        </article>

        <article className="panel events-panel">
          <div className="panel-header"><div><h2>Upcoming events</h2><p>School calendar highlights</p></div><button className="icon-button subtle" onClick={() => onNavigate("calendar")} aria-label="Open events"><CalendarDays size={18} /></button></div>
          <div className="event-list compact">
            {events.length ? events.slice(0, 4).map((event) => {
              const date = new Date(`${event.eventDate}T12:00:00`);
              return (
                <button className="event-item" key={event.id} onClick={() => onNavigate("calendar")}>
                  <span className={`event-date event-${event.color}`}><strong>{date.getDate()}</strong><small>{date.toLocaleDateString("en-US", { month: "short" })}</small></span>
                  <span className="event-info"><strong>{event.title}</strong><span><Clock3 size={12} />{event.startTime} · {event.location}</span></span>
                  <ChevronRight size={15} />
                </button>
              );
            }) : <EmptyState icon={<CalendarDays size={24} />} title="No upcoming events" description="Check back soon for new dates." />}
          </div>
          <button className="panel-link" onClick={() => onNavigate("calendar")}>Open calendar<ArrowRight size={15} /></button>
        </article>

        <article className="panel student-fee-panel">
          <div className="panel-header"><div><h2>Fee status</h2><p>Academic year 2026–2027</p></div><button className="text-button" onClick={() => onNavigate("fees")}>Details<ArrowRight size={14} /></button></div>
          <div className="student-fee-body">
            <div className="student-fee-ring" style={{ background: `conic-gradient(#7657f6 ${fees.total ? (fees.paid / fees.total) * 360 : 0}deg, #efecf8 0deg)` }}>
              <div><strong>{fees.total ? Math.round((fees.paid / fees.total) * 100) : 0}%</strong><span>paid</span></div>
            </div>
            <div className="student-fee-legend">
              <span><i className="legend-dot dot-violet" />Paid <strong>{formatCurrency(fees.paid, fees.currency)}</strong></span>
              <span><i className="legend-dot dot-amber" />Balance <strong>{formatCurrency(fees.balance, fees.currency)}</strong></span>
              <span><i className="legend-dot dot-gray" />Total <strong>{formatCurrency(fees.total, fees.currency)}</strong></span>
            </div>
          </div>
          <div className="student-fee-note"><Receipt size={15} />{fees.balance === 0 ? "All fees are settled. Thank you!" : `Next payment due by the ${fees.dueDay}th.`}</div>
        </article>

        <article className="panel activity-panel">
          <div className="panel-header"><div><h2>Recent activity</h2><p>Updates that involve you</p></div><span className="live-badge"><i />Live</span></div>
          <div className="activity-list">
            {portal.activities.length ? portal.activities.map((activity) => (
              <div className="activity-item" key={activity.id}>
                <span className={`activity-icon activity-${activity.type}`}><Sparkles size={16} /></span>
                <div><strong>{activity.title}</strong><p>{activity.description}</p></div>
                <time>{timeAgo(activity.createdAt)}</time>
              </div>
            )) : <EmptyState icon={<Sparkles size={24} />} title="Nothing new" description="Your activity feed will appear here." />}
          </div>
        </article>
      </section>
    </div>
  );
}

function StudentCourses({ portal }: { portal: StudentPortal }) {
  const average = overallAverage(portal);
  return (
    <div className="page-content">
      <PageHeading
        eyebrow="Enrollment"
        title="My courses"
        description="Every subject you are enrolled in, with your grades and attendance for each."
        actions={<span className="student-average-chip"><TrendingUp size={15} />Overall average <strong>{average !== null ? `${average}%` : "—"}</strong></span>}
      />
      {portal.courses.length ? (
        <section className="course-grid">
          {portal.courses.map((course) => (
            <article className={`course-card course-${course.color}`} key={course.id}>
              <div className="course-color-bar" />
              <div className="course-card-header">
                <span className="course-icon"><BookOpen size={20} /></span>
                <span className={`grade-pill grade-${course.letter === "A" ? "a" : course.letter === "B" ? "b" : course.letter === "C" ? "c" : course.letter === "D" ? "d" : course.letter === "F" ? "f" : "none"}`}>{course.average !== null ? `${course.average}%` : "—"}<em>{course.letter}</em></span>
              </div>
              <div className="course-title"><span>{course.code}</span><h3>{course.name}</h3></div>
              <p className="course-description">{course.description}</p>
              <div className="course-meta">
                <span><GraduationCap size={14} />{course.instructor}</span>
                <span><Clock3 size={14} />{course.schedule}</span>
                <span><MapPin size={14} />{course.room}</span>
              </div>
              <div className="teacher-grade-summary student-course-summary">
                <div><span>Attendance</span><strong>{course.attendanceRate}%</strong></div>
                <div><span>Assessments</span><strong>{course.gradeCount}</strong></div>
                <div><span>Credits</span><strong>{course.credits}</strong></div>
              </div>
              <div className="course-capacity"><div><span>Class enrollment</span><strong>{course.enrolled} / {course.capacity} students</strong></div><div className="progress-track"><span style={{ width: `${course.capacity ? Math.min(100, Math.round((course.enrolled / course.capacity) * 100)) : 0}%` }} /></div></div>
            </article>
          ))}
        </section>
      ) : (
        <div className="panel"><EmptyState icon={<BookOpen size={26} />} title="No courses yet" description="Your enrollment will appear once an administrator assigns your subjects." /></div>
      )}

      <section className="panel table-panel grade-history-panel">
        <div className="panel-header"><div><h2>Grade history</h2><p>Assessment scores published by your teachers</p></div><GraduationCap size={19} className="muted-icon" /></div>
        {portal.grades.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Assessment</th><th>Course</th><th>Score</th><th>Term</th><th>Recorded</th><th>Feedback</th></tr></thead>
              <tbody>
                {portal.grades.map((grade) => (
                  <tr key={grade.id}>
                    <td><strong className="table-strong">{grade.assignment}</strong></td>
                    <td><span className="class-label">{grade.courseName}</span></td>
                    <td><strong className="amount-label">{grade.score}/{grade.maxScore}</strong></td>
                    <td className="muted-cell">{grade.term}</td>
                    <td className="muted-cell">{formatDate(grade.updatedAt.slice(0, 10))}</td>
                    <td className="muted-cell feedback-cell">{grade.feedback || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon={<GraduationCap size={26} />} title="No grades yet" description="Grades will appear as soon as your teachers publish them." />}
      </section>
    </div>
  );
}

function StudentAttendance({ portal }: { portal: StudentPortal }) {
  const { attendance } = portal;
  const tone = attendance.overall >= attendance.threshold ? "good" : "warn";
  const rows = [
    { label: "Present", value: attendance.present, icon: CheckCircle2, tone: "present" },
    { label: "Late", value: attendance.late, icon: Clock3, tone: "late" },
    { label: "Absent", value: attendance.absent, icon: CalendarCheck2, tone: "absent" },
    { label: "Excused", value: attendance.excused, icon: CheckCircle2, tone: "excused" },
  ];
  return (
    <div className="page-content">
      <PageHeading
        eyebrow="Personal record"
        title="My attendance"
        description={`You are currently at ${attendance.overall}% against a ${attendance.threshold}% target.`}
        actions={<span className={`attendance-chip attendance-chip-${tone}`}><CalendarCheck2 size={15} />{tone === "good" ? "On target" : "Needs attention"}</span>}
      />
      <section className="attendance-stat-grid">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <article className={`attendance-stat stat-${row.tone}`} key={row.label}>
              <span><Icon size={19} /></span>
              <div><small>{row.label}</small><strong>{row.value}</strong></div>
              <em>{attendance.total ? Math.round((row.value / attendance.total) * 100) : 0}%</em>
            </article>
          );
        })}
      </section>

      <section className="student-attendance-layout">
        <article className="panel">
          <div className="panel-header"><div><h2>Attendance by course</h2><p>How you are doing in each subject</p></div></div>
          <div className="grade-bars">
            {attendance.byCourse.length ? attendance.byCourse.map((course) => (
              <div key={course.id} className="grade-bar-row">
                <div className="grade-bar-label"><span>{course.name} <small className="muted-cell">· {course.code}</small></span><strong>{course.rate}%</strong></div>
                <div className="progress-track"><span style={{ width: `${course.rate}%` }} /></div>
              </div>
            )) : <div className="dropdown-empty">No attendance recorded yet.</div>}
          </div>
        </article>
        <article className="panel">
          <div className="panel-header"><div><h2>Recent classes</h2><p>Your latest attendance marks</p></div></div>
          <div className="student-attendance-feed">
            {attendance.recent.length ? attendance.recent.map((row) => (
              <div className="student-attendance-item" key={row.id}>
                <span className={`attendance-dot status-${row.status}`} />
                <div>
                  <strong>{row.courseName ?? "Class"}</strong>
                  <small>{formatDate(row.attendanceDate, { weekday: "short", month: "short", day: "numeric" })}</small>
                </div>
                <StatusBadge status={row.status} />
              </div>
            )) : <EmptyState icon={<CalendarCheck2 size={24} />} title="No classes yet" description="Attendance will appear after your first class." />}
          </div>
        </article>
      </section>
    </div>
  );
}

function downloadReceipt(reference: string, amount: number, paidAt: string, currency: string) {
  const content = [
    "NORTHSTAR ACADEMY",
    "Payment receipt",
    "",
    `Reference: ${reference}`,
    `Date: ${formatDate(paidAt)}`,
    `Amount: ${formatCurrency(amount, currency)}`,
    "",
    "Thank you for your payment.",
  ].join("\n");
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${reference}.txt`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function StudentFees({ portal }: { portal: StudentPortal }) {
  const { fees } = portal;
  const percent = fees.total ? Math.round((fees.paid / fees.total) * 100) : 0;
  return (
    <div className="page-content">
      <PageHeading
        eyebrow="Finance"
        title="Fees & payments"
        description={`Fees for the academic year total ${formatCurrency(fees.total, fees.currency)}.`}
        actions={<StatusBadge status={fees.status} />}
      />
      <section className="kpi-grid fee-kpi-grid">
        <article className="kpi-card"><div className="kpi-top"><span className="kpi-icon icon-violet"><Wallet size={20} /></span></div><span className="kpi-label">Total billed</span><strong className="fee-kpi-value">{formatCurrency(fees.total, fees.currency)}</strong><span className="kpi-note">Academic year 2026–2027</span></article>
        <article className="kpi-card"><div className="kpi-top"><span className="kpi-icon icon-green"><CheckCircle2 size={20} /></span></div><span className="kpi-label">Paid to date</span><strong className="fee-kpi-value">{formatCurrency(fees.paid, fees.currency)}</strong><span className="kpi-note">{percent}% of total fees</span></article>
        <article className="kpi-card"><div className="kpi-top"><span className="kpi-icon icon-amber"><CircleDollarSign size={20} /></span></div><span className="kpi-label">Outstanding balance</span><strong className="fee-kpi-value">{formatCurrency(fees.balance, fees.currency)}</strong><span className="kpi-note">{fees.balance === 0 ? "All settled" : `Due by the ${fees.dueDay}th`}</span></article>
        <article className="kpi-card"><div className="kpi-top"><span className="kpi-icon icon-blue"><Receipt size={20} /></span></div><span className="kpi-label">Payments made</span><strong className="fee-kpi-value">{fees.payments.length}</strong><span className="kpi-note">Receipts available below</span></article>
      </section>
      <section className="student-fee-hero panel">
        <div>
          <h2>Payment progress</h2>
          <p>{fees.balance === 0 ? "Your account is fully paid. Thank you!" : `Pay the remaining ${formatCurrency(fees.balance, fees.currency)} to clear your balance.`}</p>
        </div>
        <div className="collection-progress">
          <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
          <div><span><i className="legend-dot dot-violet" />Paid <strong>{formatCurrency(fees.paid, fees.currency)}</strong></span><span><i className="legend-dot dot-gray" />Balance <strong>{formatCurrency(fees.balance, fees.currency)}</strong></span></div>
        </div>
      </section>
      <section className="panel table-panel">
        <div className="panel-header"><div><h2>Payment history</h2><p>Every payment recorded against your account</p></div><CreditCard size={19} className="muted-icon" /></div>
        {fees.payments.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Reference</th><th>Date</th><th>Method</th><th>Description</th><th>Amount</th><th>Receipt</th></tr></thead>
              <tbody>
                {fees.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td><span className="reference-label">{payment.reference}</span></td>
                    <td className="muted-cell">{formatDate(payment.paidAt)}</td>
                    <td><span className="method-label">{payment.method}</span></td>
                    <td className="muted-cell">{payment.description}</td>
                    <td><strong className="amount-label">{formatCurrency(payment.amount, fees.currency)}</strong></td>
                    <td><button className="icon-button subtle" onClick={() => downloadReceipt(payment.reference, payment.amount, payment.paidAt, fees.currency)} aria-label="Download receipt"><Download size={16} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon={<CreditCard size={26} />} title="No payments yet" description="Payments recorded by the school will appear here." />}
      </section>
    </div>
  );
}

function StudentEvents({ portal }: { portal: StudentPortal }) {
  return (
    <div className="page-content">
      <PageHeading
        eyebrow="Campus life"
        title="Upcoming events"
        description="Everything happening on campus in the next few weeks."
      />
      <section className="student-event-grid">
        {portal.events.length ? portal.events.map((event) => {
          const date = new Date(`${event.eventDate}T12:00:00`);
          return (
            <article className={`panel student-event-card event-${event.color}`} key={event.id}>
              <div className="student-event-head">
                <span className={`event-date event-${event.color}`}><strong>{date.getDate()}</strong><small>{date.toLocaleDateString("en-US", { month: "short" })}</small></span>
                <div>
                  <span className="student-event-category">{event.category}</span>
                  <h3>{event.title}</h3>
                </div>
              </div>
              <p>{event.description}</p>
              <div className="student-event-meta">
                <span><Clock3 size={13} />{event.startTime} – {event.endTime}</span>
                <span><MapPin size={13} />{event.location}</span>
              </div>
            </article>
          );
        }) : <div className="panel"><EmptyState icon={<CalendarDays size={26} />} title="No upcoming events" description="Check back soon — the school calendar is being planned." /></div>}
      </section>
    </div>
  );
}
