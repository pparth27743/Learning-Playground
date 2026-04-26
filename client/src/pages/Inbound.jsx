import { useState, useEffect } from "react";
import { apiGet, apiPost, formatJson, apiBaseOrigin } from "../api";
import { Download, ShieldCheck, ShieldAlert, RefreshCw } from "lucide-react";
import DiagramWrap from "../components/DiagramWrap";

export default function Inbound() {
  const [config, setConfig] = useState({
    receiverSecret: "",
    requireSignature: true
  });
  const [events, setEvents] = useState([]);
  const [configStatus, setConfigStatus] = useState("idle");
  const [configError, setConfigError] = useState("");

  async function fetchData() {
    const [configData, eventsData] = await Promise.all([
      apiGet("/api/config"),
      apiGet("/api/events")
    ]);
    setConfig(configData);
    setEvents(eventsData.events || []);
  }

  useEffect(() => {
    fetchData();
  }, []);

  async function handleSaveConfig(e) {
    e.preventDefault();
    setConfigStatus("saving");
    setConfigError("");
    const updated = await apiPost("/api/config", config);
    if (updated.ok === false) {
      setConfig((current) => ({ ...current, requireSignature: true }));
      setConfigError(updated.message || "Signature validation is required in this demo.");
      setConfigStatus("idle");
      return;
    }
    setConfig(updated);
    setConfigStatus("saved");
    setTimeout(() => setConfigStatus("idle"), 1500);
  }

  return (
    <div className="tutorial-layout">
      <div className="tutorial-content">
        <div className="prose">
          <h1>Inbound Webhooks</h1>
          <p>
            Receiving webhooks securely is critical. Since your endpoint is public, anyone can send requests to it. You must verify that the request actually came from the expected sender.
          </p>

          <DiagramWrap
            title="Inbound Webhook — Validation Pipeline"
            accent="#6366f1"
            legend={[
              { color: "#3b82f6", label: "Request flow", type: "line" },
              { color: "#8b5cf6", label: "Security checks", type: "dot" },
              { color: "#10b981", label: "Success path", type: "dot" },
              { color: "#ef4444", label: "Rejection path", type: "dot" },
            ]}
          >
            <svg viewBox="0 0 860 396" xmlns="http://www.w3.org/2000/svg" style={{ width: "100%", height: "auto", display: "block" }}>
              <defs>
                <marker id="ai-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#3b82f6" /></marker>
                <marker id="ai-p" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#8b5cf6" /></marker>
                <marker id="ai-g" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#10b981" /></marker>
                <marker id="ai-r" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#ef4444" /></marker>
                <filter id="ai-sh" x="-15%" y="-15%" width="130%" height="130%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#1e293b" floodOpacity="0.07" />
                </filter>
              </defs>

              {/* ── Step 1: Incoming HTTP Request ── */}
              <circle cx="182" cy="49" r="13" fill="#3b82f6" />
              <text x="182" y="49" fill="white" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">1</text>
              <rect x="200" y="15" width="280" height="68" rx="10" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#ai-sh)" />
              <text x="340" y="31" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">Incoming HTTP Request</text>
              <line x1="212" y1="38" x2="468" y2="38" stroke="#bfdbfe" strokeWidth="1" />
              <text x="212" y="48" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">POST /api/webhooks/receive  ·  HTTP/1.1</text>
              <text x="212" y="61" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">x-webhook-signature: sha256=a4b2f…</text>
              <text x="212" y="74" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">x-event-id: evt_123…  ·  x-webhook-timestamp: 1710000000000</text>

              {/* ── Arrow 1→2 ── */}
              <line x1="340" y1="83" x2="340" y2="96" stroke="#3b82f6" strokeWidth="1.5" markerEnd="url(#ai-b)" />

              {/* ── Step 2: Parse & Extract ── */}
              <circle cx="182" cy="124" r="13" fill="#3b82f6" />
              <text x="182" y="124" fill="white" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">2</text>
              <rect x="200" y="97" width="280" height="56" rx="9" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#ai-sh)" />
              <text x="340" y="113" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">Parse &amp; Extract</text>
              <text x="212" y="128" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">signature ← headers['x-webhook-signature']</text>
              <text x="212" y="143" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">eventId ← x-event-id  ·  ts ← x-webhook-timestamp</text>

              {/* ── Arrow 2→3 ── */}
              <line x1="340" y1="153" x2="340" y2="163" stroke="#8b5cf6" strokeWidth="1.5" markerEnd="url(#ai-p)" />

              {/* ── Step 3: Timestamp Check ── */}
              <circle cx="182" cy="186" r="13" fill="#8b5cf6" />
              <text x="182" y="186" fill="white" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">3</text>
              <rect x="200" y="163" width="280" height="46" rx="9" fill="#f5f3ff" stroke="#8b5cf6" strokeWidth="1.5" filter="url(#ai-sh)" />
              <text x="340" y="180" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">① Replay Attack Prevention</text>
              <text x="212" y="198" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">|Date.now() - tsMs| &lt; 300 000 ms ?</text>
              {/* Fail arrow */}
              <line x1="480" y1="186" x2="500" y2="186" stroke="#ef4444" strokeWidth="1.5" markerEnd="url(#ai-r)" />
              <rect x="504" y="169" width="196" height="34" rx="7" fill="#fef2f2" stroke="#ef4444" strokeWidth="1" />
              <text x="602" y="186" fill="#7f1d1d" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle" dominantBaseline="middle">✗  400 Replay Detected</text>

              {/* ── Arrow 3→4 ── */}
              <line x1="340" y1="209" x2="340" y2="219" stroke="#8b5cf6" strokeWidth="1.5" markerEnd="url(#ai-p)" />

              {/* ── Step 4: Idempotency Check ── */}
              <circle cx="182" cy="242" r="13" fill="#8b5cf6" />
              <text x="182" y="242" fill="white" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">4</text>
              <rect x="200" y="219" width="280" height="46" rx="9" fill="#f5f3ff" stroke="#8b5cf6" strokeWidth="1.5" filter="url(#ai-sh)" />
              <text x="340" y="236" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">② HMAC Signature Validation</text>
              <text x="212" y="254" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">timingSafeEqual(HMAC(ts + "." + body), sig)</text>
              {/* Fail arrow */}
              <line x1="480" y1="242" x2="500" y2="242" stroke="#f59e0b" strokeWidth="1.5" markerEnd="url(#ai-r)" />
              <rect x="504" y="225" width="196" height="34" rx="7" fill="#fffbeb" stroke="#f59e0b" strokeWidth="1" />
              <text x="602" y="242" fill="#7f1d1d" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle" dominantBaseline="middle">✗  401 Invalid Signature</text>

              {/* ── Arrow 4→5 ── */}
              <line x1="340" y1="265" x2="340" y2="275" stroke="#8b5cf6" strokeWidth="1.5" markerEnd="url(#ai-p)" />

              {/* ── Step 5: HMAC Validation ── */}
              <circle cx="182" cy="298" r="13" fill="#8b5cf6" />
              <text x="182" y="298" fill="white" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">5</text>
              <rect x="200" y="275" width="280" height="46" rx="9" fill="#f5f3ff" stroke="#8b5cf6" strokeWidth="1.5" filter="url(#ai-sh)" />
              <text x="340" y="292" fill="#4c1d95" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">③ Idempotency Check</text>
              <text x="212" y="310" fill="#6d28d9" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">processedIds.has(eventId)  →  skip if true</text>
              {/* Fail arrow */}
              <line x1="480" y1="298" x2="500" y2="298" stroke="#ef4444" strokeWidth="1.5" markerEnd="url(#ai-r)" />
              <rect x="504" y="281" width="196" height="34" rx="7" fill="#fef2f2" stroke="#ef4444" strokeWidth="1" />
              <text x="602" y="298" fill="#92400e" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle" dominantBaseline="middle">⚑  200 Duplicate — Ignored</text>

              {/* ── Arrow 5→6 ── */}
              <line x1="340" y1="321" x2="340" y2="336" stroke="#10b981" strokeWidth="1.5" markerEnd="url(#ai-g)" />
              <text x="356" y="330" fill="#059669" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" dominantBaseline="middle">all checks passed</text>

              {/* ── Step 6: Process & Acknowledge ── */}
              <circle cx="182" cy="362" r="13" fill="#10b981" />
              <text x="182" y="362" fill="white" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">6</text>
              <rect x="200" y="337" width="280" height="52" rx="9" fill="#ecfdf5" stroke="#10b981" strokeWidth="1.5" filter="url(#ai-sh)" />
              <text x="340" y="355" fill="#065f46" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">✓  200 OK — Event Processed</text>
              <text x="212" y="372" fill="#059669" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">processedIds.add(eventId)  ·  queue.push(e)</text>
            </svg>
          </DiagramWrap>

          <h3>HMAC Signatures</h3>
          <p>
            The sender signs <code>x-webhook-timestamp + "." + rawBody</code> with a shared secret and sends the result in <code>x-webhook-signature</code>. The receiver computes the same HMAC and compares it with a timing-safe check.
          </p>
          <h3>Idempotency</h3>
          <p>
            Because senders retry failed requests, you might receive the same event multiple times. Use the <code>x-event-id</code> to ensure you only process an event once.
          </p>
          <h3>Asynchronous Processing</h3>
          <p>
            Webhook endpoints should respond quickly (e.g., within 3 seconds). If processing takes longer, you should immediately return a <code>202 Accepted</code> status and process the payload asynchronously (e.g., using a message queue).
          </p>
          <div className="info-box">
            <strong>Try it out:</strong> Go to the Outbound page and set the Target URL to <code>{`${apiBaseOrigin()}/api/webhooks/async-receive`}</code>. The sender will get an immediate success response, but the event will appear here 2 seconds later.
          </div>
        </div>
      </div>

      <div className="tutorial-interactive">
        <div className="card">
          <div className="card-header">
            <ShieldCheck size={20} className="text-green" />
            <h2>Receiver Security Settings</h2>
          </div>
          {configError && <div className="banner error">{configError}</div>}
          <form onSubmit={handleSaveConfig} className="form-grid">
            <div className="form-group full-width">
              <label>Receiver Secret (Used for HMAC validation)</label>
              <input
                value={config.receiverSecret}
                onChange={(e) => setConfig({ ...config, receiverSecret: e.target.value })}
              />
            </div>
            <div className="form-group full-width">
              <label className="toggle-label">
                <input
                  type="checkbox"
                  checked={config.requireSignature}
                  onChange={(e) => setConfig({ ...config, requireSignature: e.target.checked })}
                />
                Require valid signature to accept event
              </label>
              <p className="text-muted text-sm">This lab keeps signature validation required so replay and HMAC checks stay visible.</p>
            </div>
            <button type="submit" className="btn btn-primary">
              {configStatus === "saving" ? "Saving..." : configStatus === "saved" ? "Saved!" : "Save Settings"}
            </button>
          </form>
        </div>

        <div className="card mt-4">
          <div className="card-header flex-between">
            <div className="flex-row">
              <Download size={20} className="text-purple" />
              <h2>Received Events</h2>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={fetchData}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
          <div className="list scroll-lg">
            {events.length === 0 ? (
              <p className="text-muted text-center py-4">No events received yet.</p>
            ) : (
              events.map((event) => (
                <div key={event.receivedAt + event.id} className="list-item column">
                  <div className="flex-between full-width">
                    <div className="flex-row">
                      <span className="badge bg-blue">{event.eventType}</span>
                      {event.duplicate && <span className="badge bg-orange">Duplicate</span>}
                      {event.asyncProcessed && <span className="badge bg-purple">Async Processed</span>}
                    </div>
                    <div className="flex-row">
                      {event.signatureValid ? (
                        <span className="text-green flex-row text-sm"><ShieldCheck size={14}/> Valid Sig</span>
                      ) : (
                        <span className="text-red flex-row text-sm"><ShieldAlert size={14}/> Invalid Sig</span>
                      )}
                    </div>
                  </div>
                  <p className="item-meta mt-2">ID: {event.id}</p>
                  <p className="item-meta">Received: {new Date(event.receivedAt).toLocaleString()}</p>
                  <pre className="code-block mt-2">{formatJson(event.payload)}</pre>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
