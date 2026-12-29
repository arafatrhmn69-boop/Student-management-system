"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BookOpen, CalendarClock, ChevronDown, Clock3, GraduationCap, MapPin, Pencil, Plus, Search, Trash2, UserRound, Users, X } from "lucide-react";
import type { CourseData } from "@/lib/types";
import { EmptyState, Modal, PageHeading, StatusBadge } from "@/components/ui";
import { GorgeousLoader } from "@/components/ui/GorgeousLoader";
import { apiUrl, authHeaders } from "@/lib/api";

const emptyCourse = { name: "", code: "", instructor: "", instructorEmail: "", color: "violet", credits: "3", schedule: "", room: "", capacity: "40", status: "active", description: "" };

export function CoursesPage({
  onChanged,
  notify,
  canManage = true,
}: {
  onChanged: () => Promise<void>;
  notify: (message: string, type?: "success" | "error") => void;
  canManage?: boolean;
}) {
  const [courses, setCourses] = useState<CourseData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CourseData | null>(null);
  const [deleting, setDeleting] = useState<CourseData | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status) params.set("status", status);
    try {
      const response = await fetch(apiUrl(`/api/courses?${params}`), { headers: authHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load courses.");
      setCourses(result.data);
    } catch (err) { const message = err instanceof Error ? err.message : "Unable to load courses."; setError(message); notify(message, "error"); }
    finally { setLoading(false); }
  }, [search, status, notify]);
  useEffect(() => { const timeout = window.setTimeout(() => { void load(); }, search ? 250 : 0); return () => window.clearTimeout(timeout); }, [load, search]);

  const enrollments = courses.reduce((sum, course) => sum + course.enrolled, 0);
  const capacity = courses.reduce((sum, course) => sum + course.capacity, 0);
  const average = courses.length ? Math.round(enrollments / courses.length) : 0;
  const openAdd = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (course: CourseData) => { setEditing(course); setFormOpen(true); };
  const remove = async () => {
    if (!deleting) return;
    try {
      const response = await fetch(apiUrl(`/api/courses/${deleting.id}`), { method: "DELETE", headers: authHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to delete course.");
      setDeleting(null);
      await load();
      await onChanged();
      notify("Course deleted.");
    } catch (err) { notify(err instanceof Error ? err.message : "Unable to delete course.", "error"); }
  };

  return <div className="page-content">
    <PageHeading eyebrow="Curriculum management" title="Courses" description="Organize your curriculum, instructors, schedules, and classroom capacity." actions={canManage ? <button className="button button-primary" onClick={openAdd}><Plus size={17} />Add course</button> : undefined} />
    <section className="mini-stat-grid">
      <article className="mini-stat"><span className="mini-stat-icon icon-violet"><BookOpen size={19} /></span><div><span>Active courses</span><strong>{courses.filter((course) => course.status === "active").length}</strong></div></article>
      <article className="mini-stat"><span className="mini-stat-icon icon-blue"><Users size={19} /></span><div><span>Total enrollments</span><strong>{enrollments}</strong></div></article>
      <article className="mini-stat"><span className="mini-stat-icon icon-green"><GraduationCap size={19} /></span><div><span>Average class size</span><strong>{average}</strong></div></article>
      <article className="mini-stat"><span className="mini-stat-icon icon-amber"><Clock3 size={19} /></span><div><span>Capacity used</span><strong>{capacity ? Math.round((enrollments / capacity) * 100) : 0}%</strong></div></article>
    </section>
    <div className="section-toolbar"><div className="search-field"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search courses, codes, or instructors…" />{search && <button onClick={() => setSearch("")}><X size={14} /></button>}</div><div className="filter-select"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All courses</option><option value="active">Active</option><option value="inactive">Inactive</option></select><ChevronDown size={13} /></div></div>
    {error && <div className="inline-error">{error}</div>}
    {loading ? <GorgeousLoader /> : courses.length === 0 ? <div className="panel"><EmptyState icon={<BookOpen size={26} />} title="No courses found" description="Create a course or adjust your search filters." action={canManage ? <button className="button button-primary" onClick={openAdd}><Plus size={16} />Add course</button> : undefined} /></div> : <section className="course-grid">{courses.map((course) => {
      const percentage = course.capacity ? Math.min(100, Math.round((course.enrolled / course.capacity) * 100)) : 0;
      return <article className={`course-card course-${course.color}`} key={course.id}>
        <div className="course-color-bar" />
        <div className="course-card-header"><span className="course-icon"><BookOpen size={20} /></span><div className="course-card-actions">{canManage && <><button onClick={() => openEdit(course)} aria-label="Edit course"><Pencil size={15} /></button><button className="danger-action" onClick={() => setDeleting(course)} aria-label="Delete course"><Trash2 size={15} /></button></>}</div></div>
        <div className="course-title"><span>{course.code}</span><h3>{course.name}</h3><StatusBadge status={course.status} /></div>
        <p className="course-description">{course.description}</p>
        <div className="course-meta"><span><UserRound size={14} />{course.instructor}</span><span><CalendarClock size={14} />{course.schedule}</span><span><MapPin size={14} />{course.room}</span></div>
        <div className="course-capacity"><div><span>Enrollment</span><strong>{course.enrolled} / {course.capacity} students</strong></div><div className="progress-track"><span style={{ width: `${percentage}%` }} /></div></div>
        <div className="course-footer"><span>{course.credits} credits</span>{canManage && <button onClick={() => openEdit(course)}>View course details</button>}</div>
      </article>;
    })}</section>}
    <CourseFormModal open={formOpen} course={editing} onClose={() => setFormOpen(false)} notify={notify} onSaved={async () => { setFormOpen(false); await load(); await onChanged(); notify(editing ? "Course updated." : "Course created."); }} />
    <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete course?" description="This action cannot be undone.">
      <div className="modal-body"><p className="confirm-copy">Are you sure you want to delete <strong>{deleting?.name}</strong>? Attendance records linked to this course will also be removed.</p></div>
      <div className="modal-footer"><button className="button button-secondary" onClick={() => setDeleting(null)}>Cancel</button><button className="button button-danger" onClick={remove}>Delete course</button></div>
    </Modal>
  </div>;
}

function CourseFormModal({ open, course, onClose, onSaved, notify }: { open: boolean; course: CourseData | null; onClose: () => void; onSaved: () => Promise<void>; notify: (message: string, type?: "success" | "error") => void }) {
  const [form, setForm] = useState({ ...emptyCourse });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (course) setForm({ name: course.name, code: course.code, instructor: course.instructor, instructorEmail: course.instructorEmail, color: course.color, credits: String(course.credits), schedule: course.schedule, room: course.room, capacity: String(course.capacity), status: course.status, description: course.description });
      else setForm({ ...emptyCourse });
      setError("");
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [course, open]);
  const update = (key: keyof typeof emptyCourse, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const response = await fetch(apiUrl(course ? `/api/courses/${course.id}` : "/api/courses"), { method: course ? "PATCH" : "POST", headers: authHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(form) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save course.");
      await onSaved();
    } catch (err) { const message = err instanceof Error ? err.message : "Unable to save course."; setError(message); notify(message, "error"); }
    finally { setSaving(false); }
  };
  return <Modal open={open} onClose={onClose} title={course ? "Edit course" : "Add a new course"} description="Set up the course information and class schedule." wide>
    <form onSubmit={submit}><div className="modal-body">
      {error && <div className="inline-error">{error}</div>}
      <div className="form-grid">
        <label className="form-field form-span-2"><span>Course name<em>*</em></span><input required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="e.g. Advanced Mathematics" /></label>
        <label className="form-field"><span>Course code<em>*</em></span><input required value={form.code} onChange={(event) => update("code", event.target.value)} placeholder="MATH-201" /></label>
        <label className="form-field"><span>Credits</span><input type="number" min="1" max="12" value={form.credits} onChange={(event) => update("credits", event.target.value)} /></label>
        <label className="form-field"><span>Instructor<em>*</em></span><input required value={form.instructor} onChange={(event) => update("instructor", event.target.value)} placeholder="Full name" /></label>
        <label className="form-field"><span>Instructor email</span><input type="email" value={form.instructorEmail} onChange={(event) => update("instructorEmail", event.target.value)} placeholder="instructor@northstar.edu" /></label>
        <label className="form-field"><span>Schedule</span><input value={form.schedule} onChange={(event) => update("schedule", event.target.value)} placeholder="Mon, Wed · 09:00" /></label>
        <label className="form-field"><span>Room</span><input value={form.room} onChange={(event) => update("room", event.target.value)} placeholder="Room 204" /></label>
        <label className="form-field"><span>Capacity</span><input type="number" min="1" value={form.capacity} onChange={(event) => update("capacity", event.target.value)} /></label>
        <label className="form-field"><span>Status</span><select value={form.status} onChange={(event) => update("status", event.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
        <label className="form-field"><span>Card color</span><select value={form.color} onChange={(event) => update("color", event.target.value)}><option value="violet">Violet</option><option value="blue">Blue</option><option value="green">Green</option><option value="amber">Amber</option><option value="rose">Rose</option><option value="cyan">Cyan</option></select></label>
        <label className="form-field form-span-2"><span>Description</span><textarea rows={3} value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="Describe the course and learning outcomes…" /></label>
      </div>
    </div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : course ? "Save changes" : "Add course"}</button></div></form>
  </Modal>;
}
