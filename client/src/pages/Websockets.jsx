import { useState, useEffect, useRef } from "react";
import { realtimeBaseUrl } from "../api";
import { MessageSquare, Send, Wifi, WifiOff } from "lucide-react";
import DiagramWrap from "../components/DiagramWrap";

export default function Websockets() {
  const [messages, setMessages] = useState([]);
  const [wsStatus, setWsStatus] = useState("connecting");
  const [inputMessage, setInputMessage] = useState("");
  const wsRef = useRef(null);

  useEffect(() => {
    const baseUrl = realtimeBaseUrl();
    const wsUrl = `${baseUrl.replace("http", "ws")}/api/ws`;
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsStatus("connected");
    };
    
    ws.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type === "chat.message") {
          setMessages((current) => [
            ...current,
            {
              id: `${Date.now()}-${Math.random()}`,
              text: data.payload.text,
              sender: data.payload.sender,
              time: new Date(data.at).toLocaleTimeString()
            }
          ].slice(-50));
        }
      } catch (err) {
        console.error("Failed to parse message", err);
      }
    };
    
    ws.onerror = () => setWsStatus("error");
    ws.onclose = () => setWsStatus("closed");

    return () => {
      ws.close();
    };
  }, []);

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || wsStatus !== "connected") return;

    const messagePayload = {
      type: "chat.message",
      payload: {
        text: inputMessage,
        sender: "User"
      }
    };

    wsRef.current.send(JSON.stringify(messagePayload));
    setInputMessage("");
  };

  const StatusBadge = ({ status }) => {
    const isConnected = status === "connected";
    return (
      <div className={`status-badge ${isConnected ? "connected" : "disconnected"}`}>
        {isConnected ? <Wifi size={14} /> : <WifiOff size={14} />}
        <span>WS: {status}</span>
      </div>
    );
  };

  return (
    <div className="tutorial-layout">
      <div className="tutorial-content">
        <div className="prose">
          <h1>WebSockets in Action</h1>
          <p>
            WebSockets provide a persistent, bidirectional communication channel between the client and the server over a single TCP connection.
          </p>

          <DiagramWrap
            title="WebSocket — Handshake &amp; Full-Duplex Frame Exchange"
            accent="#3b82f6"
            legend={[
              { color: "#3b82f6", label: "HTTP Upgrade / client frame", type: "line" },
              { color: "#10b981", label: "Broadcast to all clients", type: "line" },
              { color: "#8b5cf6", label: "Persistent TCP channel", type: "dot" },
            ]}
          >
            <svg viewBox="0 0 860 274" xmlns="http://www.w3.org/2000/svg" style={{ width: "100%", height: "auto", display: "block" }}>
              <defs>
                <marker id="aw-b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#3b82f6" /></marker>
                <marker id="aw-g" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#10b981" /></marker>
                <filter id="aw-sh" x="-15%" y="-15%" width="130%" height="130%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#1e293b" floodOpacity="0.07" />
                </filter>
              </defs>

              {/* ── Column headers ── */}
              <rect x="30" y="14" width="170" height="36" rx="9" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#aw-sh)" />
              <text x="115" y="34" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle" dominantBaseline="middle">Browser — Client A</text>

              <rect x="345" y="14" width="170" height="36" rx="9" fill="#ecfdf5" stroke="#10b981" strokeWidth="1.5" filter="url(#aw-sh)" />
              <text x="430" y="34" fill="#065f46" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle" dominantBaseline="middle">Server</text>

              <rect x="660" y="14" width="170" height="36" rx="9" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" filter="url(#aw-sh)" />
              <text x="745" y="34" fill="#1e40af" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" textAnchor="middle" dominantBaseline="middle">Browser — Client B</text>

              {/* ── Lifelines ── */}
              <line x1="115" y1="50" x2="115" y2="264" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="430" y1="50" x2="430" y2="264" stroke="#10b981" strokeWidth="1.5" strokeDasharray="5,4" />
              <line x1="745" y1="50" x2="745" y2="264" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="5,4" />

              {/* ── ① HTTP Upgrade request ── */}
              <text x="272" y="67" fill="#64748b" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">① HTTP Upgrade Handshake</text>
              <line x1="115" y1="74" x2="425" y2="74" stroke="#3b82f6" strokeWidth="1.5" markerEnd="url(#aw-b)" />
              <text x="272" y="86" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle">GET /api/ws  ·  Connection: Upgrade  ·  Upgrade: websocket  ·  Sec-WebSocket-Key: xyz</text>

              {/* ── ② 101 Switching Protocols ── */}
              <text x="272" y="103" fill="#64748b" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">② Server Accepts Upgrade</text>
              <line x1="430" y1="110" x2="120" y2="110" stroke="#10b981" strokeWidth="1.5" strokeDasharray="5,3" markerEnd="url(#aw-g)" />
              <text x="272" y="122" fill="#047857" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle">101 Switching Protocols  ·  Upgrade: websocket  ·  Sec-WebSocket-Accept: hash</text>

              {/* ── Persistent full-duplex channel ── */}
              <rect x="115" y="130" width="630" height="8" rx="4" fill="#a5b4fc" />
              <text x="430" y="134" fill="#3730a3" fontFamily="Inter,sans-serif" fontSize="8.5" fontWeight="700" textAnchor="middle" dominantBaseline="middle">Persistent full-duplex TCP channel — both sides can send frames at any time</text>

              {/* ── ③ Client A sends frame ── */}
              <text x="272" y="153" fill="#64748b" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">③ Client A Sends Message Frame</text>
              <line x1="115" y1="160" x2="425" y2="160" stroke="#3b82f6" strokeWidth="2" markerEnd="url(#aw-b)" />
              <text x="272" y="172" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle">{"{ type:'chat.message', payload:{ text:'Hello!', sender:'User' } }"}</text>

              {/* ── ④ Server broadcasts to all ── */}
              <text x="430" y="188" fill="#64748b" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">④ Server Broadcasts to All Connected Clients</text>
              <line x1="430" y1="196" x2="120" y2="196" stroke="#10b981" strokeWidth="2" markerEnd="url(#aw-g)" />
              <line x1="430" y1="196" x2="740" y2="196" stroke="#10b981" strokeWidth="2" markerEnd="url(#aw-g)" />
              <text x="430" y="208" fill="#047857" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle">{"{ type:'chat.message', payload:{ text:'Hello!', sender:'User' }, at:1710000000 }"}</text>

              {/* ── ⑤ Client B sends reply ── */}
              <text x="588" y="225" fill="#64748b" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="600" textAnchor="middle">⑤ Client B Replies</text>
              <line x1="745" y1="232" x2="435" y2="232" stroke="#3b82f6" strokeWidth="2" markerEnd="url(#aw-b)" />
              <text x="588" y="244" fill="#1d4ed8" fontFamily="'JetBrains Mono',monospace" fontSize="9" textAnchor="middle">{"{ type:'chat.message', payload:{ text:'Hi there!', sender:'User' } }"}</text>

              {/* ── ⑥ Server broadcasts reply ── */}
              <line x1="430" y1="258" x2="120" y2="258" stroke="#10b981" strokeWidth="1.5" markerEnd="url(#aw-g)" />
              <line x1="430" y1="258" x2="740" y2="258" stroke="#10b981" strokeWidth="1.5" markerEnd="url(#aw-g)" />
              <text x="430" y="268" fill="#047857" fontFamily="Inter,sans-serif" fontSize="9" fontWeight="600" textAnchor="middle">⑥ Server broadcasts reply to all clients</text>
            </svg>
          </DiagramWrap>

          <h3>Bidirectional Communication</h3>
          <p>
            Unlike HTTP requests where the client must initiate the request, WebSockets allow both the client and the server to send messages to each other at any time.
          </p>
          <h3>Use Cases</h3>
          <ul>
            <li><strong>Chat Applications:</strong> Instant messaging without polling.</li>
            <li><strong>Live Updates:</strong> Real-time dashboards, sports scores, or stock tickers.</li>
            <li><strong>Collaborative Editing:</strong> Multiple users editing the same document simultaneously.</li>
            <li><strong>Multiplayer Games:</strong> Low-latency state synchronization.</li>
          </ul>
          <div className="info-box">
            <strong>Try it out:</strong> Type a message in the chat box and send it. The message is sent to the server via WebSocket, and the server broadcasts it back to all connected clients instantly. Open this page in multiple tabs to see it in action!
          </div>
        </div>
      </div>

      <div className="tutorial-interactive">
        <div className="card full-height" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card-header flex-between">
            <div className="flex-row">
              <MessageSquare size={20} className="text-blue" />
              <h2>Live Chat Demo</h2>
            </div>
            <StatusBadge status={wsStatus} />
          </div>
          
          <div className="card-body" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', padding: '1rem' }}>
            {messages.length === 0 ? (
              <div className="text-muted" style={{ textAlign: 'center', marginTop: '2rem' }}>
                No messages yet. Start the conversation!
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} style={{ 
                  background: 'var(--bg-secondary)', 
                  padding: '0.75rem', 
                  borderRadius: '8px',
                  borderLeft: '4px solid var(--primary)'
                }}>
                  <div className="flex-between" style={{ marginBottom: '4px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    <strong>{msg.sender}</strong>
                    <span>{msg.time}</span>
                  </div>
                  <div>{msg.text}</div>
                </div>
              ))
            )}
          </div>

          <div className="card-footer" style={{ padding: '1rem', borderTop: '1px solid var(--border)' }}>
            <form onSubmit={handleSendMessage} className="flex-row gap-2">
              <input
                type="text"
                className="form-control"
                style={{ flex: 1 }}
                placeholder="Type a message..."
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                disabled={wsStatus !== "connected"}
              />
              <button 
                type="submit" 
                className="btn btn-primary"
                disabled={!inputMessage.trim() || wsStatus !== "connected"}
              >
                <Send size={16} />
                Send
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
