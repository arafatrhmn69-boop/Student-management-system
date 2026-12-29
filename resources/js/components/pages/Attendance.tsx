"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, Clock3, Save, ShieldCheck, UserCheck, Users, X } from "lucide-react";
import type { CourseData } from "@/lib/types";
import { Avatar, EmptyState, PageHeading } from "@/components/ui";
import { GorgeousLoader } from "@/components/ui/GorgeousLoader";
import { apiUrl, authHeaders } from "@/lib/api";

type AttendanceRecord = {
  id: number;
  studentId: string;
  firstName: string;
  lastName: string;
  grade: string;
  section: string;
  avatarColor: string;
  attendanceId: number | null;
  status: string;
  note: string;
};

export function AttendancePage({
  onChanged,
  notify,
  allowedCourseIds,
  canManage = true,
  eyebrow = "Daily classroom register",
  title = "Attendance",
  description = "Record and monitor student attendance across every course.",
}: {
  onChanged: () => Promise<void>;
  notify: (message: string, type?: "success" | "error") => void;
  allowedCourseIds?: number[];
  /** False when the role lacks can_manage_attendance — register becomes read-only. */
  canManage?: boolean;
  eyebrow?: string;
  title?: string;
  description?: string;
}) {
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [courseId, setCourseId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [grade, setGrade] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch(apiUrl("/api/courses"), { headers: authHeaders() })
      .then((response) => response.json())
      .then((result) => {
        const available = (result.data ?? []).filter(
          (course: CourseData) => !allowedCourseIds || allowedCourseIds.includes(course.id),
        );
        setCourses(available);
        if (available.length) setCourseId(String(available[0].id));
        else setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [allowedCourseIds]);

  const load = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    const params = new URLSearchParams({ courseId, date });
    if (grade) params.set("grade", grade);
    try {
      const response = await fetch(apiUrl(`/api/attendance?${params}`), { headers: authHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load attendance.");
      setRecords(result.data);
      setDirty(false);
    } catch (err) { notify(err instanceof Error ? err.message : "Unable to load attendance.", "error"); }
    finally { setLoading(false); }
  }, [courseId, date, grade, notify]);

  useEffect(() => { const timeout = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timeout); }, [load]);

  const counts = useMemo(() => ({
    present: records.filter((record) => record.status === "present").length,
    late: records.filter((record) => record.status === "late").length,
    absent: records.filter((record) => record.status === "absent").length,
    excused: records.filter((record) => record.status === "excused").length,
  }), [records]);

  const filtered = records.filter((record) => `${record.firstName} ${record.lastName} ${record.studentId}`.toLowerCase().includes(search.toLowerCase()));
  const setStatus = (id: number, status: string) => { setRecords((current) => current.map((record) => record.id === id ? { ...record, status } : record)); setDirty(true); };
  const markAll = (status: string) => { setRecords((current) => current.map((record) => ({ ...record, status }))); setDirty(true); };
  const shiftDate = (days: number) => { const next = new Date(`${date}T12:00:00`); next.setDate(next.getDate() + days); setDate(next.toISOString().slice(0, 10)); };
  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch(apiUrl("/api/attendance"), { method: "POST", headers: authHeaders({ "Content-Type": "application/json" }), body: JSON.stringify({ courseId: Number(courseId), date, records: records.map((record) => ({ studentId: record.id, status: record.status, note: record.note })) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save attendance.");
      notify(`Attendance saved for ${result.saved} students.`);
      setDirty(false);
      await onChanged();
    } catch (err) { notify(err instanceof Error ? err.message : "Unable to save attendance.", "error"); }
    finally { setSaving(false); }
  };

  return <div className="page-content">
    <PageHeading eyebrow={eyebrow} title={title} description={description} actions={canManage ? <button className="button button-primary" onClick={save} disabled={saving || !dirty || !records.length}><Save size={16} />{saving ? "Saving…" : dirty ? "Save attendance" : "All changes saved"}</button> : <span className="readonly-chip"><ShieldCheck size={14} />View only</span>} />
    <section className="attendance-stat-grid">
      <article className="attendance-stat stat-present"><span><Check size={19} /></span><div><small>Present</small><strong>{counts.present}</strong></div><em>{records.length ? Math.round((counts.present / records.length) * 100) : 0}%</em></article>
      <article className="attendance-stat stat-late"><span><Clock3 size={19} /></span><div><small>Late</small><strong>{counts.late}</strong></div><em>{records.length ? Math.round((counts.late / records.length) * 100) : 0}%</em></article>
      <article className="attendance-stat stat-absent"><span><X size={19} /></span><div><small>Absent</small><strong>{counts.absent}</strong></div><em>{records.length ? Math.round((counts.absent / records.length) * 100) : 0}%</em></article>
      <article className="attendance-stat stat-excused"><span><ShieldCheck size={19} /></span><div><small>Excused</small><strong>{counts.excused}</strong></div><em>{records.length ? Math.round((counts.excused / records.length) * 100) : 0}%</em></article>
    </section>
    <section className="panel attendance-register">
      <div className="attendance-toolbar">
        <div className="date-navigator"><button onClick={() => shiftDate(-1)} aria-label="Previous day"><ChevronLeft size={17} /></button><label><CalendarDays size={16} /><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><button onClick={() => shiftDate(1)} aria-label="Next day"><ChevronRight size={17} /></button></div>
        <div className="attendance-filters"><div className="filter-select"><select value={courseId} onChange={(event) => setCourseId(event.target.value)} aria-label="Select course">{courses.map((course) => <option value={course.id} key={course.id}>{course.name}</option>)}</select><ChevronDown size={13} /></div><div className="filter-select"><select value={grade} onChange={(event) => setGrade(event.target.value)} aria-label="Select grade"><option value="">All grades</option>{["Grade 9", "Grade 10", "Grade 11", "Grade 12"].map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={13} /></div></div>
      </div>
      <div className="register-subtoolbar"><div><h2>{courses.find((course) => String(course.id) === courseId)?.name ?? "Select a course"}</h2><span>{records.length} students · {new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</span></div><div className="register-actions"><div className="search-field search-small"><Users size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find student…" /></div>{canManage && <button className="button button-secondary button-sm" onClick={() => markAll("present")}><CheckCheck size={15} />Mark all present</button>}</div></div>
      {loading ? <GorgeousLoader compact /> : filtered.length === 0 ? <EmptyState icon={<UserCheck size={26} />} title="No students in this register" description="Try a different grade or course filter." /> : <div className="table-scroll"><table className="data-table attendance-table"><thead><tr><th>Student</th><th>Class</th><th>Attendance status</th><th>Quick actions</th></tr></thead><tbody>{filtered.map((record) => <tr key={record.id}><td><div className="person-cell"><Avatar name={`${record.firstName} ${record.lastName}`} color={record.avatarColor} /><div><strong>{record.firstName} {record.lastName}</strong><span>{record.studentId}</span></div></div></td><td><span className="class-label">{record.grade} · {record.section}</span></td><td><div className="status-segmented">{["present", "late", "absent", "excused"].map((status) => <button key={status} className={`segment-${status} ${record.status === status ? "active" : ""}`} disabled={!canManage} onClick={() => setStatus(record.id, status)}>{status === "present" && <Check size={13} />}{status === "late" && <Clock3 size={13} />}{status === "absent" && <X size={13} />}{status === "excused" && <ShieldCheck size={13} />}{status}</button>)}</div></td><td>{canManage && <button className="text-button" onClick={() => setStatus(record.id, record.status === "present" ? "absent" : "present")}>Toggle</button>}</td></tr>)}</tbody></table></div>}
      <div className="register-footer"><span><ShieldCheck size={14} />Changes are saved securely to the student record.</span>{dirty && <strong>You have unsaved changes</strong>}</div>
    </section>
  </div>;
}
