"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Mail,
  Menu,
  Search,
  Settings,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { DashboardData, PageKey, StudentData } from "@/lib/types";
import { Overview } from "@/components/pages/Overview";
import { StudentDetailModal, StudentFormModal, StudentsPage } from "@/components/pages/Students";
import { CoursesPage } from "@/components/pages/Courses";
import { AttendancePage } from "@/components/pages/Attendance";
import { FeesPage } from "@/components/pages/Fees";
import { CalendarPage } from "@/components/pages/Calendar";
import { ReportsPage } from "@/components/pages/Reports";
import { SettingsPage } from "@/components/pages/Settings";
import { Avatar, Modal, Toast, formatCurrency } from "@/components/ui";

const navigation: { key: PageKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "students", label: "Students", icon: Users },
  { key: "courses", label: "Courses", icon: BookOpen },
  { key: "attendance", label: "Attendance", icon: CalendarCheck2 },
  { key: "fees", label: "Fees & payments", icon: Wallet },
  { key: "calendar", label: "Calendar", icon: CalendarDays },
  { key: "reports", label: "Reports", icon: BarChart3 },
];

const pageTitles: Record<PageKey, string> = {
  overview: "Overview", students: "Students", courses: "Courses", attendance: "Attendance",
  fees: "Fees & payments", calendar: "Calendar", reports: "Reports", settings: "Settings",
};

