import { useState, useEffect } from "react";
import { apiGet, apiPost, apiDelete, apiBaseOrigin } from "../api";
import { Network, Plus, Trash2 } from "lucide-react";
import DiagramWrap from "../components/DiagramWrap";

export default function Subscriptions() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [error, setError] = useState("");
  const [subForm, setSubForm] = useState(() => ({
    url: `${apiBaseOrigin()}/api/webhooks/receive`,
    events: "order.created,invoice.paid",
    secret: "supersecret"
  }));

  async function fetchSubscriptions() {
    const data = await apiGet("/api/subscriptions");
    setSubscriptions(data.subscriptions || []);
  }

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  async function handleAddSubscription(e) {
    e.preventDefault();
    setError("");
    const response = await apiPost("/api/subscriptions", subForm);
    if (response.error) {
      setError(`Verification Failed: ${response.message || response.error}`);
      return;
    }
    setSubForm({ ...subForm, url: "", events: "" });
    fetchSubscriptions();
  }

  async function handleRemoveSubscription(id) {
    await apiDelete(`/api/subscriptions/${id}`);
    fetchSubscriptions();
  }

  return (
    <div className="tutorial-layout">
      <div className="tutorial-content">
        <div className="prose">
          <h1>Event Subscriptions</h1>
          <p>
            In a real-world system, consumers only care about specific events. A subscription model allows consumers to register endpoints and filter which events they receive.
          </p>

          <DiagramWrap
            title="Event Subscriptions — Fan-out Routing Engine"
            accent="#3b82f6"
            legend={[
              { color: "#10b981", label: "Event type matches → dispatch", type: "line" },
              { color: "#94a3b8", label: "No match → skip", type: "dashed" },
              { color: "#3b82f6", label: "Routing logic", type: "line" },
            ]}
          >
            <svg viewBox="0 0 860 326" xmlns="http://www.w3.org/2000/svg" style={{ width: "100%", height: "auto", display: "block" }}>
              <defs>
                <marker id="as-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#3b82f6" /></marker>
                <marker id="as-g" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#10b981" /></marker>
                <marker id="as-gray" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" /></marker>
                <filter id="as-sh" x="-15%" y="-15%" width="130%" height="130%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#1e293b" floodOpacity="0.07" />
                </filter>
              </defs>

              {/* ── Event Published (left) ── */}
              <rect x="8" y="130" width="160" height="72" rx="10" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#as-sh)" />
              <text x="88" y="148" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle">Event Published</text>
              <line x1="20" y1="155" x2="158" y2="155" stroke="#bfdbfe" strokeWidth="1" />
              <text x="88" y="168" fill="#2563eb" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" textAnchor="middle">type: invoice.paid</text>
              <text x="88" y="178" fill="#2563eb" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" textAnchor="middle">{"{ invoiceId:'inv_9',"}</text>
              <text x="88" y="193" fill="#2563eb" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" textAnchor="middle">{"  amount: 500 }"}</text>

              {/* ── Arrow Event→Router ── */}
              <line x1="168" y1="166" x2="214" y2="166" stroke="#3b82f6" strokeWidth="1.5" markerEnd="url(#as-b)" />

              {/* ── Subscription Router (center) ── */}
              <rect x="218" y="115" width="196" height="102" rx="10" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#as-sh)" />
              <text x="316" y="133" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700" textAnchor="middle">Subscription Router</text>
              <line x1="228" y1="141" x2="404" y2="141" stroke="#bfdbfe" strokeWidth="1" />
              <text x="228" y="155" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9" dominantBaseline="middle">① fetch active subscriptions</text>
              <text x="228" y="171" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9" dominantBaseline="middle">② filter by event type</text>
              <text x="228" y="187" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9" dominantBaseline="middle">③ dispatch HTTP POST to each</text>
              <text x="228" y="203" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9" dominantBaseline="middle">⑤ sign with per-sub secret</text>

              {/* ── Fan-out routing spine ── */}
              {/* Vertical spine at x=454, y=69→ 281 */}
              <line x1="414" y1="166" x2="454" y2="166" stroke="#3b82f6" strokeWidth="1.5" />
              <line x1="454" y1="69" x2="454" y2="281" stroke="#3b82f6" strokeWidth="1.5" />

              {/* Branch to A (match) */}
              <line x1="454" y1="69" x2="486" y2="69" stroke="#10b981" strokeWidth="1.5" markerEnd="url(#as-g)" />
              {/* Branch to B (no match) */}
              <line x1="454" y1="174" x2="486" y2="174" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#as-gray)" />
              {/* Branch to C (match) */}
              <line x1="454" y1="281" x2="486" y2="281" stroke="#10b981" strokeWidth="1.5" markerEnd="url(#as-g)" />

              {/* ── Subscriber A — events: * (match) ── */}
              <rect x="490" y="35" width="362" height="68" rx="9" fill="#ecfdf5" stroke="#10b981" strokeWidth="1.5" filter="url(#as-sh)" />
              <text x="608" y="52" fill="#065f46" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700">Subscriber A</text>
              <rect x="700" y="40" width="116" height="20" rx="5" fill="#d1fae5" />
              <text x="758" y="50" fill="#059669" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle" dominantBaseline="middle">events: *  (all)</text>
              <line x1="500" y1="60" x2="842" y2="60" stroke="#a7f3d0" strokeWidth="1" />
              <text x="502" y="74" fill="#047857" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">→ POST https://endpoint-a.example.com/hook</text>
              <text x="780" y="91" fill="#059669" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="700" textAnchor="middle">✓ DELIVERED</text>

              {/* ── Subscriber B — events: order.created (no match) ── */}
              <rect x="490" y="140" width="362" height="68" rx="9" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" filter="url(#as-sh)" />
              <text x="608" y="157" fill="#475569" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700">Subscriber B</text>
              <rect x="700" y="145" width="140" height="20" rx="5" fill="#f1f5f9" />
              <text x="770" y="155" fill="#94a3b8" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle" dominantBaseline="middle">events: order.created</text>
              <line x1="500" y1="165" x2="842" y2="165" stroke="#e2e8f0" strokeWidth="1" />
              <text x="502" y="179" fill="#94a3b8" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">→ POST https://endpoint-b.example.com/hook</text>
              <text x="779" y="196" fill="#94a3b8" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="700" textAnchor="middle">✗ SKIPPED</text>

              {/* ── Subscriber C — events: invoice.paid (match) ── */}
              <rect x="490" y="247" width="362" height="68" rx="9" fill="#ecfdf5" stroke="#10b981" strokeWidth="1.5" filter="url(#as-sh)" />
              <text x="608" y="264" fill="#065f46" fontFamily="Inter,sans-serif" fontSize="11" fontWeight="700">Subscriber C</text>
              <rect x="700" y="252" width="144" height="20" rx="5" fill="#d1fae5" />
              <text x="772" y="262" fill="#059669" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle" dominantBaseline="middle">events: invoice.paid</text>
              <line x1="500" y1="272" x2="842" y2="272" stroke="#a7f3d0" strokeWidth="1" />
              <text x="502" y="286" fill="#047857" fontFamily="'JetBrains Mono',monospace" fontSize="9.5" dominantBaseline="middle">→ POST https://endpoint-c.example.com/hook</text>
              <text x="780" y="303" fill="#059669" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="700" textAnchor="middle">✓ DELIVERED</text>
            </svg>
          </DiagramWrap>

          <h3>Routing Logic</h3>
          <p>
            When an event occurs, the system looks up all subscriptions. If a subscription's event list includes the current event type (or is empty, meaning "all events"), the system dispatches the webhook to that URL.
          </p>
          <h3>Endpoint Verification (Handshake)</h3>
          <p>
            To prevent users from registering URLs they don't own (which could be used for DDoS attacks), advanced systems require a handshake. When you add a subscription, the server sends a <code>challenge</code> string to the URL. The URL must respond with that exact challenge to prove ownership.
          </p>
          <div className="info-box">
            <strong>Try it out:</strong> Try adding a subscription to <code>{`${apiBaseOrigin()}/api/health`}</code>. It will fail because that endpoint doesn't echo the challenge. Then try <code>{`${apiBaseOrigin()}/api/webhooks/receive`}</code>, which does.
          </div>
        </div>
      </div>

      <div className="tutorial-interactive">
        {error && <div className="banner error">{error}</div>}

        <div className="card">
          <div className="card-header">
            <Plus size={20} className="text-purple" />
            <h2>Add Subscription</h2>
          </div>
          <form onSubmit={handleAddSubscription} className="form-grid">
            <div className="form-group full-width">
              <label>Target URL</label>
              <input
                value={subForm.url}
                onChange={(e) => setSubForm({ ...subForm, url: e.target.value })}
                placeholder="https://example.com/webhook"
                required
              />
            </div>
            <div className="form-group">
              <label>Events (comma separated)</label>
              <input
                value={subForm.events}
                onChange={(e) => setSubForm({ ...subForm, events: e.target.value })}
                placeholder="e.g. order.created"
              />
            </div>
            <div className="form-group">
              <label>Secret</label>
              <input
                value={subForm.secret}
                onChange={(e) => setSubForm({ ...subForm, secret: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary full-width">
              Create Subscription
            </button>
          </form>
        </div>

        <div className="card mt-4">
          <div className="card-header">
            <Network size={20} className="text-blue" />
            <h2>Active Subscriptions</h2>
          </div>
          <div className="list">
            {subscriptions.length === 0 ? (
              <p className="text-muted text-center py-4">No subscriptions found.</p>
            ) : (
              subscriptions.map((sub) => (
                <div key={sub.id} className="list-item flex-between">
                  <div>
                    <p className="item-title">{sub.url}</p>
                    <div className="flex-row mt-2">
                      {sub.events.length ? (
                        sub.events.map(ev => <span key={ev} className="badge bg-gray">{ev}</span>)
                      ) : (
                        <span className="badge bg-gray">All Events</span>
                      )}
                    </div>
                  </div>
                  <button
                    className="btn btn-ghost btn-icon text-red"
                    onClick={() => handleRemoveSubscription(sub.id)}
                    title="Remove"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
