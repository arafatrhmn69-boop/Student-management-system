"use client";

import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  CreditCard,
  Download,
  FileText,
  GraduationCap,
  MapPin,
  Plus,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import type { DashboardData, PageKey } from "@/lib/types";
import type { SessionUser } from "@/lib/roles";
import { AttendanceDonut, EnrollmentChart, GradeBars, Sparkline } from "@/components/charts";
import { Avatar, EmptyState, PageHeading, StatusBadge, formatCurrency, formatDate, timeAgo } from "@/components/ui";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

const activityIcons: Record<string, typeof Users> = {
  student: UserPlus,
  payment: CreditCard,
  course: BookOpen,
  attendance: CalendarCheck2,
  event: CalendarDays,
};

export function Overview({
  user,
  data,
  onNavigate,
  onAddStudent,
  onExport,
  canAdd = true,
  canExport = true,
}: {
  user: SessionUser;
  data: DashboardData;
  onNavigate: (page: PageKey) => void;
  onAddStudent: () => void;
  onExport: () => void;
  canAdd?: boolean;
  canExport?: boolean;
}) {
  const { stats } = data;
  const cards = [
    { label: "Total students", value: stats.totalStudents.toLocaleString(), change: "+12.5%", positive: true, icon: Users, color: "violet", spark: [12, 16, 14, 21, 19, 25, 28] },
    { label: "Active courses", value: stats.totalCourses.toLocaleString(), change: "+2 new", positive: true, icon: BookOpen, color: "blue", spark: [4, 5, 5, 6, 6, 7, 8] },
    { label: "Attendance rate", value: `${stats.attendanceRate}%`, change: "+3.2%", positive: true, icon: CalendarCheck2, color: "green", spark: [82, 86, 84, 89, 91, 90, 94] },
    { label: "Fees collected", value: formatCurrency(stats.collectedFees), change: `${stats.feeCollectionRate}%`, positive: true, icon: Wallet, color: "amber", spark: [32, 40, 38, 48, 52, 57, 61] },
  ];

  return (
    <div className="page-content overview-page">
      <PageHeading
        eyebrow="Academic year 2026–2027"
        title={`Good ${greeting()}, ${user.name.split(" ")[0]}`}
        description="Here’s what’s happening across your campus today."
        actions={<>{canExport && <button className="button button-secondary" onClick={onExport}><Download size={16} />Export report</button>}{canAdd && <button className="button button-primary" onClick={onAddStudent}><Plus size={17} />Add student</button>}</>}
      />

      <section className="kpi-grid">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <article className="kpi-card" key={card.label}>
              <div className="kpi-top"><span className={`kpi-icon icon-${card.color}`}><Icon size={20} /></span><span className="trend-pill"><ArrowUpRight size={12} />{card.change}</span></div>
              <div className="kpi-value-row"><div><span className="kpi-label">{card.label}</span><strong>{card.value}</strong></div><Sparkline values={card.spark} color={card.color === "violet" ? "#7c5cfc" : card.color === "blue" ? "#4f8cff" : card.color === "green" ? "#2fc6a2" : "#f5a623"} /></div>
            </article>
          );
        })}
      </section>

      <section className="dashboard-grid">
        <article className="panel chart-panel">
          <div className="panel-header">
            <div><h2>Enrollment overview</h2><p>Student growth and attendance over the last 6 months</p></div>
            <div className="chart-header-actions"><div className="chart-legend"><span><i className="legend-line line-violet" />Students</span><span><i className="legend-line line-green" />Attendance</span></div><button className="icon-button subtle" aria-label="More chart options"><span className="more-dots">•••</span></button></div>
          </div>
          <EnrollmentChart data={data.enrollmentTrend} />
          <div className="chart-footer"><span><Sparkles size={14} />Enrollment is up <strong>{stats.newEnrollments > 0 ? `${stats.newEnrollments * 12}%` : "8.4%"}</strong> compared to last month</span><button onClick={() => onNavigate("reports")}>View report<ArrowRight size={14} /></button></div>
        </article>

        <article className="panel attendance-panel">
          <div className="panel-header"><div><h2>Attendance overview</h2><p>Across all recorded classes</p></div><button className="icon-button subtle" aria-label="Attendance options"><span className="more-dots">•••</span></button></div>
          <AttendanceDonut data={data.attendanceBreakdown} />
          <div className="attendance-summary"><span className="summary-icon"><CheckCircle2 size={17} /></span><div><strong>Looking good!</strong><p>Attendance is above your 85% target.</p></div></div>
          <button className="panel-link" onClick={() => onNavigate("attendance")}>Manage attendance<ArrowRight size={15} /></button>
        </article>

        <article className="panel students-panel">
          <div className="panel-header"><div><h2>Recent students</h2><p>Newest members of the Northstar community</p></div><button className="text-button" onClick={() => onNavigate("students")}>View all<ArrowRight size={14} /></button></div>
          <div className="table-scroll">
            <table className="data-table recent-table">
              <thead><tr><th>Student</th><th>Class</th><th>Admission date</th><th>Fees</th><th>Status</th><th /></tr></thead>
              <tbody>
                {data.recentStudents.map((student) => {
                  const feeStatus = student.paidFees >= student.totalFees ? "paid" : student.paidFees > 0 ? "partial" : "pending";
                  return <tr key={student.id}>
                    <td><div className="person-cell"><Avatar name={`${student.firstName} ${student.lastName}`} color={student.avatarColor} /><div><strong>{student.firstName} {student.lastName}</strong><span>{student.studentId}</span></div></div></td>
                    <td><span className="class-label">{student.grade} · {student.section}</span></td>
                    <td className="muted-cell">{formatDate(student.enrollmentDate, { month: "short", day: "numeric" })}</td>
                    <td><StatusBadge status={feeStatus} /></td>
                    <td><StatusBadge status={student.status} /></td>
                    <td><button className="row-action" onClick={() => onNavigate("students")} aria-label={`View ${student.firstName}`}><ChevronRight size={16} /></button></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        </article>

        <article className="panel events-panel">
          <div className="panel-header"><div><h2>Upcoming events</h2><p>Your campus calendar</p></div><button className="icon-button subtle" onClick={() => onNavigate("calendar")} aria-label="Open calendar"><CalendarDays size={18} /></button></div>
          <div className="event-list compact">
            {data.upcomingEvents.length ? data.upcomingEvents.map((event) => {
              const date = new Date(`${event.eventDate}T12:00:00`);
              return <button className="event-item" key={event.id} onClick={() => onNavigate("calendar")}>
                <span className={`event-date event-${event.color}`}><strong>{date.getDate()}</strong><small>{date.toLocaleDateString("en-US", { month: "short" })}</small></span>
                <span className="event-info"><strong>{event.title}</strong><span><Clock3 size={12} />{event.startTime} · {event.location}</span></span>
                <ChevronRight size={15} />
              </button>;
            }) : <EmptyState icon={<CalendarDays size={24} />} title="No upcoming events" description="Add an event to keep your campus informed." />}
          </div>
          <button className="panel-link" onClick={() => onNavigate("calendar")}>Open calendar<ArrowRight size={15} /></button>
        </article>

        <article className="panel grade-panel">
          <div className="panel-header"><div><h2>Students by grade</h2><p>Enrollment distribution</p></div><GraduationCap size={19} className="muted-icon" /></div>
          <GradeBars data={data.gradeDistribution} />
        </article>

        <article className="panel activity-panel">
          <div className="panel-header"><div><h2>Recent activity</h2><p>Latest updates from your team</p></div><span className="live-badge"><i />Live</span></div>
          <div className="activity-list">
            {data.recentActivities.map((activity) => {
              const Icon = activityIcons[activity.type] ?? BellRing;
              return <div className="activity-item" key={activity.id}><span className={`activity-icon activity-${activity.type}`}><Icon size={16} /></span><div><strong>{activity.title}</strong><p>{activity.description}</p></div><time>{timeAgo(activity.createdAt)}</time></div>;
            })}
          </div>
        </article>
      </section>

      <div className="overview-note"><span><FileText size={15} />Academic year 2026–2027 · Term 1</span><span><ArrowDownLeft size={14} />All systems operational</span></div>
    </div>
  );
}
