"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Bell, Building2, Check, GraduationCap, Mail, Save, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { PageHeading } from "@/components/ui";
import { GorgeousLoader } from "@/components/ui/GorgeousLoader";
import { apiUrl, authHeaders } from "@/lib/api";

type SettingsData = {
  id: number; schoolName: string; email: string; phone: string; address: string; academicYear: string;
  currency: string; timezone: string; attendanceThreshold: number; feeDueDay: number;
  emailNotifications: number; smsNotifications: number; weeklyReports: number; updatedAt: string;
};

const initial: SettingsData = { id: 1, schoolName: "Northstar Academy", email: "admin@northstar.edu", phone: "+1 (555) 100-2026", address: "128 Education Lane, Springfield", academicYear: "2026–2027", currency: "USD", timezone: "America/New_York", attendanceThreshold: 85, feeDueDay: 10, emailNotifications: 1, smsNotifications: 0, weeklyReports: 1, updatedAt: "" };

export function SettingsPage({
  notify,
  canSave = true,
}: {
  notify: (message: string, type?: "success" | "error") => void;
  canSave?: boolean;
}) {
  const [settings, setSettings] = useState<SettingsData>(initial);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("general");
  useEffect(() => { fetch(apiUrl("/api/settings"), { headers: authHeaders() }).then((response) => response.json()).then((data) => setSettings(data)).finally(() => setLoading(false)); }, []);
  const update = (key: keyof SettingsData, value: string | number) => setSettings((current) => ({ ...current, [key]: value }));
  const save = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true);
    try { const response = await fetch(apiUrl("/api/settings"), { method: "PATCH", headers: authHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(settings) }); const result = await response.json(); if (!response.ok) throw new Error(result.error); setSettings(result); window.dispatchEvent(new CustomEvent("northstar:settings-updated", { detail: result })); notify("School settings saved."); }
    catch (err) { notify(err instanceof Error ? err.message : "Unable to save settings.", "error"); }
    finally { setSaving(false); }
  };
  if (loading) return <div className="page-content"><GorgeousLoader /></div>;

  return <div className="page-content">
    <PageHeading eyebrow="Workspace preferences" title="Settings" description="Configure your school profile, academic rules, and notification preferences." />
    <form onSubmit={save} className="settings-layout">
      <aside className="panel settings-nav">
        <button type="button" className={tab === "general" ? "active" : ""} onClick={() => setTab("general")}><Building2 size={17} />General</button>
        <button type="button" className={tab === "academic" ? "active" : ""} onClick={() => setTab("academic")}><GraduationCap size={17} />Academic</button>
        <button type="button" className={tab === "notifications" ? "active" : ""} onClick={() => setTab("notifications")}><Bell size={17} />Notifications</button>
        <div className="settings-nav-footer"><ShieldCheck size={16} /><span>Your settings are stored securely.</span></div>
      </aside>
      <section className="panel settings-panel">
        {tab === "general" && <><div className="settings-section-header"><span className="settings-section-icon"><Building2 size={21} /></span><div><h2>School information</h2><p>Basic details used across the workspace and reports.</p></div></div><div className="settings-school-card"><span className="school-logo-large">N</span><div><strong>{settings.schoolName}</strong><p>School workspace · Administrator</p></div><span className="status-badge status-active"><span />Verified</span></div><div className="form-grid"><label className="form-field form-span-2"><span>School name</span><input required value={settings.schoolName} onChange={(event) => update("schoolName", event.target.value)} /></label><label className="form-field"><span>Email address</span><input type="email" required value={settings.email} onChange={(event) => update("email", event.target.value)} /></label><label className="form-field"><span>Phone number</span><input value={settings.phone} onChange={(event) => update("phone", event.target.value)} /></label><label className="form-field form-span-2"><span>Address</span><input value={settings.address} onChange={(event) => update("address", event.target.value)} /></label><label className="form-field"><span>Timezone</span><select value={settings.timezone} onChange={(event) => update("timezone", event.target.value)}><option value="America/New_York">Eastern Time (ET)</option><option value="America/Chicago">Central Time (CT)</option><option value="America/Denver">Mountain Time (MT)</option><option value="America/Los_Angeles">Pacific Time (PT)</option><option value="UTC">UTC</option></select></label><label className="form-field"><span>Currency</span><select value={settings.currency} onChange={(event) => update("currency", event.target.value)}><option value="USD">USD — US Dollar</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — British Pound</option><option value="INR">INR — Indian Rupee</option></select></label></div></>}
        {tab === "academic" && <><div className="settings-section-header"><span className="settings-section-icon"><GraduationCap size={21} /></span><div><h2>Academic preferences</h2><p>Set defaults for attendance and fee management.</p></div></div><div className="form-grid"><label className="form-field"><span>Academic year</span><select value={settings.academicYear} onChange={(event) => update("academicYear", event.target.value)}><option>2025–2026</option><option>2026–2027</option><option>2027–2028</option></select></label><label className="form-field"><span>Attendance target (%)</span><input type="number" min="0" max="100" value={settings.attendanceThreshold} onChange={(event) => update("attendanceThreshold", Number(event.target.value))} /></label><label className="form-field"><span>Fee due day</span><input type="number" min="1" max="28" value={settings.feeDueDay} onChange={(event) => update("feeDueDay", Number(event.target.value))} /></label><label className="form-field"><span>Grade levels</span><input value="Grade 9 – Grade 12" disabled /></label></div><div className="settings-callout"><SlidersHorizontal size={18} /><div><strong>Academic defaults</strong><p>These preferences are used when generating attendance alerts and fee reminders.</p></div></div></>}
        {tab === "notifications" && <><div className="settings-section-header"><span className="settings-section-icon"><Bell size={21} /></span><div><h2>Notification preferences</h2><p>Choose how Northstar keeps your team informed.</p></div></div><div className="toggle-list">{[
          { key: "emailNotifications" as const, title: "Email notifications", description: "Receive important updates and student alerts by email.", icon: Mail },
          { key: "smsNotifications" as const, title: "SMS notifications", description: "Get urgent attendance and payment reminders by text.", icon: Bell },
          { key: "weeklyReports" as const, title: "Weekly summary reports", description: "A weekly digest of enrollment, attendance, and fees.", icon: Check },
        ].map((item) => { const Icon = item.icon; return <div className="toggle-row" key={item.key}><span className="toggle-icon"><Icon size={18} /></span><div><strong>{item.title}</strong><p>{item.description}</p></div><button type="button" role="switch" aria-checked={Boolean(settings[item.key])} className={`toggle-switch ${settings[item.key] ? "on" : ""}`} onClick={() => update(item.key, settings[item.key] ? 0 : 1)}><span /></button></div>; })}</div></>}
        <div className="settings-footer"><span>Last updated {settings.updatedAt ? new Date(settings.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "never"}</span><button className="button button-primary" disabled={saving || !canSave} title={canSave ? undefined : "Your role cannot change school settings"}><Save size={16} />{saving ? "Saving…" : canSave ? "Save changes" : "Read only"}</button></div>
      </section>
    </form>
  </div>;
}
