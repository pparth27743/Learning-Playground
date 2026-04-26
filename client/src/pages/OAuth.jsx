import { useState } from "react";
import { apiPost, publicAppOrigin } from "../api";
import { Key, Lock, Unlock, User, RefreshCw, CheckCircle, XCircle, ShieldAlert } from "lucide-react";
import DiagramWrap from "../components/DiagramWrap";

const CLIENT_ID = "client_demo_123";

function base64UrlEncode(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function createPkcePair() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const verifier = base64UrlEncode(bytes);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return { verifier, challenge: base64UrlEncode(new Uint8Array(digest)) };
}

export default function OAuth() {
  const [step, setStep] = useState("idle"); // idle | authorized | tokenIssued | userinfo
  const [scope, setScope] = useState("read:profile read:email");
  const [authCode, setAuthCode] = useState(null);
  const [authState, setAuthState] = useState(null);
  const [codeVerifier, setCodeVerifier] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [userInfo, setUserInfo] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function generateState() {
    return crypto.randomUUID().slice(0, 12);
  }

  // Step 1: User approves access → get auth code
  async function handleAuthorize(approved) {
    setLoading(true);
    setError("");
    const state = generateState();
    const pkce = await createPkcePair();
    setAuthState(state);
    setCodeVerifier(pkce.verifier);
    try {
      const res = await apiPost("/api/oauth/authorize", {
        client_id: CLIENT_ID,
        redirect_uri: `${publicAppOrigin()}/oauth`,
        scope,
        state,
        code_challenge: pkce.challenge,
        code_challenge_method: "S256",
        user_approved: approved
      });
      if (!res.ok) {
        setError(res.error === "access_denied" ? "User denied access." : res.error);
        setStep("idle");
      } else if (res.state !== state) {
        setError("State mismatch. Possible CSRF detected.");
        setStep("idle");
      } else {
        setAuthCode(res.code);
        setStep("authorized");
      }
    } catch {
      setError("Request failed");
    }
    setLoading(false);
  }

  // Step 2: Exchange auth code for access token
  async function handleExchangeToken() {
    setLoading(true);
    setError("");
    try {
      const res = await apiPost("/api/oauth/token", {
        grant_type: "authorization_code",
        code: authCode,
        client_id: CLIENT_ID,
        redirect_uri: `${publicAppOrigin()}/oauth`,
        code_verifier: codeVerifier
      });
      if (!res.ok) {
        setError(res.error || "Token exchange failed");
      } else {
        setAccessToken(res.access_token);
        setStep("tokenIssued");
      }
    } catch {
      setError("Request failed");
    }
    setLoading(false);
  }

  // Step 3: Call protected resource with token
  async function handleFetchUserInfo() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/oauth/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error || "Failed to fetch user info");
      } else {
        setUserInfo(data);
        setStep("userinfo");
      }
    } catch {
      setError("Request failed");
    }
    setLoading(false);
  }

  // Step 4: Revoke token
  async function handleRevoke() {
    setLoading(true);
    await apiPost("/api/oauth/revoke", { token: accessToken });
    reset();
    setLoading(false);
  }

  function reset() {
    setStep("idle");
    setAuthCode(null);
    setAuthState(null);
    setCodeVerifier(null);
    setAccessToken(null);
    setUserInfo(null);
    setError("");
  }

  const steps = ["idle", "authorized", "tokenIssued", "userinfo"];
  const stepLabels = ["1. Idle", "2. Code Issued", "3. Token Issued", "4. Resource Accessed"];

  return (
    <div className="tutorial-layout">
      <div className="tutorial-content">
        <div className="prose">
          <h1>OAuth 2.0 Authorization Code Flow</h1>
          <p>
            OAuth 2.0 is an <strong>authorization framework</strong> that lets a third-party app access a user's
            resources on another service — without ever seeing their password. The most secure and common
            pattern is the <em>Authorization Code flow</em>.
          </p>

          <DiagramWrap
            title="OAuth 2.0 — Authorization Code Flow (8 Steps)"
            accent="#8b5cf6"
            legend={[
              { color: "#8b5cf6", label: "Authorization phase (steps 1–4)", type: "line" },
              { color: "#4f46e5", label: "Token exchange (steps 5–6)", type: "line" },
              { color: "#0ea5e9", label: "Resource access (steps 7–8)", type: "line" },
              { color: "#8b5cf6", label: "Response", type: "dashed" },
            ]}
          >
            <svg viewBox="0 0 860 322" xmlns="http://www.w3.org/2000/svg" style={{ width: "100%", height: "auto", display: "block" }}>
              <defs>
                <marker id="oa-p" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#8b5cf6" /></marker>
                <marker id="oa-i" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#4f46e5" /></marker>
                <marker id="oa-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#0ea5e9" /></marker>
                <filter id="oa-sh" x="-15%" y="-15%" width="130%" height="130%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#1e293b" floodOpacity="0.07" />
                </filter>
              </defs>

              {/* ── Actor column headers ── */}
              <rect x="30" y="12" width="170" height="36" rx="9" fill="#f5f3ff" stroke="#8b5cf6" strokeWidth="1.5" filter="url(#oa-sh)" />
              <text x="115" y="32" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">👤 User / App</text>

              <rect x="345" y="12" width="170" height="36" rx="9" fill="#ede9fe" stroke="#8b5cf6" strokeWidth="2" filter="url(#oa-sh)" />
              <text x="430" y="32" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">🏛  Auth Server</text>

              <rect x="660" y="12" width="170" height="36" rx="9" fill="#e0f2fe" stroke="#0ea5e9" strokeWidth="1.5" filter="url(#oa-sh)" />
              <text x="745" y="32" fill="#0c4a6e" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">🔒 Resource Server</text>

              {/* ── Lifelines ── */}
              <line x1="115" y1="48" x2="115" y2="308" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="430" y1="48" x2="430" y2="308" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="745" y1="48" x2="745" y2="308" stroke="#0ea5e9" strokeWidth="1.5" strokeDasharray="5,4" />

              {/* ── Phase label bars ── */}
              <rect x="4" y="56" width="6" height="140" rx="3" fill="#8b5cf6" fillOpacity="0.5" />
              <rect x="4" y="202" width="6" height="68" rx="3" fill="#4f46e5" fillOpacity="0.5" />
              <rect x="4" y="275" width="6" height="35" rx="3" fill="#0ea5e9" fillOpacity="0.5" />

              {/* ── Step 1: Authorization Request ── */}
              <text x="272" y="61" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">① Authorization Request</text>
              <line x1="115" y1="68" x2="425" y2="68" stroke="#8b5cf6" strokeWidth="1.5" markerEnd="url(#oa-p)" />
              <text x="272" y="80" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">POST /api/oauth/authorize  ·  scope=read:profile  ·  state=abc  ·  PKCE challenge</text>

              {/* ── Step 2: Consent Screen ── */}
              <text x="272" y="95" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">② Consent Screen Displayed</text>
              <line x1="430" y1="102" x2="120" y2="102" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#oa-p)" />
              <text x="272" y="113" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">200 OK  ·  "Allow [App] to access read:profile read:email?"</text>

              {/* ── Step 3: User Approves ── */}
              <text x="272" y="129" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">③ User Approves Access</text>
              <line x1="115" y1="136" x2="425" y2="136" stroke="#8b5cf6" strokeWidth="1.5" markerEnd="url(#oa-p)" />
              <text x="272" y="148" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">POST /oauth/authorize  ·  user_approved: true</text>

              {/* ── Step 4: Auth Code Issued ── */}
              <text x="272" y="162" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">④ Auth Code Issued via Redirect</text>
              <line x1="430" y1="169" x2="120" y2="169" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#oa-p)" />
              <text x="272" y="181" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">200 JSON  ·  {"{ code:'xK9pQm', state:'abc' }"}  (short-lived, 2 min)</text>

              {/* Phase divider */}
              <line x1="14" y1="193" x2="846" y2="193" stroke="#ddd6fe" strokeWidth="1" strokeDasharray="6,4" />

              {/* ── Step 5: Token Exchange ── */}
              <text x="272" y="202" fill="#4338ca" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑤ Server-Side Token Exchange</text>
              <line x1="115" y1="209" x2="425" y2="209" stroke="#4f46e5" strokeWidth="1.5" markerEnd="url(#oa-i)" />
              <text x="272" y="221" fill="#3730a3" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">POST /api/oauth/token  ·  code=xK9pQm  ·  code_verifier=…</text>

              {/* ── Step 6: Access Token Issued ── */}
              <text x="272" y="236" fill="#4338ca" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑥ Access Token Issued</text>
              <line x1="430" y1="243" x2="120" y2="243" stroke="#4f46e5" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#oa-i)" />
              <text x="272" y="255" fill="#3730a3" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">{"{ access_token:'8f3a…', token_type:'Bearer', expires_in:3600 }"}</text>

              {/* Phase divider */}
              <line x1="14" y1="267" x2="846" y2="267" stroke="#bae6fd" strokeWidth="1" strokeDasharray="6,4" />

              {/* ── Step 7: API Call ── */}
              <text x="430" y="276" fill="#0369a1" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑦ Call Protected API</text>
              <line x1="115" y1="283" x2="740" y2="283" stroke="#0ea5e9" strokeWidth="1.5" markerEnd="url(#oa-b)" />
              <text x="430" y="295" fill="#0c4a6e" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">GET /api/oauth/userinfo  ·  Authorization: Bearer 8f3a…</text>

              {/* ── Step 8: Resource Data ── */}
              <line x1="745" y1="308" x2="120" y2="308" stroke="#0ea5e9" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#oa-b)" />
              <text x="430" y="313" fill="#0369a1" fontFamily="Inter,sans-serif" fontSize="9" fontWeight="600" textAnchor="middle">⑧  200 OK  ·  {`{ sub:'user_42', email:'alice@example.com', name:'Alice' }`}</text>
            </svg>
          </DiagramWrap>

          <h3>Key Roles</h3>
          <ul>
            <li><strong>Resource Owner:</strong> The user who owns the data.</li>
            <li><strong>Client:</strong> The application requesting access on the user's behalf.</li>
            <li><strong>Authorization Server:</strong> Issues tokens after authenticating the user.</li>
            <li><strong>Resource Server:</strong> Hosts the protected data; validates Bearer tokens.</li>
          </ul>

          <h3>Why Authorization Code Flow?</h3>
          <ul>
            <li>PKCE binds the token exchange to the browser that started the flow.</li>
            <li>The <code>state</code> parameter prevents CSRF attacks.</li>
            <li>Short-lived auth codes limit the blast radius of interception.</li>
          </ul>

          <h3>Scopes</h3>
          <p>
            Scopes define <em>what</em> the client is allowed to do. The user sees them on the consent screen. Common examples: <code>read:profile</code>, <code>write:posts</code>, <code>openid email</code>.
          </p>

          <div className="info-box">
            <strong>Try it out:</strong> Walk through all four steps in the panel. Click <em>Authorize</em> to simulate the consent screen, then exchange the code for a token, and finally call the protected <code>/userinfo</code> endpoint.
            <br /><br />
            <strong>Client ID:</strong> <code>client_demo_123</code>
          </div>
        </div>
      </div>

      <div className="tutorial-interactive">
        <div className="card" style={{ height: "100%" }}>
          <div className="card-header">
            <Key size={20} className="text-blue" />
            <h2>OAuth 2.0 Flow Demo</h2>
          </div>

          {/* Step indicator */}
          <div style={{ display: "flex", gap: "0.4rem", padding: "1rem 1.5rem 0", flexWrap: "wrap" }}>
            {steps.map((s, i) => (
              <span key={s} style={{
                padding: "2px 10px",
                borderRadius: "99px",
                fontSize: "0.8rem",
                background: step === s ? "var(--primary)" : "var(--bg-secondary)",
                color: step === s ? "#fff" : "var(--text-muted)",
                fontWeight: step === s ? 600 : 400
              }}>
                {stepLabels[i]}
              </span>
            ))}
          </div>

          <div style={{ padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>

            {/* Step 1 – Authorization */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 1 — Authorization Request
              </h4>
              <div style={{ background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem", marginBottom: "0.75rem" }}>
                <div style={{ marginBottom: "4px" }}><span style={{ color: "var(--text-muted)" }}>Client ID:</span>  <code>{CLIENT_ID}</code></div>
                <div style={{ marginBottom: "4px" }}><span style={{ color: "var(--text-muted)" }}>Redirect URI:</span> <code>{`${publicAppOrigin()}/oauth`}</code></div>
                <div>
                  <label style={{ color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Scope:</label>
                  <input className="form-control" value={scope} onChange={e => setScope(e.target.value)} disabled={step !== "idle"} style={{ fontSize: "0.85rem" }} />
                </div>
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button className="btn btn-primary" onClick={() => handleAuthorize(true)} disabled={step !== "idle" || loading}>
                  <CheckCircle size={15} /> Approve Access
                </button>
                <button className="btn" onClick={() => handleAuthorize(false)} disabled={step !== "idle" || loading}
                  style={{ background: "var(--bg-secondary)", color: "var(--text-muted)", border: "1px solid var(--border)" }}>
                  <XCircle size={15} /> Deny Access
                </button>
              </div>

              {authCode && (
                <div style={{ marginTop: "0.75rem", background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center", marginBottom: "6px" }}>
                    <CheckCircle size={14} className="text-green" />
                    <strong className="text-green">Authorization Code issued</strong>
                  </div>
                  <div style={{ fontFamily: "monospace", wordBreak: "break-all", color: "var(--text-muted)", fontSize: "0.78rem" }}>{authCode}</div>
                  <div style={{ marginTop: "4px", color: "var(--text-muted)", fontSize: "0.78rem" }}>state: <code>{authState}</code></div>
                </div>
              )}
            </section>

            {/* Step 2 – Token Exchange */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 2 — Exchange Code for Token
              </h4>
              <button className="btn btn-primary" onClick={handleExchangeToken} disabled={step !== "authorized" || loading}>
                <Key size={15} />
                {loading && step === "authorized" ? "Exchanging…" : "Exchange Code → Access Token"}
              </button>

              {accessToken && (
                <div style={{ marginTop: "0.75rem", background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center", marginBottom: "6px" }}>
                    <Unlock size={14} className="text-green" />
                    <strong className="text-green">Access Token received</strong>
                  </div>
                  <div style={{ fontFamily: "monospace", wordBreak: "break-all", color: "var(--text-muted)", fontSize: "0.78rem" }}>{accessToken}</div>
                </div>
              )}
            </section>

            {/* Step 3 – Call Protected Resource */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 3 — Access Protected Resource
              </h4>
              <div style={{ fontFamily: "monospace", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.5rem" }}>
                GET /api/oauth/userinfo<br />
                Authorization: Bearer &lt;token&gt;
              </div>
              <button className="btn btn-primary" onClick={handleFetchUserInfo} disabled={step !== "tokenIssued" || loading}>
                <User size={15} />
                {loading && step === "tokenIssued" ? "Fetching…" : "Fetch /userinfo"}
              </button>

              {userInfo && (
                <div style={{ marginTop: "0.75rem", background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center", marginBottom: "8px" }}>
                    <User size={14} className="text-green" />
                    <strong className="text-green">Protected resource returned</strong>
                  </div>
                  {[["Name", userInfo.name], ["Email", userInfo.email], ["Scope", userInfo.scope]].map(([k, v]) => (
                    <div key={k} style={{ display: "flex", gap: "8px", marginBottom: "3px" }}>
                      <span style={{ color: "var(--text-muted)", minWidth: "70px" }}>{k}:</span>
                      <span style={{ fontWeight: 500 }}>{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Step 4 – Revoke */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 4 — Revoke Token
              </h4>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button className="btn btn-primary" onClick={handleRevoke} disabled={!accessToken || loading}
                  style={{ background: "var(--danger, #e53e3e)" }}>
                  <Lock size={15} />
                  Revoke Access Token
                </button>
                <button className="btn" onClick={reset} style={{ background: "var(--bg-secondary)", color: "var(--text-main)", border: "1px solid var(--border)" }}>
                  <RefreshCw size={15} />
                  Reset
                </button>
              </div>
            </section>

            {error && (
              <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--danger, #e53e3e)", fontSize: "0.9rem" }}>
                <ShieldAlert size={16} /> {error}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
