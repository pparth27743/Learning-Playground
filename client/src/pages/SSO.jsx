import { useState } from "react";
import { apiPost } from "../api";
import { LogIn, LogOut, ShieldCheck, User, CheckCircle, XCircle, RefreshCw } from "lucide-react";
import DiagramWrap from "../components/DiagramWrap";

const IDP_USERS = [
  { email: "alice@corp.com", label: "Alice (admin)" },
  { email: "bob@corp.com",   label: "Bob (user)"  }
];

export default function SSO() {
  const [step, setStep] = useState("idle"); // idle | loggedIn | verified
  const [email, setEmail] = useState("alice@corp.com");
  const [password, setPassword] = useState("demo123");
  const [assertionToken, setAssertionToken] = useState(null);
  const [session, setSession] = useState(null);
  const [spResult, setSpResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleIdPLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await apiPost("/api/sso/idp/login", {
        email,
        password,
        serviceProvider: "app.example.com"
      });
      if (!res.ok) {
        setError(res.error || "Login failed");
      } else {
        setAssertionToken(res.assertionToken);
        setSession(res);
        setStep("loggedIn");
      }
    } catch {
      setError("Request failed");
    }
    setLoading(false);
  }

  async function handleSPVerify() {
    setLoading(true);
    setError("");
    try {
      const res = await apiPost("/api/sso/sp/verify", { assertionToken });
      if (!res.ok) {
        setError(res.error || "Verification failed");
      } else {
        setSpResult(res.session);
        setStep("verified");
      }
    } catch {
      setError("Request failed");
    }
    setLoading(false);
  }

  async function handleLogout() {
    setLoading(true);
    await apiPost("/api/sso/idp/logout", { assertionToken });
    setStep("idle");
    setAssertionToken(null);
    setSession(null);
    setSpResult(null);
    setError("");
    setLoading(false);
  }

  function reset() {
    setStep("idle");
    setAssertionToken(null);
    setSession(null);
    setSpResult(null);
    setError("");
  }

  return (
    <div className="tutorial-layout">
      <div className="tutorial-content">
        <div className="prose">
          <h1>Single Sign-On (SSO)</h1>
          <p>
            SSO lets users authenticate once with a central <strong>Identity Provider (IdP)</strong> and gain
            access to multiple <strong>Service Providers (SPs)</strong> without logging in again. It relies on a
            trusted <em>assertion</em>. This overview demo uses an opaque, short-lived assertion token stored by the
            simulated IdP so the SP can validate identity without seeing the user's password.
          </p>

          <DiagramWrap
            title="Single Sign-On — Authentication &amp; Assertion Flow"
            accent="#8b5cf6"
            legend={[
              { color: "#8b5cf6", label: "User ↔ IdP (authentication)", type: "line" },
              { color: "#3b82f6", label: "User ↔ Service Provider", type: "line" },
              { color: "#4f46e5", label: "SP validation against IdP session store", type: "dashed" },
            ]}
          >
            <svg viewBox="0 0 860 294" xmlns="http://www.w3.org/2000/svg" style={{ width: "100%", height: "auto", display: "block" }}>
              <defs>
                <marker id="ss-p" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#8b5cf6" /></marker>
                <marker id="ss-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#3b82f6" /></marker>
                <marker id="ss-i" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#4f46e5" /></marker>
                <filter id="ss-sh" x="-15%" y="-15%" width="130%" height="130%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#1e293b" floodOpacity="0.07" />
                </filter>
              </defs>

              {/* ── Column headers ── */}
              <rect x="20" y="12" width="155" height="36" rx="9" fill="#f5f3ff" stroke="#8b5cf6" strokeWidth="1.5" filter="url(#ss-sh)" />
              <text x="97" y="32" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">👤 User</text>

              <rect x="230" y="12" width="155" height="36" rx="9" fill="#ede9fe" stroke="#8b5cf6" strokeWidth="2" filter="url(#ss-sh)" />
              <text x="307" y="32" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">🏛  Identity Provider</text>

              <rect x="493" y="12" width="155" height="36" rx="9" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#ss-sh)" />
              <text x="570" y="32" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">🖥 Service Provider A</text>

              <rect x="690" y="12" width="155" height="36" rx="9" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#ss-sh)" />
              <text x="767" y="32" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">🖥 Service Provider B</text>

              {/* ── Lifelines ── */}
              <line x1="97" y1="48" x2="97" y2="284" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="307" y1="48" x2="307" y2="284" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="570" y1="48" x2="570" y2="284" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="767" y1="48" x2="767" y2="284" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="5,4" />

              {/* ── Step 1: User authenticates at IdP ── */}
              <text x="202" y="62" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">① User Authenticates at IdP</text>
              <line x1="97" y1="68" x2="302" y2="68" stroke="#8b5cf6" strokeWidth="1.5" markerEnd="url(#ss-p)" />
              <text x="202" y="80" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">POST /sso/idp/login  ·  email: alice@corp.com  ·  password: demo123</text>

              {/* ── Step 2: IdP issues opaque assertion token ── */}
              <text x="202" y="96" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">② IdP Issues Opaque Assertion Token</text>
              <line x1="307" y1="103" x2="102" y2="103" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#ss-p)" />
              <text x="202" y="115" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">token: 7f9c...  ·  server stores user claims + expiry</text>

              {/* ── Step 3: User presents assertion to SP A ── */}
              <text x="333" y="131" fill="#1d4ed8" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">③ User Presents Assertion to SP A</text>
              <line x1="97" y1="138" x2="565" y2="138" stroke="#3b82f6" strokeWidth="1.5" markerEnd="url(#ss-b)" />
              <text x="333" y="150" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">POST /sso/sp/verify  ·  assertionToken: eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyXzQyIn0…</text>

              {/* ── Step 4: SP A validates token ── */}
              <text x="438" y="167" fill="#4338ca" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">④ SP A Validates Token Against IdP Session Store</text>
              <line x1="565" y1="174" x2="312" y2="174" stroke="#4f46e5" strokeWidth="1.5" strokeDasharray="4,3" markerEnd="url(#ss-i)" />
              <text x="438" y="186" fill="#3730a3" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">POST /api/sso/sp/verify  ·  lookup token  ·  check expiry</text>

              {/* ── Step 5: IdP confirms validity ── */}
              <text x="438" y="201" fill="#4338ca" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑤ IdP Confirms — Returns User Claims</text>
              <line x1="307" y1="208" x2="560" y2="208" stroke="#4f46e5" strokeWidth="1.5" strokeDasharray="4,3" markerEnd="url(#ss-i)" />
              <text x="438" y="220" fill="#3730a3" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">{"{ valid:true, sub:'user_42', email:'alice@corp.com', groups:['admins'] }"}</text>

              {/* ── Step 6: SP A grants access ── */}
              <text x="333" y="235" fill="#1d4ed8" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑥ SP A Grants Access — Session Established</text>
              <line x1="565" y1="242" x2="102" y2="242" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#ss-b)" />
              <text x="333" y="252" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">200 OK  ·  Set-Cookie: session=…  ·  User lands on dashboard</text>

              {/* Phase divider */}
              <line x1="14" y1="262" x2="846" y2="262" stroke="#ddd6fe" strokeWidth="1" strokeDasharray="6,4" />

              {/* ── Step 7: Same token → SP B (no re-login) ── */}
              <text x="430" y="272" fill="#1d4ed8" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑦ Same Assertion Token — SP B Access Without Re-Login</text>
              <line x1="97" y1="282" x2="762" y2="282" stroke="#3b82f6" strokeWidth="2" markerEnd="url(#ss-b)" />
            </svg>
          </DiagramWrap>

          <h3>How It Works</h3>
          <ol>
            <li><strong>User authenticates</strong> once at the IdP (e.g., corporate login page).</li>
            <li><strong>IdP issues an opaque assertion token</strong> — a short-lived handle to server-side identity claims.</li>
            <li><strong>User presents the token</strong> to any registered Service Provider.</li>
            <li><strong>SP verifies the token</strong> against the simulated IdP session store before granting access.</li>
          </ol>

          <h3>Common Protocols</h3>
          <ul>
            <li><strong>SAML 2.0:</strong> XML-based, widely used in enterprise environments.</li>
            <li><strong>OIDC / OAuth 2.0:</strong> JSON/JWT-based, more modern and API-friendly.</li>
            <li><strong>CAS:</strong> Simple single-domain SSO, common in universities.</li>
          </ul>

          <h3>Benefits</h3>
          <ul>
            <li>Users only need to remember one set of credentials.</li>
            <li>Centralised session management and immediate revocation.</li>
            <li>Reduces password fatigue and phishing attack surface.</li>
          </ul>

          <div className="info-box">
            <strong>Try it out:</strong> Use the panel to walk through the full SSO flow. First log in via the IdP, then act as a Service Provider and verify the assertion token issued by the IdP.
            <br /><br />
            <strong>Credentials:</strong> email <code>alice@corp.com</code> or <code>bob@corp.com</code>, password <code>demo123</code>.
          </div>
        </div>
      </div>

      <div className="tutorial-interactive">
        <div className="card" style={{ height: "100%" }}>
          <div className="card-header">
            <ShieldCheck size={20} className="text-blue" />
            <h2>SSO Flow Demo</h2>
          </div>

          {/* Step indicator */}
          <div style={{ display: "flex", gap: "0.5rem", padding: "1rem 1.5rem 0", flexWrap: "wrap" }}>
            {["idle", "loggedIn", "verified"].map((s, i) => (
              <span key={s} style={{
                padding: "2px 10px",
                borderRadius: "99px",
                fontSize: "0.8rem",
                background: step === s ? "var(--primary)" : "var(--bg-secondary)",
                color: step === s ? "#fff" : "var(--text-muted)",
                fontWeight: step === s ? 600 : 400
              }}>
                {i + 1}. {s === "idle" ? "Idle" : s === "loggedIn" ? "IdP Authenticated" : "SP Verified"}
              </span>
            ))}
          </div>

          <div style={{ padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>

            {/* Step 1 – IdP Login */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 1 — IdP Login
              </h4>
              <form onSubmit={handleIdPLogin} className="form-grid" style={{ gap: "0.75rem" }}>
                <div className="form-group">
                  <label>User Email</label>
                  <select className="form-control" value={email} onChange={e => setEmail(e.target.value)} disabled={step !== "idle"}>
                    {IDP_USERS.map(u => <option key={u.email} value={u.email}>{u.label} — {u.email}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Password</label>
                  <input className="form-control" type="password" value={password} onChange={e => setPassword(e.target.value)} disabled={step !== "idle"} />
                </div>
                <button className="btn btn-primary" type="submit" disabled={step !== "idle" || loading}>
                  <LogIn size={15} />
                  {loading && step === "idle" ? "Authenticating…" : "Login via IdP"}
                </button>
              </form>

              {step !== "idle" && session && (
                <div style={{ marginTop: "0.75rem", background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px" }}>
                    <CheckCircle size={14} className="text-green" />
                    <strong className="text-green">IdP issued assertion token</strong>
                  </div>
                  <div style={{ fontFamily: "monospace", wordBreak: "break-all", color: "var(--text-muted)", fontSize: "0.78rem" }}>
                    {assertionToken}
                  </div>
                  <div style={{ marginTop: "6px", color: "var(--text-muted)", fontSize: "0.78rem" }}>
                    Expires: {session.expiresAt}
                  </div>
                </div>
              )}
            </section>

            {/* Step 2 – SP Verification */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 2 — Service Provider Verifies Token
              </h4>
              <button className="btn btn-primary" onClick={handleSPVerify} disabled={step !== "loggedIn" || loading}>
                <ShieldCheck size={15} />
                {loading && step === "loggedIn" ? "Verifying…" : "Verify Assertion at SP"}
              </button>

              {spResult && (
                <div style={{ marginTop: "0.75rem", background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
                    <CheckCircle size={14} className="text-green" />
                    <strong className="text-green">Access granted by SP</strong>
                  </div>
                  {[
                    ["Name",       spResult.name],
                    ["Email",      spResult.email],
                    ["Role",       spResult.role],
                    ["Department", spResult.department],
                    ["SP",         spResult.serviceProvider],
                    ["Issued At",  spResult.issuedAt],
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: "flex", gap: "8px", marginBottom: "3px" }}>
                      <span style={{ color: "var(--text-muted)", minWidth: "90px" }}>{k}:</span>
                      <span style={{ fontWeight: 500 }}>{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Step 3 – Logout */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 3 — Single Logout (SLO)
              </h4>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button className="btn btn-primary" onClick={handleLogout} disabled={step === "idle" || loading}
                  style={{ background: "var(--danger, #e53e3e)" }}>
                  <LogOut size={15} />
                  Logout (Invalidate All Sessions)
                </button>
                <button className="btn" onClick={reset} style={{ background: "var(--bg-secondary)", color: "var(--text-main)", border: "1px solid var(--border)" }}>
                  <RefreshCw size={15} />
                  Reset
                </button>
              </div>
            </section>

            {error && (
              <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--danger, #e53e3e)", fontSize: "0.9rem" }}>
                <XCircle size={16} /> {error}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
