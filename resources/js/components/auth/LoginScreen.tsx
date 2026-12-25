"use client";

import { useNavigate, useSearchParams } from "react-router-dom";
import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Info,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wand2,
} from "lucide-react";
import { DEMO_CREDENTIALS, isRole, roleLabel, type DemoCredential, type Role } from "@/lib/roles";
import { apiUrl, setToken } from "@/lib/api";

const roleMeta: Record<Role, { icon: typeof ShieldCheck; caption: string; tint: string }> = {
  admin: { icon: ShieldCheck, caption: "Run the school", tint: "role-admin" },
  teacher: { icon: BookOpen, caption: "Teach & grade", tint: "role-teacher" },
  student: { icon: UserRound, caption: "Your portal", tint: "role-student" },
};

export function LoginScreen() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const signedOut = params.get("signedOut") === "1";
  const nextPath = params.get("next");
  const [role, setRole] = useState<Role>("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(signedOut ? "You have been signed out securely." : "");

  const demo = useMemo(() => DEMO_CREDENTIALS.find((item) => item.role === role)!, [role]);

  const fillDemo = (credential: DemoCredential) => {
    setRole(credential.role);
    setEmail(credential.email);
    setPassword(credential.password);
    setError("");
    setNotice(`Demo credentials filled in for ${roleLabel(credential.role)}. Press “Sign in” to continue.`);
  };

  const switchRole = (next: Role) => {
    setRole(next);
    setError("");
    setNotice("");
    setEmail("");
    setPassword("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(apiUrl("/api/auth/login"), {
        method: "POST",
        signal: AbortSignal.timeout(15_000),
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email, password, role }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to sign in.");
      if (!result.token || !isRole(result.user?.role)) throw new Error("Invalid sign-in response.");
      setToken(result.token, remember);
      const destination =
        nextPath && nextPath.startsWith(`/${result.user.role}`)
          ? nextPath
          : `/${result.user.role}`;
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
      setPending(false);
    }
  };

  const Icon = roleMeta[role].icon;

  return (
    <div className="auth-page">
      <div className="auth-orb auth-orb-one" />
      <div className="auth-orb auth-orb-two" />
      <div className="auth-orb auth-orb-three" />
      <div className="auth-grid-texture" />

      <main className="auth-shell">
        <section className="auth-showcase">
          <div className="auth-brand">
            <span className="auth-brand-mark"><GraduationCap size={26} /></span>
            <span>northstar<span className="brand-dot">.</span></span>
          </div>

          <div className="auth-showcase-copy">
            <span className="auth-eyebrow"><Sparkles size={14} />Student management, reimagined</span>
            <h1>One workspace for every<br />role on campus.</h1>
            <p>
              Northstar brings administrators, teachers, and students into a single calm,
              beautifully organised school operating system.
            </p>
            <ul className="auth-highlights">
              {DEMO_CREDENTIALS.map((credential) => {
                const Meta = roleMeta[credential.role];
                const RoleIcon = Meta.icon;
                return (
                  <li key={credential.role} className={credential.role === role ? "is-active" : ""}>
                    <span className={`auth-highlight-icon ${Meta.tint}`}><RoleIcon size={17} /></span>
                    <div>
                      <strong>{roleLabel(credential.role)}</strong>
                      <p>{credential.blurb}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="auth-showcase-footer">
            <span className="auth-trust"><ShieldCheck size={16} />Role-based access · Encrypted sessions</span>
            <span className="auth-version">Academic year 2026–2027</span>
          </div>
        </section>

        <section className="auth-panel-wrap">
          <div className={`auth-card ${roleMeta[role].tint}`}>
            <div className="auth-card-glow" />
            <header className="auth-card-head">
              <div className="auth-card-icon"><Icon size={22} /></div>
              <div>
                <h2>Welcome back</h2>
                <p>Sign in to your <strong>{roleLabel(role)}</strong> workspace.</p>
              </div>
            </header>

            <div className="role-tabs" role="tablist" aria-label="Select account role">
              {DEMO_CREDENTIALS.map((credential) => {
                const RoleIcon = roleMeta[credential.role].icon;
                const active = credential.role === role;
                return (
                  <button
                    key={credential.role}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`role-tab ${roleMeta[credential.role].tint} ${active ? "active" : ""}`}
                    onClick={() => switchRole(credential.role)}
                  >
                    <RoleIcon size={16} />
                    <span>{roleLabel(credential.role)}</span>
                    <small>{roleMeta[credential.role].caption}</small>
                  </button>
                );
              })}
            </div>

            <form className="auth-form" onSubmit={submit}>
              <label className="auth-field">
                <span>Email address</span>
                <div className="auth-input">
                  <Mail size={17} />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder={demo.email}
                    aria-label="Email address"
                  />
                </div>
              </label>

              <label className="auth-field">
                <span>Password</span>
                <div className="auth-input">
                  <LockKeyhole size={17} />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    aria-label="Password"
                  />
                  <button type="button" className="auth-eye" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <div className="auth-row">
                <label className="auth-remember">
                  <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
                  <span>Keep me signed in</span>
                </label>
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => {
                    setError("");
                    setNotice("Password resets are handled by the school office — email admin@northstar.edu or use the demo account below.");
                  }}
                >
                  Forgot password?
                </button>
              </div>

              {error && <div className="auth-alert auth-alert-error" role="alert"><Info size={15} /><span>{error}</span></div>}
              {notice && !error && <div className="auth-alert auth-alert-info" role="status"><Info size={15} /><span>{notice}</span></div>}

              <button type="submit" className="auth-submit" disabled={pending}>
                {pending ? <><LoaderCircle size={18} className="spin" />Signing in…</> : <>Sign in as {roleLabel(role)}<ArrowRight size={17} /></>}
              </button>
            </form>

            <div className="demo-card">
              <div className="demo-card-head">
                <span className="demo-badge"><Wand2 size={14} />Demo account</span>
                <button type="button" className="demo-fill" onClick={() => fillDemo(demo)}>
                  Use these credentials
                </button>
              </div>
              <dl className="demo-credentials">
                <div><dt>Email</dt><dd>{demo.email}</dd></div>
                <div><dt>Password</dt><dd><code>{demo.password}</code></dd></div>
              </dl>
              <ul className="demo-list">
                {demo.highlights.map((highlight) => (
                  <li key={highlight}><CheckCircle2 size={13} />{highlight}</li>
                ))}
              </ul>
            </div>

            <footer className="auth-card-foot">
              <span><ShieldCheck size={14} />Sessions are signed and expire automatically.</span>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
