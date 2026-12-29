"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  GraduationCap,
  LayoutDashboard,
  LineChart,
  MapPin,
  PenLine,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import type { EventData, StudentData, TeacherWorkspace, TeacherCourse } from "@/lib/types";
import type { SessionUser } from "@/lib/roles";
import { hasPermission } from "@/lib/permissions";
import { DashboardShell, type NavItem, type ShellSearch } from "@/components/shell/DashboardShell";
import { AttendancePage } from "@/components/pages/Attendance";
import { CalendarPage } from "@/components/pages/Calendar";
import { GradebookPage } from "@/components/teacher/Gradebook";
import { EmptyState, PageHeading, StatusBadge, Toast } from "@/components/ui";
import { apiUrl, authHeaders } from "@/lib/api";

type TeacherPage = "overview" | "courses" | "attendance" | "grades" | "calendar";

const navigation: NavItem<TeacherPage>[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "courses", label: "My courses", icon: BookOpen },
  { key: "attendance", label: "Attendance", icon: CalendarCheck2 },
  { key: "grades", label: "Gradebook", icon: ClipboardList },
  { key: "calendar", label: "Calendar", icon: CalendarDays },
];

const pageTitles: Record<TeacherPage, string> = {
  overview: "Teaching overview",
  courses: "My courses",
  attendance: "Attendance register",
  grades: "Gradebook",
  calendar: "School calendar",
};

