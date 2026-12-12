"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  PenLine,
  Plus,
  Save,
  Search,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import type { CourseData } from "@/lib/types";
import type { SessionUser } from "@/lib/roles";
import { Avatar, EmptyState, Modal, PageHeading } from "@/components/ui";
import { GorgeousLoader } from "@/components/ui/GorgeousLoader";
import { apiUrl, authHeaders } from "@/lib/api";

type GradeEntry = {
  id: number;
  assignment: string;
  score: number;
  maxScore: number;
  feedback: string;
  term: string;
};

type GradeRow = {
  id: number;
  studentId: string;
  firstName: string;
  lastName: string;
  email: string;
  grade: string;
  section: string;
  avatarColor: string;
  average: number | null;
  attendanceRate: number;
  grades: GradeEntry[];
};

type GradebookData = {
  course: CourseData;
  courses: { id: number; name: string; code: string }[];
  term: string;
  data: GradeRow[];
};

const ASSIGNMENT_PRESETS = ["Midterm exam", "Research project", "Class participation", "Final exam", "Homework"];

function letterFor(average: number | null) {
  if (average === null) return { letter: "—", tone: "none" };
  if (average >= 90) return { letter: "A", tone: "a" };
  if (average >= 80) return { letter: "B", tone: "b" };
  if (average >= 70) return { letter: "C", tone: "c" };
  if (average >= 60) return { letter: "D", tone: "d" };
  return { letter: "F", tone: "f" };
}

