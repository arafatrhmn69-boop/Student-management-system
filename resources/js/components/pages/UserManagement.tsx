"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Filter,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  UserRound,
  Users,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/roles";
import type {
  ManagedUser,
  ManagedUserRole,
  PermissionCatalogItem,
  PermissionMatrixResponse,
  RolePermissionEntry,
  UserCounts,
  UsersResponse,
} from "@/lib/types";
import { hasPermission } from "@/lib/permissions";
import { Avatar, EmptyState, Modal, PageHeading, timeAgo } from "@/components/ui";
import { GorgeousLoader } from "@/components/ui/GorgeousLoader";
import { apiFetch } from "@/lib/api";
import { apiErrorMessage } from "@/lib/errors";

type Notify = (message: string, type?: "success" | "error") => void;

const ROLE_LABELS: Record<ManagedUserRole, string> = {
  admin: "Administrator",
  teacher: "Teacher",
  student: "Student",
};

const EMPTY_COUNTS: UserCounts = { all: 0, admin: 0, teacher: 0, student: 0, active: 0, inactive: 0 };

const ROLE_OPTIONS: ManagedUserRole[] = ["admin", "teacher", "student"];

export function UserManagementPage({ currentUser, notify }: { currentUser: SessionUser; notify: Notify }) {
  const [tab, setTab] = useState<"users" | "permissions">(() =>
    new URLSearchParams(window.location.search).get("tab") === "permissions" ? "permissions" : "users",
  );
  const [counts, setCounts] = useState<UserCounts>(EMPTY_COUNTS);

  const changeTab = (next: "users" | "permissions") => {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "permissions") url.searchParams.set("tab", "permissions");
    else url.searchParams.delete("tab");
    window.history.replaceState(null, "", url);
  };

  const canManageUsers = hasPermission(currentUser, "can_manage_users");
  const canManageRoles = hasPermission(currentUser, "can_manage_roles");

  return (
    <div className="page-content">
      <PageHeading
        eyebrow="Administration"
        title="User management"
        description="Manage every account in the workspace, control access, and fine-tune what each role is allowed to do."
      />

      <div className="um-tabs" role="tablist" aria-label="User management sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "users"}
          className={tab === "users" ? "active" : ""}
          onClick={() => changeTab("users")}
        >
          <Users size={16} />All users
          <span className="um-tab-count">{counts.all}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "permissions"}
          className={tab === "permissions" ? "active" : ""}
          onClick={() => changeTab("permissions")}
        >
          <ShieldCheck size={16} />Role &amp; permissions
        </button>
      </div>

      {tab === "users" ? (
        <UsersPanel
          currentUser={currentUser}
          notify={notify}
          canManage={canManageUsers}
          onCounts={setCounts}
        />
      ) : (
        <PermissionsPanel canManage={canManageRoles} notify={notify} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Users list                                                          */
/* ------------------------------------------------------------------ */

function UsersPanel({
  currentUser,
  notify,
  canManage,
  onCounts,
}: {
  currentUser: SessionUser;
  notify: Notify;
  canManage: boolean;
  onCounts: (counts: UserCounts) => void;
}) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [counts, setCounts] = useState<UserCounts>(EMPTY_COUNTS);

  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [credential, setCredential] = useState<{ name: string; email: string; password: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({ page: String(page), limit: "10" });
      if (search.trim()) params.set("search", search.trim());
      if (role) params.set("role", role);
      if (status) params.set("status", status);

      try {
        const result = await apiFetch<UsersResponse>(`/api/users?${params.toString()}`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setUsers(result.data);
        setTotal(result.total);
        setTotalPages(result.totalPages);
        setCounts(result.counts);
        onCounts(result.counts);
      } catch (err) {
        if (controller.signal.aborted) return;
        const message = apiErrorMessage(err, "Unable to load users.");
        setError(message);
        notify(message, "error");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search ? 280 : 0);

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [page, search, role, status, refreshKey, notify, onCounts]);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  const toggleStatus = async (user: ManagedUser) => {
    if (!canManage || user.isSelf || busyId) return;
    const nextStatus = user.status === "active" ? "inactive" : "active";

    setBusyId(user.id);
    setUsers((current) => current.map((row) => (row.id === user.id ? { ...row, status: nextStatus } : row)));

    try {
      const result = await apiFetch<{ user: ManagedUser; message: string }>(`/api/users/${user.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setUsers((current) => current.map((row) => (row.id === result.user.id ? result.user : row)));
      notify(result.message || "Account status updated.");
    } catch (err) {
      setUsers((current) => current.map((row) => (row.id === user.id ? { ...row, status: user.status } : row)));
      notify(apiErrorMessage(err, "Unable to update account status."), "error");
    } finally {
      setBusyId(null);
    }
  };

  const removeUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch<{ success: boolean }>(`/api/users/${deleteTarget.id}`, { method: "DELETE" });
      notify(`${deleteTarget.name}'s account was deleted.`);
      setDeleteTarget(null);
      refresh();
    } catch (err) {
      notify(apiErrorMessage(err, "Unable to delete user."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (user: ManagedUser) => {
    setEditing(user);
    setFormOpen(true);
  };

  const summary = useMemo(
    () => [
      { label: "All accounts", value: counts.all, icon: Users, color: "violet" },
      { label: "Administrators", value: counts.admin, icon: ShieldCheck, color: "blue" },
      { label: "Teachers & staff", value: counts.teacher, icon: UserCog, color: "green" },
      { label: "Students", value: counts.student, icon: UserRound, color: "amber" },
    ],
    [counts],
  );

  return (
    <>
      <section className="mini-stat-grid">
        {summary.map((item) => {
          const Icon = item.icon;
          return (
            <article className="mini-stat" key={item.label}>
              <span className={`mini-stat-icon icon-${item.color}`}><Icon size={19} /></span>
              <div><span>{item.label}</span><strong>{item.value}</strong></div>
            </article>
          );
        })}
      </section>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="toolbar-left">
            <div className="search-field">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                placeholder="Search by name or email…"
                aria-label="Search users"
              />
              {search && <button type="button" onClick={() => setSearch("")} aria-label="Clear search"><X size={14} /></button>}
            </div>
            <div className="filter-select">
              <Filter size={15} />
              <select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }} aria-label="Filter by role">
                <option value="">All roles</option>
                {ROLE_OPTIONS.map((option) => <option key={option} value={option}>{ROLE_LABELS[option]}</option>)}
              </select>
              <ChevronDown size={13} />
            </div>
            <div className="filter-select">
              <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} aria-label="Filter by status">
                <option value="">All status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              <ChevronDown size={13} />
            </div>
          </div>
          <div className="toolbar-right">
            <span className="result-count">{total} account{total === 1 ? "" : "s"}</span>
            {canManage && (
              <button type="button" className="button button-primary button-sm" onClick={openCreate}>
                <Plus size={15} />Add user
              </button>
            )}
          </div>
        </div>

        {error && <div className="inline-error">{error}</div>}

        {loading ? (
          <GorgeousLoader compact />
        ) : users.length === 0 ? (
          <EmptyState
            icon={<Users size={26} />}
            title="No accounts found"
            description="Try a different search or role filter, or add a new user."
            action={canManage ? <button className="button button-secondary" onClick={openCreate}><Plus size={15} />Add user</button> : undefined}
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table users-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Account status</th>
                  <th>Last sign-in</th>
                  <th className="actions-cell">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const active = user.status === "active";
                  const busy = busyId === user.id;
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="person-cell">
                          <Avatar name={user.name} color={user.avatarColor} />
                          <div>
                            <strong>{user.name}{user.isSelf && <span className="you-chip">You</span>}</strong>
                            <span>{user.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`role-chip role-chip-${user.role}`}>{ROLE_LABELS[user.role]}</span>
                        {user.title && <small className="sub-label">{user.title}</small>}
                      </td>
                      <td>
                        <div className="um-status">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={active}
                            aria-label={`${active ? "Deactivate" : "Activate"} ${user.name}`}
                            title={user.isSelf ? "You cannot deactivate your own account" : active ? "Deactivate account" : "Activate account"}
                            className={`toggle-switch ${active ? "on" : ""}`}
                            disabled={!canManage || user.isSelf || busy}
                            onClick={() => void toggleStatus(user)}
                          >
                            <span />
                          </button>
                          <span className={`um-status-label ${active ? "is-active" : ""}`}>
                            {busy ? <Loader2 size={11} className="spin" /> : active ? "Active" : "Inactive"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="stacked-cell">
                          <span>{user.lastLoginAt ? timeAgo(user.lastLoginAt) : "Never signed in"}</span>
                          <small>{user.createdAt ? `Added ${timeAgo(user.createdAt)}` : ""}</small>
                        </div>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button type="button" onClick={() => openEdit(user)} aria-label={`Edit ${user.name}`} title="Edit user"><Pencil size={15} /></button>
                          <button type="button" onClick={() => setResetTarget(user)} aria-label={`Reset password for ${user.name}`} title="Reset password"><KeyRound size={15} /></button>
                          <button
                            type="button"
                            className="danger-action"
                            onClick={() => setDeleteTarget(user)}
                            aria-label={`Delete ${user.name}`}
                            title={user.isSelf ? "You cannot delete your own account" : "Delete user"}
                            disabled={user.isSelf}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="table-footer">
          <span>
            Showing {users.length ? (page - 1) * 10 + 1 : 0}–{Math.min(page * 10, total)} of {total}
          </span>
          <div className="pagination">
            <button type="button" disabled={page === 1} onClick={() => setPage((value) => value - 1)} aria-label="Previous page"><ArrowLeft size={15} /></button>
            {Array.from({ length: totalPages }, (_, index) => index + 1)
              .slice(Math.max(0, page - 3), Math.max(5, page + 2))
              .map((item) => (
                <button type="button" key={item} className={item === page ? "active" : ""} onClick={() => setPage(item)}>{item}</button>
              ))}
            <button type="button" disabled={page === totalPages} onClick={() => setPage((value) => value + 1)} aria-label="Next page"><ArrowRight size={15} /></button>
          </div>
        </div>
      </section>

      <UserFormModal
        open={formOpen}
        user={editing}
        currentUser={currentUser}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        notify={notify}
        onSaved={(result) => {
          setFormOpen(false);
          setEditing(null);
          refresh();
          notify(result.message || "User saved.");
          if (result.temporaryPassword) {
            setCredential({ name: result.user.name, email: result.user.email, password: result.temporaryPassword });
          }
        }}
      />

      <ResetPasswordModal user={resetTarget} onClose={() => setResetTarget(null)} notify={notify} />

      <CredentialModal credential={credential} onClose={() => setCredential(null)} notify={notify} />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete user?"
        description="This permanently removes the account and signs the user out everywhere."
      >
        <div className="modal-body">
          {deleteTarget && (
            <div className="delete-student-preview">
              <Avatar name={deleteTarget.name} color={deleteTarget.avatarColor} />
              <div>
                <strong>{deleteTarget.name}</strong>
                <span>{deleteTarget.email} · {ROLE_LABELS[deleteTarget.role]}</span>
              </div>
            </div>
          )}
          <p className="confirm-copy">
            Deleting an account does not remove the linked student record, attendance, grades, or payments. This action cannot be undone.
          </p>
        </div>
        <div className="modal-footer">
          <button type="button" className="button button-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
          <button type="button" className="button button-danger" onClick={() => void removeUser()} disabled={deleting}>
            {deleting ? <Loader2 size={15} className="spin" /> : <Trash2 size={15} />}
            {deleting ? "Deleting…" : "Delete user"}
          </button>
        </div>
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Create / edit user                                                  */
/* ------------------------------------------------------------------ */

function UserFormModal({
  open,
  user,
  currentUser,
  onClose,
  onSaved,
  notify,
}: {
  open: boolean;
  user: ManagedUser | null;
  currentUser: SessionUser;
  onClose: () => void;
  onSaved: (result: { user: ManagedUser; message: string; temporaryPassword?: string | null }) => void;
  notify: Notify;
}) {
  const isEdit = Boolean(user);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "teacher" as ManagedUserRole,
    title: "",
    password: "",
    status: "active" as "active" | "inactive",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const timeout = window.setTimeout(() => {
      setError("");
      setForm(
        user
          ? {
              name: user.name,
              email: user.email,
              role: user.role,
              title: user.title,
              password: "",
              status: user.status === "inactive" ? "inactive" : "active",
            }
          : { name: "", email: "", role: "teacher", title: "", password: "", status: "active" },
      );
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [open, user]);

  const update = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role,
        title: form.title.trim(),
      };

      if (!isEdit) {
        payload.status = form.status;
        if (form.password.trim()) payload.password = form.password.trim();
      }

      const result = user
        ? await apiFetch<{ user: ManagedUser; message: string; temporaryPassword?: string | null }>(
            `/api/users/${user.id}`,
            { method: "PATCH", body: JSON.stringify(payload) },
          )
        : await apiFetch<{ user: ManagedUser; message: string; temporaryPassword?: string | null }>(
            "/api/users",
            { method: "POST", body: JSON.stringify(payload) },
          );

      onSaved(result);
    } catch (err) {
      const message = apiErrorMessage(err, "Unable to save user.");
      setError(message);
      notify(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const roleLocked = Boolean(user && user.id === currentUser.id);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit user" : "Add a new user"}
      description={isEdit ? "Update account details and workspace role." : "Create an account and choose what they can access."}
    >
      <form onSubmit={submit}>
        <div className="modal-body">
          {error && <div className="inline-error">{error}</div>}

          <div className="form-grid">
            <label className="form-field form-span-2">
              <span>Full name<em>*</em></span>
              <input required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="e.g. Dr. Sarah Mitchell" />
            </label>
            <label className="form-field form-span-2">
              <span>Email address<em>*</em></span>
              <input required type="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="name@northstar.edu" />
            </label>
            <label className="form-field">
              <span>Role<em>*</em></span>
              <select value={form.role} onChange={(event) => update("role", event.target.value)} disabled={roleLocked}>
                {ROLE_OPTIONS.map((option) => <option key={option} value={option}>{ROLE_LABELS[option]}</option>)}
              </select>
            </label>
            <label className="form-field">
              <span>Job title</span>
              <input value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="e.g. Mathematics Faculty" />
            </label>

            {!isEdit && (
              <>
                <label className="form-field">
                  <span>Initial status</span>
                  <select value={form.status} onChange={(event) => update("status", event.target.value)}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>
                <label className="form-field">
                  <span>Temporary password</span>
                  <input
                    type="text"
                    value={form.password}
                    onChange={(event) => update("password", event.target.value)}
                    placeholder="Leave blank to auto-generate"
                    autoComplete="new-password"
                  />
                </label>
              </>
            )}
          </div>

          <p className="form-hint">
            {roleLocked
              ? "You cannot change your own role. Another administrator can do this for you."
              : "Permissions are managed per role on the Role & permissions tab. New accounts inherit their role's access immediately."}
          </p>
        </div>
        <div className="modal-footer">
          <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
          <button className="button button-primary" disabled={saving}>
            {saving ? "Saving…" : isEdit ? "Save changes" : "Create user"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Reset password                                                      */
/* ------------------------------------------------------------------ */

function ResetPasswordModal({
  user,
  onClose,
  notify,
}: {
  user: ManagedUser | null;
  onClose: () => void;
  notify: Notify;
}) {
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ email: string; password: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    setPassword("");
    setError("");
    setResult(null);
  }, [user]);

  const submit = async () => {
    if (!user) return;
    setSaving(true);
    setError("");
    try {
      const response = await apiFetch<{ temporaryPassword: string; message: string }>(
        `/api/users/${user.id}/reset-password`,
        { method: "POST", body: JSON.stringify({ password: password.trim() || null }) },
      );
      setResult({ email: user.email, password: response.temporaryPassword });
      notify(response.message || "Password reset.");
    } catch (err) {
      const message = apiErrorMessage(err, "Unable to reset password.");
      setError(message);
      notify(message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(user)}
      onClose={onClose}
      title="Reset password"
      description="Set a new password and sign the user out of every active session."
    >
      {user && (
        <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <div className="modal-body">
            {error && <div className="inline-error">{error}</div>}

            <div className="credential-user">
              <Avatar name={user.name} color={user.avatarColor} />
              <div>
                <strong>{user.name}</strong>
                <span>{user.email} · {ROLE_LABELS[user.role]}</span>
              </div>
            </div>

            {result ? (
              <PasswordReveal password={result.password} email={result.email} notify={notify} />
            ) : (
              <>
                <label className="form-field">
                  <span>New password</span>
                  <input
                    type="text"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Leave blank to generate a secure password"
                    autoComplete="new-password"
                  />
                </label>
                <p className="form-hint">At least 8 characters. Existing sessions are revoked immediately.</p>
              </>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="button button-secondary" onClick={onClose}>{result ? "Done" : "Cancel"}</button>
            {!result ? (
              <button className="button button-primary" disabled={saving}>{saving ? "Resetting…" : "Reset password"}</button>
            ) : (
              <button type="button" className="button button-primary" onClick={() => void submit()} disabled={saving}>
                {saving ? "Resetting…" : "Reset again"}
              </button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}

function CredentialModal({
  credential,
  onClose,
  notify,
}: {
  credential: { name: string; email: string; password: string } | null;
  onClose: () => void;
  notify: Notify;
}) {
  return (
    <Modal
      open={Boolean(credential)}
      onClose={onClose}
      title="Account ready"
      description="Share these sign-in details with the new user over a secure channel."
    >
      {credential && (
        <>
          <div className="modal-body">
            <div className="credential-user">
              <Avatar name={credential.name} color="violet" />
              <div><strong>{credential.name}</strong><span>{credential.email}</span></div>
            </div>
            <PasswordReveal password={credential.password} email={credential.email} notify={notify} />
          </div>
          <div className="modal-footer">
            <button type="button" className="button button-primary" onClick={onClose}>Done</button>
          </div>
        </>
      )}
    </Modal>
  );
}

function PasswordReveal({
  password,
  email,
  notify,
}: {
  password: string;
  email: string;
  notify: Notify;
}) {
  return (
    <div className="credential-reveal">
      <span className="credential-reveal-icon"><Check size={16} /></span>
      <div>
        <strong>Temporary password</strong>
        <p>Use it to sign in as {email}, then change it from account settings.</p>
        <div className="credential-password">
          <code>{password}</code>
          <button type="button" className="button button-secondary button-sm" onClick={() => void copyText(password, notify)}>
            <Copy size={14} />Copy
          </button>
        </div>
      </div>
    </div>
  );
}

async function copyText(text: string, notify: Notify) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(text);
    notify("Copied to clipboard.");
  } catch {
    notify("Copy failed — select the password and copy it manually.", "error");
  }
}

/* ------------------------------------------------------------------ */
/* Role & permissions                                                  */
/* ------------------------------------------------------------------ */

function PermissionsPanel({ canManage, notify }: { canManage: boolean; notify: Notify }) {
  const [catalog, setCatalog] = useState<PermissionCatalogItem[]>([]);
  const [roles, setRoles] = useState<RolePermissionEntry[]>([]);
  const [activeRole, setActiveRole] = useState<string>("teacher");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await apiFetch<PermissionMatrixResponse>("/api/permissions");
        if (!active) return;
        setCatalog(result.permissions);
        setRoles(result.roles);
      } catch (err) {
        if (!active) return;
        const message = apiErrorMessage(err, "Unable to load permissions.");
        setError(message);
        notify(message, "error");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [notify]);

  const active = roles.find((entry) => entry.role === activeRole) ?? null;
  const locked = !canManage || Boolean(active?.locked);

  const groups = useMemo(() => {
    const map = new Map<string, PermissionCatalogItem[]>();
    catalog.forEach((item) => {
      const bucket = map.get(item.group) ?? [];
      bucket.push(item);
      map.set(item.group, bucket);
    });
    return Array.from(map.entries());
  }, [catalog]);

  const patchActiveRole = (updater: (permissions: Record<string, boolean>) => Record<string, boolean>) => {
    setRoles((current) =>
      current.map((entry) =>
        entry.role === activeRole ? { ...entry, permissions: updater(entry.permissions) } : entry,
      ),
    );
  };

  const toggle = async (key: string, label: string, next: boolean) => {
    if (locked || !active || savingKey) return;

    setSavingKey(key);
    patchActiveRole((permissions) => ({ ...permissions, [key]: next }));

    try {
      const result = await apiFetch<{ permissions: Record<string, boolean>; message: string }>(
        `/api/permissions/${activeRole}`,
        { method: "PATCH", body: JSON.stringify({ permissions: { [key]: next } }) },
      );
      setRoles((current) =>
        current.map((entry) =>
          entry.role === activeRole ? { ...entry, permissions: result.permissions } : entry,
        ),
      );
      notify(`${label} ${next ? "enabled" : "disabled"}.`);
    } catch (err) {
      patchActiveRole((permissions) => ({ ...permissions, [key]: !next }));
      notify(apiErrorMessage(err, "Unable to update permission."), "error");
    } finally {
      setSavingKey(null);
    }
  };

  const restoreDefaults = async () => {
    if (locked || !active || restoring) return;
    setRestoring(true);
    try {
      const result = await apiFetch<{ permissions: Record<string, boolean>; message: string }>(
        `/api/permissions/${activeRole}`,
        { method: "PATCH", body: JSON.stringify({ restoreDefaults: true }) },
      );
      setRoles((current) =>
        current.map((entry) =>
          entry.role === activeRole ? { ...entry, permissions: result.permissions } : entry,
        ),
      );
      notify(result.message || "Permissions restored to defaults.");
    } catch (err) {
      notify(apiErrorMessage(err, "Unable to restore defaults."), "error");
    } finally {
      setRestoring(false);
    }
  };

  if (loading) {
    return <section className="panel perm-panel"><GorgeousLoader compact /></section>;
  }

  if (error && !active) {
    return (
      <section className="panel perm-panel">
        <EmptyState
          icon={<Lock size={26} />}
          title="Permissions unavailable"
          description={error}
        />
      </section>
    );
  }

  const enabledCount = active ? Object.values(active.permissions).filter(Boolean).length : 0;
  const totalCount = active ? Object.keys(active.permissions).length : 0;

  return (
    <section className="perm-layout">
      <aside className="panel perm-roles">
        <h2>Roles</h2>
        <p className="perm-roles-copy">Choose a role to review or adjust its access.</p>
        <div className="perm-role-tabs">
          {roles.map((entry) => {
            const enabled = Object.values(entry.permissions).filter(Boolean).length;
            const total = Object.keys(entry.permissions).length;
            const Icon = entry.locked ? Lock : entry.role === "teacher" ? UserCog : UserRound;
            return (
              <button
                type="button"
                key={entry.role}
                className={`perm-role-card ${activeRole === entry.role ? "active" : ""}`}
                onClick={() => setActiveRole(entry.role)}
              >
                <span className={`perm-role-icon role-${entry.role}`}><Icon size={16} /></span>
                <span className="perm-role-copy">
                  <strong>{entry.label}</strong>
                  <small>{enabled} of {total} permissions</small>
                </span>
                {entry.locked && <em className="perm-lock-chip">Full access</em>}
              </button>
            );
          })}
        </div>
        <div className="perm-roles-note">
          <ShieldCheck size={15} />
          <span>Staff accounts use the <strong>Teacher</strong> role in Northstar. Administrators always keep full access.</span>
        </div>
      </aside>

      <div className="panel perm-panel">
        <div className="perm-header">
          <div>
            <span className="eyebrow">Access control</span>
            <h2>{active?.label} permissions</h2>
            <p>{enabledCount} of {totalCount} enabled — changes save instantly and apply to every {active?.label.toLowerCase()} account.</p>
          </div>
          <div className="perm-header-actions">
            {active?.locked ? (
              <span className="perm-badge locked"><Lock size={13} />Read-only</span>
            ) : (
              <button
                type="button"
                className="button button-secondary button-sm"
                onClick={() => void restoreDefaults()}
                disabled={locked || restoring}
                title="Restore this role's shipped defaults"
              >
                <RotateCcw size={14} />{restoring ? "Restoring…" : "Restore defaults"}
              </button>
            )}
          </div>
        </div>

        {!canManage && !active?.locked && (
          <div className="inline-error">You have read-only access to role permissions. Ask an administrator to grant <code>can_manage_roles</code>.</div>
        )}

        {active?.locked && (
          <div className="perm-callout">
            <Lock size={15} />
            <span>Administrators inherently hold every permission. To limit someone, give them the Teacher or Student role instead.</span>
          </div>
        )}

        <p className="perm-hint">
          Toggles save instantly via <code>PATCH /api/permissions/{'{role}'}</code> and are enforced by Laravel middleware,
          so hidden UI and blocked API calls always agree.
        </p>

        <div className="perm-groups">
          {groups.map(([group, items]) => (
            <section className="perm-group" key={group}>
              <header>
                <span className="perm-group-badge">{group.charAt(0)}</span>
                <h3>{group}</h3>
                <span className="perm-group-count">
                  {items.filter((item) => active?.permissions[item.key]).length}/{items.length}
                </span>
              </header>
              <div className="perm-rows">
                {items.map((item) => {
                  const checked = Boolean(active?.permissions[item.key]);
                  const saving = savingKey === item.key;
                  const adminOnly = Boolean(item.adminOnly);
                  return (
                    <div className={`perm-row ${checked ? "is-on" : ""}`} key={item.key}>
                      <div className="perm-row-copy">
                        <strong>{item.label}</strong>
                        <p>{item.description}</p>
                        <div className="perm-row-meta">
                          <code>{item.key}</code>
                          {adminOnly && <span className="perm-only-chip">Admin only</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        aria-label={`${item.label} for ${active?.label}`}
                        title={adminOnly ? "Reserved for administrators" : undefined}
                        className={`toggle-switch ${checked ? "on" : ""} ${saving ? "is-saving" : ""}`}
                        disabled={locked || saving || adminOnly}
                        onClick={() => void toggle(item.key, item.label, !checked)}
                      >
                        <span />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="perm-footer">
          <ShieldCheck size={15} />
          <span>Permissions are enforced on the API as well as the UI. Inactive accounts are always blocked.</span>
        </div>
      </div>
    </section>
  );
}
