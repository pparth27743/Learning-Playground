import { useState } from "react";
import { apiPost, publicAppOrigin, apiBaseOrigin } from "../api";
import { Fingerprint, CheckCircle, XCircle, RefreshCw, Key, User, Lock, ShieldAlert } from "lucide-react";
import DiagramWrap from "../components/DiagramWrap";

const CLIENT_ID = "oidc_client_001";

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

// Decode a base64url string to a JSON object
function decodeJwtPart(part) {
  try {
    const padded = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(
      part.length + ((4 - (part.length % 4)) % 4), "="
    );
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

function parseIdToken(token) {
  if (!token) return null;
  const [headerB64, payloadB64] = token.split(".");
  return {
    header:  decodeJwtPart(headerB64),
    payload: decodeJwtPart(payloadB64),
  };
}

function validateIdTokenClaims(payload, { expectedNonce, expectedIssuer, expectedAudience }) {
  if (!payload) return "Invalid ID token payload";
  if (payload.iss !== expectedIssuer) return "Invalid ID token issuer";

  const audience = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audience.includes(expectedAudience)) return "Invalid ID token audience";

  if (payload.nonce !== expectedNonce) return "Invalid nonce in ID token";

  if (typeof payload.exp !== "number") return "Invalid token expiration claim";
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp <= now) return "ID token has expired";

  return null;
}

