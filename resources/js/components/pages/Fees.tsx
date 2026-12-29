"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowDownLeft, CheckCircle2, ChevronDown, CircleDollarSign, CreditCard, Download, Pencil, Plus, ReceiptText, Search, Trash2, TrendingUp, Wallet, X } from "lucide-react";
import type { DashboardData, PaymentData, StudentData } from "@/lib/types";
import { EmptyState, Modal, PageHeading, StatusBadge, formatCurrency, formatDate } from "@/components/ui";
import { GorgeousLoader } from "@/components/ui/GorgeousLoader";
import { apiUrl, authHeaders } from "@/lib/api";

export function FeesPage({
  dashboard,
  onChanged,
  notify,
  canManage = true,
}: {
  dashboard: DashboardData;
  onChanged: () => Promise<void>;
  notify: (message: string, type?: "success" | "error") => void;
  canManage?: boolean;
}) {
  const [payments, setPayments] = useState<PaymentData[]>([]);
  const [students, setStudents] = useState<StudentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentData | null>(null);
  const [deleting, setDeleting] = useState<PaymentData | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [paymentResponse, studentResponse] = await Promise.all([fetch(apiUrl("/api/payments"), { headers: authHeaders() }), fetch(apiUrl("/api/students?limit=50"), { headers: authHeaders() })]);
      const paymentResult = await paymentResponse.json();
      const studentResult = await studentResponse.json();
      if (!paymentResponse.ok || !studentResponse.ok) throw new Error("Unable to load fee records.");
      setPayments(paymentResult.data);
      setStudents(studentResult.data);
    } catch (err) { const message = err instanceof Error ? err.message : "Unable to load fee records."; setError(message); notify(message, "error"); }
    finally { setLoading(false); }
  }, [notify]);
  useEffect(() => { const timeout = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timeout); }, [load]);

  const filtered = payments.filter((payment) => {
    const matchesSearch = `${payment.studentName} ${payment.studentCode} ${payment.reference}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (!status || payment.status === status);
  });
  const thisMonth = payments.filter((payment) => payment.paidAt.slice(0, 7) === new Date().toISOString().slice(0, 7)).reduce((sum, payment) => sum + payment.amount, 0);
  const stats = [
    { label: "Total billed", value: formatCurrency(dashboard.stats.totalFees), icon: Wallet, color: "violet", note: "Current academic year" },
    { label: "Collected", value: formatCurrency(dashboard.stats.collectedFees), icon: CheckCircle2, color: "green", note: `${dashboard.stats.feeCollectionRate}% collection rate` },
    { label: "Outstanding", value: formatCurrency(dashboard.stats.pendingFees), icon: CircleDollarSign, color: "amber", note: "Across all student accounts" },
    { label: "Collected this month", value: formatCurrency(thisMonth), icon: TrendingUp, color: "blue", note: `${payments.filter((payment) => payment.paidAt.slice(0, 7) === new Date().toISOString().slice(0, 7)).length} transactions` },
  ];

  const deletePayment = async () => {
    if (!deleting) return;
    try {
      const response = await fetch(apiUrl(`/api/payments/${deleting.id}`), { method: "DELETE", headers: authHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to delete payment.");
      setDeleting(null);
      await load();
      await onChanged();
      notify("Payment removed and balance adjusted.");
    } catch (err) { notify(err instanceof Error ? err.message : "Unable to delete payment.", "error"); }
  };

  const downloadReceipt = (payment: PaymentData) => {
    const content = [`NORTHSTAR ACADEMY`, `Payment Receipt`, ``, `Reference: ${payment.reference}`, `Student: ${payment.studentName} (${payment.studentCode})`, `Date: ${formatDate(payment.paidAt)}`, `Amount: ${formatCurrency(payment.amount)}`, `Method: ${payment.method}`, `Status: ${payment.status}`, ``, `Thank you for your payment.`].join("\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${payment.reference}.txt`; anchor.click(); URL.revokeObjectURL(url);
    notify("Receipt downloaded.");
  };

  return <div className="page-content">
    <PageHeading eyebrow="Finance dashboard" title="Fees & payments" description="Track tuition collection, outstanding balances, and payment history." actions={canManage ? <button className="button button-primary" onClick={() => setFormOpen(true)}><Plus size={17} />Record payment</button> : undefined} />
    <section className="kpi-grid fee-kpi-grid">{stats.map((stat) => { const Icon = stat.icon; return <article className="kpi-card" key={stat.label}><div className="kpi-top"><span className={`kpi-icon icon-${stat.color}`}><Icon size={20} /></span></div><span className="kpi-label">{stat.label}</span><strong className="fee-kpi-value">{stat.value}</strong><span className="kpi-note">{stat.note}</span></article>; })}</section>
    <section className="fee-insight-grid">
      <article className="panel collection-panel"><div className="panel-header"><div><h2>Fee collection</h2><p>Academic year 2026–2027</p></div><span className="collection-percent">{dashboard.stats.feeCollectionRate}%</span></div><div className="collection-progress"><div className="progress-track"><span style={{ width: `${dashboard.stats.feeCollectionRate}%` }} /></div><div><span><i className="legend-dot dot-violet" />Collected <strong>{formatCurrency(dashboard.stats.collectedFees)}</strong></span><span><i className="legend-dot dot-gray" />Outstanding <strong>{formatCurrency(dashboard.stats.pendingFees)}</strong></span></div></div></article>
      <article className="payment-tip"><span><ReceiptText size={22} /></span><div><strong>Keep records accurate</strong><p>Record every payment against a student account to keep balances and receipts up to date.</p></div><ArrowDownLeft size={26} /></article>
    </section>
    <section className="panel table-panel">
      <div className="table-toolbar"><div className="toolbar-left"><div className="search-field"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search payments…" />{search && <button onClick={() => setSearch("")}><X size={14} /></button>}</div><div className="filter-select"><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All payments</option><option value="paid">Paid</option><option value="partial">Partial</option></select><ChevronDown size={13} /></div></div><span className="result-count">{filtered.length} transactions</span></div>
      {error && <div className="inline-error">{error}</div>}
      {loading ? <GorgeousLoader compact /> : filtered.length === 0 ? <EmptyState icon={<CreditCard size={26} />} title="No payments found" description="Record a payment or adjust your search filters." /> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Student</th><th>Reference</th><th>Date</th><th>Method</th><th>Amount</th><th>Status</th><th>Receipt</th><th>Actions</th></tr></thead><tbody>{filtered.map((payment) => <tr key={payment.id}><td><div className="person-cell"><span className="payment-avatar"><CreditCard size={16} /></span><div><strong>{payment.studentName}</strong><span>{payment.studentCode}</span></div></div></td><td><span className="reference-label">{payment.reference}</span></td><td className="muted-cell">{formatDate(payment.paidAt)}</td><td><span className="method-label">{payment.method}</span></td><td><strong className="amount-label">{formatCurrency(payment.amount)}</strong></td><td><StatusBadge status={payment.status} /></td><td><button className="icon-button subtle" onClick={() => downloadReceipt(payment)} aria-label="Download receipt"><Download size={16} /></button></td><td><div className="row-actions">{canManage && <><button onClick={() => setEditing(payment)} aria-label="Edit payment"><Pencil size={15} /></button><button className="danger-action" onClick={() => setDeleting(payment)} aria-label="Delete payment"><Trash2 size={15} /></button></>}</div></td></tr>)}</tbody></table></div>}
    </section>
    <PaymentFormModal open={formOpen} students={students} onClose={() => setFormOpen(false)} notify={notify} onSaved={async () => { setFormOpen(false); await load(); await onChanged(); notify("Payment recorded successfully."); }} />
    <PaymentEditModal payment={editing} onClose={() => setEditing(null)} notify={notify} onSaved={async () => { setEditing(null); await load(); await onChanged(); notify("Payment updated and balance adjusted."); }} />
    <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete payment?" description="The student balance will be reduced by this payment amount."><div className="modal-body"><p className="confirm-copy">Remove payment <strong>{deleting?.reference}</strong> for <strong>{formatCurrency(deleting?.amount ?? 0)}</strong> from {deleting?.studentName}?</p></div><div className="modal-footer"><button className="button button-secondary" onClick={() => setDeleting(null)}>Cancel</button><button className="button button-danger" onClick={deletePayment}><Trash2 size={15} />Delete payment</button></div></Modal>
  </div>;
}