export function TeacherApp({
  user,
  initialWorkspace,
}: {
  user: SessionUser;
  initialWorkspace: TeacherWorkspace;
}) {
  const [page, setPage] = useState<TeacherPage>(() => {
    const view = new URLSearchParams(window.location.search).get("view") as TeacherPage | null;
    return view && view in pageTitles ? view : "overview";
  });
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [gradeCourseId, setGradeCourseId] = useState<number | null>(
    initialWorkspace.courses[0]?.id ?? null,
  );

  const notify = useCallback(
    (message: string, type: "success" | "error" = "success") => setToast({ message, type }),
    [],
  );

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(apiUrl("/api/teacher/workspace"), { headers: authHeaders() });
      if (response.ok) setWorkspace(await response.json());
    } catch {
      /* keep the previously loaded workspace */
    }
  }, []);

  // Keep this reference stable so the attendance register does not reset after a save.
  const courseKey = workspace.courses.map((course) => course.id).join(",");
  const courseIds = useMemo(() => (courseKey ? courseKey.split(",").map(Number) : []), [courseKey]);

  const navigate = (next: TeacherPage) => {
    setPage(next);
    window.history.replaceState(null, "", next === "overview" ? "/teacher" : `/teacher?view=${next}`);
  };

  const openGradebook = (courseId?: number) => {
    setGradeCourseId(courseId ?? workspace.courses[0]?.id ?? null);
    navigate("grades");
  };

  const search: ShellSearch = {
    placeholder: "Search your students…",
    onSearch: async (term, signal) => {
      const response = await fetch(apiUrl(`/api/students?search=${encodeURIComponent(term)}&limit=5`), { signal, headers: authHeaders() });
      const result = await response.json();
      return (result.data ?? []) as StudentData[];
    },
    onSelect: () => openGradebook(),
    emptyLabel: (term) => `No students match “${term}”.`,
  };

  return (
    <>
      <DashboardShell
        user={user}
        nav={navigation.map((item) =>
          item.key === "courses" ? { ...item, badge: workspace.stats.courses } : item,
        )}
        activePage={page}
        onNavigate={navigate}
        pageTitle={pageTitles[page]}
        search={search}
        activities={workspace.recentActivity}
        helpTitle="Teaching toolkit"
        helpCopy="Everything you need to run your classes smoothly."
        helpOptions={[
          { icon: <CalendarCheck2 size={19} />, title: "Take the register", copy: "Pick one of your courses, choose the date, then mark each student present, late, absent, or excused." },
          { icon: <PenLine size={19} />, title: "Record grades", copy: "Open the gradebook, choose a class, and enter a score out of 100. Grades sync instantly to students." },
          { icon: <Users size={19} />, title: "Review your roster", copy: "Each course card shows enrollment, average score, and attendance at a glance." },
        ]}
      >
        {page === "overview" && (
          <TeacherOverview
            user={user}
            workspace={workspace}
            onTakeAttendance={() => setPage("attendance")}
            onOpenGradebook={() => openGradebook()}
            onBrowseCourses={() => setPage("courses")}
          />
        )}
        {page === "courses" && <TeacherCourses workspace={workspace} onOpenGradebook={openGradebook} onTakeAttendance={() => setPage("attendance")} />}
        {page === "attendance" && (
          <AttendancePage
            onChanged={refresh}
            notify={notify}
            allowedCourseIds={courseIds}
            canManage={hasPermission(user, "can_manage_attendance")}
            eyebrow="Your classroom register"
            title="Take attendance"
            description="Mark today’s register for the courses assigned to you."
          />
        )}
        {page === "grades" && (
          <GradebookPage
            user={user}
            courses={workspace.courses}
            initialCourseId={gradeCourseId}
            notify={notify}
            onChanged={refresh}
          />
        )}
        {page === "calendar" && (
          <CalendarPage
            onChanged={refresh}
            notify={notify}
            readOnly={!hasPermission(user, "can_manage_events")}
          />
        )}
      </DashboardShell>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

function TeacherOverview({
  user,
  workspace,
  onTakeAttendance,
  onOpenGradebook,
  onBrowseCourses,
}: {
  user: SessionUser;
  workspace: TeacherWorkspace;
  onTakeAttendance: () => void;
  onOpenGradebook: (courseId?: number) => void;
  onBrowseCourses: () => void;
}) {
  const { stats, courses, todayAttendance, upcomingEvents } = workspace;
  const cards = [
    { label: "Assigned courses", value: String(stats.courses), icon: BookOpen, color: "violet", note: "This term" },
    { label: "Students taught", value: String(stats.students), icon: Users, color: "blue", note: "Active enrollment" },
    { label: "Class attendance", value: `${stats.attendanceRate}%`, icon: CalendarCheck2, color: "green", note: "Across your courses" },
    { label: "Grades recorded", value: String(stats.gradesRecorded), icon: GraduationCap, color: "amber", note: `${stats.pendingGrades} still to enter` },
  ];

  return (
    <div className="page-content overview-page">
      <PageHeading
        eyebrow="Teacher workspace"
        title={`Good ${greeting()}, ${user.name.split(" ")[0]}`}
        description="Your classes at a glance — take the register, review progress, and publish grades."
        actions={
          <>
            <button className="button button-secondary" onClick={onBrowseCourses}><BookOpen size={16} />My courses</button>
            <button className="button button-primary" onClick={onTakeAttendance}><CalendarCheck2 size={17} />Take attendance</button>
          </>
        }
      />

      <section className="kpi-grid">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <article className="kpi-card" key={card.label}>
              <div className="kpi-top">
                <span className={`kpi-icon icon-${card.color}`}><Icon size={20} /></span>
              </div>
              <span className="kpi-label">{card.label}</span>
              <strong className="fee-kpi-value">{card.value}</strong>
              <span className="kpi-note">{card.note}</span>
            </article>
          );
        })}
      </section>

      <section className="dashboard-grid teacher-dashboard">
        <article className="panel teacher-courses-panel">
          <div className="panel-header">
            <div><h2>My courses</h2><p>Classes assigned to you this academic year</p></div>
            <button className="text-button" onClick={onBrowseCourses}>View all<ArrowRight size={14} /></button>
          </div>
          {courses.length ? (
            <div className="teacher-course-grid">
              {courses.slice(0, 4).map((course) => (
                <button key={course.id} className={`teacher-course-card course-${course.color}`} onClick={() => onOpenGradebook(course.id)}>
                  <span className="teacher-course-top">
                    <span className="course-icon"><BookOpen size={18} /></span>
                    <span className="course-code">{course.code}</span>
                  </span>
                  <strong>{course.name}</strong>
                  <span className="teacher-course-meta"><Clock3 size={13} />{course.schedule}</span>
                  <span className="teacher-course-meta"><MapPin size={13} />{course.room}</span>
                  <span className="teacher-course-stats">
                    <span><Users size={13} />{course.studentCount} students</span>
                    <span><TrendingUp size={13} />{course.averageScore ? `${course.averageScore}% avg` : "No grades"}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState icon={<BookOpen size={24} />} title="No courses assigned" description="An administrator can assign courses to your account from the admin workspace." />
          )}
        </article>

        <article className="panel teacher-today-panel">
          <div className="panel-header"><div><h2>Today’s registers</h2><p>{new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date())}</p></div><CalendarCheck2 size={19} className="muted-icon" /></div>
          <div className="teacher-today-list">
            {todayAttendance.length ? todayAttendance.map((item) => {
              const complete = item.taken >= item.total && item.total > 0;
              const percent = item.total ? Math.round((item.taken / item.total) * 100) : 0;
              return (
                <button key={item.courseId} className="teacher-today-item" onClick={onTakeAttendance}>
                  <span className={`today-status ${complete ? "done" : ""}`}>{complete ? <CheckCircle2 size={16} /> : <ClipboardList size={16} />}</span>
                  <span className="teacher-today-info">
                    <strong>{item.courseName}</strong>
                    <small>{complete ? "Register completed" : `${item.taken} of ${item.total} marked`}</small>
                    <span className="progress-track"><span style={{ width: `${percent}%` }} /></span>
                  </span>
                  <ArrowRight size={15} />
                </button>
              );
            }) : <EmptyState icon={<CalendarCheck2 size={24} />} title="Nothing scheduled" description="You have no courses to take attendance for yet." />}
          </div>
        </article>

        <article className="panel teacher-grades-panel">
          <div className="panel-header"><div><h2>Gradebook progress</h2><p>Grades recorded per course</p></div><button className="text-button" onClick={() => onOpenGradebook()}>Open gradebook<ArrowRight size={14} /></button></div>
          <div className="grade-bars">
            {courses.length ? courses.map((course) => {
              const percent = course.studentCount ? Math.min(100, Math.round((course.gradedCount / course.studentCount) * 100)) : 0;
              return (
                <div key={course.id} className="grade-bar-row">
                  <div className="grade-bar-label"><span>{course.name}</span><strong>{course.gradedCount}/{course.studentCount}</strong></div>
                  <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
                </div>
              );
            }) : <div className="dropdown-empty">No courses assigned.</div>}
          </div>
        </article>

        <article className="panel events-panel">
          <div className="panel-header"><div><h2>Upcoming events</h2><p>Campus calendar</p></div><CalendarDays size={19} className="muted-icon" /></div>
          <div className="event-list compact">
            {upcomingEvents.length ? upcomingEvents.map((event: EventData) => {
              const date = new Date(`${event.eventDate}T12:00:00`);
              return (
                <div className="event-item" key={event.id}>
                  <span className={`event-date event-${event.color}`}><strong>{date.getDate()}</strong><small>{date.toLocaleDateString("en-US", { month: "short" })}</small></span>
                  <span className="event-info"><strong>{event.title}</strong><span><Clock3 size={12} />{event.startTime} · {event.location}</span></span>
                </div>
              );
            }) : <EmptyState icon={<CalendarDays size={24} />} title="No upcoming events" description="The calendar is clear for now." />}
          </div>
        </article>

        <article className="panel activity-panel">
          <div className="panel-header"><div><h2>Recent activity</h2><p>Latest updates from the school</p></div><span className="live-badge"><i />Live</span></div>
          <div className="activity-list">
            {workspace.recentActivity.map((activity) => (
              <div className="activity-item" key={activity.id}>
                <span className="activity-icon activity-course"><Sparkles size={16} /></span>
                <div><strong>{activity.title}</strong><p>{activity.description}</p></div>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}

function TeacherCourses({
  workspace,
  onOpenGradebook,
  onTakeAttendance,
}: {
  workspace: TeacherWorkspace;
  onOpenGradebook: (courseId?: number) => void;
  onTakeAttendance: () => void;
}) {
  const [query, setQuery] = useState("");
  const courses = workspace.courses.filter((course) =>
    `${course.name} ${course.code} ${course.room}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="page-content">
      <PageHeading
        eyebrow="Curriculum"
        title="My courses"
        description="The classes assigned to you, with live enrollment, attendance, and grade averages."
        actions={<button className="button button-primary" onClick={onTakeAttendance}><Plus size={17} />Take attendance</button>}
      />
      <section className="mini-stat-grid">
        <article className="mini-stat"><span className="mini-stat-icon icon-violet"><BookOpen size={19} /></span><div><span>Assigned courses</span><strong>{workspace.stats.courses}</strong></div></article>
        <article className="mini-stat"><span className="mini-stat-icon icon-blue"><Users size={19} /></span><div><span>Students</span><strong>{workspace.stats.students}</strong></div></article>
        <article className="mini-stat"><span className="mini-stat-icon icon-green"><CalendarCheck2 size={19} /></span><div><span>Attendance</span><strong>{workspace.stats.attendanceRate}%</strong></div></article>
        <article className="mini-stat"><span className="mini-stat-icon icon-amber"><LineChart size={19} /></span><div><span>Grades recorded</span><strong>{workspace.stats.gradesRecorded}</strong></div></article>
      </section>
      <div className="section-toolbar">
        <div className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your courses…" /></div>
      </div>
      {courses.length ? (
        <section className="course-grid">
          {courses.map((course: TeacherCourse) => {
            const percentage = course.capacity ? Math.min(100, Math.round((course.enrolled / course.capacity) * 100)) : 0;
            return (
              <article className={`course-card course-${course.color}`} key={course.id}>
                <div className="course-color-bar" />
                <div className="course-card-header"><span className="course-icon"><BookOpen size={20} /></span><StatusBadge status={course.status} /></div>
                <div className="course-title"><span>{course.code}</span><h3>{course.name}</h3></div>
                <p className="course-description">{course.description}</p>
                <div className="course-meta">
                  <span><Clock3 size={14} />{course.schedule}</span>
                  <span><MapPin size={14} />{course.room}</span>
                  <span><Users size={14} />{course.studentCount} enrolled</span>
                </div>
                <div className="teacher-grade-summary">
                  <div><span>Average score</span><strong>{course.averageScore ? `${course.averageScore}%` : "—"}</strong></div>
                  <div><span>Attendance</span><strong>{course.attendanceRate}%</strong></div>
                  <div><span>Graded</span><strong>{course.gradedCount}/{course.studentCount}</strong></div>
                </div>
                <div className="course-capacity"><div><span>Capacity</span><strong>{course.enrolled} / {course.capacity} students</strong></div><div className="progress-track"><span style={{ width: `${percentage}%` }} /></div></div>
                <div className="course-footer">
                  <button className="text-button" onClick={() => onOpenGradebook(course.id)}><PenLine size={14} />Open gradebook</button>
                  <button className="text-button" onClick={onTakeAttendance}><CalendarCheck2 size={14} />Attendance</button>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="panel"><EmptyState icon={<BookOpen size={26} />} title="No courses yet" description="An administrator can assign courses to your account." /></div>
      )}
    </div>
  );
}
