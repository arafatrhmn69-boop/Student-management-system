"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import type { EventData } from "@/lib/types";
import { EmptyState, Modal, PageHeading, formatDate } from "@/components/ui";
import { GorgeousLoader } from "@/components/ui/GorgeousLoader";
import { apiUrl, authHeaders } from "@/lib/api";

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const emptyEvent = { title: "", description: "", eventDate: toLocalIsoDate(new Date()), startTime: "09:00", endTime: "10:00", location: "", category: "Academic", color: "violet" };

export function CalendarPage({
  onChanged,
  notify,
  readOnly = false,
}: {
  onChanged: () => Promise<void>;
  notify: (message: string, type?: "success" | "error") => void;
  readOnly?: boolean;
}) {
  const [events, setEvents] = useState<EventData[]>([]);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EventData | null>(null);
  const [deleting, setDeleting] = useState<EventData | null>(null);
  const [defaultDate, setDefaultDate] = useState(() => toLocalIsoDate(new Date()));

  const load = useCallback(async () => {
    setLoading(true);
    try { const response = await fetch(apiUrl("/api/events"), { headers: authHeaders() }); const result = await response.json(); if (!response.ok) throw new Error(result.error); setEvents(result.data); }
    catch (err) { notify(err instanceof Error ? err.message : "Unable to load events.", "error"); }
    finally { setLoading(false); }
  }, [notify]);
  useEffect(() => { const timeout = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timeout); }, [load]);

  const cells = useMemo(() => {
    const start = new Date(month.getFullYear(), month.getMonth(), 1);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 42 }, (_, index) => { const date = new Date(start); date.setDate(start.getDate() + index); return date; });
  }, [month]);
  const eventsByDate = useMemo(() => events.reduce<Record<string, EventData[]>>((map, event) => { (map[event.eventDate] ??= []).push(event); return map; }, {}), [events]);
  const today = toLocalIsoDate(new Date());
  const upcoming = events.filter((event) => event.eventDate >= today).slice(0, 5);
  const openAdd = (date?: string) => {
    if (readOnly) return;
    setEditing(null);
    setDefaultDate(date ?? toLocalIsoDate(new Date()));
    setFormOpen(true);
  };
  const openEdit = (event: EventData) => {
    if (readOnly) return;
    setEditing(event);
    setFormOpen(true);
  };
  const remove = async () => {
    if (!deleting) return;
    try {
      const response = await fetch(apiUrl(`/api/events/${deleting.id}`), { method: "DELETE", headers: authHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to delete event.");
      setDeleting(null); await load(); await onChanged(); notify("Event deleted.");
    } catch (err) { notify(err instanceof Error ? err.message : "Unable to delete event.", "error"); }
  };

  return <div className="page-content">
    <PageHeading eyebrow="Campus planning" title="Calendar" description="Coordinate academic events, meetings, sports, and cultural activities." actions={readOnly ? undefined : <button className="button button-primary" onClick={() => openAdd()}><Plus size={17} />Add event</button>} />
    <div className="calendar-layout">
      <section className="panel calendar-panel">
        <div className="calendar-header"><div><h2>{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2><p>{events.filter((event) => { const date = new Date(`${event.eventDate}T12:00:00`); return date.getMonth() === month.getMonth() && date.getFullYear() === month.getFullYear(); }).length} scheduled events</p></div><div className="calendar-nav"><button className="button button-secondary button-sm" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Today</button><button className="icon-button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={18} /></button><button className="icon-button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={18} /></button></div></div>
        {loading ? <GorgeousLoader compact /> : <><div className="calendar-weekdays">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-grid">{cells.map((date) => {
          const key = toLocalIsoDate(date);
          const dayEvents = eventsByDate[key] ?? [];
          return <div key={key} className={`calendar-cell ${date.getMonth() !== month.getMonth() ? "outside-month" : ""} ${key === today ? "is-today" : ""}`} onDoubleClick={() => openAdd(key)}><div className="calendar-cell-top"><span>{date.getDate()}</span>{dayEvents.length > 0 && <small>{dayEvents.length}</small>}</div><div className="calendar-cell-events">{dayEvents.slice(0, 3).map((event) => <button key={event.id} className={`calendar-event event-${event.color}`} onClick={() => openEdit(event)}><i />{event.title}</button>)}{dayEvents.length > 3 && <span className="more-events">+{dayEvents.length - 3} more</span>}</div></div>;
        })}</div></>}
      </section>
      <aside className="panel calendar-agenda"><div className="panel-header"><div><h2>Upcoming</h2><p>Next on your calendar</p></div><CalendarDays size={19} className="muted-icon" /></div><div className="agenda-list">{upcoming.length ? upcoming.map((event) => <button className="agenda-item" key={event.id} onClick={() => openEdit(event)}><span className={`agenda-date event-${event.color}`}><strong>{new Date(`${event.eventDate}T12:00:00`).getDate()}</strong><small>{new Date(`${event.eventDate}T12:00:00`).toLocaleDateString("en-US", { month: "short" })}</small></span><span><strong>{event.title}</strong><small><Clock3 size={12} />{event.startTime} – {event.endTime}</small><small><MapPin size={12} />{event.location}</small></span></button>) : <EmptyState icon={<CalendarDays size={24} />} title="Nothing scheduled" description="Add your next campus event." />}</div>{!readOnly && <button className="panel-link" onClick={() => openAdd()}>Create an event<Plus size={15} /></button>}</aside>
    </div>
    <EventFormModal open={formOpen} event={editing} defaultDate={defaultDate} onClose={() => setFormOpen(false)} onDelete={(item) => { setFormOpen(false); setDeleting(item); }} notify={notify} onSaved={async () => { setFormOpen(false); await load(); await onChanged(); notify(editing ? "Event updated." : "Event created."); }} />
    <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete event?" description="This event will be removed from the school calendar."><div className="modal-body"><p className="confirm-copy">Are you sure you want to delete <strong>{deleting?.title}</strong>?</p></div><div className="modal-footer"><button className="button button-secondary" onClick={() => setDeleting(null)}>Cancel</button><button className="button button-danger" onClick={remove}>Delete event</button></div></Modal>
  </div>;
}

