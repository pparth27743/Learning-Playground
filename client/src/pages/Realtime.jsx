import { useState, useEffect } from "react";
import { realtimeBaseUrl, formatJson } from "../api";
import { Radio, Activity, Wifi, WifiOff } from "lucide-react";
import DiagramWrap from "../components/DiagramWrap";

export default function Realtime() {
  const [realtimeLog, setRealtimeLog] = useState([]);
  const [wsStatus, setWsStatus] = useState("connecting");
  const [sseStatus, setSseStatus] = useState("connecting");
  const sseEventTypes = ["stream.ready", "delivery.attempt", "webhook.received", "webhook.rejected", "webhook.duplicate", "dlq.added", "chat.message"];

  function pushLog(source, data) {
    setRealtimeLog((current) => {
      const entry = {
        id: `${source}-${Date.now()}-${Math.random()}`,
        source,
        createdAt: new Date().toLocaleTimeString(),
        message: data
      };
      return [entry, ...current].slice(0, 50);
    });
  }

  useEffect(() => {
    const baseUrl = realtimeBaseUrl();
    const wsUrl = `${baseUrl.replace("http", "ws")}/api/ws`;
    
    const ws = new WebSocket(wsUrl);
    const sse = new EventSource(`${baseUrl}/api/sse`);

    ws.onopen = () => {
      setWsStatus("connected");
      pushLog("websocket", { event: "Connection established" });
    };
    ws.onmessage = (e) => {
      try { pushLog("websocket", JSON.parse(e.data)); } 
      catch { pushLog("websocket", { raw: e.data }); }
    };
    ws.onerror = () => setWsStatus("error");
    ws.onclose = () => setWsStatus("closed");

    sse.onopen = () => {
      setSseStatus("connected");
      pushLog("sse", { event: "Stream opened" });
    };
    const handleSseMessage = (e) => {
      try { pushLog("sse", JSON.parse(e.data)); } 
      catch { pushLog("sse", { raw: e.data }); }
    };
    sse.onmessage = handleSseMessage;
    sseEventTypes.forEach((type) => {
      sse.addEventListener(type, handleSseMessage);
    });
    sse.onerror = () => setSseStatus("error");

    return () => {
      ws.close();
      sseEventTypes.forEach((type) => {
        sse.removeEventListener(type, handleSseMessage);
      });
      sse.close();
    };
  }, []);

  const StatusBadge = ({ status, label }) => {
    const isConnected = status === "connected";
    return (
      <div className={`status-badge ${isConnected ? "connected" : "disconnected"}`}>
        {isConnected ? <Wifi size={14} /> : <WifiOff size={14} />}
        <span>{label}: {status}</span>
      </div>
    );
  };

  return (
    <div className="tutorial-layout">
      <div className="tutorial-content">
        <div className="prose">
          <h1>Realtime Streams</h1>
          <p>
            Webhooks are server-to-server. To push events from a server to a web browser, you need a realtime transport like WebSockets or Server-Sent Events (SSE).
          </p>

          <DiagramWrap
            title="Server-Sent Events — Connection Lifecycle"
            accent="#10b981"
            legend={[
              { color: "#3b82f6", label: "Client request", type: "line" },
              { color: "#10b981", label: "Server push (data)", type: "line" },
              { color: "#94a3b8", label: "Server heartbeat", type: "dashed" },
            ]}
          >
            <svg viewBox="0 0 860 296" xmlns="http://www.w3.org/2000/svg" style={{ width: "100%", height: "auto", display: "block" }}>
              <defs>
                <marker id="ar-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#3b82f6" /></marker>
                <marker id="ar-g" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#10b981" /></marker>
                <marker id="ar-gray" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" /></marker>
                <filter id="ar-sh" x="-15%" y="-15%" width="130%" height="130%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#1e293b" floodOpacity="0.07" />
                </filter>
              </defs>

              {/* ── Column headers ── */}
              <rect x="45" y="14" width="190" height="36" rx="9" fill="#ecfdf5" stroke="#10b981" strokeWidth="1.5" filter="url(#ar-sh)" />
              <text x="140" y="34" fill="#065f46" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle" dominantBaseline="middle">Browser (EventSource)</text>

              <rect x="625" y="14" width="190" height="36" rx="9" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#ar-sh)" />
              <text x="720" y="34" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle" dominantBaseline="middle">Server (Node.js)</text>

              {/* ── Lifelines ── */}
              <line x1="140" y1="50" x2="140" y2="286" stroke="#10b981" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="720" y1="50" x2="720" y2="286" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="5,4" />

              {/* ── ① Client opens SSE connection ── */}
              <text x="430" y="70" fill="#64748b" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">① Open SSE Connection</text>
              <line x1="140" y1="78" x2="715" y2="78" stroke="#3b82f6" strokeWidth="1.5" markerEnd="url(#ar-b)" />
              <text x="430" y="91" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle">GET /api/sse  ·  Accept: text/event-stream  ·  Cache-Control: no-cache</text>

              {/* ── ② Server sends response headers ── */}
              <text x="430" y="110" fill="#64748b" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">② Server Opens Persistent Stream</text>
              <line x1="720" y1="118" x2="145" y2="118" stroke="#10b981" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#ar-g)" />
              <text x="430" y="130" fill="#047857" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle">200 OK  ·  Content-Type: text/event-stream  ·  Transfer-Encoding: chunked</text>

              {/* Persistent connection band */}
              <rect x="140" y="138" width="580" height="8" rx="4" fill="#bbf7d0" />
              <text x="430" y="142" fill="#065f46" fontFamily="Inter,sans-serif" fontSize="8.5" fontWeight="600" textAnchor="middle" dominantBaseline="middle">Persistent HTTP connection — server keeps it open indefinitely</text>

              {/* ── ③ Event push 1 ── */}
              <text x="430" y="162" fill="#64748b" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">③ Server Pushes Event</text>
              <line x1="720" y1="170" x2="145" y2="170" stroke="#10b981" strokeWidth="2" markerEnd="url(#ar-g)" />
              <text x="430" y="182" fill="#047857" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle">event: delivery.attempt  ·  data: {"{"}"type":"delivery.attempt"{"}"}</text>

              {/* ── ④ Event push 2 ── */}
              <text x="430" y="200" fill="#64748b" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">④ Server Pushes Another Event</text>
              <line x1="720" y1="208" x2="145" y2="208" stroke="#10b981" strokeWidth="2" markerEnd="url(#ar-g)" />
              <text x="430" y="220" fill="#047857" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle">event: webhook.received  ·  data: {"{"}"type":"webhook.received"{"}"}</text>

              {/* ── ⑤ Heartbeat ── */}
              <text x="430" y="237" fill="#64748b" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">⑤ Heartbeat (every 20 s — keeps connection alive)</text>
              <line x1="720" y1="245" x2="145" y2="245" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#ar-gray)" />
              <text x="430" y="257" fill="#64748b" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle">: keep-alive\n\n</text>

              {/* ── ⑥ Client callback ── */}
              <rect x="45" y="268" width="190" height="22" rx="5" fill="#ecfdf5" stroke="#10b981" strokeWidth="1" />
              <text x="140" y="279" fill="#047857" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle" dominantBaseline="middle">addEventListener(type) → parse(e.data)</text>
            </svg>
          </DiagramWrap>

          <h3>WebSockets</h3>
          <p>
            A bidirectional, full-duplex protocol over a single TCP connection. Great for chat apps or highly interactive tools.
          </p>
          <h3>Server-Sent Events (SSE)</h3>
          <p>
            A unidirectional stream over standard HTTP. The server pushes updates to the client. Perfect for live feeds, notifications, and logs.
          </p>
          <div className="info-box">
            <strong>Try it out:</strong> Keep this page open, open the Outbound page in a new tab, and send an event. You'll see the server broadcast the delivery attempts and received webhooks here instantly!
          </div>
        </div>
      </div>

      <div className="tutorial-interactive">
        <div className="card full-height">
          <div className="card-header flex-between">
            <div className="flex-row">
              <Radio size={20} className="text-orange" />
              <h2>Live Event Feed</h2>
            </div>
            <div className="flex-row gap-2">
              <StatusBadge status={wsStatus} label="WS" />
              <StatusBadge status={sseStatus} label="SSE" />
            </div>
          </div>
          
          <div className="terminal-window">
            <div className="terminal-header">
              <div className="mac-btns">
                <span className="mac-btn close"></span>
                <span className="mac-btn min"></span>
                <span className="mac-btn max"></span>
              </div>
              <div className="terminal-title"><Activity size={14}/> server-logs</div>
            </div>
            <div className="terminal-body scroll-lg">
              {realtimeLog.length === 0 ? (
                <p className="text-muted">Waiting for events...</p>
              ) : (
                realtimeLog.map((log) => (
                  <div key={log.id} className="log-entry">
                    <div className="log-meta">
                      <span className="log-time">[{log.createdAt}]</span>
                      <span className={`log-source ${log.source}`}>{log.source}</span>
                    </div>
                    <pre className="log-payload">{formatJson(log.message)}</pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