function PaymentFormModal({ open, students, onClose, onSaved, notify }: { open: boolean; students: StudentData[]; onClose: () => void; onSaved: () => Promise<void>; notify: (message: string, type?: "success" | "error") => void }) {
  const outstanding = useMemo(() => students.filter((student) => student.totalFees > student.paidFees), [students]);
  const [form, setForm] = useState({ studentId: "", amount: "", method: "Credit Card", paidAt: new Date().toISOString().slice(0, 10), reference: "", description: "Tuition fee payment" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { const timeout = window.setTimeout(() => { if (open) { setForm({ studentId: String(outstanding[0]?.id ?? ""), amount: "", method: "Credit Card", paidAt: new Date().toISOString().slice(0, 10), reference: "", description: "Tuition fee payment" }); setError(""); } }, 0); return () => window.clearTimeout(timeout); }, [open, outstanding]);
  const selected = students.find((student) => String(student.id) === form.studentId);
  const remaining = selected ? selected.totalFees - selected.paidFees : 0;
  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const response = await fetch(apiUrl("/api/payments"), { method: "POST", headers: authHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(form) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to record payment.");
      await onSaved();
    } catch (err) { const message = err instanceof Error ? err.message : "Unable to record payment."; setError(message); notify(message, "error"); }
    finally { setSaving(false); }
  };
  return <Modal open={open} onClose={onClose} title="Record a payment" description="Add a tuition payment to a student account.">
    <form onSubmit={submit}><div className="modal-body">
      {error && <div className="inline-error">{error}</div>}
      {outstanding.length === 0 ? <EmptyState icon={<CheckCircle2 size={26} />} title="All fees are paid" description="There are no outstanding student balances." /> : <>
        <label className="form-field"><span>Student<em>*</em></span><select required value={form.studentId} onChange={(event) => update("studentId", event.target.value)}>{outstanding.map((student) => <option value={student.id} key={student.id}>{student.firstName} {student.lastName} · {formatCurrency(student.totalFees - student.paidFees)} due</option>)}</select></label>
        {selected && <div className="balance-callout"><span>Outstanding balance</span><strong>{formatCurrency(remaining)}</strong><button type="button" onClick={() => update("amount", String(remaining))}>Pay full balance</button></div>}
        <div className="form-grid"><label className="form-field"><span>Amount ($)<em>*</em></span><input required type="number" min="1" max={remaining} value={form.amount} onChange={(event) => update("amount", event.target.value)} placeholder="0.00" /></label><label className="form-field"><span>Payment method<em>*</em></span><select value={form.method} onChange={(event) => update("method", event.target.value)}>{["Credit Card", "Bank Transfer", "Cash", "Online", "Check"].map((method) => <option key={method}>{method}</option>)}</select></label><label className="form-field"><span>Payment date</span><input type="date" value={form.paidAt} onChange={(event) => update("paidAt", event.target.value)} /></label><label className="form-field"><span>Reference</span><input value={form.reference} onChange={(event) => update("reference", event.target.value)} placeholder="Auto-generated if empty" /></label><label className="form-field form-span-2"><span>Description</span><input value={form.description} onChange={(event) => update("description", event.target.value)} /></label></div>
      </>}
    </div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={saving || !outstanding.length}>{saving ? "Recording…" : "Record payment"}</button></div></form>
  </Modal>;
}

function PaymentEditModal({ payment, onClose, onSaved, notify }: { payment: PaymentData | null; onClose: () => void; onSaved: () => Promise<void>; notify: (message: string, type?: "success" | "error") => void }) {
  const [form, setForm] = useState({ amount: "", method: "", paidAt: "", reference: "", description: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (payment) setForm({ amount: String(payment.amount), method: payment.method, paidAt: payment.paidAt, reference: payment.reference, description: payment.description });
      setError("");
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [payment]);
  const update = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!payment) return;
    setSaving(true); setError("");
    try {
      const response = await fetch(apiUrl(`/api/payments/${payment.id}`), { method: "PATCH", headers: authHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(form) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to update payment.");
      await onSaved();
    } catch (err) { const message = err instanceof Error ? err.message : "Unable to update payment."; setError(message); notify(message, "error"); }
    finally { setSaving(false); }
  };
  return <Modal open={Boolean(payment)} onClose={onClose} title="Edit payment" description={payment ? `Update ${payment.reference} for ${payment.studentName}.` : "Update payment details."}>
    <form onSubmit={submit}><div className="modal-body">
      {error && <div className="inline-error">{error}</div>}
      <div className="form-grid">
        <label className="form-field"><span>Amount ($)<em>*</em></span><input required type="number" min="1" step="1" value={form.amount} onChange={event => update("amount", event.target.value)} /></label>
        <label className="form-field"><span>Payment method<em>*</em></span><select value={form.method} onChange={event => update("method", event.target.value)}>{["Credit Card", "Bank Transfer", "Cash", "Online", "Check"].map(method => <option key={method}>{method}</option>)}</select></label>
        <label className="form-field"><span>Payment date<em>*</em></span><input required type="date" value={form.paidAt} onChange={event => update("paidAt", event.target.value)} /></label>
        <label className="form-field"><span>Reference</span><input value={form.reference} onChange={event => update("reference", event.target.value)} /></label>
        <label className="form-field form-span-2"><span>Description</span><input value={form.description} onChange={event => update("description", event.target.value)} /></label>
      </div>
    </div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button></div></form>
  </Modal>;
}