function EventFormModal({ open, event, defaultDate, onClose, onDelete, onSaved, notify }: { open: boolean; event: EventData | null; defaultDate: string; onClose: () => void; onDelete: (event: EventData) => void; onSaved: () => Promise<void>; notify: (message: string, type?: "success" | "error") => void }) {
  const [form, setForm] = useState({ ...emptyEvent });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (event) setForm({ title: event.title, description: event.description, eventDate: event.eventDate, startTime: event.startTime, endTime: event.endTime, location: event.location, category: event.category, color: event.color });
      else setForm({ ...emptyEvent, eventDate: defaultDate });
      setError("");
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [event, open, defaultDate]);
  const update = (key: keyof typeof emptyEvent, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (submitEvent: FormEvent) => {
    submitEvent.preventDefault(); setSaving(true); setError("");
    try { const response = await fetch(apiUrl(event ? `/api/events/${event.id}` : "/api/events"), { method: event ? "PATCH" : "POST", headers: authHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(form) }); const result = await response.json(); if (!response.ok) throw new Error(result.error || "Unable to save event."); await onSaved(); }
    catch (err) { const message = err instanceof Error ? err.message : "Unable to save event."; setError(message); notify(message, "error"); }
    finally { setSaving(false); }
  };
  return <Modal open={open} onClose={onClose} title={event ? "Edit event" : "Create an event"} description="Add the details to your school calendar."><form onSubmit={submit}><div className="modal-body">{error && <div className="inline-error">{error}</div>}<div className="form-grid"><label className="form-field form-span-2"><span>Event title<em>*</em></span><input required value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="e.g. Parent–teacher conference" /></label><label className="form-field"><span>Date<em>*</em></span><input required type="date" value={form.eventDate} onChange={(e) => update("eventDate", e.target.value)} /></label><label className="form-field"><span>Category</span><select value={form.category} onChange={(e) => update("category", e.target.value)}>{["Academic", "Meeting", "Sports", "Cultural", "Holiday"].map((category) => <option key={category}>{category}</option>)}</select></label><label className="form-field"><span>Start time</span><input type="time" value={form.startTime} onChange={(e) => update("startTime", e.target.value)} /></label><label className="form-field"><span>End time</span><input type="time" value={form.endTime} onChange={(e) => update("endTime", e.target.value)} /></label><label className="form-field"><span>Location</span><input value={form.location} onChange={(e) => update("location", e.target.value)} placeholder="Main Auditorium" /></label><label className="form-field"><span>Color</span><select value={form.color} onChange={(e) => update("color", e.target.value)}>{["violet", "blue", "green", "amber", "rose", "cyan"].map((color) => <option key={color}>{color}</option>)}</select></label><label className="form-field form-span-2"><span>Description</span><textarea rows={3} value={form.description} onChange={(e) => update("description", e.target.value)} placeholder="What should attendees know?" /></label></div></div><div className="modal-footer">{event && <button type="button" className="button button-danger" onClick={() => onDelete(event)}><Trash2 size={15} />Delete</button>}<button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : event ? "Save changes" : "Create event"}</button></div></form></Modal>;
}