export function StudentManagementApp({ initialData }: { initialData: DashboardData }) {
  const [page, setPage] = useState<PageKey>("overview");
  const [dashboard, setDashboard] = useState(initialData);
  const [mobileNav, setMobileNav] = useState(false);
  const [studentFormOpen, setStudentFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentData | null>(null);
  const [viewingStudent, setViewingStudent] = useState<StudentData | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<StudentData | null>(null);
  const [studentRefresh, setStudentRefresh] = useState(0);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<StudentData[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [unread, setUnread] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [schoolName, setSchoolName] = useState("Northstar Academy");
  const searchRef = useRef<HTMLInputElement>(null);

  const notify = useCallback((message: string, type: "success" | "error" = "success") => setToast({ message, type }), []);
  const refreshDashboard = useCallback(async () => {
    try { const response = await fetch("/api/dashboard"); if (response.ok) setDashboard(await response.json()); }
    catch { /* Keep the last known dashboard state if a background refresh fails. */ }
  }, []);

  useEffect(() => { fetch("/api/settings").then((response) => response.json()).then((data) => { if (data.schoolName) setSchoolName(data.schoolName); }).catch(() => undefined); }, []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key === "Escape") { setSearchOpen(false); setNotificationsOpen(false); setProfileOpen(false); setMobileNav(false); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
  useEffect(() => {
    if (search.trim().length < 2) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try { const response = await fetch(`/api/students?search=${encodeURIComponent(search)}&limit=5`, { signal: controller.signal }); const result = await response.json(); setSearchResults(result.data ?? []); setSearchOpen(true); }
      catch { /* Ignore aborted searches. */ }
    }, 220);
    return () => { controller.abort(); window.clearTimeout(timeout); };
  }, [search]);

  const navigate = (next: PageKey) => {
    setPage(next); setMobileNav(false); setNotificationsOpen(false); setProfileOpen(false); setSearchOpen(false);
    window.history.replaceState(null, "", next === "overview" ? "/" : `#${next}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openAddStudent = () => { setEditingStudent(null); setStudentFormOpen(true); };
  const openEditStudent = (student: StudentData) => { setViewingStudent(null); setEditingStudent(student); setStudentFormOpen(true); };
  const studentSaved = async (student: StudentData) => {
    setStudentFormOpen(false); setEditingStudent(null); setStudentRefresh((value) => value + 1);
    notify(`${student.firstName} ${student.lastName} ${editingStudent ? "updated" : "added"} successfully.`);
    await refreshDashboard();
  };
  const deleteStudent = async () => {
    if (!deletingStudent) return;
    const response = await fetch(`/api/students/${deletingStudent.id}`, { method: "DELETE" });
    if (response.ok) { notify("Student removed successfully."); setDeletingStudent(null); setStudentRefresh((value) => value + 1); await refreshDashboard(); }
    else notify("Unable to delete student.", "error");
  };
  const bulkDeleteStudents = async (ids: number[]) => {
    const results = await Promise.all(ids.map((id) => fetch(`/api/students/${id}`, { method: "DELETE" })));
    if (results.every((response) => response.ok)) { notify(`${ids.length} students removed.`); setStudentRefresh((value) => value + 1); await refreshDashboard(); }
    else notify("Some students could not be deleted.", "error");
  };
  const exportStudents = async () => {
    try {
      const response = await fetch("/api/students?limit=50"); const result = await response.json();
      const rows = result.data as StudentData[];
      const headers = ["Student ID", "First Name", "Last Name", "Email", "Grade", "Section", "Status", "Total Fees", "Paid Fees"];
      const csv = [headers, ...rows.map((student) => [student.studentId, student.firstName, student.lastName, student.email, student.grade, student.section, student.status, student.totalFees, student.paidFees])].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `students-${new Date().toISOString().slice(0, 10)}.csv`; anchor.click(); URL.revokeObjectURL(url); notify("Student report exported.");
    } catch { notify("Unable to export students.", "error"); }
  };

  return (
    <div className="app-shell">
      {mobileNav && <div className="sidebar-overlay" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand"><span className="brand-mark"><GraduationCap size={23} /></span><span>northstar<span className="brand-dot">.</span></span><button className="mobile-close" onClick={() => setMobileNav(false)}><X size={18} /></button></div>
        <button className="workspace-switcher" onClick={() => navigate("settings")}><span className="workspace-avatar">N</span><span><strong>{schoolName}</strong><small>School workspace</small></span><ChevronDown size={15} /></button>
        <div className="nav-label">WORKSPACE</div>
        <nav className="main-nav">{navigation.map((item) => { const Icon = item.icon; return <button key={item.key} className={page === item.key ? "active" : ""} onClick={() => navigate(item.key)}><Icon size={18} /><span>{item.label}</span>{item.key === "students" && <small>{dashboard.stats.totalStudents}</small>}{page === item.key && <i />}</button>; })}</nav>
        <div className="nav-label nav-label-bottom">SUPPORT</div>
        <nav className="main-nav secondary-nav"><button className={page === "settings" ? "active" : ""} onClick={() => navigate("settings")}><Settings size={18} /><span>Settings</span></button><button onClick={() => setHelpOpen(true)}><LifeBuoy size={18} /><span>Help & support</span><span className="external-arrow">↗</span></button></nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-help"><span className="help-spark"><Sparkles size={18} /></span><strong>A little help goes a long way.</strong><p>Explore tips and guides to get the most from Northstar.</p><button onClick={() => setHelpOpen(true)}>Visit help center<ChevronRight size={14} /></button><div className="help-orb orb-one" /><div className="help-orb orb-two" /></div>
        <div className="sidebar-user"><Avatar name="Alex Morgan" color="violet" /><div><strong>Alex Morgan</strong><span>Administrator</span></div><button onClick={() => setProfileOpen((value) => !value)} aria-label="Open profile menu"><ChevronDown size={15} /></button></div>
      </aside>

      <div className="app-body">
        <header className="topbar">
          <div className="topbar-left"><button className="mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={21} /></button><div className="breadcrumb"><span>Workspace</span><ChevronRight size={13} /><strong>{pageTitles[page]}</strong></div></div>
          <div className="topbar-right">
            <div className="global-search"><Search size={17} /><input ref={searchRef} value={search} onChange={(event) => setSearch(event.target.value)} onFocus={() => search.trim().length >= 2 && setSearchOpen(true)} placeholder="Search anything…" aria-label="Global search" /><kbd>⌘ K</kbd>{searchOpen && search.trim().length >= 2 && <><div className="dropdown-dismiss" onClick={() => setSearchOpen(false)} /><div className="search-dropdown"><div className="dropdown-heading">STUDENTS</div>{searchResults.length ? searchResults.map((student) => <button key={student.id} onClick={() => { setViewingStudent(student); setSearchOpen(false); setSearch(""); }}><Avatar name={`${student.firstName} ${student.lastName}`} color={student.avatarColor} size="sm" /><span><strong>{student.firstName} {student.lastName}</strong><small>{student.studentId} · {student.grade}</small></span><ChevronRight size={14} /></button>) : <div className="dropdown-empty">No students match “{search}”.</div>}</div></>}</div>
            <div className="notification-wrap"><button className={`icon-button notification-button ${notificationsOpen ? "active" : ""}`} onClick={() => { setNotificationsOpen((value) => !value); setProfileOpen(false); }} aria-label="Notifications"><Bell size={19} />{unread && <i />}</button>{notificationsOpen && <><div className="dropdown-dismiss" onClick={() => setNotificationsOpen(false)} /><div className="notification-dropdown"><div className="notification-header"><div><strong>Notifications</strong><span>{unread ? "You have new updates" : "You’re all caught up"}</span></div><button onClick={() => setUnread(false)}><CheckCheck size={14} />Mark all read</button></div><div className="notification-list">{dashboard.recentActivities.map((activity) => <button key={activity.id} onClick={() => { setUnread(false); setNotificationsOpen(false); navigate(activity.type === "payment" ? "fees" : activity.type === "event" ? "calendar" : activity.type === "attendance" ? "attendance" : activity.type === "course" ? "courses" : "students"); }}><span className={`activity-icon activity-${activity.type}`}>{activity.type === "payment" ? <CreditCard size={15} /> : activity.type === "student" ? <UserRound size={15} /> : activity.type === "course" ? <BookOpen size={15} /> : activity.type === "event" ? <CalendarDays size={15} /> : <CalendarCheck2 size={15} />}</span><span><strong>{activity.title}</strong><small>{activity.description}</small></span>{unread && <i />}</button>)}</div><button className="notification-footer" onClick={() => navigate("reports")}>View all activity<ChevronRight size={14} /></button></div></>}</div>
            <span className="topbar-divider" />
            <div className="profile-wrap"><button className="profile-button" onClick={() => { setProfileOpen((value) => !value); setNotificationsOpen(false); }}><Avatar name="Alex Morgan" color="violet" size="sm" /><span><strong>Alex Morgan</strong><small>Administrator</small></span><ChevronDown size={14} /></button>{profileOpen && <><div className="dropdown-dismiss" onClick={() => setProfileOpen(false)} /><div className="profile-dropdown"><div className="profile-dropdown-head"><strong>Alex Morgan</strong><span>alex@northstar.edu</span></div><button onClick={() => navigate("settings")}><Settings size={15} />Account settings</button><button onClick={() => { setHelpOpen(true); setProfileOpen(false); }}><CircleHelp size={15} />Help center</button><button onClick={() => { notify("You are using the demo administrator account."); setProfileOpen(false); }}><LogOut size={15} />Sign out</button></div></>}</div>
          </div>
        </header>

        <main className="main-content">
          {page === "overview" && <Overview data={dashboard} onNavigate={navigate} onAddStudent={openAddStudent} onExport={exportStudents} />}
          {page === "students" && <StudentsPage key={studentRefresh} dashboard={dashboard} onAdd={openAddStudent} onEdit={openEditStudent} onView={setViewingStudent} onDelete={setDeletingStudent} onBulkDelete={bulkDeleteStudents} onExport={exportStudents} />}
          {page === "courses" && <CoursesPage onChanged={refreshDashboard} />}
          {page === "attendance" && <AttendancePage onChanged={refreshDashboard} notify={notify} />}
          {page === "fees" && <FeesPage dashboard={dashboard} onChanged={refreshDashboard} notify={notify} />}
          {page === "calendar" && <CalendarPage onChanged={refreshDashboard} notify={notify} />}
          {page === "reports" && <ReportsPage dashboard={dashboard} notify={notify} />}
          {page === "settings" && <SettingsPage notify={notify} />}
        </main>
      </div>

      <StudentFormModal open={studentFormOpen} student={editingStudent} onClose={() => { setStudentFormOpen(false); setEditingStudent(null); }} onSaved={studentSaved} />
      <StudentDetailModal student={viewingStudent} onClose={() => setViewingStudent(null)} onEdit={openEditStudent} />
      <Modal open={Boolean(deletingStudent)} onClose={() => setDeletingStudent(null)} title="Delete student?" description="This action permanently removes the student record."><div className="modal-body"><div className="delete-student-preview">{deletingStudent && <><Avatar name={`${deletingStudent.firstName} ${deletingStudent.lastName}`} color={deletingStudent.avatarColor} /><div><strong>{deletingStudent.firstName} {deletingStudent.lastName}</strong><span>{deletingStudent.studentId} · {deletingStudent.grade}</span></div></>}</div><p className="confirm-copy">Attendance and payment records linked to this student will also be removed. This action cannot be undone.</p></div><div className="modal-footer"><button className="button button-secondary" onClick={() => setDeletingStudent(null)}>Cancel</button><button className="button button-danger" onClick={deleteStudent}><Trash2 size={15} />Delete student</button></div></Modal>
      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="How can we help?" description="Quick answers and support for your Northstar workspace."><div className="modal-body help-modal"><div className="help-option"><span><Users size={19} /></span><div><strong>Manage students</strong><p>Add profiles, update records, and track enrollment from the Students page.</p></div></div><div className="help-option"><span><CalendarCheck2 size={19} /></span><div><strong>Take attendance</strong><p>Select a course and date, mark each student, then save the register.</p></div></div><div className="help-option"><span><Wallet size={19} /></span><div><strong>Record payments</strong><p>Open Fees & payments to apply payments and download receipts.</p></div></div><a className="button button-primary" href="mailto:support@northstar.edu"><Mail size={16} />Contact support</a></div></Modal>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
