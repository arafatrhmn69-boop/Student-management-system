"use client";

import { useNavigate } from "react-router-dom";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bell,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Mail,
  Menu,
  Search,
  Settings,
  Sparkles,
  UserCog,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { StudentData } from "@/lib/types";
import type { Role, SessionUser } from "@/lib/roles";
import { roleLabel } from "@/lib/roles";
import { Avatar, Modal, Toast } from "@/components/ui";
import { apiUrl, authHeaders, clearToken } from "@/lib/api";

export type NavItem<K extends string = string> = {
  key: K;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
  badgeTone?: "violet" | "amber" | "green";
};

export type ShellSearch = {
  placeholder: string;
  onSearch: (term: string, signal?: AbortSignal) => Promise<StudentData[]>;
  onSelect: (student: StudentData) => void;
  emptyLabel: (term: string) => string;
};

export function DashboardShell<K extends string>({
  user,
  nav,
  activePage,
  onNavigate,
  pageTitle,
  breadcrumb = "Workspace",
  search,
  activities,
  onActivitySelect,
  children,
  settingsPageKey,
  helpTitle = "How can we help?",
  helpCopy = "Quick answers and support for your Northstar workspace.",
  helpOptions,
}: {
  user: SessionUser;
  nav: NavItem<K>[];
  activePage: K;
  onNavigate: (page: K) => void;
  pageTitle: string;
  breadcrumb?: string;
  search?: ShellSearch;
  activities?: { id: number; type: string; title: string; description: string }[];
  onActivitySelect?: (type: string) => void;
  children: ReactNode;
  settingsPageKey?: K;
  helpTitle?: string;
  helpCopy?: string;
  helpOptions?: { icon: ReactNode; title: string; copy: string }[];
}) {
  const routerNavigate = useNavigate();
  const [mobileNav, setMobileNav] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [unread, setUnread] = useState(true);
  const [schoolName, setSchoolName] = useState("Northstar Academy");
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<StudentData[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch(apiUrl("/api/settings"), { headers: authHeaders() })
      .then((response) => response.json())
      .then((data) => {
        if (data?.schoolName) setSchoolName(data.schoolName);
      })
      .catch(() => undefined);

    const onSettingsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ schoolName?: string }>).detail;
      if (detail?.schoolName) setSchoolName(detail.schoolName);
    };
    window.addEventListener("northstar:settings-updated", onSettingsUpdated);
    return () => window.removeEventListener("northstar:settings-updated", onSettingsUpdated);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && search) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        setNotificationsOpen(false);
        setProfileOpen(false);
        setMobileNav(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [search]);

  useEffect(() => {
    if (!search) return;
    if (searchTerm.trim().length < 2) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const results = await search.onSearch(searchTerm.trim(), controller.signal);
        if (!controller.signal.aborted) {
          setSearchResults(results);
          setSearchOpen(true);
        }
      } catch {
        /* Ignore aborted or failed lookups. */
      }
    }, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [search, searchTerm]);

  const navigate = (page: K) => {
    onNavigate(page);
    setMobileNav(false);
    setNotificationsOpen(false);
    setProfileOpen(false);
    setSearchOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const signOut = async () => {
    setSigningOut(true);
    try {
      await fetch(apiUrl("/api/auth/logout"), { method: "POST", headers: authHeaders() });
    } catch {
      /* Even if the request fails we still send the user back to the login screen. */
    } finally {
      clearToken();
    }
    routerNavigate("/login?signedOut=1", { replace: true });
  };

  const activityTarget = (type: string): K | null => {
    const map: Record<string, string> = {
      payment: "fees",
      event: "calendar",
      attendance: "attendance",
      course: "courses",
      student: "students",
      user: "users",
    };
    const target = map[type];
    const item = nav.find((entry) => entry.key === target);
    return item ? item.key : null;
  };

  return (
    <div className="app-shell">
      {mobileNav && <div className="sidebar-overlay" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand">
          <span className="brand-mark"><GraduationCap size={23} /></span>
          <span>northstar<span className="brand-dot">.</span></span>
          <button className="mobile-close" onClick={() => setMobileNav(false)} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <div className="workspace-switcher workspace-static">
          <span className="workspace-avatar">{schoolName.trim().charAt(0).toUpperCase() || "N"}</span>
          <span className="workspace-meta">
            <strong title={schoolName}>{schoolName}</strong>
            <span className={`role-chip role-chip-${user.role}`}>{roleLabel(user.role)}</span>
          </span>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav className="main-nav">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.key} className={activePage === item.key ? "active" : ""} onClick={() => navigate(item.key)}>
                <Icon size={18} />
                <span>{item.label}</span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <small className={item.badgeTone ? `badge-${item.badgeTone}` : ""}>{item.badge}</small>
                )}
                {activePage === item.key && <i />}
              </button>
            );
          })}
        </nav>
        <div className="nav-label nav-label-bottom">SUPPORT</div>
        <nav className="main-nav secondary-nav">
          {settingsPageKey && (
            <button className={activePage === settingsPageKey ? "active" : ""} onClick={() => navigate(settingsPageKey)}>
              <Settings size={18} /><span>Settings</span>
            </button>
          )}
          <button onClick={() => setHelpOpen(true)}><LifeBuoy size={18} /><span>Help & support</span><span className="external-arrow">↗</span></button>
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-help">
          <span className="help-spark"><Sparkles size={18} /></span>
          <strong>A little help goes a long way.</strong>
          <p>Explore tips and guides to get the most from Northstar.</p>
          <button onClick={() => setHelpOpen(true)}>Visit help center<ChevronRight size={14} /></button>
          <div className="help-orb orb-one" /><div className="help-orb orb-two" />
        </div>
        <div className="sidebar-user">
          <Avatar name={user.name} color={user.avatarColor} />
          <div><strong>{user.name}</strong><span>{user.title || roleLabel(user.role)}</span></div>
          <button onClick={signOut} disabled={signingOut} aria-label="Sign out" title="Sign out"><LogOut size={15} /></button>
        </div>
      </aside>

      <div className="app-body">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={21} /></button>
            <div className="breadcrumb"><span>{breadcrumb}</span><ChevronRight size={13} /><strong>{pageTitle}</strong></div>
          </div>
          <div className="topbar-right">
            {search && (
              <div className="global-search" onClick={() => searchRef.current?.focus()}>
                <Search size={17} />
                <input
                  ref={searchRef}
                  value={searchTerm}
                  onChange={(event) => { const value = event.target.value; setSearchTerm(value); if (value.trim().length < 2) { setSearchResults([]); setSearchOpen(false); } }}
                  onFocus={() => searchTerm.trim().length >= 2 && setSearchOpen(true)}
                  placeholder={search.placeholder}
                  aria-label="Global search"
                />
                <kbd>⌘ K</kbd>
                {searchOpen && searchTerm.trim().length >= 2 && (
                  <>
                    <div className="dropdown-dismiss" onClick={() => setSearchOpen(false)} />
                    <div className="search-dropdown">
                      <div className="dropdown-heading">STUDENTS</div>
                      {searchResults.length ? searchResults.map((student) => (
                        <button
                          key={student.id}
                          onClick={() => {
                            search.onSelect(student);
                            setSearchOpen(false);
                            setSearchTerm("");
                          }}
                        >
                          <Avatar name={`${student.firstName} ${student.lastName}`} color={student.avatarColor} size="sm" />
                          <span>
                            <strong>{student.firstName} {student.lastName}</strong>
                            <small>{student.studentId} · {student.grade}</small>
                          </span>
                          <ChevronRight size={14} />
                        </button>
                      )) : <div className="dropdown-empty">{search.emptyLabel(searchTerm)}</div>}
                    </div>
                  </>
                )}
              </div>
            )}
            <div className="notification-wrap">
              <button
                className={`icon-button notification-button ${notificationsOpen ? "active" : ""}`}
                onClick={() => { setNotificationsOpen((value) => !value); setProfileOpen(false); }}
                aria-label="Notifications"
              >
                <Bell size={19} />{unread && <i />}
              </button>
              {notificationsOpen && (
                <>
                  <div className="dropdown-dismiss" onClick={() => setNotificationsOpen(false)} />
                  <div className="notification-dropdown">
                    <div className="notification-header">
                      <div><strong>Notifications</strong><span>{unread ? "You have new updates" : "You’re all caught up"}</span></div>
                      <button onClick={() => setUnread(false)}><CheckCheck size={14} />Mark all read</button>
                    </div>
                    <div className="notification-list">
                      {activities?.length ? activities.map((activity) => (
                        <button
                          key={activity.id}
                          onClick={() => {
                            setUnread(false);
                            setNotificationsOpen(false);
                            const target = activityTarget(activity.type);
                            if (target) navigate(target);
                            else onActivitySelect?.(activity.type);
                          }}
                        >
                          <span className={`activity-icon activity-${activity.type}`}>
                            {activity.type === "payment" ? <CreditCard size={15} />
                              : activity.type === "student" ? <UserRound size={15} />
                              : activity.type === "user" ? <UserCog size={15} />
                              : activity.type === "course" ? <BookOpen size={15} />
                              : activity.type === "event" ? <CalendarDays size={15} />
                              : <CalendarCheck2 size={15} />}
                          </span>
                          <span><strong>{activity.title}</strong><small>{activity.description}</small></span>
                          {unread && <i />}
                        </button>
                      )) : (
                        <div className="dropdown-empty">No new notifications right now.</div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
            <span className="topbar-divider" />
            <div className="profile-wrap">
              <button className="profile-button" onClick={() => { setProfileOpen((value) => !value); setNotificationsOpen(false); }}>
                <Avatar name={user.name} color={user.avatarColor} size="sm" />
                <span><strong>{user.name}</strong><small>{roleLabel(user.role)}</small></span>
                <ChevronDown size={14} />
              </button>
              {profileOpen && (
                <>
                  <div className="dropdown-dismiss" onClick={() => setProfileOpen(false)} />
                  <div className="profile-dropdown">
                    <div className="profile-dropdown-head"><strong>{user.name}</strong><span>{user.email}</span></div>
                    {settingsPageKey && (
                      <button onClick={() => navigate(settingsPageKey)}><Settings size={15} />Account settings</button>
                    )}
                    <button onClick={() => { setHelpOpen(true); setProfileOpen(false); }}><CircleHelp size={15} />Help center</button>
                    <button onClick={signOut} disabled={signingOut}><LogOut size={15} />{signingOut ? "Signing out…" : "Sign out"}</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="main-content">{children}</main>
      </div>

      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title={helpTitle} description={helpCopy}>
        <div className="modal-body help-modal">
          {(helpOptions ?? []).map((option) => (
            <div className="help-option" key={option.title}>
              <span>{option.icon}</span>
              <div><strong>{option.title}</strong><p>{option.copy}</p></div>
            </div>
          ))}
          <a className="button button-primary" href="mailto:support@northstar.edu"><Mail size={16} />Contact support</a>
        </div>
      </Modal>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
