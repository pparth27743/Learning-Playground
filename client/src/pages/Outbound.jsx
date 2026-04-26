import { useState, useEffect } from "react";
import { apiGet, apiPost, formatJson, apiBaseOrigin } from "../api";
import { Send, RefreshCw, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import DiagramWrap from "../components/DiagramWrap";

const DEFAULT_PAYLOAD = {
  orderId: "ord_1001",
  amount: 149,
  currency: "USD",
  customerId: "cus_9001"
};

export default function Outbound() {
  const [deliveries, setDeliveries] = useState([]);
  const [dlq, setDlq] = useState([]);
  const [sendStatus, setSendStatus] = useState("idle");
  const [error, setError] = useState("");

  const [sendForm, setSendForm] = useState(() => ({
    eventType: "order.created",
    payload: formatJson(DEFAULT_PAYLOAD),
    targetUrl: `${apiBaseOrigin()}/api/webhooks/receive`,
    secret: "supersecret",
    maxRetries: 2,
    timeoutMs: 3000
  }));

  async function fetchData() {
    const [delRes, dlqRes] = await Promise.all([
      apiGet("/api/deliveries"),
      apiGet("/api/dlq")
    ]);
    setDeliveries(delRes.deliveries || []);
    setDlq(dlqRes.dlq || []);
  }

  useEffect(() => {
    fetchData();
  }, []);

  async function handleRetryDlq(id) {
    await apiPost(`/api/dlq/${id}/retry`);
    fetchData();
  }

  async function handleSendEvent(event) {
    event.preventDefault();
    setSendStatus("sending");
    setError("");

    let payload = {};
    try {
      payload = JSON.parse(sendForm.payload || "{}");
    } catch (parseError) {
      setError("Payload must be valid JSON.");
      setSendStatus("idle");
      return;
    }

    const response = await apiPost("/api/simulate/send", {
      eventType: sendForm.eventType,
      payload,
      targetUrl: sendForm.targetUrl || undefined,
      secret: sendForm.secret || undefined,
      maxRetries: Number(sendForm.maxRetries) || 0,
      timeoutMs: Number(sendForm.timeoutMs) || 3000,
      simulateOldTimestamp: event.nativeEvent?.submitter?.name === "simulateReplay"
    });

    if (!response.ok) {
      setError(`Send failed: ${response.error}`);
    } else {
      fetchData();
    }
    setSendStatus("idle");
  }

  return (
    <div className="tutorial-layout">
      <div className="tutorial-content">
        <div className="prose">
          <h1>Outbound Webhooks</h1>
          <p>
            An outbound webhook is an HTTP POST request sent by a server to a client-provided URL when a specific event occurs.
          </p>

          <DiagramWrap
            title="Outbound Webhook — Delivery Pipeline"
            accent="#3b82f6"
            legend={[
              { color: "#3b82f6", label: "Happy path", type: "line" },
              { color: "#10b981", label: "Delivered", type: "dot" },
              { color: "#f59e0b", label: "Retry / backoff", type: "dot" },
              { color: "#ef4444", label: "Dead letter queue", type: "dot" },
            ]}
          >
            <svg viewBox="0 0 860 455" xmlns="http://www.w3.org/2000/svg" style={{ width: "100%", height: "auto", display: "block" }}>
              <defs>
                <marker id="ao-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#3b82f6" /></marker>
                <marker id="ao-g" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#10b981" /></marker>
                <marker id="ao-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#f59e0b" /></marker>
                <marker id="ao-r" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#ef4444" /></marker>
                <filter id="ao-sh" x="-15%" y="-15%" width="130%" height="130%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#1e293b" floodOpacity="0.07" />
                </filter>
              </defs>

              {/* ── Step 1: Event Trigger ── */}
              <circle cx="276" cy="41" r="13" fill="#3b82f6" />
              <text x="276" y="41" fill="white" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">1</text>
              <rect x="294" y="15" width="270" height="52" rx="10" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#ao-sh)" />
              <text x="429" y="33" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">Your App — Event Trigger</text>
              <text x="429" y="51" fill="#2563eb" fontFamily="'JetBrains Mono',monospace" fontSize="10" textAnchor="middle">order.created  ·  {"{ orderId:'ord_1001' }"}</text>

              {/* ── Arrow 1→2 ── */}
              <line x1="429" y1="67" x2="429" y2="86" stroke="#3b82f6" strokeWidth="1.5" markerEnd="url(#ao-b)" />

              {/* ── Step 2: Webhook Dispatcher ── */}
              <circle cx="255" cy="141" r="13" fill="#3b82f6" />
              <text x="255" y="141" fill="white" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">2</text>
              <rect x="272" y="88" width="325" height="112" rx="10" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#ao-sh)" />
              <text x="434" y="105" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">Webhook Dispatcher — Build &amp; Sign</text>
              <line x1="284" y1="113" x2="585" y2="113" stroke="#bfdbfe" strokeWidth="1" />
              <text x="288" y="127" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">POST http://target-url/endpoint</text>
              <text x="288" y="142" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">x-event-type:          order.created</text>
              <text x="288" y="157" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">x-event-id:            evt_0EfG8kL9Z3...</text>
              <text x="288" y="172" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">x-webhook-timestamp:   1710000000000</text>
              <text x="288" y="187" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">x-webhook-signature:   sha256=a4b29f8c...</text>
              {/* HMAC note */}
              <rect x="610" y="107" width="126" height="42" rx="7" fill="#dbeafe" stroke="#93c5fd" strokeWidth="1" />
              <text x="673" y="122" fill="#1d4ed8" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="700" textAnchor="middle">HMAC-SHA256</text>
              <text x="673" y="137" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="8.5" textAnchor="middle">HMAC(ts + "." + body)</text>
              <line x1="597" y1="128" x2="610" y2="128" stroke="#93c5fd" strokeWidth="1.5" strokeDasharray="3,2" />

              {/* ── Arrow 2→3 ── */}
              <line x1="429" y1="200" x2="429" y2="214" stroke="#3b82f6" strokeWidth="1.5" markerEnd="url(#ao-b)" />

              {/* ── Step 3: Delivery Attempt ── */}
              <circle cx="307" cy="236" r="13" fill="#3b82f6" />
              <text x="307" y="236" fill="white" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">3</text>
              <rect x="323" y="214" width="213" height="44" rx="9" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#ao-sh)" />
              <text x="429" y="232" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">HTTP POST — Delivery Attempt</text>
              <text x="429" y="249" fill="#2563eb" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" textAnchor="middle">timeout: 3 000 ms  ·  awaiting response…</text>

              {/* ── Fork routing ── */}
              <line x1="429" y1="258" x2="429" y2="273" stroke="#64748b" strokeWidth="1.5" />
              <line x1="157" y1="273" x2="701" y2="273" stroke="#64748b" strokeWidth="1.5" />
              <line x1="157" y1="273" x2="157" y2="287" stroke="#10b981" strokeWidth="1.5" markerEnd="url(#ao-g)" />
              <line x1="701" y1="273" x2="701" y2="287" stroke="#f59e0b" strokeWidth="1.5" markerEnd="url(#ao-a)" />
              <text x="292" y="268" fill="#059669" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">2xx — Success</text>
              <text x="565" y="268" fill="#d97706" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">5xx / Timeout — Error</text>

              {/* ── Step 4a: Delivered ── */}
              <rect x="52" y="289" width="210" height="52" rx="9" fill="#ecfdf5" stroke="#10b981" strokeWidth="1.5" filter="url(#ao-sh)" />
              <text x="157" y="309" fill="#065f46" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">✓  Delivered</text>
              <text x="157" y="327" fill="#059669" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" textAnchor="middle">delivery.status = succeeded</text>

              {/* ── Step 4b: Retry Scheduler ── */}
              <circle cx="582" cy="333" r="13" fill="#f59e0b" />
              <text x="582" y="333" fill="white" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">4</text>
              <rect x="598" y="289" width="215" height="90" rx="9" fill="#fffbeb" stroke="#f59e0b" strokeWidth="1.5" filter="url(#ao-sh)" />
              <text x="705" y="307" fill="#92400e" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">Retry Scheduler</text>
              <line x1="610" y1="316" x2="803" y2="316" stroke="#fde68a" strokeWidth="1" />
              <text x="614" y="330" fill="#b45309" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">Attempt 1/3  →  backoff  2 s</text>
              <text x="614" y="346" fill="#b45309" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">Attempt 2/3  →  backoff  4 s</text>
              <text x="614" y="362" fill="#b45309" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">Attempt 3/3  →  backoff  8 s</text>

              {/* ── Arrow 4b→5 ── */}
              <line x1="705" y1="379" x2="705" y2="397" stroke="#ef4444" strokeWidth="1.5" markerEnd="url(#ao-r)" />
              <text x="722" y="391" fill="#ef4444" fontFamily="Inter,sans-serif" fontSize="9.5" fontWeight="600" dominantBaseline="middle">all retries exhausted</text>

              {/* ── Step 5: Dead Letter Queue ── */}
              <circle cx="582" cy="421" r="13" fill="#ef4444" />
              <text x="582" y="421" fill="white" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">5</text>
              <rect x="598" y="399" width="215" height="52" rx="9" fill="#fef2f2" stroke="#ef4444" strokeWidth="1.5" filter="url(#ao-sh)" />
              <text x="705" y="417" fill="#7f1d1d" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">Dead Letter Queue (DLQ)</text>
              <text x="705" y="435" fill="#dc2626" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" textAnchor="middle">inspect  ·  retry manually  ·  alert</text>
            </svg>
          </DiagramWrap>

          <h3>Key Concepts</h3>
          <ul>
            <li><strong>Event Type:</strong> Identifies what happened (e.g., <code>order.created</code>).</li>
            <li><strong>Payload:</strong> The JSON data describing the event.</li>
            <li><strong>Retries:</strong> If the receiving server is down or returns an error (like 500), the sender should retry the delivery with exponential backoff.</li>
            <li><strong>Dead Letter Queue (DLQ):</strong> If an event exhausts all its retries, it is moved to a DLQ where it can be inspected and manually retried later.</li>
            <li><strong>Timeouts:</strong> Webhooks should have strict timeouts to prevent hanging connections.</li>
            <li><strong>Replay Attack Prevention:</strong> Advanced webhooks include a timestamp in the signature. If an attacker intercepts a webhook and tries to resend it later, the receiver will reject it because the timestamp is too old.</li>
          </ul>
          <div className="info-box">
            <strong>Try it out:</strong> Change the Target URL to an invalid address (e.g., <code>http://localhost:9999</code>) to see the retry mechanism fail and move the event to the Dead Letter Queue.
          </div>
        </div>
      </div>

      <div className="tutorial-interactive">
        {error && <div className="banner error">{error}</div>}
        
        <div className="card">
          <div className="card-header">
            <Send size={20} className="text-blue" />
            <h2>Simulate Event</h2>
          </div>
          <form onSubmit={handleSendEvent} className="form-grid">
            <div className="form-group">
              <label>Event Type</label>
              <input
                value={sendForm.eventType}
                onChange={(e) => setSendForm({ ...sendForm, eventType: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Target URL</label>
              <input
                value={sendForm.targetUrl}
                onChange={(e) => setSendForm({ ...sendForm, targetUrl: e.target.value })}
              />
            </div>
            <div className="form-group full-width">
              <label>Payload (JSON)</label>
              <textarea
                rows={5}
                value={sendForm.payload}
                onChange={(e) => setSendForm({ ...sendForm, payload: e.target.value })}
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Max Retries</label>
                <input
                  type="number"
                  min="0"
                  value={sendForm.maxRetries}
                  onChange={(e) => setSendForm({ ...sendForm, maxRetries: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Timeout (ms)</label>
                <input
                  type="number"
                  min="500"
                  value={sendForm.timeoutMs}
                  onChange={(e) => setSendForm({ ...sendForm, timeoutMs: e.target.value })}
                />
              </div>
            </div>
            <div className="form-row">
              <button type="submit" name="send" className="btn btn-primary full-width" disabled={sendStatus === "sending"}>
                {sendStatus === "sending" ? <RefreshCw className="spin" size={18} /> : <Send size={18} />}
                {sendStatus === "sending" ? "Sending..." : "Send Webhook"}
              </button>
              <button type="submit" name="simulateReplay" className="btn btn-ghost full-width" disabled={sendStatus === "sending"} style={{ border: '1px solid var(--red)', color: 'var(--red)' }}>
                Simulate Replay Attack
              </button>
            </div>
          </form>
        </div>

        <div className="card mt-4">
          <div className="card-header flex-between">
            <h2>Delivery Attempts</h2>
            <button className="btn btn-ghost btn-sm" onClick={fetchData}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
          <div className="list scroll-lg">
            {deliveries.length === 0 ? (
              <p className="text-muted text-center py-4">No deliveries yet.</p>
            ) : (
              deliveries.map((delivery) => (
                <div key={delivery.id} className="list-item">
                  <div className="item-icon">
                    {delivery.ok ? <CheckCircle className="text-green" size={20} /> : <XCircle className="text-red" size={20} />}
                  </div>
                  <div className="item-content">
                    <p className="item-title">{delivery.eventType}</p>
                    <p className="item-subtitle">
                      Attempt {delivery.attempt} • Status: {delivery.status || "Failed"} • {delivery.durationMs}ms
                    </p>
                    <p className="item-meta">{new Date(delivery.startedAt).toLocaleTimeString()}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {dlq.length > 0 && (
          <div className="card mt-4" style={{ borderColor: 'var(--red)' }}>
            <div className="card-header flex-between" style={{ background: 'var(--red-bg)' }}>
              <div className="flex-row">
                <AlertTriangle size={20} className="text-red" />
                <h2 className="text-red">Dead Letter Queue</h2>
              </div>
            </div>
            <div className="list scroll-lg">
              {dlq.map((item) => (
                <div key={item.id} className="list-item">
                  <div className="item-content" style={{ flex: 1 }}>
                    <p className="item-title">{item.eventType}</p>
                    <p className="item-subtitle text-red">
                      Failed: {item.lastError}
                    </p>
                    <p className="item-meta">To: {item.url}</p>
                  </div>
                  <button className="btn btn-sm btn-primary" onClick={() => handleRetryDlq(item.id)}>
                    Retry Now
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
