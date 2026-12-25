"use client";

import { useCallback, useState } from "react";
import {
  BarChart3,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  LayoutDashboard,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import type { DashboardData, PageKey, StudentData } from "@/lib/types";
import type { SessionUser } from "@/lib/roles";
import { DashboardShell, type NavItem, type ShellSearch } from "@/components/shell/DashboardShell";
import { Overview } from "@/components/pages/Overview";
import { StudentDetailModal, StudentFormModal, StudentsPage } from "@/components/pages/Students";
import { CoursesPage } from "@/components/pages/Courses";
import { AttendancePage } from "@/components/pages/Attendance";
import { FeesPage } from "@/components/pages/Fees";
import { CalendarPage } from "@/components/pages/Calendar";
import { ReportsPage } from "@/components/pages/Reports";
import { SettingsPage } from "@/components/pages/Settings";
import { Avatar, Modal, Toast } from "@/components/ui";
import { apiUrl, authHeaders } from "@/lib/api";

const navigation: NavItem<PageKey>[] = [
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

export function StudentManagementApp({
  user,
  initialData,
}: {
  user: SessionUser;
  initialData: DashboardData;
}) {
  const [page, setPage] = useState<PageKey>(() => {
    const view = new URLSearchParams(window.location.search).get("view") as PageKey | null;
    return view && view in pageTitles ? view : "overview";
  });
  const [dashboard, setDashboard] = useState(initialData);
  const [studentFormOpen, setStudentFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentData | null>(null);
  const [viewingStudent, setViewingStudent] = useState<StudentData | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<StudentData | null>(null);
  const [studentRefresh, setStudentRefresh] = useState(0);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const notify = useCallback(
    (message: string, type: "success" | "error" = "success") => setToast({ message, type }),
    [],
  );
  const refreshDashboard = useCallback(async () => {
    try {
      const response = await fetch(apiUrl("/api/dashboard"), { headers: authHeaders() });
      if (response.ok) setDashboard(await response.json());
    } catch {
      /* Keep the last known dashboard state if a background refresh fails. */
    }
  }, []);

  const navigate = (next: PageKey) => {
    setPage(next);
    window.history.replaceState(null, "", next === "overview" ? "/admin" : `/admin?view=${next}`);
  };

  const openAddStudent = () => { setEditingStudent(null); setStudentFormOpen(true); };
  const openEditStudent = (student: StudentData) => { setViewingStudent(null); setEditingStudent(student); setStudentFormOpen(true); };
  const studentSaved = async (student: StudentData) => {
    setStudentFormOpen(false);
    setEditingStudent(null);
    setStudentRefresh((value) => value + 1);
    notify(`${student.firstName} ${student.lastName} ${editingStudent ? "updated" : "added"} successfully.`);
    await refreshDashboard();
  };
  const deleteStudent = async () => {
    if (!deletingStudent) return;
    try {
      const response = await fetch(apiUrl(`/api/students/${deletingStudent.id}`), { method: "DELETE", headers: authHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to delete student.");
      notify("Student removed successfully.");
      setDeletingStudent(null);
      setStudentRefresh((value) => value + 1);
      await refreshDashboard();
    } catch (err) { notify(err instanceof Error ? err.message : "Unable to delete student.", "error"); }
  };
  const bulkDeleteStudents = async (ids: number[]) => {
    try {
      const results = await Promise.all(ids.map((id) => fetch(apiUrl(`/api/students/${id}`), { method: "DELETE", headers: authHeaders() })));
      if (!results.every((response) => response.ok)) throw new Error("Some students could not be deleted.");
      notify(`${ids.length} students removed.`);
      setStudentRefresh((value) => value + 1);
      await refreshDashboard();
    } catch (err) { notify(err instanceof Error ? err.message : "Unable to delete students.", "error"); }
  };
  const exportStudents = async () => {
    try {
      const response = await fetch(apiUrl("/api/students?limit=50"), { headers: authHeaders() });
      const result = await response.json();
      const rows = result.data as StudentData[];
      const headers = ["Student ID", "First Name", "Last Name", "Email", "Grade", "Section", "Status", "Total Fees", "Paid Fees"];
      const csv = [headers, ...rows.map((student) => [student.studentId, student.firstName, student.lastName, student.email, student.grade, student.section, student.status, student.totalFees, student.paidFees])]
        .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
        .join("\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `students-${new Date().toISOString().slice(0, 10)}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
      notify("Student report exported.");
    } catch {
      notify("Unable to export students.", "error");
    }
  };

  const search: ShellSearch = {
    placeholder: "Search students…",
    onSearch: async (term, signal) => {
      const response = await fetch(apiUrl(`/api/students?search=${encodeURIComponent(term)}&limit=5`), { signal, headers: authHeaders() });
      const result = await response.json();
      return result.data ?? [];
    },
    onSelect: (student) => setViewingStudent(student),
    emptyLabel: (term) => `No students match “${term}”.`,
  };

  return (
    <>
      <DashboardShell
        user={user}
        nav={navigation.map((item) => item.key === "students" ? { ...item, badge: dashboard.stats.totalStudents } : item)}
        activePage={page}
        onNavigate={navigate}
        pageTitle={pageTitles[page]}
        search={search}
        activities={dashboard.recentActivities}
        settingsPageKey="settings"
        helpTitle="How can we help?"
        helpCopy="Quick answers and support for your Northstar workspace."
        helpOptions={[
          { icon: <Users size={19} />, title: "Manage students", copy: "Add profiles, update records, and track enrollment from the Students page." },
          { icon: <CalendarCheck2 size={19} />, title: "Take attendance", copy: "Select a course and date, mark each student, then save the register." },
          { icon: <Wallet size={19} />, title: "Record payments", copy: "Open Fees & payments to apply payments and download receipts." },
        ]}
      >
        {page === "overview" && <Overview user={user} data={dashboard} onNavigate={navigate} onAddStudent={openAddStudent} onExport={exportStudents} />}
        {page === "students" && <StudentsPage key={studentRefresh} dashboard={dashboard} onAdd={openAddStudent} onEdit={openEditStudent} onView={setViewingStudent} onDelete={setDeletingStudent} onBulkDelete={bulkDeleteStudents} onExport={exportStudents} notify={notify} />}
        {page === "courses" && <CoursesPage onChanged={refreshDashboard} notify={notify} />}
        {page === "attendance" && <AttendancePage onChanged={refreshDashboard} notify={notify} />}
        {page === "fees" && <FeesPage dashboard={dashboard} onChanged={refreshDashboard} notify={notify} />}
        {page === "calendar" && <CalendarPage onChanged={refreshDashboard} notify={notify} />}
        {page === "reports" && <ReportsPage dashboard={dashboard} notify={notify} />}
        {page === "settings" && <SettingsPage notify={notify} />}
      </DashboardShell>

      <StudentFormModal open={studentFormOpen} student={editingStudent} onClose={() => { setStudentFormOpen(false); setEditingStudent(null); }} onSaved={studentSaved} notify={notify} />
      <StudentDetailModal student={viewingStudent} onClose={() => setViewingStudent(null)} onEdit={openEditStudent} />
      <Modal open={Boolean(deletingStudent)} onClose={() => setDeletingStudent(null)} title="Delete student?" description="This action permanently removes the student record.">
        <div className="modal-body">
          <div className="delete-student-preview">
            {deletingStudent && (
              <>
                <Avatar name={`${deletingStudent.firstName} ${deletingStudent.lastName}`} color={deletingStudent.avatarColor} />
                <div><strong>{deletingStudent.firstName} {deletingStudent.lastName}</strong><span>{deletingStudent.studentId} · {deletingStudent.grade}</span></div>
              </>
            )}
          </div>
          <p className="confirm-copy">Attendance, grades, and payment records linked to this student will also be removed. This action cannot be undone.</p>
        </div>
        <div className="modal-footer">
          <button className="button button-secondary" onClick={() => setDeletingStudent(null)}>Cancel</button>
          <button className="button button-danger" onClick={deleteStudent}><Trash2 size={15} />Delete student</button>
        </div>
      </Modal>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
