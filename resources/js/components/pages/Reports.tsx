"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, Download, FileSpreadsheet, GraduationCap, Printer, TrendingUp, Users, Wallet } from "lucide-react";
import type { DashboardData, StudentData } from "@/lib/types";
import { AttendanceBars, EnrollmentChart, GradeBars } from "@/components/charts";
import { PageHeading, formatCurrency } from "@/components/ui";
import { GorgeousLoader } from "@/components/ui/GorgeousLoader";
import { apiUrl, authHeaders } from "@/lib/api";

export function ReportsPage({
  dashboard,
  notify,
  canExport = true,
}: {
  dashboard: DashboardData;
  notify: (message: string, type?: "success" | "error") => void;
  canExport?: boolean;
}) {
  const [students, setStudents] = useState<StudentData[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { fetch(apiUrl("/api/students?limit=50"), { headers: authHeaders() }).then((response) => response.json()).then((result) => { setStudents(result.data ?? []); setLoading(false); }).catch(() => setLoading(false)); }, []);

  const gradeRows = useMemo(() => ["Grade 9", "Grade 10", "Grade 11", "Grade 12"].map((grade) => {
    const rows = students.filter((student) => student.grade === grade);
    const total = rows.reduce((sum, student) => sum + student.totalFees, 0);
    const paid = rows.reduce((sum, student) => sum + student.paidFees, 0);
    return { grade, students: rows.length, billed: total, collected: paid, rate: total ? Math.round((paid / total) * 100) : 0 };
  }), [students]);

  const exportCsv = () => {
    const headers = ["Student ID", "First Name", "Last Name", "Email", "Grade", "Section", "Status", "Enrollment Date", "Total Fees", "Paid Fees", "Outstanding"];
    const rows = students.map((student) => [student.studentId, student.firstName, student.lastName, student.email, student.grade, student.section, student.status, student.enrollmentDate, student.totalFees, student.paidFees, student.totalFees - student.paidFees]);
    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `northstar-student-report-${new Date().toISOString().slice(0, 10)}.csv`; anchor.click(); URL.revokeObjectURL(url);
    notify("Student report exported.");
  };

  return <div className="page-content reports-page">
    <PageHeading eyebrow="Analytics & insights" title="Reports" description="Turn campus data into clear, actionable academic and financial insights." actions={canExport ? <><button className="button button-secondary" onClick={() => window.print()}><Printer size={16} />Print</button><button className="button button-primary" onClick={exportCsv}><Download size={16} />Export CSV</button></> : undefined} />
    <section className="report-banner"><div><span><FileSpreadsheet size={22} /></span><div><strong>Academic year 2026–2027</strong><p>Live report generated from your school’s student, attendance, and fee records.</p></div></div><span className="report-status"><i />Data up to date</span></section>
    <section className="kpi-grid">
      <article className="kpi-card"><div className="kpi-top"><span className="kpi-icon icon-violet"><Users size={20} /></span></div><span className="kpi-label">Total enrollment</span><strong className="fee-kpi-value">{dashboard.stats.totalStudents}</strong><span className="kpi-note">{dashboard.stats.activeStudents} active students</span></article>
      <article className="kpi-card"><div className="kpi-top"><span className="kpi-icon icon-green"><TrendingUp size={20} /></span></div><span className="kpi-label">Attendance rate</span><strong className="fee-kpi-value">{dashboard.stats.attendanceRate}%</strong><span className="kpi-note">Above 85% target</span></article>
      <article className="kpi-card"><div className="kpi-top"><span className="kpi-icon icon-blue"><GraduationCap size={20} /></span></div><span className="kpi-label">Active courses</span><strong className="fee-kpi-value">{dashboard.stats.totalCourses}</strong><span className="kpi-note">Across 4 grade levels</span></article>
      <article className="kpi-card"><div className="kpi-top"><span className="kpi-icon icon-amber"><Wallet size={20} /></span></div><span className="kpi-label">Fee collection</span><strong className="fee-kpi-value">{dashboard.stats.feeCollectionRate}%</strong><span className="kpi-note">{formatCurrency(dashboard.stats.pendingFees)} outstanding</span></article>
    </section>
    <section className="dashboard-grid reports-grid">
      <article className="panel chart-panel"><div className="panel-header"><div><h2>Enrollment & attendance trend</h2><p>Six-month academic performance overview</p></div><BarChart3 size={19} className="muted-icon" /></div><EnrollmentChart data={dashboard.enrollmentTrend} /></article>
      <article className="panel"><div className="panel-header"><div><h2>Weekly attendance</h2><p>Present students by day</p></div><span className="live-badge"><i />Live</span></div><AttendanceBars data={dashboard.attendanceTrend} /></article>
      <article className="panel"><div className="panel-header"><div><h2>Enrollment by grade</h2><p>Student distribution across grade levels</p></div></div><GradeBars data={dashboard.gradeDistribution} /></article>
      <article className="panel fee-report-panel"><div className="panel-header"><div><h2>Fee collection rate</h2><p>Current academic year</p></div></div><div className="fee-ring" style={{ background: `conic-gradient(#7c5cfc 0% ${dashboard.stats.feeCollectionRate}%, #eeedf5 ${dashboard.stats.feeCollectionRate}% 100%)` }}><div><strong>{dashboard.stats.feeCollectionRate}%</strong><span>collected</span></div></div><div className="fee-ring-legend"><span><i className="legend-dot dot-violet" />Collected<strong>{formatCurrency(dashboard.stats.collectedFees)}</strong></span><span><i className="legend-dot dot-gray" />Outstanding<strong>{formatCurrency(dashboard.stats.pendingFees)}</strong></span></div></article>
      <article className="panel table-panel report-table-panel"><div className="panel-header"><div><h2>Grade-level summary</h2><p>Enrollment and fee performance by grade</p></div>{canExport && <button className="text-button" onClick={exportCsv}><Download size={14} />Download</button>}</div>{loading ? <GorgeousLoader compact /> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Grade</th><th>Students</th><th>Total billed</th><th>Collected</th><th>Collection rate</th></tr></thead><tbody>{gradeRows.map((row) => <tr key={row.grade}><td><strong>{row.grade}</strong></td><td>{row.students}</td><td>{formatCurrency(row.billed)}</td><td>{formatCurrency(row.collected)}</td><td><div className="inline-progress"><div className="progress-track"><span style={{ width: `${row.rate}%` }} /></div><strong>{row.rate}%</strong></div></td></tr>)}</tbody></table></div>}</article>
    </section>
  </div>;
}