export function GradebookPage({
  user,
  courses,
  initialCourseId,
  notify,
  onChanged,
}: {
  user: SessionUser;
  courses: CourseData[];
  initialCourseId: number | null;
  notify: (message: string, type?: "success" | "error") => void;
  onChanged: () => Promise<void>;
}) {
  const [courseId, setCourseId] = useState<string>(() =>
    initialCourseId ? String(initialCourseId) : courses.length ? String(courses[0].id) : "",
  );
  const [term, setTerm] = useState("Term 1");
  const [data, setData] = useState<GradebookData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<{ row: GradeRow; entry: GradeEntry | null } | null>(null);
  const [deleting, setDeleting] = useState<{ row: GradeRow; entry: GradeEntry } | null>(null);

  const load = useCallback(async () => {
    if (!courseId) {
      setLoading(false);
      setData(null);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ courseId, term });
      const response = await fetch(apiUrl(`/api/teacher/grades?${params}`), { headers: authHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load the gradebook.");
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load the gradebook.");
    } finally {
      setLoading(false);
    }
  }, [courseId, term]);

  useEffect(() => {
    const timeout = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  const rows = useMemo(
    () =>
      (data?.data ?? []).filter((row) =>
        `${row.firstName} ${row.lastName} ${row.studentId}`.toLowerCase().includes(search.toLowerCase()),
      ),
    [data, search],
  );

  const course = data?.course;
  const courseAverage = useMemo(() => {
    const scored = (data?.data ?? []).filter((row) => row.average !== null);
    if (!scored.length) return null;
    return Math.round((scored.reduce((sum, row) => sum + (row.average ?? 0), 0) / scored.length) * 10) / 10;
  }, [data]);

  const removeGrade = async () => {
    if (!deleting) return;
    try {
      const response = await fetch(apiUrl(`/api/teacher/grades/${deleting.entry.id}`), { method: "DELETE", headers: authHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to remove grade.");
      notify("Grade removed.");
      setDeleting(null);
      await load();
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Unable to remove grade.", "error");
    }
  };

  return (
    <div className="page-content">
      <PageHeading
        eyebrow="Student performance"
        title="Gradebook"
        description="Record assessment scores for your classes. Averages and letter grades update instantly."
        actions={
          data && rows.length ? (
            <button className="button button-primary" onClick={() => setEditing({ row: rows[0], entry: null })}>
              <Plus size={17} />Add grade
            </button>
          ) : undefined
        }
      />

      <section className="gradebook-toolbar panel">
        <div className="gradebook-filters">
          <label className="filter-select filter-wide">
            <BookOpen size={15} />
            <select value={courseId} onChange={(event) => setCourseId(event.target.value)} aria-label="Select course">
              {courses.length === 0 && <option value="">No courses assigned</option>}
              {(data?.courses ?? courses).map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.code}</option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>
          <label className="filter-select">
            <select value={term} onChange={(event) => setTerm(event.target.value)} aria-label="Select term">
              <option>Term 1</option>
              <option>Term 2</option>
              <option>Term 3</option>
            </select>
            <ChevronDown size={14} />
          </label>
          <div className="search-field search-small">
            <Search size={15} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a student…" />
            {search && <button onClick={() => setSearch("")} aria-label="Clear search"><X size={13} /></button>}
          </div>
        </div>
        <div className="gradebook-summary">
          <span><Users size={14} />{rows.length} students</span>
          <span><TrendingUp size={14} />Class average <strong>{courseAverage !== null ? `${courseAverage}%` : "—"}</strong></span>
          {course && <span className="gradebook-room">{course.schedule} · {course.room}</span>}
        </div>
      </section>

      {error && <div className="inline-error inline-error-flush">{error}</div>}

      {loading ? (
        <div className="panel"><GorgeousLoader compact /></div>
      ) : !data || courses.length === 0 ? (
        <div className="panel"><EmptyState icon={<BookOpen size={26} />} title="No courses assigned" description="Ask an administrator to assign a course to your teaching account." /></div>
      ) : rows.length === 0 ? (
        <div className="panel"><EmptyState icon={<ClipboardList size={26} />} title="No students found" description="Adjust the search or check back once students are enrolled." /></div>
      ) : (
        <section className="panel table-panel gradebook-panel">
          <div className="table-scroll">
            <table className="data-table gradebook-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Assessments</th>
                  <th>Average</th>
                  <th>Attendance</th>
                  <th className="align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const { letter, tone } = letterFor(row.average);
                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="person-cell">
                          <Avatar name={`${row.firstName} ${row.lastName}`} color={row.avatarColor} />
                          <div><strong>{row.firstName} {row.lastName}</strong><span>{row.studentId} · {row.email}</span></div>
                        </div>
                      </td>
                      <td><span className="class-label">{row.grade} · {row.section}</span></td>
                      <td>
                        <div className="grade-chips">
                          {row.grades.length ? row.grades.map((entry) => (
                            <button key={entry.id} className="grade-chip" title={`${entry.assignment} — edit`} onClick={() => setEditing({ row, entry })}>
                              {entry.score}<span>/{entry.maxScore}</span>
                            </button>
                          )) : <span className="muted-cell">Not graded yet</span>}
                        </div>
                      </td>
                      <td>
                        <span className={`grade-pill grade-${tone}`}>
                          {row.average !== null ? `${row.average}%` : "—"}<em>{letter}</em>
                        </span>
                      </td>
                      <td>
                        <div className="inline-progress">
                          <div className="progress-track"><span style={{ width: `${row.attendanceRate}%` }} /></div>
                          <strong>{row.attendanceRate}%</strong>
                        </div>
                      </td>
                      <td className="align-right">
                        <div className="row-actions">
                          <button className="text-button" onClick={() => setEditing({ row, entry: null })}><PenLine size={14} />Grade</button>
                          {row.grades.length > 0 && (
                            <button className="icon-button subtle" onClick={() => setDeleting({ row, entry: row.grades[0] })} aria-label="Remove latest grade"><Trash2 size={15} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data && (
        <GradeModal
          open={Boolean(editing)}
          onClose={() => setEditing(null)}
          row={editing?.row ?? null}
          entry={editing?.entry ?? null}
          courseName={data.course.name}
          courseId={data.course.id}
          term={term}
          teacherName={user.name}
          onSaved={async (message) => {
            notify(message);
            setEditing(null);
            await load();
            await onChanged();
          }}
          notify={notify}
        />
      )}

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Remove grade?" description="The score will be deleted from the student record.">
        <div className="modal-body">
          <p className="confirm-copy">
            Remove <strong>{deleting?.entry.assignment}</strong> for <strong>{deleting?.row.firstName} {deleting?.row.lastName}</strong> ({deleting?.entry.score}/{deleting?.entry.maxScore})?
          </p>
        </div>
        <div className="modal-footer">
          <button className="button button-secondary" onClick={() => setDeleting(null)}>Cancel</button>
          <button className="button button-danger" onClick={removeGrade}><Trash2 size={15} />Remove grade</button>
        </div>
      </Modal>
    </div>
  );
}

function GradeModal({
  open,
  onClose,
  row,
  entry,
  courseName,
  courseId,
  term,
  teacherName,
  onSaved,
  notify,
}: {
  open: boolean;
  onClose: () => void;
  row: GradeRow | null;
  entry: GradeEntry | null;
  courseName: string;
  courseId: number;
  term: string;
  teacherName: string;
  onSaved: (message: string) => Promise<void>;
  notify: (message: string, type?: "success" | "error") => void;
}) {
  const [assignment, setAssignment] = useState("");
  const [score, setScore] = useState("85");
  const [maxScore, setMaxScore] = useState("100");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setAssignment(entry?.assignment ?? ASSIGNMENT_PRESETS[0]);
      setScore(entry ? String(entry.score) : "85");
      setMaxScore(entry ? String(entry.maxScore) : "100");
      setFeedback(entry?.feedback ?? "");
      setError("");
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [entry, open]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!row) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(apiUrl("/api/teacher/grades"), {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ courseId, studentId: row.id, assignment, score: Number(score), maxScore: Number(maxScore), term, feedback }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save grade.");
      await onSaved(`${row.firstName} ${row.lastName} · ${assignment} saved as ${score}/${maxScore}.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to save grade.";
      setError(message);
      notify(message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={entry ? "Update grade" : "Add grade"} description={row ? `${row.firstName} ${row.lastName} · ${courseName}` : undefined}>
      <form onSubmit={submit}>
        <div className="modal-body">
          {error && <div className="inline-error">{error}</div>}
          <div className="form-grid">
            <label className="form-field form-span-2">
              <span>Assessment<em>*</em></span>
              <input required list="assignment-presets" value={assignment} onChange={(event) => setAssignment(event.target.value)} placeholder="e.g. Midterm exam" />
              <datalist id="assignment-presets">{ASSIGNMENT_PRESETS.map((preset) => <option key={preset} value={preset} />)}</datalist>
            </label>
            <label className="form-field">
              <span>Score<em>*</em></span>
              <input required type="number" min="0" max={Number(maxScore) || 100} value={score} onChange={(event) => setScore(event.target.value)} />
            </label>
            <label className="form-field">
              <span>Out of<em>*</em></span>
              <input required type="number" min="1" max="1000" value={maxScore} onChange={(event) => setMaxScore(event.target.value)} />
            </label>
            <label className="form-field form-span-2">
              <span>Feedback for the student</span>
              <textarea rows={3} value={feedback} onChange={(event) => setFeedback(event.target.value)} placeholder="Optional note that appears in the student portal." />
            </label>
          </div>
          <div className="grade-preview">
            <CheckCircle2 size={16} />
            <span>Preview grade</span>
            <strong>{letterFor(Number(maxScore) ? Math.round((Number(score) / Number(maxScore)) * 1000) / 10 : null).letter}</strong>
            <em>{Number(maxScore) ? Math.round((Number(score) / Number(maxScore)) * 100) : 0}% · recorded by {teacherName}</em>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
          <button className="button button-primary" disabled={saving}><Save size={16} />{saving ? "Saving…" : entry ? "Update grade" : "Save grade"}</button>
        </div>
      </form>
    </Modal>
  );
}
