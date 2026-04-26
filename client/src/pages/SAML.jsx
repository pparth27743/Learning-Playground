import { useState } from "react";
import { apiPost, publicAppOrigin } from "../api";
import { FileKey, CheckCircle, XCircle, RefreshCw, LogIn, ShieldCheck, ShieldAlert, FileText } from "lucide-react";
import DiagramWrap from "../components/DiagramWrap";

const SP_ENTITY_ID  = "https://sp.example.com/saml/metadata";
const IDP_SSO_URL   = "https://idp.corp.com/saml2/sso";

const IDP_USERS = [
  { email: "alice@corp.com", label: "Alice (admin)" },
  { email: "bob@corp.com",   label: "Bob (user)"    },
];

export default function SAML() {
  const [step, setStep]               = useState("idle"); // idle | authnRequested | samlResponseIssued | sessionEstablished
  const [email, setEmail]             = useState("alice@corp.com");
  const [password, setPassword]       = useState("demo123");
  const [authnRequest, setAuthnRequest] = useState(null);
  const [requestId, setRequestId]     = useState(null);
  const [samlResponse, setSamlResponse] = useState(null);
  const [session, setSession]         = useState(null);
  const [error, setError]             = useState("");
  const [loading, setLoading]         = useState(false);
  const [showXml, setShowXml]         = useState(false);
  const [showResponseXml, setShowResponseXml] = useState(false);

  // Step 1: SP generates an AuthnRequest and "redirects" to IdP
  async function handleInitiateSso() {
    setLoading(true);
    setError("");
    try {
      const res = await apiPost("/api/saml/sp/authn-request", {
        spEntityId: SP_ENTITY_ID,
        acsUrl: `${publicAppOrigin()}/saml`,
        idpSsoUrl: IDP_SSO_URL,
      });
      if (!res.ok) {
        setError(res.error || "Failed to generate AuthnRequest");
      } else {
        setAuthnRequest(res);
        setRequestId(res.requestId);
        setStep("authnRequested");
      }
    } catch {
      setError("Request failed");
    }
    setLoading(false);
  }

  // Step 2: User authenticates at IdP → IdP issues SAMLResponse
  async function handleIdpLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await apiPost("/api/saml/idp/sso", {
        email,
        password,
        requestId,
        acsUrl: `${publicAppOrigin()}/saml`,
        spEntityId: SP_ENTITY_ID,
      });
      if (!res.ok) {
        setError(res.error || "IdP authentication failed");
      } else {
        setSamlResponse(res);
        setStep("samlResponseIssued");
      }
    } catch {
      setError("Request failed");
    }
    setLoading(false);
  }

  // Step 3: SP ACS endpoint consumes the SAMLResponse
  async function handleAcs() {
    setLoading(true);
    setError("");
    try {
      const res = await apiPost("/api/saml/sp/acs", {
        samlResponse: samlResponse.samlResponseEncoded,
        relayState: samlResponse.relayState,
      });
      if (!res.ok) {
        setError(res.error || "ACS validation failed");
      } else {
        setSession(res.session);
        setStep("sessionEstablished");
      }
    } catch {
      setError("Request failed");
    }
    setLoading(false);
  }

  function reset() {
    setStep("idle");
    setAuthnRequest(null);
    setRequestId(null);
    setSamlResponse(null);
    setSession(null);
    setError("");
    setShowXml(false);
    setShowResponseXml(false);
  }

  const steps      = ["idle", "authnRequested", "samlResponseIssued", "sessionEstablished"];
  const stepLabels = ["1. Idle", "2. AuthnRequest Sent", "3. SAMLResponse Issued", "4. Session Active"];

  return (
    <div className="tutorial-layout">
      <div className="tutorial-content">
        <div className="prose">
          <h1>SAML 2.0</h1>
          <p>
            Security Assertion Markup Language (SAML) 2.0 is the dominant <strong>enterprise SSO standard</strong>.
            It enables a <strong>Service Provider (SP)</strong> — your app — to delegate authentication to a central{" "}
            <strong>Identity Provider (IdP)</strong> like Okta, Azure AD, or ADFS via digitally-signed XML assertions.
            No passwords are transmitted to the SP; only the assertion crosses the boundary. This lab uses a local
            HMAC-backed XML signature and server-side assertion lookup to keep the flow inspectable.
          </p>

          <DiagramWrap
            title="SAML 2.0 — SP-Initiated SSO (POST Binding)"
            accent="#8b5cf6"
            legend={[
              { color: "#8b5cf6", label: "SP → User → IdP (AuthnRequest)", type: "line" },
              { color: "#10b981", label: "IdP → User → SP (SAMLResponse)", type: "line" },
              { color: "#4f46e5", label: "SP validates assertion locally", type: "dashed" },
            ]}
          >
            <svg viewBox="0 0 860 330" xmlns="http://www.w3.org/2000/svg" style={{ width: "100%", height: "auto", display: "block" }}>
              <defs>
                <marker id="sm-p" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#8b5cf6" /></marker>
                <marker id="sm-g" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#10b981" /></marker>
                <marker id="sm-i" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#4f46e5" /></marker>
                <filter id="sm-sh" x="-15%" y="-15%" width="130%" height="130%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#1e293b" floodOpacity="0.07" />
                </filter>
              </defs>

              {/* ── Actor headers ── */}
              <rect x="20" y="12" width="155" height="36" rx="9" fill="#f5f3ff" stroke="#8b5cf6" strokeWidth="1.5" filter="url(#sm-sh)" />
              <text x="97" y="32" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">👤 User (Browser)</text>

              <rect x="350" y="12" width="160" height="36" rx="9" fill="#ede9fe" stroke="#8b5cf6" strokeWidth="2" filter="url(#sm-sh)" />
              <text x="430" y="32" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">🏛  IdP (Auth Server)</text>

              <rect x="675" y="12" width="160" height="36" rx="9" fill="#ecfdf5" stroke="#10b981" strokeWidth="1.5" filter="url(#sm-sh)" />
              <text x="755" y="24" fill="#065f46" fontFamily="Inter,sans-serif" fontSize="10.5" fontWeight="700" textAnchor="middle" dominantBaseline="middle">🖥 SP (Your App)</text>
              <text x="755" y="38" fill="#064e3b" fontFamily="Inter,sans-serif" fontSize="9" textAnchor="middle" dominantBaseline="middle">ACS + Metadata</text>

              {/* ── Lifelines ── */}
              <line x1="97"  y1="48" x2="97"  y2="316" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="430" y1="48" x2="430" y2="316" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="755" y1="48" x2="755" y2="316" stroke="#10b981" strokeWidth="1.5" strokeDasharray="5,4" />

              {/* Phase bars */}
              <rect x="4" y="56" width="6" height="112" rx="3" fill="#8b5cf6" fillOpacity="0.5" />
              <rect x="4" y="174" width="6" height="114" rx="3" fill="#10b981" fillOpacity="0.5" />
              <rect x="4" y="293" width="6" height="26" rx="3" fill="#4f46e5" fillOpacity="0.5" />

              {/* ── Step 1: User accesses SP ── */}
              <text x="426" y="62" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">① User Accesses Protected SP Resource</text>
              <line x1="97" y1="69" x2="750" y2="69" stroke="#8b5cf6" strokeWidth="1.5" markerEnd="url(#sm-p)" />
              <text x="426" y="81" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">GET https://sp.example.com/dashboard  (unauthenticated)</text>

              {/* ── Step 2: SP generates AuthnRequest ── */}
              <text x="426" y="97" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">② SP Generates AuthnRequest — Redirects User to IdP</text>
              <line x1="755" y1="104" x2="102" y2="104" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#sm-p)" />
              <text x="426" y="116" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">302  ·  Location: idp.corp.com/saml2/sso?SAMLRequest=&lt;base64-xml&gt;</text>

              {/* ── Step 3: Browser sends AuthnRequest to IdP ── */}
              <text x="263" y="131" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">③ Browser Sends AuthnRequest to IdP</text>
              <line x1="97" y1="138" x2="425" y2="138" stroke="#8b5cf6" strokeWidth="1.5" markerEnd="url(#sm-p)" />
              <text x="263" y="150" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">GET /saml2/sso?SAMLRequest=…&amp;RelayState=…</text>

              {/* ── Step 4: IdP shows login form ── */}
              <text x="263" y="166" fill="#7c3aed" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">④ IdP Shows Login Form — User Authenticates</text>
              <line x1="430" y1="173" x2="102" y2="173" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#sm-p)" />

              {/* divider */}
              <line x1="14" y1="185" x2="846" y2="185" stroke="#ddd6fe" strokeWidth="1" strokeDasharray="6,4" />

              {/* ── Step 5: IdP issues SAML Response ── */}
              <text x="263" y="195" fill="#065f46" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑤ IdP Issues Demo-Signed SAMLResponse (Base64 XML)</text>
              <line x1="430" y1="202" x2="102" y2="202" stroke="#10b981" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#sm-g)" />
              <text x="263" y="213" fill="#065f46" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">auto-submit form  ·  SAMLResponse=&lt;base64-signed-xml-assertion&gt;</text>

              {/* ── Step 6: Browser POSTs to ACS ── */}
              <text x="426" y="228" fill="#065f46" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑥ Browser Auto-POSTs SAMLResponse to SP Assertion Consumer Service</text>
              <line x1="97" y1="235" x2="750" y2="235" stroke="#10b981" strokeWidth="1.5" markerEnd="url(#sm-g)" />
              <text x="426" y="247" fill="#064e3b" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">POST /saml/acs  ·  SAMLResponse=…  ·  RelayState=…</text>

              {/* ── Step 7: SP validates assertion ── */}
              <text x="426" y="262" fill="#4338ca" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑦ SP Validates: HMAC demo signature, issuer, audience, expiry, InResponseTo</text>
              <line x1="755" y1="269" x2="102" y2="269" stroke="#10b981" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#sm-g)" />
              <text x="426" y="281" fill="#064e3b" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">decode XML → regex extract fields → verify demo signature → consume assertion</text>

              {/* divider */}
              <line x1="14" y1="291" x2="846" y2="291" stroke="#d1fae5" strokeWidth="1" strokeDasharray="6,4" />

              {/* ── Step 8: SP grants access ── */}
              <text x="426" y="301" fill="#065f46" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">⑧ SP Establishes Session — Redirects User to Dashboard</text>
              <line x1="755" y1="308" x2="102" y2="308" stroke="#10b981" strokeWidth="2" strokeDasharray="5,3" markerEnd="url(#sm-g)" />
              <text x="426" y="320" fill="#064e3b" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">302  ·  Set-Cookie: session=…  ·  Location: /dashboard</text>
            </svg>
          </DiagramWrap>

          <h3>Key Actors</h3>
          <ul>
            <li><strong>Identity Provider (IdP):</strong> Owns user credentials and authentication. Issues signed XML assertions; this demo uses an HMAC signature instead of production XML-DSig. Examples: Okta, Azure AD, ADFS, Keycloak.</li>
            <li><strong>Service Provider (SP):</strong> Your application. Trusts the IdP. Never sees the user's password — only the assertion.</li>
            <li><strong>User Agent (Browser):</strong> Acts as the carrier between SP and IdP via redirects and auto-submit HTML forms.</li>
          </ul>

          <h3>The SAMLResponse Assertion</h3>
          <p>
            In production, the SAMLResponse is a Base64-encoded XML document signed with the IdP's private key and
            validated by the SP using the IdP's public certificate. This lab keeps the XML visible and verifies a
            deterministic HMAC signature plus a server-side assertion record. Key elements:
          </p>
          <ul>
            <li><strong>Issuer:</strong> The IdP's entity ID — must match the trusted IdP in the SP's config.</li>
            <li><strong>NameID:</strong> The user identifier (often email). Stable across sessions.</li>
            <li><strong>Attributes:</strong> Arbitrary claims — roles, department, groups — passed in <code>AttributeStatement</code>.</li>
            <li><strong>Conditions:</strong> <code>NotBefore</code> / <code>NotOnOrAfter</code> timestamps — the SP must enforce these.</li>
            <li><strong>InResponseTo:</strong> The ID of the original AuthnRequest — prevents unsolicited assertions.</li>
            <li><strong>Signature:</strong> Production uses XML-DSig over the assertion; this lab verifies a demo HMAC signature before trusting any claim.</li>
          </ul>

          <h3>Bindings</h3>
          <ul>
            <li><strong>HTTP Redirect Binding:</strong> Production AuthnRequests are commonly DEFLATE-compressed, Base64-encoded, and sent as a URL query parameter. This lab uses Base64 XML without DEFLATE for readability.</li>
            <li><strong>HTTP POST Binding:</strong> The SAMLResponse is Base64-encoded and delivered via a browser auto-submitting an HTML form. Used for IdP → SP.</li>
          </ul>

          <h3>SP-Initiated vs IdP-Initiated</h3>
          <ul>
            <li><strong>SP-Initiated (shown here):</strong> User lands on SP → SP sends AuthnRequest → IdP authenticates → IdP sends assertion back to SP ACS.</li>
            <li><strong>IdP-Initiated:</strong> User logs in directly at the IdP portal and clicks an app tile. No AuthnRequest is generated; the IdP sends an unsolicited assertion. The SP cannot verify <code>InResponseTo</code> and must impose tighter time-window checks.</li>
          </ul>

          <div className="info-box">
            <strong>Try it out:</strong> Walk through the three-step SP-initiated SSO flow. First generate the
            SP AuthnRequest, then authenticate at the simulated IdP, then submit the SAMLResponse to the SP's
            Assertion Consumer Service.
            <br /><br />
            <strong>Credentials:</strong> email <code>alice@corp.com</code> or <code>bob@corp.com</code>, password <code>demo123</code>.
          </div>
        </div>
      </div>

      <div className="tutorial-interactive">
        <div className="card" style={{ height: "100%" }}>
          <div className="card-header">
            <FileKey size={20} className="text-blue" />
            <h2>SAML 2.0 Flow Demo</h2>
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

            {/* Step 1 – SP AuthnRequest */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 1 — SP Initiates SSO (AuthnRequest)
              </h4>
              <div style={{ background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem", marginBottom: "0.75rem" }}>
                <div style={{ marginBottom: "4px" }}><span style={{ color: "var(--text-muted)" }}>SP Entity ID:</span> <code style={{ fontSize: "0.75rem" }}>{SP_ENTITY_ID}</code></div>
                <div><span style={{ color: "var(--text-muted)" }}>IdP SSO URL:</span> <code style={{ fontSize: "0.75rem" }}>{IDP_SSO_URL}</code></div>
              </div>
              <button className="btn btn-primary" onClick={handleInitiateSso} disabled={step !== "idle" || loading}>
                <FileText size={15} />
                {loading && step === "idle" ? "Generating…" : "Generate AuthnRequest"}
              </button>

              {authnRequest && (
                <div style={{ marginTop: "0.75rem" }}>
                  <div style={{ background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                    <div style={{ display: "flex", gap: "6px", alignItems: "center", marginBottom: "6px" }}>
                      <CheckCircle size={14} className="text-green" />
                      <strong className="text-green">AuthnRequest generated</strong>
                    </div>
                    <div style={{ display: "flex", gap: "8px", marginBottom: "3px" }}>
                      <span style={{ color: "var(--text-muted)", minWidth: "90px" }}>Request ID:</span>
                      <code style={{ fontSize: "0.75rem", wordBreak: "break-all" }}>{authnRequest.requestId}</code>
                    </div>
                    <div style={{ display: "flex", gap: "8px", marginBottom: "3px" }}>
                      <span style={{ color: "var(--text-muted)", minWidth: "90px" }}>Issue Instant:</span>
                      <span style={{ fontSize: "0.82rem" }}>{authnRequest.issueInstant}</span>
                    </div>
                    <button
                      className="btn"
                      onClick={() => setShowXml(v => !v)}
                      style={{ marginTop: "6px", background: "transparent", color: "var(--primary)", border: "1px solid var(--primary)", fontSize: "0.8rem", padding: "3px 10px" }}
                    >
                      {showXml ? "Hide" : "Show"} AuthnRequest XML
                    </button>
                    {showXml && (
                      <pre style={{ marginTop: "8px", fontFamily: "monospace", fontSize: "0.72rem", color: "var(--text-muted)", whiteSpace: "pre-wrap", wordBreak: "break-all", background: "#f8fafc", borderRadius: "6px", padding: "0.5rem" }}>
                        {authnRequest.authnRequestXml}
                      </pre>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Step 2 – IdP Authentication */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 2 — Authenticate at IdP
              </h4>
              <form onSubmit={handleIdpLogin} className="form-grid" style={{ gap: "0.75rem" }}>
                <div className="form-group">
                  <label>User</label>
                  <select className="form-control" value={email} onChange={e => setEmail(e.target.value)} disabled={step !== "authnRequested"}>
                    {IDP_USERS.map(u => <option key={u.email} value={u.email}>{u.label} — {u.email}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Password</label>
                  <input className="form-control" type="password" value={password} onChange={e => setPassword(e.target.value)} disabled={step !== "authnRequested"} />
                </div>
                <button className="btn btn-primary" type="submit" disabled={step !== "authnRequested" || loading}>
                  <LogIn size={15} />
                  {loading && step === "authnRequested" ? "Authenticating…" : "Authenticate at IdP"}
                </button>
              </form>

              {samlResponse && (
                <div style={{ marginTop: "0.75rem", background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center", marginBottom: "6px" }}>
                    <CheckCircle size={14} className="text-green" />
                    <strong className="text-green">SAMLResponse issued by IdP</strong>
                  </div>
                  <div style={{ display: "flex", gap: "8px", marginBottom: "3px" }}>
                    <span style={{ color: "var(--text-muted)", minWidth: "90px" }}>NameID:</span>
                    <code style={{ fontSize: "0.78rem" }}>{samlResponse.nameId}</code>
                  </div>
                  <div style={{ display: "flex", gap: "8px", marginBottom: "3px" }}>
                    <span style={{ color: "var(--text-muted)", minWidth: "90px" }}>Not After:</span>
                    <span style={{ fontSize: "0.78rem" }}>{samlResponse.notOnOrAfter}</span>
                  </div>
                  <button
                    className="btn"
                    onClick={() => setShowResponseXml(v => !v)}
                    style={{ marginTop: "6px", background: "transparent", color: "var(--primary)", border: "1px solid var(--primary)", fontSize: "0.8rem", padding: "3px 10px" }}
                  >
                    {showResponseXml ? "Hide" : "Show"} SAMLResponse XML
                  </button>
                  {showResponseXml && (
                    <pre style={{ marginTop: "8px", fontFamily: "monospace", fontSize: "0.72rem", color: "var(--text-muted)", whiteSpace: "pre-wrap", wordBreak: "break-all", background: "#f8fafc", borderRadius: "6px", padding: "0.5rem" }}>
                      {samlResponse.samlResponseXml}
                    </pre>
                  )}
                </div>
              )}
            </section>

            {/* Step 3 – SP ACS Validation */}
            <section>
              <h4 style={{ marginBottom: "0.75rem", color: "var(--text-muted)", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Step 3 — Submit to SP Assertion Consumer Service (ACS)
              </h4>
              <button className="btn btn-primary" onClick={handleAcs} disabled={step !== "samlResponseIssued" || loading}>
                <ShieldCheck size={15} />
                {loading && step === "samlResponseIssued" ? "Validating…" : "Validate SAMLResponse at SP ACS"}
              </button>

              {session && (
                <div style={{ marginTop: "0.75rem", background: "var(--bg-secondary)", borderRadius: "8px", padding: "0.75rem", fontSize: "0.85rem" }}>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center", marginBottom: "8px" }}>
                    <ShieldCheck size={14} className="text-green" />
                    <strong className="text-green">SP session established</strong>
                  </div>
                  {[
                    ["NameID",         session.nameId],
                    ["Name",           session.name],
                    ["Email",          session.email],
                    ["Role",           session.role],
                    ["Department",     session.department],
                    ["IdP Issuer",     session.issuer],
                    ["Session Expiry", session.sessionExpiry],
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: "flex", gap: "8px", marginBottom: "3px" }}>
                      <span style={{ color: "var(--text-muted)", minWidth: "110px", fontSize: "0.78rem" }}>{k}:</span>
                      <span style={{ fontWeight: 500, fontSize: "0.82rem" }}>{v}</span>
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