export default function OIDC() {
  const [step, setStep]             = useState("idle"); // idle | authorized | tokenIssued | userinfo
  const [scope, setScope]           = useState("openid email profile");
  const [nonce, setNonce]           = useState(() => crypto.randomUUID().slice(0, 16));
  const [authState, setAuthState]   = useState(null);
  const [codeVerifier, setCodeVerifier] = useState(null);
  const [authCode, setAuthCode]     = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [idToken, setIdToken]       = useState(null);
  const [idTokenVerification, setIdTokenVerification] = useState(null);
  const [userInfo, setUserInfo]     = useState(null);
  const [error, setError]           = useState("");
  const [loading, setLoading]       = useState(false);

  const decoded = parseIdToken(idToken);

  // Step 1: Request authorization code
  async function handleAuthorize() {
    setLoading(true);
    setError("");
    const state = crypto.randomUUID().slice(0, 12);
    const pkce = await createPkcePair();
    setAuthState(state);
    setCodeVerifier(pkce.verifier);
    try {
      const res = await apiPost("/api/oidc/authorize", {
        client_id: CLIENT_ID,
        redirect_uri: `${publicAppOrigin()}/oidc`,
        scope,
        nonce,
        state,
        code_challenge: pkce.challenge,
        code_challenge_method: "S256",
        user_approved: true,
      });
      if (!res.ok) {
        setError(res.error || "Authorization failed");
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

  // Step 2: Exchange code for tokens
  async function handleExchangeToken() {
    setLoading(true);
    setError("");
    try {
      const res = await apiPost("/api/oidc/token", {
        grant_type: "authorization_code",
        code: authCode,
        client_id: CLIENT_ID,
        redirect_uri: `${publicAppOrigin()}/oidc`,
        code_verifier: codeVerifier,
      });
      if (!res.ok) {
        setError(res.error || "Token exchange failed");
      } else {
        const parsedToken = parseIdToken(res.id_token);
        const claimsError = validateIdTokenClaims(parsedToken?.payload, {
          expectedNonce: nonce,
          expectedIssuer: apiBaseOrigin(),
          expectedAudience: CLIENT_ID,
        });
        if (claimsError) {
          setError(claimsError);
          setStep("idle");
          setLoading(false);
          return;
        }
        const verification = await apiPost("/api/oidc/verify-id-token", {
          id_token: res.id_token,
        });
        if (!verification.ok) {
          setError(verification.error || "ID token signature verification failed");
          setStep("idle");
          setLoading(false);
          return;
        }
        setAccessToken(res.access_token);
        setIdToken(res.id_token);
        setIdTokenVerification(verification);
        setStep("tokenIssued");
      }
    } catch {
      setError("Request failed");
    }
    setLoading(false);
  }

  // Step 3: Fetch UserInfo endpoint
  async function handleFetchUserInfo() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/oidc/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error || "UserInfo request failed");
      } else {
        setUserInfo(data);
        setStep("userinfo");
      }
    } catch {
      setError("Request failed");
    }
    setLoading(false);
  }

  function reset() {
    setStep("idle");
    setAuthState(null);
    setCodeVerifier(null);
    setAuthCode(null);
    setAccessToken(null);
    setIdToken(null);
    setIdTokenVerification(null);
    setUserInfo(null);
    setError("");
    setNonce(crypto.randomUUID().slice(0, 16));
  }

  const steps       = ["idle", "authorized", "tokenIssued", "userinfo"];
  const stepLabels  = ["1. Idle", "2. Code Issued", "3. Tokens Issued", "4. UserInfo Fetched"];

  return (
    <div className="tutorial-layout">
      <div className="tutorial-content">
        <div className="prose">
          <h1>OpenID Connect (OIDC)</h1>
          <p>
            OpenID Connect is an <strong>authentication layer</strong> built on top of OAuth 2.0. While OAuth 2.0
            answers <em>"what can this app do?"</em>, OIDC answers <em>"who is the user?"</em>. It extends the{" "}
            Authorization Code flow by returning an <strong>ID token</strong> — a signed JWT containing
            verifiable identity claims — alongside the standard access token.
          </p>

          <DiagramWrap
            title="OpenID Connect — Authorization Code Flow with ID Token"
            accent="#8b5cf6"
            legend={[
              { color: "#8b5cf6", label: "Authorization phase (steps 1–4)", type: "line" },
              { color: "#4f46e5", label: "Token & ID token exchange (steps 5–6)", type: "line" },
              { color: "#0ea5e9", label: "UserInfo endpoint (steps 7–8)", type: "line" },
              { color: "#8b5cf6", label: "Response", type: "dashed" },
            ]}
          >
            <svg viewBox="0 0 860 358" xmlns="http://www.w3.org/2000/svg" style={{ width: "100%", height: "auto", display: "block" }}>
              <defs>
                <marker id="oc-p" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#8b5cf6" /></marker>
                <marker id="oc-i" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#4f46e5" /></marker>
                <marker id="oc-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#0ea5e9" /></marker>
                <filter id="oc-sh" x="-15%" y="-15%" width="130%" height="130%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#1e293b" floodOpacity="0.07" />
                </filter>
              </defs>

              {/* ── Actor headers ── */}
              <rect x="30" y="12" width="160" height="36" rx="9" fill="#f5f3ff" stroke="#8b5cf6" strokeWidth="1.5" filter="url(#oc-sh)" />
              <text x="110" y="32" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">👤 Client App</text>

              <rect x="340" y="12" width="180" height="36" rx="9" fill="#ede9fe" stroke="#8b5cf6" strokeWidth="2" filter="url(#oc-sh)" />
              <text x="430" y="24" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="10.5" fontWeight="700" textAnchor="middle" dominantBaseline="middle">🏛  OIDC Provider</text>
              <text x="430" y="38" fill="#6d28d9" fontFamily="Inter,sans-serif" fontSize="9" textAnchor="middle" dominantBaseline="middle">(Authorization + Token + UserInfo)</text>

              <rect x="660" y="12" width="170" height="36" rx="9" fill="#e0f2fe" stroke="#0ea5e9" strokeWidth="1.5" filter="url(#oc-sh)" />
              <text x="745" y="32" fill="#0c4a6e" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">🔒 UserInfo Endpoint</text>

              {/* ── Lifelines ── */}
              <line x1="110" y1="48" x2="110" y2="344" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="430" y1="48" x2="430" y2="344" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="745" y1="48" x2="745" y2="344" stroke="#0ea5e9" strokeWidth="1.5" strokeDasharray="5,4" />

              {/* Phase bars */}
              <rect x="4" y="56" width="6" height="150" rx="3" fill="#8b5cf6" fillOpacity="0.5" />
              <rect x="4" y="212" width="6" height="78" rx="3" fill="#4f46e5" fillOpacity="0.5" />
              <rect x="4" y="296" width="6" height="50" rx="3" fill="#0ea5e9" fillOpacity="0.5" />

              {/* ── Step 1: Authorization Request ── */}
              <text x="270" y="62" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">① Authorization Request (scope: openid email profile + nonce)</text>
              <line x1="110" y1="69" x2="425" y2="69" stroke="#8b5cf6" strokeWidth="1.5" markerEnd="url(#oc-p)" />
              <text x="270" y="81" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">POST /api/oidc/authorize  ·  scope=openid email profile  ·  nonce + state + PKCE</text>

              {/* ── Step 2: Login / Consent ── */}
              <text x="270" y="97" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">② User Authenticates &amp; Consents</text>
              <line x1="430" y1="104" x2="115" y2="104" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#oc-p)" />
              <text x="270" y="116" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">200 OK  ·  "Allow access to openid email profile?"</text>

              {/* ── Step 3: User Approves ── */}
              <text x="270" y="131" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">③ User Approves</text>
              <line x1="110" y1="138" x2="425" y2="138" stroke="#8b5cf6" strokeWidth="1.5" markerEnd="url(#oc-p)" />
              <text x="270" y="149" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">POST /oidc/authorize  ·  user_approved: true</text>

              {/* ── Step 4: Auth Code ── */}
              <text x="270" y="164" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">④ Auth Code Issued via Redirect</text>
              <line x1="430" y1="171" x2="115" y2="171" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#oc-p)" />
              <text x="270" y="183" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">200 JSON  ·  {"{ code:'xK9p', state:'abc' }"}  (short-lived, 2 min)</text>

              {/* Phase divider */}
              <line x1="14" y1="196" x2="846" y2="196" stroke="#ddd6fe" strokeWidth="1" strokeDasharray="6,4" />

              {/* ── Step 5: Token Exchange ── */}
              <text x="270" y="206" fill="#4338ca" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑤ Server-Side Token Exchange</text>
              <line x1="110" y1="213" x2="425" y2="213" stroke="#4f46e5" strokeWidth="1.5" markerEnd="url(#oc-i)" />
              <text x="270" y="225" fill="#3730a3" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">POST /api/oidc/token  ·  code=xK9p  ·  code_verifier=…</text>

              {/* ── Step 6: access_token + id_token ── */}
              <text x="270" y="240" fill="#4338ca" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑥ Access Token + ID Token Issued</text>
              <line x1="430" y1="247" x2="115" y2="247" stroke="#4f46e5" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#oc-i)" />
              <text x="270" y="257" fill="#3730a3" fontFamily="'JetBrains Mono',monospace" fontSize="8" textAnchor="middle">{"{ access_token:'…', id_token:'eyJhbGciO.eyJzdWIiOi.sig', token_type:'Bearer' }"}</text>

              {/* ID Token callout */}
              <rect x="460" y="236" width="218" height="36" rx="7" fill="#ede9fe" stroke="#8b5cf6" strokeWidth="1.5" />
              <text x="569" y="248" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="8.5" fontWeight="700" textAnchor="middle">🔑 ID Token (JWT)</text>
              <text x="569" y="262" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="7.5" textAnchor="middle">{"{ sub, email, name, iss, aud, iat, exp, nonce }"}</text>

              {/* Phase divider */}
              <line x1="14" y1="281" x2="846" y2="281" stroke="#bae6fd" strokeWidth="1" strokeDasharray="6,4" />

              {/* ── Step 7: UserInfo Request ── */}
              <text x="427" y="291" fill="#0369a1" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑦ Client Calls UserInfo Endpoint (access token)</text>
              <line x1="110" y1="298" x2="740" y2="298" stroke="#0ea5e9" strokeWidth="1.5" markerEnd="url(#oc-b)" />
              <text x="427" y="309" fill="#0c4a6e" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">GET /oidc/userinfo  ·  Authorization: Bearer …access_token…</text>

              {/* ── Step 8: Claims ── */}
              <text x="427" y="324" fill="#0369a1" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑧ Full Claims Returned</text>
              <line x1="745" y1="331" x2="115" y2="331" stroke="#0ea5e9" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#oc-b)" />
              <text x="427" y="343" fill="#0c4a6e" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">{"{ sub, email, email_verified, name, given_name, family_name, picture }"}</text>
            </svg>
          </DiagramWrap>

          <h3>OIDC vs OAuth 2.0</h3>
          <ul>
            <li><strong>OAuth 2.0</strong> delegates <em>authorization</em> — it proves what an app is allowed to do.</li>
            <li><strong>OIDC</strong> adds <em>authentication</em> — it proves who the user is, via the ID token.</li>
            <li>The <code>openid</code> scope is the trigger; without it, you just get an access token (plain OAuth).</li>
          </ul>

          <h3>The ID Token</h3>
          <p>
            The ID token is a signed <strong>JWT</strong> with a header, payload, and signature. Key claims:
          </p>
          <ul>
            <li><code>sub</code> — stable, unique user identifier (never PII by itself).</li>
            <li><code>iss</code> — issuer URL; the client must verify this matches the expected provider.</li>
            <li><code>aud</code> — audience; must equal the <code>client_id</code> to prevent token theft.</li>
            <li><code>exp</code> — expiry unix timestamp; reject tokens past this time.</li>
            <li><code>nonce</code> — echoed back from the request; prevents replay attacks.</li>
            <li><code>email</code>, <code>name</code> — present when the corresponding scopes are requested.</li>
          </ul>
          <p>
            This demo also sends the ID token to <code>/api/oidc/verify-id-token</code> so the server can verify the
            HMAC signature before the client trusts the decoded claims.
          </p>

          <h3>UserInfo Endpoint</h3>
          <p>
            The UserInfo endpoint returns claims about the authenticated user. Like a protected resource in OAuth 2.0,
            it accepts the <strong>access token</strong> (not the ID token) as a Bearer credential. It may return
            richer claims than what fits inside the ID token JWT.
          </p>

          <h3>Nonce &amp; Replay Prevention</h3>
          <p>
            The client generates a random <code>nonce</code>, includes it in the authorization request, and the OIDC
            provider embeds it in the ID token. On receipt, the client asserts the returned nonce matches the one it
            sent — preventing a stolen ID token from being replayed against the same or a different client.
          </p>

          <div className="info-box">
            <strong>Try it out:</strong> Walk through all four steps. Request an authorization code, exchange it for
            an access token and ID token, inspect the decoded JWT claims, then call the UserInfo endpoint.
            <br /><br />
            <strong>Client ID:</strong> <code>oidc_client_001</code>
          </div>
        </div>
      </div>

      <div className="tutorial-interactive">
        <div className="card" style={{ height: "100%" }}>
          <div className="card-header">
            <Fingerprint size={20} className="text-blue" />
            <h2>OIDC Flow Demo</h2>
          </div>

          {/* Step indicator */}
          <div style={{ display: "flex", gap: "0.4rem", padding: "1rem 1.5rem 0", flexWrap: "wrap" }}>
            {steps.map((s, i) => (
              <span key={s} style={{
                padding: "2px 10px",
                borderRadius: "99px",
                fontSize: "0.78rem",
                background: step === s ? "var(--primary)" : "var(--bg-secondary)",
                color: step === s ? "#fff" : "var(--text-muted)",
                fontWeight: step === s ? 600 : 400,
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
                <div style={{ marginBottom: "6px" }}><span style={{ color: "var(--text-muted)" }}>Nonce:</span> <code>{nonce}</code></div>
                <div>
                  <label style={{ color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Scope:</label>
                  <input className="form-control" value={scope} onChange={e => setScope(e.target.value)} disabled={step !== "idle"} style={{ fontSize: "0.85rem" }} />
                </div>
              </div>
              <button className="btn btn-primary" onClick={handleAuthorize} disabled={step !== "idle" || loading}>
                <CheckCircle size={15} />
                {loading && step === "idle" ? "Requesting…" : "Request Authorization Code"}
              </button>

              {authCode && (
                <div style={{ marginTop: "0.75rem", background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center", marginBottom: "6px" }}>
                    <CheckCircle size={14} className="text-green" />
                    <strong className="text-green">Authorization code issued</strong>
                  </div>
                  <div style={{ fontFamily: "monospace", wordBreak: "break-all", color: "var(--text-muted)", fontSize: "0.78rem" }}>{authCode}</div>
                  <div style={{ marginTop: "4px", color: "var(--text-muted)", fontSize: "0.78rem" }}>state: <code>{authState}</code></div>
                </div>
              )}
            </section>

            {/* Step 2 – Token Exchange */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 2 — Exchange Code for Tokens
              </h4>
              <button className="btn btn-primary" onClick={handleExchangeToken} disabled={step !== "authorized" || loading}>
                <Key size={15} />
                {loading && step === "authorized" ? "Exchanging…" : "Exchange Code → access_token + id_token"}
              </button>

              {idToken && decoded && (
                <div style={{ marginTop: "0.75rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  <div style={{ background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                    <div style={{ display: "flex", gap: "6px", alignItems: "center", marginBottom: "6px" }}>
                      <CheckCircle size={14} className="text-green" />
                      <strong className="text-green">ID Token (raw JWT)</strong>
                    </div>
                    <div style={{ fontFamily: "monospace", wordBreak: "break-all", color: "var(--text-muted)", fontSize: "0.72rem", lineHeight: 1.5 }}>
                      <span style={{ color: "#8b5cf6" }}>{idToken.split(".")[0]}</span>
                      <span style={{ color: "var(--text-subtle)" }}>.</span>
                      <span style={{ color: "#4f46e5" }}>{idToken.split(".")[1]}</span>
                      <span style={{ color: "var(--text-subtle)" }}>.</span>
                      <span style={{ color: "#0ea5e9" }}>{idToken.split(".")[2]}</span>
                    </div>
                  </div>

                  <div style={{ background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                    <strong style={{ color: "#8b5cf6", fontSize: "0.8rem" }}>Header</strong>
                    <pre style={{ margin: "4px 0 0", fontFamily: "monospace", fontSize: "0.75rem", color: "var(--text-muted)", whiteSpace: "pre-wrap" }}>
                      {JSON.stringify(decoded.header, null, 2)}
                    </pre>
                  </div>

                  <div style={{ background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                    <strong style={{ color: "#4f46e5", fontSize: "0.8rem" }}>Payload (ID Token Claims)</strong>
                    <pre style={{ margin: "4px 0 0", fontFamily: "monospace", fontSize: "0.75rem", color: "var(--text-muted)", whiteSpace: "pre-wrap" }}>
                      {JSON.stringify(decoded.payload, null, 2)}
                    </pre>
                  </div>
                  {idTokenVerification?.ok && (
                    <div style={{ background: "var(--green-bg)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                      <strong className="text-green">Signature verified by /api/oidc/verify-id-token</strong>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Step 3 – UserInfo */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 3 — Fetch UserInfo Endpoint
              </h4>
              <div style={{ fontFamily: "monospace", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.5rem" }}>
                GET /api/oidc/userinfo<br />
                Authorization: Bearer &lt;access_token&gt;
              </div>
              <button className="btn btn-primary" onClick={handleFetchUserInfo} disabled={step !== "tokenIssued" || loading}>
                <User size={15} />
                {loading && step === "tokenIssued" ? "Fetching…" : "Call UserInfo Endpoint"}
              </button>

              {userInfo && (
                <div style={{ marginTop: "0.75rem", background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center", marginBottom: "8px" }}>
                    <User size={14} className="text-green" />
                    <strong className="text-green">UserInfo claims returned</strong>
                  </div>
                  {[
                    ["sub",            userInfo.sub],
                    ["name",           userInfo.name],
                    ["given_name",     userInfo.given_name],
                    ["family_name",    userInfo.family_name],
                    ["email",          userInfo.email],
                    ["email_verified", String(userInfo.email_verified)],
                    ["picture",        userInfo.picture],
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: "flex", gap: "8px", marginBottom: "3px" }}>
                      <span style={{ color: "var(--text-muted)", minWidth: "120px", fontFamily: "monospace", fontSize: "0.78rem" }}>{k}:</span>
                      <span style={{ fontWeight: 500, fontSize: "0.82rem", wordBreak: "break-all" }}>{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Reset */}
            <section>
              <button className="btn" onClick={reset} style={{ background: "var(--bg-secondary)", color: "var(--text-main)", border: "1px solid var(--border)" }}>
                <RefreshCw size={15} />
                Reset
              </button>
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
