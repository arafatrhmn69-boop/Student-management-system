"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  Eye,
  Filter,
  Mail,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { DashboardData, StudentData } from "@/lib/types";
import { Avatar, EmptyState, Modal, PageHeading, StatusBadge, formatCurrency, formatDate } from "@/components/ui";
import { GorgeousLoader } from "@/components/ui/GorgeousLoader";
import { apiUrl, authHeaders } from "@/lib/api";
import { InlineCell } from "@/components/InlineCell";

const emptyForm = {
  firstName: "", lastName: "", email: "", phone: "", gender: "Female", dateOfBirth: "2009-01-01",
  grade: "Grade 9", section: "A", status: "active", address: "", guardianName: "", guardianPhone: "",
  enrollmentDate: new Date().toISOString().slice(0, 10), totalFees: "1800", paidFees: "0", notes: "",
};

const GRADE_OPTIONS = ["Grade 9", "Grade 10", "Grade 11", "Grade 12"];

const STUDENT_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "graduated", label: "Graduated" },
  { value: "transferred", label: "Transferred" },
];

export function StudentsPage({
  dashboard,
  onAdd,
  onEdit,
  onView,
  onDelete,
  onBulkDelete,
  onExport,
  notify,
  canAdd = true,
  canEdit = true,
  canDelete = true,
  onInlineSaved,
}: {
  dashboard: DashboardData;
  onAdd: () => void;
  onEdit: (student: StudentData) => void;
  onView: (student: StudentData) => void;
  onDelete: (student: StudentData) => void;
  onBulkDelete: (ids: number[]) => Promise<void>;
  onExport: () => void;
  notify: (message: string, type?: "success" | "error") => void;
  /** Permission-based UI gating (mirrors the API). */
  canAdd?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onInlineSaved?: (student: StudentData) => void;
}) {
  const [students, setStudents] = useState<StudentData[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [grade, setGrade] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<number[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({ page: String(page), limit: "8" });
      if (search) params.set("search", search);
      if (grade) params.set("grade", grade);
      if (status) params.set("status", status);
      try {
        const response = await fetch(apiUrl(`/api/students?${params}`), { signal: controller.signal, headers: authHeaders() });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load students.");
        setStudents(result.data);
        setTotal(result.total);
        setTotalPages(result.totalPages);
        setSelected([]);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        const message = err instanceof Error ? err.message : "Unable to load students.";
        setError(message);
        notify(message, "error");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search ? 280 : 0);
    return () => { controller.abort(); window.clearTimeout(timeout); };
  }, [search, grade, status, page, notify]);

  const allSelected = students.length > 0 && students.every((student) => selected.includes(student.id));
  const toggleAll = () => setSelected(allSelected ? [] : students.map((student) => student.id));
  const toggleOne = (id: number) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const resetFilters = () => { setSearch(""); setGrade(""); setStatus(""); setPage(1); };

  /** Save a single cell through PATCH /api/students/{id}/inline-update. */
  const inlineSave = async (student: StudentData, field: string, value: string) => {
    try {
      const response = await fetch(apiUrl(`/api/students/${student.id}/inline-update`), {
        method: "PATCH",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ field, value }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.details?.[0]?.message || result.error || "Unable to save this change.");
      setStudents((current) => current.map((row) => (row.id === result.id ? result : row)));
      notify("Saved!", "success");
      onInlineSaved?.(result as StudentData);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to save this change.";
      notify(message, "error");
      throw err;
    }
  };

  const summary = useMemo(() => [
    { label: "Total students", value: dashboard.stats.totalStudents, icon: Users, color: "violet" },
    { label: "Active students", value: dashboard.stats.activeStudents, icon: Check, color: "green" },
    { label: "New this month", value: dashboard.stats.newEnrollments, icon: UserRound, color: "blue" },
    { label: "Outstanding fees", value: formatCurrency(dashboard.stats.pendingFees), icon: Wallet, color: "amber" },
  ], [dashboard]);

  return (
    <div className="page-content">
      <PageHeading eyebrow="Student information system" title="Students" description="Manage student profiles, enrollment, and academic records in one place. Click any highlighted cell to edit it inline." actions={<><button className="button button-secondary" onClick={onExport}><Download size={16} />Export</button>{canAdd && <button className="button button-primary" onClick={onAdd}><Plus size={17} />Add student</button>}</>} />

      <section className="mini-stat-grid">
        {summary.map((item) => { const Icon = item.icon; return <article className="mini-stat" key={item.label}><span className={`mini-stat-icon icon-${item.color}`}><Icon size={19} /></span><div><span>{item.label}</span><strong>{item.value}</strong></div></article>; })}
      </section>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="toolbar-left"><div className="search-field"><Search size={17} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search students…" aria-label="Search students" />{search && <button onClick={() => setSearch("")} aria-label="Clear search"><X size={14} /></button>}</div><div className="filter-select"><Filter size={15} /><select value={grade} onChange={(event) => { setGrade(event.target.value); setPage(1); }} aria-label="Filter by grade"><option value="">All grades</option>{GRADE_OPTIONS.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={13} /></div><div className="filter-select"><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} aria-label="Filter by status"><option value="">All status</option><option value="active">Active</option><option value="inactive">Inactive</option></select><ChevronDown size={13} /></div></div>
          <div className="toolbar-right">
            {canEdit && <span className="inline-edit-hint"><Pencil size={12} />Click a cell to edit</span>}
            <span className="result-count">{total} student{total === 1 ? "" : "s"}</span>
          </div>
        </div>
        {canDelete && selected.length > 0 && <div className="bulk-bar"><span><Check size={15} />{selected.length} selected</span><button onClick={() => setConfirmBulkDelete(true)}><Trash2 size={14} />Delete selected</button><button onClick={() => setSelected([])}>Clear</button></div>}
        {error && <div className="inline-error">{error}</div>}
        {loading ? <GorgeousLoader compact /> : students.length === 0 ? <EmptyState icon={<Users size={26} />} title="No students found" description="Try adjusting your filters or add a new student." action={<button className="button button-secondary" onClick={resetFilters}>Clear filters</button>} /> : (
          <div className="table-scroll">
            <table className="data-table students-table">
              <thead><tr>{canDelete && <th className="checkbox-cell"><input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all students" /></th>}<th>Student</th><th>Contact</th><th>Class</th><th>Guardian</th><th>Fee status</th><th>Status</th><th className="actions-cell">Actions</th></tr></thead>
              <tbody>{students.map((student) => {
                const feeStatus = student.paidFees >= student.totalFees ? "paid" : student.paidFees > 0 ? "partial" : "pending";
                return <tr key={student.id} className={selected.includes(student.id) ? "selected-row" : ""}>
                  {canDelete && <td className="checkbox-cell"><input type="checkbox" checked={selected.includes(student.id)} onChange={() => toggleOne(student.id)} aria-label={`Select ${student.firstName}`} /></td>}
                  <td>
                    <div className="person-cell">
                      <button type="button" className="avatar-button" onClick={() => onView(student)} aria-label={`Open ${student.firstName} ${student.lastName}'s profile`}>
                        <Avatar name={`${student.firstName} ${student.lastName}`} color={student.avatarColor} />
                      </button>
                      <div>
                        <InlineCell
                          value={`${student.firstName} ${student.lastName}`}
                          display={<strong>{student.firstName} {student.lastName}</strong>}
                          disabled={!canEdit}
                          ariaLabel="student name"
                          onSave={(next) => inlineSave(student, "name", next)}
                        />
                        <small>{student.studentId}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="stacked-cell">
                      <span>{student.email}</span>
                      <InlineCell
                        value={student.phone}
                        display={<small>{student.phone}</small>}
                        type="tel"
                        disabled={!canEdit}
                        ariaLabel="phone number"
                        onSave={(next) => inlineSave(student, "phone", next)}
                      />
                    </div>
                  </td>
                  <td>
                    <div className="stacked-cell">
                      <InlineCell
                        value={student.grade}
                        display={<span className="class-label">{student.grade}</span>}
                        options={GRADE_OPTIONS.map((option) => ({ value: option, label: option }))}
                        disabled={!canEdit}
                        ariaLabel="class"
                        onSave={(next) => inlineSave(student, "grade", next)}
                      />
                      <small>Section {student.section}</small>
                    </div>
                  </td>
                  <td><div className="stacked-cell"><span>{student.guardianName}</span><small>{student.guardianPhone}</small></div></td>
                  <td><StatusBadge status={feeStatus} /></td>
                  <td>
                    <InlineCell
                      value={student.status}
                      display={<StatusBadge status={student.status} />}
                      options={STUDENT_STATUS_OPTIONS}
                      disabled={!canEdit}
                      ariaLabel="status"
                      onSave={(next) => inlineSave(student, "status", next)}
                    />
                  </td>
                  <td><div className="row-actions"><button onClick={() => onView(student)} aria-label="View student"><Eye size={15} /></button>{canEdit && <button onClick={() => onEdit(student)} aria-label="Edit student"><Pencil size={15} /></button>}{canDelete && <button className="danger-action" onClick={() => onDelete(student)} aria-label="Delete student"><Trash2 size={15} /></button>}</div></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        )}
        <div className="table-footer"><span>Showing {students.length ? (page - 1) * 8 + 1 : 0}–{Math.min(page * 8, total)} of {total}</span><div className="pagination"><button disabled={page === 1} onClick={() => setPage((value) => value - 1)} aria-label="Previous page"><ArrowLeft size={15} /></button>{Array.from({ length: totalPages }, (_, index) => index + 1).slice(Math.max(0, page - 3), Math.max(5, page + 2)).map((item) => <button key={item} className={item === page ? "active" : ""} onClick={() => setPage(item)}>{item}</button>)}<button disabled={page === totalPages} onClick={() => setPage((value) => value + 1)} aria-label="Next page"><ArrowRight size={15} /></button></div></div>
      </section>
      <Modal open={confirmBulkDelete} onClose={() => setConfirmBulkDelete(false)} title="Delete selected students?" description="This permanently removes the selected student records and related records.">
        <div className="modal-body"><p className="confirm-copy">Delete <strong>{selected.length} students</strong>? This action cannot be undone.</p></div>
        <div className="modal-footer"><button className="button button-secondary" onClick={() => setConfirmBulkDelete(false)}>Cancel</button><button className="button button-danger" onClick={async () => { await onBulkDelete(selected); setSelected([]); setConfirmBulkDelete(false); }}><Trash2 size={15} />Delete students</button></div>
      </Modal>
    </div>
  );
}

export function StudentFormModal({ open, student, onClose, onSaved, notify }: { open: boolean; student: StudentData | null; onClose: () => void; onSaved: (student: StudentData) => void; notify: (message: string, type?: "success" | "error") => void }) {
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (student) setForm({
        firstName: student.firstName, lastName: student.lastName, email: student.email, phone: student.phone,
        gender: student.gender, dateOfBirth: student.dateOfBirth, grade: student.grade, section: student.section,
        status: student.status, address: student.address, guardianName: student.guardianName,
        guardianPhone: student.guardianPhone, enrollmentDate: student.enrollmentDate,
        totalFees: String(student.totalFees), paidFees: String(student.paidFees), notes: student.notes,
      });
      else setForm({ ...emptyForm });
      setError("");
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [student, open]);
  const update = (key: keyof typeof emptyForm, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true); setError("");
    try {
      const response = await fetch(apiUrl(student ? `/api/students/${student.id}` : "/api/students"), { method: student ? "PATCH" : "POST", headers: authHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(student ? (({ paidFees: _paidFees, ...values }) => values)(form) : form) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save student.");
      onSaved(result);
    } catch (err) { const message = err instanceof Error ? err.message : "Unable to save student."; setError(message); notify(message, "error"); }
    finally { setSaving(false); }
  };
  return <Modal open={open} onClose={onClose} title={student ? "Edit student" : "Add a new student"} description={student ? `Update ${student.firstName}’s information below.` : "Create a student profile and enroll them in your school."} wide>
    <form onSubmit={submit}>
      <div className="modal-body">
        {error && <div className="inline-error">{error}</div>}
        <div className="form-section-title"><span>01</span><div><strong>Personal information</strong><p>Basic student details and contact information.</p></div></div>
        <div className="form-grid">
          <label className="form-field"><span>First name<em>*</em></span><input required value={form.firstName} onChange={(event) => update("firstName", event.target.value)} placeholder="e.g. Olivia" /></label>
          <label className="form-field"><span>Last name<em>*</em></span><input required value={form.lastName} onChange={(event) => update("lastName", event.target.value)} placeholder="e.g. Rhye" /></label>
          <label className="form-field"><span>Email address<em>*</em></span><input required type="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="student@northstar.edu" /></label>
          <label className="form-field"><span>Phone number</span><input value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+1 (555) 000-0000" /></label>
          <label className="form-field"><span>Date of birth</span><input type="date" value={form.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} /></label>
          <label className="form-field"><span>Gender</span><select value={form.gender} onChange={(event) => update("gender", event.target.value)}><option>Female</option><option>Male</option><option>Other</option></select></label>
          <label className="form-field form-span-2"><span>Home address</span><input value={form.address} onChange={(event) => update("address", event.target.value)} placeholder="Street address, city" /></label>
        </div>
        <div className="form-section-title"><span>02</span><div><strong>Academic information</strong><p>Grade placement, section, and enrollment status.</p></div></div>
        <div className="form-grid">
          <label className="form-field"><span>Grade<em>*</em></span><select value={form.grade} onChange={(event) => update("grade", event.target.value)}>{["Grade 9", "Grade 10", "Grade 11", "Grade 12"].map((grade) => <option key={grade}>{grade}</option>)}</select></label>
          <label className="form-field"><span>Section</span><select value={form.section} onChange={(event) => update("section", event.target.value)}>{["A", "B", "C", "D"].map((section) => <option key={section}>{section}</option>)}</select></label>
          <label className="form-field"><span>Enrollment date</span><input type="date" value={form.enrollmentDate} onChange={(event) => update("enrollmentDate", event.target.value)} /></label>
          <label className="form-field"><span>Status</span><select value={form.status} onChange={(event) => update("status", event.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
        </div>
        <div className="form-section-title"><span>03</span><div><strong>Guardian & fees</strong><p>Emergency contact and tuition information.</p></div></div>
        <div className="form-grid">
          <label className="form-field"><span>Guardian name</span><input value={form.guardianName} onChange={(event) => update("guardianName", event.target.value)} placeholder="Full name" /></label>
          <label className="form-field"><span>Guardian phone</span><input value={form.guardianPhone} onChange={(event) => update("guardianPhone", event.target.value)} placeholder="+1 (555) 000-0000" /></label>
          <label className="form-field"><span>Total fees ($)</span><input type="number" min="0" value={form.totalFees} onChange={(event) => update("totalFees", event.target.value)} /></label>
          <label className="form-field"><span>Fees paid ($)</span><input type="number" min="0" value={form.paidFees} onChange={(event) => update("paidFees", event.target.value)} readOnly={Boolean(student)} /></label>
          <label className="form-field form-span-2"><span>Notes</span><textarea rows={2} value={form.notes} onChange={(event) => update("notes", event.target.value)} placeholder="Any additional information…" /></label>
        </div>
      </div>
      <div className="modal-footer"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : student ? "Save changes" : "Add student"}</button></div>
    </form>
  </Modal>;
}

export function StudentDetailModal({ student, onClose, onEdit, canEdit = true }: { student: StudentData | null; onClose: () => void; onEdit: (student: StudentData) => void; canEdit?: boolean }) {
  if (!student) return null;
  const feePercent = student.totalFees ? Math.round((student.paidFees / student.totalFees) * 100) : 0;
  return <Modal open={Boolean(student)} onClose={onClose} title="Student profile" description="Complete academic and contact information." wide>
    <div className="modal-body">
      <div className="profile-hero"><Avatar name={`${student.firstName} ${student.lastName}`} color={student.avatarColor} size="xl" /><div><h3>{student.firstName} {student.lastName}</h3><p>{student.studentId} · {student.grade}, Section {student.section}</p><StatusBadge status={student.status} /></div>{canEdit && <button className="button button-secondary button-sm" onClick={() => onEdit(student)}><Pencil size={14} />Edit profile</button>}</div>
      <div className="profile-grid">
        <section className="profile-section"><h4><UserRound size={16} />Personal details</h4><dl><div><dt>Email</dt><dd>{student.email}</dd></div><div><dt>Phone</dt><dd>{student.phone}</dd></div><div><dt>Date of birth</dt><dd>{formatDate(student.dateOfBirth)}</dd></div><div><dt>Gender</dt><dd>{student.gender}</dd></div><div><dt>Address</dt><dd>{student.address}</dd></div></dl></section>
        <section className="profile-section"><h4><Users size={16} />Guardian information</h4><dl><div><dt>Name</dt><dd>{student.guardianName}</dd></div><div><dt>Phone</dt><dd>{student.guardianPhone}</dd></div><div><dt>Enrollment date</dt><dd>{formatDate(student.enrollmentDate)}</dd></div><div><dt>Academic year</dt><dd>2026–2027</dd></div></dl></section>
      </div>
      <section className="profile-fees"><div><span className="profile-fees-icon"><Wallet size={19} /></span><div><strong>Fee summary</strong><p>{formatCurrency(student.paidFees)} paid of {formatCurrency(student.totalFees)}</p></div><strong>{feePercent}%</strong></div><div className="progress-track"><span style={{ width: `${feePercent}%` }} /></div><div className="fee-balance"><span>Outstanding balance</span><strong>{formatCurrency(student.totalFees - student.paidFees)}</strong></div></section>
      {student.notes && <div className="profile-notes"><strong>Notes</strong><p>{student.notes}</p></div>}
    </div>
    <div className="modal-footer"><button className="button button-secondary" onClick={onClose}>Close</button></div>
  </Modal>;
}
