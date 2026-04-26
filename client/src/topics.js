/**
 * TOPICS REGISTRY — Single source of truth for all playground modules.
 *
 * To add a new topic:
 *   1. Add a category to CATEGORIES (if a new one is needed).
 *   2. Add a topic entry to TOPICS with the correct categoryId.
 *   3. Create the page component in client/src/pages/.
 *   4. Add the <Route> in App.jsx.
 *   5. Add any new icon name to ICON_MAP in Layout.jsx and Home.jsx.
 *   The sidebar, home page, and search update from this registry.
 */

export const CATEGORIES = [
  {
    id: "webhooks",
    label: "Webhooks & Events",
    description: "Understand how systems communicate asynchronously over HTTP",
    accent: "#3b82f6",       // blue
    accentBg: "#eff6ff",
    accentLight: "#dbeafe",
  },
  {
    id: "realtime",
    label: "Real-time Communication",
    description: "Push data to clients the moment something happens",
    accent: "#10b981",       // green
    accentBg: "#ecfdf5",
    accentLight: "#d1fae5",
  },
  {
    id: "auth",
    label: "Auth & Identity",
    description: "Secure user authentication, delegation, and access control",
    accent: "#8b5cf6",       // purple
    accentBg: "#f5f3ff",
    accentLight: "#ede9fe",
  },
];

export const TOPICS = [
  // ── Webhooks & Events ──────────────────────────────────────────────────────
  {
    id: "outbound",
    title: "Outbound Webhooks",
    shortDesc: "Send events, handle retries, and guarantee delivery.",
    longDesc:
      "Build a reliable outbound webhook system with configurable retries, HMAC signing, idempotency keys, and a dead-letter queue for failed deliveries.",
    path: "/outbound",
    icon: "Send",
    categoryId: "webhooks",
    difficulty: "Beginner",
    duration: "15 min",
    tags: ["HTTP POST", "HMAC", "Retry Logic", "DLQ"],
  },
  {
    id: "inbound",
    title: "Inbound Webhooks",
    shortDesc: "Receive, validate signatures, and process incoming events.",
    longDesc:
      "Learn to securely receive webhooks by validating HMAC-SHA256 signatures, preventing replay attacks with timestamp checks, and acknowledging events correctly.",
    path: "/inbound",
    icon: "Download",
    categoryId: "webhooks",
    difficulty: "Beginner",
    duration: "15 min",
    tags: ["HMAC-SHA256", "Replay Protection", "Event Processing"],
  },
  {
    id: "subscriptions",
    title: "Event Subscriptions",
    shortDesc: "Route specific events to different target endpoints.",
    longDesc:
      "Configure subscription rules that fan-out events to multiple registered receivers, with per-subscription secrets and event-type filtering.",
    path: "/subscriptions",
    icon: "Network",
    categoryId: "webhooks",
    difficulty: "Intermediate",
    duration: "20 min",
    tags: ["Fan-out", "Routing", "Pub/Sub"],
  },

  // ── Real-time Communication ────────────────────────────────────────────────
  {
    id: "realtime",
    title: "Server-Sent Events",
    shortDesc: "Push data from server to client over a persistent HTTP stream.",
    longDesc:
      "Use SSE to stream live delivery events and webhook activity into a browser terminal without any client-side polling.",
    path: "/realtime",
    icon: "Radio",
    categoryId: "realtime",
    difficulty: "Beginner",
    duration: "10 min",
    tags: ["SSE", "HTTP Streaming", "EventSource"],
  },
  {
    id: "websockets",
    title: "WebSockets",
    shortDesc: "Full-duplex, persistent bidirectional communication.",
    longDesc:
      "Establish a persistent WebSocket connection for real-time chat and broadcast messaging. See how the server relays messages to all connected clients instantly.",
    path: "/websockets",
    icon: "MessageSquare",
    categoryId: "realtime",
    difficulty: "Intermediate",
    duration: "15 min",
    tags: ["WS", "Bidirectional", "Broadcast", "Chat"],
  },

  // ── Auth & Identity ────────────────────────────────────────────────────────
  {
    id: "sso",
    title: "Single Sign-On (SSO)",
    shortDesc: "One login, access to many services via assertion tokens.",
    longDesc:
      "Walk through the full SSO flow: IdP authentication, assertion token issuance, SP-side token verification, and Single Logout — the core pattern behind SAML and OIDC.",
    path: "/sso",
    icon: "Users",
    categoryId: "auth",
    difficulty: "Intermediate",
    duration: "20 min",
    tags: ["SAML", "OIDC", "IdP", "SP", "Assertion"],
  },
  {
    id: "oauth",
    title: "OAuth 2.0",
    shortDesc: "Delegate access with the Authorization Code flow.",
    longDesc:
      "Simulate the complete OAuth 2.0 Authorization Code flow end-to-end: consent screen, PKCE-bound auth code issuance, token exchange, protected resource access, and token revocation.",
    path: "/oauth",
    icon: "Key",
    categoryId: "auth",
    difficulty: "Advanced",
    duration: "25 min",
    tags: ["Authorization Code", "Bearer Token", "Scopes", "PKCE"],
  },
  {
    id: "oidc",
    title: "OpenID Connect",
    shortDesc: "Add a verified identity layer on top of OAuth 2.0.",
    longDesc:
      "Walk through the full OIDC flow: authorization with the openid scope, ID token issuance, JWT claim decoding, UserInfo endpoint access, and how OIDC extends OAuth 2.0 from authorization to authentication.",
    path: "/oidc",
    icon: "Fingerprint",
    categoryId: "auth",
    difficulty: "Advanced",
    duration: "20 min",
    tags: ["ID Token", "JWT", "PKCE", "State", "Nonce"],
  },
  {
    id: "saml",
    title: "SAML 2.0",
    shortDesc: "XML-based enterprise SSO with signed assertions.",
    longDesc:
      "Simulate the full SAML 2.0 SP-initiated SSO flow: AuthnRequest generation, IdP authentication, signed XML assertion issuance, Assertion Consumer Service validation, and session establishment.",
    path: "/saml",
    icon: "FileKey",
    categoryId: "auth",
    difficulty: "Advanced",
    duration: "25 min",
    tags: ["AuthnRequest", "Assertion", "ACS", "XML", "SP-initiated"],
  },
];

/** Look up topics by category */
export function getTopicsByCategory(categoryId) {
  return TOPICS.filter((t) => t.categoryId === categoryId);
}

/** Look up a single category */
export function getCategory(categoryId) {
  return CATEGORIES.find((c) => c.id === categoryId);
}

export const DIFFICULTY_META = {
  Beginner:     { color: "#10b981", bg: "#ecfdf5" },
  Intermediate: { color: "#f59e0b", bg: "#fffbeb" },
  Advanced:     { color: "#ef4444", bg: "#fef2f2" },
};
