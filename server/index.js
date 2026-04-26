const crypto = require("crypto");
const http = require("http");
const express = require("express");
const cors = require("cors");
const { WebSocketServer } = require("ws");
const { store } = require("./lib/store");
const {
  listSubscriptions,
  addSubscription,
  removeSubscription,
  getTargetsForEvent
} = require("./lib/subscriptions");
const { verifySignature, sendWebhook } = require("./lib/webhook");
const {
  isLoopbackHostname,
  isSafeDemoUrl,
  validateTimestampWindow
} = require("./lib/validation");
const {
  MAX_DELIVERY_ATTEMPTS,
  MAX_RECEIVED_EVENTS,
  MAX_PROCESSED_EVENT_IDS,
  MAX_DLQ_ITEMS,
  MAX_SSO_SESSIONS,
  MAX_AUTH_CODES,
  MAX_ACCESS_TOKENS,
  MAX_SAML_PENDING_REQUESTS,
  MAX_SAML_ASSERTIONS,
  pushBounded,
  addSetBounded,
  setObjectBounded,
  sweepExpiredObject
} = require("./lib/retention");

const app = express();
const server = http.createServer(app);
const websocketServer = new WebSocketServer({ server, path: "/api/ws" });
const sseClients = new Set();
const port = 3000;

function broadcastRealtime(type, payload) {
  const message = JSON.stringify({
    type,
    payload,
    at: new Date().toISOString()
  });

  for (const client of websocketServer.clients) {
    if (client.readyState === client.OPEN) {
      client.send(message);
    }
  }

  for (const response of sseClients) {
    response.write(`event: ${type}\n`);
    response.write(`data: ${message}\n\n`);
  }
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      try {
        const parsed = new URL(origin);
        if (["http:", "https:"].includes(parsed.protocol) && isLoopbackHostname(parsed.hostname)) {
          callback(null, true);
          return;
        }
      } catch {
        // fall through
      }
      callback(null, false);
    }
  })
);
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    }
  })
);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function recordDeliveryAttempt(data) {
  const attempt = {
    id: crypto.randomUUID(),
    ...data
  };
  pushBounded(store.deliveryAttempts, attempt, MAX_DELIVERY_ATTEMPTS);
  broadcastRealtime("delivery.attempt", attempt);
  return attempt;
}

async function deliverWithRetries({ url, secret, eventId, eventType, body, maxRetries, timeoutMs, simulateOldTimestamp }) {
  let attempt = 0;
  let lastResult = null;

  while (attempt <= maxRetries) {
    const startedAt = new Date().toISOString();
    const result = await sendWebhook({
      url,
      body,
      secret,
      eventId,
      eventType,
      timeoutMs,
      simulateOldTimestamp
    });
    const endedAt = new Date().toISOString();

    recordDeliveryAttempt({
      eventId,
      eventType,
      url,
      attempt: attempt + 1,
      ok: result.ok,
      status: result.status,
      error: result.error || null,
      startedAt,
      endedAt,
      durationMs: result.durationMs
    });

    lastResult = result;

    if (result.ok) {
      break;
    }

    attempt += 1;
    if (attempt <= maxRetries) {
      await sleep(400 * attempt);
    } else {
      // Exhausted retries, move to DLQ
      const dlqItem = {
        id: crypto.randomUUID(),
        eventId,
        eventType,
        url,
        secret,
        body,
        failedAt: new Date().toISOString(),
        lastError: result.error || `HTTP ${result.status}`
      };
      pushBounded(store.dlq, dlqItem, MAX_DLQ_ITEMS);
      broadcastRealtime("dlq.added", dlqItem);
    }
  }

  return lastResult;
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.get("/api/config", (req, res) => {
  res.json(store.config);
});

app.post("/api/config", (req, res) => {
  const { receiverSecret, defaultSenderSecret, requireSignature } = req.body || {};
  if (typeof receiverSecret === "string") {
    store.config.receiverSecret = receiverSecret;
  }
  if (typeof defaultSenderSecret === "string") {
    store.config.defaultSenderSecret = defaultSenderSecret;
  }
  if (requireSignature === false) {
    return res.status(400).json({ ok: false, error: "cannot_disable_signature" });
  }
  if (typeof requireSignature === "boolean") {
    store.config.requireSignature = requireSignature;
  }
  res.json(store.config);
});

app.get("/api/subscriptions", (req, res) => {
  res.json({ subscriptions: listSubscriptions(store) });
});

app.post("/api/subscriptions", async (req, res) => {
  try {
    const { url, events, secret } = req.body || {};
    if (!isSafeDemoUrl(url)) {
      return res.status(400).json({ ok: false, error: "invalid_target_url", message: "Only loopback http(s) URLs are allowed in this demo." });
    }
    
    // Endpoint Verification (Handshake)
    const challenge = crypto.randomUUID();
    try {
      const verifyResponse = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "webhook.verify", challenge })
      });
      
      const verifyData = await verifyResponse.json();
      if (verifyData.challenge !== challenge) {
        return res.status(400).json({ ok: false, error: "verification_failed", message: "Endpoint did not return the correct challenge." });
      }
    } catch (err) {
      return res.status(400).json({ ok: false, error: "verification_failed", message: `Could not reach endpoint for verification: ${err.message}` });
    }

    const subscription = addSubscription(store, { url, events, secret });
    res.status(201).json(subscription);
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.delete("/api/subscriptions/:id", (req, res) => {
  const id = Number(req.params.id);
  const removed = removeSubscription(store, id);
  if (!removed) {
    res.status(404).json({ ok: false, error: "not_found" });
    return;
  }
  res.json({ ok: true, removed });
});

app.get("/api/events", (req, res) => {
  const events = store.receivedEvents.slice(-50).reverse();
  res.json({ events });
});

app.get("/api/deliveries", (req, res) => {
  const deliveries = store.deliveryAttempts.slice(-50).reverse();
  res.json({ deliveries });
});

app.get("/api/dlq", (req, res) => {
  res.json({ dlq: store.dlq });
});

app.post("/api/dlq/:id/retry", async (req, res) => {
  const id = req.params.id;
  const index = store.dlq.findIndex(item => item.id === id);
  
  if (index === -1) {
    return res.status(404).json({ ok: false, error: "not_found" });
  }

  const item = store.dlq[index];
  // Remove from DLQ before retrying
  store.dlq.splice(index, 1);

  // Retry once
  const result = await deliverWithRetries({
    url: item.url,
    secret: item.secret,
    eventId: item.eventId,
    eventType: item.eventType,
    body: item.body,
    maxRetries: 0, // Just try once
    timeoutMs: 3000,
    simulateOldTimestamp: false
  });

  res.json({ ok: true, result });
});

app.get("/api/sse", (req, res) => {
  res.setHeader("content-type", "text/event-stream");
  res.setHeader("cache-control", "no-cache");
  res.setHeader("connection", "keep-alive");
  res.flushHeaders();

  sseClients.add(res);
  const hello = JSON.stringify({
    type: "stream.ready",
    payload: { transport: "sse" },
    at: new Date().toISOString()
  });
  res.write(`event: stream.ready\n`);
  res.write(`data: ${hello}\n\n`);

  const heartbeat = setInterval(() => {
    res.write(`: keepalive ${Date.now()}\n\n`);
  }, 20000);

  req.on("close", () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

app.post("/api/webhooks/receive", (req, res) => {
  // Handle Endpoint Verification Challenge
  if (req.body && req.body.type === "webhook.verify" && req.body.challenge) {
    return res.json({ challenge: req.body.challenge });
  }

  const signature = req.get("x-webhook-signature") || "";
  const timestamp = req.get("x-webhook-timestamp") || "";
  const eventId = req.get("x-event-id") || req.body.eventId || crypto.randomUUID();
  const eventType = req.get("x-event-type") || req.body.eventType || "unknown";
  const rawBody = req.rawBody ? req.rawBody.toString("utf8") : JSON.stringify(req.body || {});

  // Replay Attack Prevention: Check if timestamp is older than 5 minutes
  if (store.config.requireSignature && !timestamp) {
    res.status(400).json({ ok: false, error: "missing_timestamp" });
    return;
  }
  if (timestamp) {
    const timestampError = validateTimestampWindow(timestamp);
    if (timestampError) {
      res.status(400).json({ ok: false, error: timestampError, message: "Possible replay attack detected." });
      return;
    }
  }

  let signatureValid = true;
  if (store.config.requireSignature) {
    signatureValid = verifySignature(rawBody, store.config.receiverSecret, signature, timestamp);
  }

  if (!signatureValid) {
    res.status(401).json({ ok: false, error: "invalid_signature" });
    return;
  }

  const duplicate = store.processedEventIds.has(eventId);
  if (duplicate) {
    res.json({ ok: true, duplicate: true, eventId, ignored: true });
    return;
  }

  const record = {
    id: eventId,
    eventType,
    payload: req.body,
    receivedAt: new Date().toISOString(),
    signatureValid,
    duplicate: false
  };
  pushBounded(store.receivedEvents, record, MAX_RECEIVED_EVENTS);
  broadcastRealtime("webhook.received", record);
  addSetBounded(store.processedEventIds, eventId, MAX_PROCESSED_EVENT_IDS);

  res.json({ ok: true, duplicate, eventId });
});

app.post("/api/webhooks/async-receive", (req, res) => {
  // Immediately acknowledge receipt
  res.status(202).json({ ok: true, message: "Accepted for processing" });

  // Process asynchronously
  setTimeout(() => {
    const signature = req.get("x-webhook-signature") || "";
    const timestamp = req.get("x-webhook-timestamp") || "";
    const eventId = req.get("x-event-id") || req.body.eventId || crypto.randomUUID();
    const eventType = req.get("x-event-type") || req.body.eventType || "unknown";
    const rawBody = req.rawBody ? req.rawBody.toString("utf8") : JSON.stringify(req.body || {});

    if (store.config.requireSignature && !timestamp) {
      broadcastRealtime("webhook.rejected", { eventId, reason: "missing_timestamp", asyncProcessed: true });
      return;
    }

    if (timestamp) {
      const timestampError = validateTimestampWindow(timestamp);
      if (timestampError) {
        broadcastRealtime("webhook.rejected", { eventId, reason: timestampError, asyncProcessed: true });
        return;
      }
    }

    let signatureValid = true;
    if (store.config.requireSignature) {
      signatureValid = verifySignature(rawBody, store.config.receiverSecret, signature, timestamp);
    }
    if (!signatureValid) {
      broadcastRealtime("webhook.rejected", { eventId, reason: "invalid_signature", asyncProcessed: true });
      return;
    }

    const duplicate = store.processedEventIds.has(eventId);
    if (duplicate) {
      broadcastRealtime("webhook.duplicate", { eventId, asyncProcessed: true });
      return;
    }
    
    const record = {
      id: eventId,
      eventType,
      payload: req.body,
      receivedAt: new Date().toISOString(),
      signatureValid,
      duplicate: false,
      asyncProcessed: true
    };
    
    pushBounded(store.receivedEvents, record, MAX_RECEIVED_EVENTS);
    addSetBounded(store.processedEventIds, eventId, MAX_PROCESSED_EVENT_IDS);
    broadcastRealtime("webhook.received", record);
    console.log(`[Async] Processed event ${eventId}`);
  }, 2000); // Simulate 2 seconds of heavy processing
});

app.post("/api/simulate/send", async (req, res) => {
  const {
    eventType = "order.created",
    payload = {},
    targetUrl,
    secret,
    maxRetries = 2,
    timeoutMs = 3000,
    simulateOldTimestamp = false
  } = req.body || {};

  const eventId = crypto.randomUUID();
  const body = JSON.stringify({ eventId, eventType, payload });
  const targets = targetUrl
    ? [{ url: targetUrl, secret: secret || store.config.defaultSenderSecret }]
    : getTargetsForEvent(store, eventType);

  if (targetUrl && !isSafeDemoUrl(targetUrl)) {
    res.status(400).json({ ok: false, error: "invalid_target_url" });
    return;
  }

  if (!targets.length) {
    res.status(400).json({ ok: false, error: "no_targets" });
    return;
  }

  const results = await Promise.all(
    targets.map((target) =>
      deliverWithRetries({
        url: target.url,
        secret: secret || target.secret || store.config.defaultSenderSecret,
        eventId,
        eventType,
        body,
        maxRetries,
        timeoutMs,
        simulateOldTimestamp
      })
    )
  );

  res.json({ ok: true, eventId, deliveries: results });
});

addSubscription(store, {
  url: "http://localhost:3000/api/webhooks/receive",
  events: ["order.created", "invoice.paid", "user.signed_up"],
  secret: store.config.defaultSenderSecret
});

// ─── SSO Simulation Routes ────────────────────────────────────────────────────

// In-memory SSO store
const ssoSessions = {};
const SSO_USERS = {
  "alice@corp.com": { name: "Alice Johnson", role: "admin", department: "Engineering" },
  "bob@corp.com":   { name: "Bob Smith",    role: "user",  department: "Marketing"   }
};

// IdP: initiate login – issues a signed assertion token
app.post("/api/sso/idp/login", (req, res) => {
  const { email, password, serviceProvider } = req.body;
  const user = SSO_USERS[email];
  if (!user || password !== "demo123") {
    return res.status(401).json({ ok: false, error: "Invalid credentials" });
  }
  const assertionToken = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  setObjectBounded(ssoSessions, assertionToken, {
    ...user,
    email,
    serviceProvider: serviceProvider || "app.example.com",
    issuedAt: new Date().toISOString(),
    expiresAt
  }, MAX_SSO_SESSIONS);
  res.json({
    ok: true,
    assertionToken,
    redirectUrl: `http://localhost:5173/sso?token=${assertionToken}`,
    user: { email, ...user },
    expiresAt
  });
});

// SP: validate the assertion token issued by the IdP
app.post("/api/sso/sp/verify", (req, res) => {
  const { assertionToken } = req.body;
  const session = ssoSessions[assertionToken];
  if (!session) {
    return res.status(401).json({ ok: false, error: "Invalid or expired assertion token" });
  }
  if (new Date(session.expiresAt) < new Date()) {
    delete ssoSessions[assertionToken];
    return res.status(401).json({ ok: false, error: "Assertion token has expired" });
  }
  res.json({ ok: true, session });
});

// IdP: logout – invalidate the session
app.post("/api/sso/idp/logout", (req, res) => {
  const { assertionToken } = req.body;
  if (assertionToken && ssoSessions[assertionToken]) {
    delete ssoSessions[assertionToken];
  }
  res.json({ ok: true, message: "Logged out from all services (Single Logout)" });
});

// ─── OAuth 2.0 Simulation Routes ─────────────────────────────────────────────

// In-memory OAuth store
const oauthClients = {
  "client_demo_123": { name: "Demo App", secret: null, redirectUris: ["http://localhost:5173/oauth"] }
};
const authCodes    = {};
const accessTokens = {};

// 1. Authorization endpoint – simulates the consent screen + issues auth code
app.post("/api/oauth/authorize", (req, res) => {
  const { client_id, redirect_uri, scope, state, user_approved } = req.body;
  const client = oauthClients[client_id];
  if (!client) return res.status(400).json({ ok: false, error: "Unknown client_id" });
  if (!redirect_uri || !client.redirectUris.includes(redirect_uri)) {
    return res.status(400).json({ ok: false, error: "invalid_redirect_uri" });
  }
  if (!user_approved) {
    return res.json({ ok: false, error: "access_denied", state });
  }
  const code = crypto.randomBytes(16).toString("hex");
  setObjectBounded(authCodes, code, {
    client_id,
    redirect_uri,
    scope: scope || "read:profile",
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
    user: { name: "Demo User", email: "demo@example.com" }
  }, MAX_AUTH_CODES);
  res.json({ ok: true, code, state, redirect_uri });
});

// 2. Token endpoint – exchange auth code for access token
app.post("/api/oauth/token", (req, res) => {
  const { grant_type, code, client_id, client_secret, redirect_uri } = req.body;
  if (grant_type !== "authorization_code") {
    return res.status(400).json({ ok: false, error: "unsupported_grant_type" });
  }
  const client = oauthClients[client_id];
  if (!client) {
    return res.status(401).json({ ok: false, error: "invalid_client" });
  }
  if (client.secret && client.secret !== client_secret) {
    return res.status(401).json({ ok: false, error: "invalid_client" });
  }
  if (!client.secret && client_secret) {
    return res.status(401).json({ ok: false, error: "invalid_client" });
  }
  if (!redirect_uri || !client.redirectUris.includes(redirect_uri)) {
    return res.status(400).json({ ok: false, error: "invalid_redirect_uri" });
  }
  const authCode = authCodes[code];
  if (!authCode) return res.status(400).json({ ok: false, error: "invalid_grant" });
  if (authCode.client_id !== client_id || authCode.redirect_uri !== redirect_uri) {
    return res.status(400).json({ ok: false, error: "invalid_grant" });
  }
  if (new Date(authCode.expiresAt) < new Date()) {
    delete authCodes[code];
    return res.status(400).json({ ok: false, error: "authorization_code_expired" });
  }
  delete authCodes[code];
  const accessToken = crypto.randomBytes(32).toString("hex");
  const tokenData = {
    token_type: "Bearer",
    scope: authCode.scope,
    client_id: authCode.client_id,
    user: authCode.user,
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString()
  };
  setObjectBounded(accessTokens, accessToken, tokenData, MAX_ACCESS_TOKENS);
  res.json({
    ok: true,
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: 3600,
    scope: authCode.scope
  });
});

// 3. Protected resource – userinfo (requires Bearer token)
app.get("/api/oauth/userinfo", (req, res) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "");
  const tokenData = accessTokens[token];
  if (!tokenData) return res.status(401).json({ ok: false, error: "invalid_token" });
  if (new Date(tokenData.expiresAt) < new Date()) {
    delete accessTokens[token];
    return res.status(401).json({ ok: false, error: "token_expired" });
  }
  res.json({ ok: true, ...tokenData.user, scope: tokenData.scope });
});

// 4. Revoke token
app.post("/api/oauth/revoke", (req, res) => {
  const { token } = req.body;
  if (token && accessTokens[token]) delete accessTokens[token];
  res.json({ ok: true, message: "Token revoked" });
});

// ─── OpenID Connect (OIDC) Routes ─────────────────────────────────────────────

// JWT helper — HMAC-SHA256 signed, demo key only
const OIDC_SIGNING_SECRET = "oidc-demo-signing-secret-do-not-use-in-production";

function base64url(input) {
  const str = typeof input === "string" ? input : JSON.stringify(input);
  return Buffer.from(str).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

function signIdToken(payload) {
  const header  = { alg: "HS256", typ: "JWT", kid: "demo-key-1" };
  const h = base64url(JSON.stringify(header));
  const p = base64url(JSON.stringify(payload));
  const sig = crypto.createHmac("sha256", OIDC_SIGNING_SECRET).update(`${h}.${p}`).digest("base64url");
  return `${h}.${p}.${sig}`;
}

const OIDC_CLIENTS = {
  "oidc_client_001": {
    name:         "OIDC Demo App",
    secret:       null,
    redirectUris: ["http://localhost:5173/oidc"],
  },
};

const OIDC_USERS = {
  "user_oidc_42": {
    sub:            "user_oidc_42",
    email:          "alice@example.com",
    email_verified: true,
    name:           "Alice Anderson",
    given_name:     "Alice",
    family_name:    "Anderson",
    picture:        "https://i.pravatar.cc/150?u=alice",
  },
};

const oidcAuthCodes    = {};
const oidcAccessTokens = {};

// 1. Authorization endpoint → issues auth code
app.post("/api/oidc/authorize", (req, res) => {
  const { client_id, redirect_uri, scope, nonce, user_approved } = req.body;
  const client = OIDC_CLIENTS[client_id];
  if (!client) return res.status(400).json({ ok: false, error: "Unknown client_id" });
  if (!redirect_uri || !client.redirectUris.includes(redirect_uri)) {
    return res.status(400).json({ ok: false, error: "invalid_redirect_uri" });
  }
  if (!scope || !scope.includes("openid")) {
    return res.status(400).json({ ok: false, error: "openid scope is required for OIDC" });
  }
  if (!user_approved) {
    return res.json({ ok: false, error: "access_denied" });
  }
  const code = crypto.randomBytes(16).toString("hex");
  setObjectBounded(oidcAuthCodes, code, {
    client_id,
    redirect_uri,
    scope,
    nonce:     nonce || null,
    userId:    "user_oidc_42",
    issuedAt:  new Date().toISOString(),
    expiresAt: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
  }, MAX_AUTH_CODES);
  res.json({ ok: true, code, redirect_uri });
});

// 2. Token endpoint → returns access_token + id_token (JWT)
app.post("/api/oidc/token", (req, res) => {
  const { grant_type, code, client_id, client_secret, redirect_uri } = req.body;
  if (grant_type !== "authorization_code") {
    return res.status(400).json({ ok: false, error: "unsupported_grant_type" });
  }
  const client = OIDC_CLIENTS[client_id];
  if (!client) {
    return res.status(401).json({ ok: false, error: "invalid_client" });
  }
  if (client.secret && client.secret !== client_secret) {
    return res.status(401).json({ ok: false, error: "invalid_client" });
  }
  if (!client.secret && client_secret) {
    return res.status(401).json({ ok: false, error: "invalid_client" });
  }
  if (!redirect_uri || !client.redirectUris.includes(redirect_uri)) {
    return res.status(400).json({ ok: false, error: "invalid_redirect_uri" });
  }
  const authCode = oidcAuthCodes[code];
  if (!authCode) return res.status(400).json({ ok: false, error: "invalid_grant" });
  if (authCode.client_id !== client_id || authCode.redirect_uri !== redirect_uri) {
    return res.status(400).json({ ok: false, error: "invalid_grant" });
  }
  if (new Date(authCode.expiresAt) < new Date()) {
    delete oidcAuthCodes[code];
    return res.status(400).json({ ok: false, error: "authorization_code_expired" });
  }
  delete oidcAuthCodes[code];

  const user = OIDC_USERS[authCode.userId];
  const now  = Math.floor(Date.now() / 1000);

  // ID token — core OIDC claims
  const idTokenPayload = {
    iss:            "http://localhost:3000",
    sub:            user.sub,
    aud:            client_id,
    iat:            now,
    exp:            now + 3600,
    auth_time:      now,
    nonce:          authCode.nonce,
    email:          user.email,
    email_verified: user.email_verified,
    name:           user.name,
    given_name:     user.given_name,
    family_name:    user.family_name,
  };
  const idToken = signIdToken(idTokenPayload);

  const accessToken = crypto.randomBytes(32).toString("hex");
  setObjectBounded(oidcAccessTokens, accessToken, {
    userId:    authCode.userId,
    scope:     authCode.scope,
    client_id,
    issuedAt:  new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  }, MAX_ACCESS_TOKENS);

  res.json({
    ok:           true,
    access_token: accessToken,
    id_token:     idToken,
    token_type:   "Bearer",
    expires_in:   3600,
    scope:        authCode.scope,
  });
});

// 3. UserInfo endpoint → returns full user claims
app.get("/api/oidc/userinfo", (req, res) => {
  const token     = (req.headers.authorization || "").replace("Bearer ", "");
  const tokenData = oidcAccessTokens[token];
  if (!tokenData) return res.status(401).json({ ok: false, error: "invalid_token" });
  if (new Date(tokenData.expiresAt) < new Date()) {
    delete oidcAccessTokens[token];
    return res.status(401).json({ ok: false, error: "token_expired" });
  }
  const user = OIDC_USERS[tokenData.userId];
  res.json({ ok: true, ...user });
});

// 4. Revoke endpoint
app.post("/api/oidc/revoke", (req, res) => {
  const { token } = req.body;
  if (token && oidcAccessTokens[token]) delete oidcAccessTokens[token];
  res.json({ ok: true });
});

// ─── SAML 2.0 Routes ──────────────────────────────────────────────────────────

const SAML_IDP_ISSUER    = "https://idp.corp.com/saml2/metadata";
const SAML_IDP_CERT_MOCK = "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA2Zz…(demo-cert-mock)";

const SAML_USERS = {
  "alice@corp.com": {
    nameId:     "alice@corp.com",
    name:       "Alice Anderson",
    email:      "alice@corp.com",
    role:       "admin",
    department: "Engineering",
  },
  "bob@corp.com": {
    nameId:     "bob@corp.com",
    name:       "Bob Baker",
    email:      "bob@corp.com",
    role:       "user",
    department: "Marketing",
  },
};

const samlPendingRequests = {}; // requestId → { acsUrl, spEntityId, issuedAt }
const samlAssertions      = {}; // assertionId → parsed assertion data

// 1. SP generates an AuthnRequest
app.post("/api/saml/sp/authn-request", (req, res) => {
  const { spEntityId, acsUrl, idpSsoUrl } = req.body;
  const requestId    = `_${crypto.randomBytes(16).toString("hex")}`;
  const issueInstant = new Date().toISOString();

  setObjectBounded(samlPendingRequests, requestId, { acsUrl, spEntityId, issuedAt: issueInstant }, MAX_SAML_PENDING_REQUESTS);

  const authnRequestXml =
`<samlp:AuthnRequest
  xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol"
  xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"
  ID="${requestId}"
  Version="2.0"
  IssueInstant="${issueInstant}"
  Destination="${idpSsoUrl}"
  AssertionConsumerServiceURL="${acsUrl}"
  ProtocolBinding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST">
  <saml:Issuer>${spEntityId}</saml:Issuer>
  <samlp:NameIDPolicy
    Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress"
    AllowCreate="true"/>
  <samlp:RequestedAuthnContext Comparison="exact">
    <saml:AuthnContextClassRef>
      urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport
    </saml:AuthnContextClassRef>
  </samlp:RequestedAuthnContext>
</samlp:AuthnRequest>`;

  res.json({
    ok:              true,
    requestId,
    issueInstant,
    authnRequestXml,
    samlRequestEncoded: Buffer.from(authnRequestXml).toString("base64"),
    redirectUrl: `${idpSsoUrl}?SAMLRequest=${encodeURIComponent(Buffer.from(authnRequestXml).toString("base64"))}&RelayState=returnUrl%3D%2Fdashboard`,
  });
});

// 2. IdP authenticates the user and issues a SAMLResponse
app.post("/api/saml/idp/sso", (req, res) => {
  const { email, password, requestId, acsUrl, spEntityId } = req.body;
  const user = SAML_USERS[email];
  if (!user || password !== "demo123") {
    return res.status(401).json({ ok: false, error: "Invalid credentials" });
  }
  const pending = samlPendingRequests[requestId];
  if (!pending) {
    return res.status(400).json({ ok: false, error: "Unknown or expired AuthnRequest ID" });
  }

  const assertionId  = `_${crypto.randomBytes(16).toString("hex")}`;
  const responseId   = `_${crypto.randomBytes(16).toString("hex")}`;
  const issueInstant = new Date().toISOString();
  const notBefore    = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const notOnOrAfter = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const sessionExpiry= notOnOrAfter;

  const samlResponseXml =
`<samlp:Response
  xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol"
  xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"
  ID="${responseId}"
  InResponseTo="${requestId}"
  Version="2.0"
  IssueInstant="${issueInstant}"
  Destination="${acsUrl}">
  <saml:Issuer>${SAML_IDP_ISSUER}</saml:Issuer>
  <samlp:Status>
    <samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/>
  </samlp:Status>
  <saml:Assertion
    xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"
    ID="${assertionId}"
    Version="2.0"
    IssueInstant="${issueInstant}">
    <saml:Issuer>${SAML_IDP_ISSUER}</saml:Issuer>
    <ds:Signature xmlns:ds="http://www.w3.org/2000/09/xmldsig#">
      <!-- RSA-SHA256 signature over Assertion element (demo: HMAC-based) -->
      <ds:SignedInfo>
        <ds:CanonicalizationMethod Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"/>
        <ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"/>
        <ds:Reference URI="#${assertionId}">
          <ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/>
          <ds:DigestValue>${crypto.createHash("sha256").update(assertionId + issueInstant).digest("base64")}</ds:DigestValue>
        </ds:Reference>
      </ds:SignedInfo>
      <ds:SignatureValue>${crypto.createHmac("sha256", "saml-demo-key").update(assertionId).digest("base64")}</ds:SignatureValue>
      <ds:KeyInfo>
        <ds:X509Data><ds:X509Certificate>${SAML_IDP_CERT_MOCK}</ds:X509Certificate></ds:X509Data>
      </ds:KeyInfo>
    </ds:Signature>
    <saml:Subject>
      <saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress">
        ${user.nameId}
      </saml:NameID>
      <saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer">
        <saml:SubjectConfirmationData
          InResponseTo="${requestId}"
          Recipient="${acsUrl}"
          NotOnOrAfter="${notOnOrAfter}"/>
      </saml:SubjectConfirmation>
    </saml:Subject>
    <saml:Conditions NotBefore="${notBefore}" NotOnOrAfter="${notOnOrAfter}">
      <saml:AudienceRestriction>
        <saml:Audience>${spEntityId}</saml:Audience>
      </saml:AudienceRestriction>
    </saml:Conditions>
    <saml:AuthnStatement AuthnInstant="${issueInstant}" SessionIndex="${assertionId}">
      <saml:AuthnContext>
        <saml:AuthnContextClassRef>
          urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport
        </saml:AuthnContextClassRef>
      </saml:AuthnContext>
    </saml:AuthnStatement>
    <saml:AttributeStatement>
      <saml:Attribute Name="email" NameFormat="urn:oasis:names:tc:SAML:2.0:attrname-format:basic">
        <saml:AttributeValue>${user.email}</saml:AttributeValue>
      </saml:Attribute>
      <saml:Attribute Name="firstName" NameFormat="urn:oasis:names:tc:SAML:2.0:attrname-format:basic">
        <saml:AttributeValue>${user.name.split(" ")[0]}</saml:AttributeValue>
      </saml:Attribute>
      <saml:Attribute Name="lastName" NameFormat="urn:oasis:names:tc:SAML:2.0:attrname-format:basic">
        <saml:AttributeValue>${user.name.split(" ")[1] || ""}</saml:AttributeValue>
      </saml:Attribute>
      <saml:Attribute Name="role" NameFormat="urn:oasis:names:tc:SAML:2.0:attrname-format:basic">
        <saml:AttributeValue>${user.role}</saml:AttributeValue>
      </saml:Attribute>
      <saml:Attribute Name="department" NameFormat="urn:oasis:names:tc:SAML:2.0:attrname-format:basic">
        <saml:AttributeValue>${user.department}</saml:AttributeValue>
      </saml:Attribute>
    </saml:AttributeStatement>
  </saml:Assertion>
</samlp:Response>`;

  const samlResponseEncoded = Buffer.from(samlResponseXml).toString("base64");

  // Store assertion data so SP ACS can look it up
  setObjectBounded(samlAssertions, assertionId, {
    assertionId,
    requestId,
    user,
    notOnOrAfter,
    sessionExpiry,
    issuer: SAML_IDP_ISSUER,
    spEntityId,
  }, MAX_SAML_ASSERTIONS);

  res.json({
    ok: true,
    assertionId,
    nameId:              user.nameId,
    notOnOrAfter,
    samlResponseXml,
    samlResponseEncoded,
    relayState:          "returnUrl=%2Fdashboard",
  });
});

// 3. SP Assertion Consumer Service — validates SAMLResponse and establishes session
app.post("/api/saml/sp/acs", (req, res) => {
  const { samlResponse: encoded } = req.body;
  if (!encoded) return res.status(400).json({ ok: false, error: "Missing SAMLResponse" });

  let xml;
  try {
    xml = Buffer.from(encoded, "base64").toString("utf-8");
  } catch {
    return res.status(400).json({ ok: false, error: "Invalid base64 encoding" });
  }

  // Extract assertion ID from the XML (simple string extraction for demo)
  const assertionIdMatch = xml.match(/saml:Assertion[^>]*ID="([^"]+)"/);
  if (!assertionIdMatch) {
    return res.status(400).json({ ok: false, error: "Could not locate Assertion element" });
  }
  const assertionId = assertionIdMatch[1];
  const assertion   = samlAssertions[assertionId];
  const inResponseTo = xml.match(/<samlp:Response[\s\S]*?InResponseTo="([^"]+)"/i)?.[1] || null;
  const destination = xml.match(/<samlp:Response[\s\S]*?Destination="([^"]+)"/i)?.[1] || null;
  const issuer = xml.match(/<saml:Issuer>\s*([^<]+)\s*<\/saml:Issuer>/i)?.[1]?.trim() || null;
  const audience = xml.match(/<saml:Audience>\s*([^<]+)\s*<\/saml:Audience>/i)?.[1]?.trim() || null;
  const recipient = xml.match(/<saml:SubjectConfirmationData[\s\S]*?Recipient="([^"]+)"/i)?.[1] || null;
  const notOnOrAfter = xml.match(/<saml:SubjectConfirmationData[\s\S]*?NotOnOrAfter="([^"]+)"/i)?.[1] || null;
  const signatureValue = xml.match(/<ds:SignatureValue>\s*([^<]+)\s*<\/ds:SignatureValue>/i)?.[1]?.trim() || null;

  if (!assertion) {
    return res.status(400).json({ ok: false, error: "Unknown or replayed assertion" });
  }

  if (!inResponseTo || inResponseTo !== assertion.requestId) {
    return res.status(400).json({ ok: false, error: "invalid_in_response_to" });
  }

  const pendingRequest = samlPendingRequests[inResponseTo];
  if (!pendingRequest) {
    return res.status(400).json({ ok: false, error: "unknown_authn_request" });
  }

  if (issuer !== SAML_IDP_ISSUER) {
    return res.status(400).json({ ok: false, error: "invalid_issuer" });
  }
  if (audience !== pendingRequest.spEntityId) {
    return res.status(400).json({ ok: false, error: "invalid_audience" });
  }
  if (destination !== pendingRequest.acsUrl || recipient !== pendingRequest.acsUrl) {
    return res.status(400).json({ ok: false, error: "invalid_recipient" });
  }

  if (!notOnOrAfter || new Date(notOnOrAfter) < new Date()) {
    return res.status(400).json({ ok: false, error: "assertion_time_window_invalid" });
  }

  const expectedSignature = crypto.createHmac("sha256", "saml-demo-key").update(assertionId).digest("base64");
  if (!signatureValue || signatureValue !== expectedSignature) {
    return res.status(400).json({ ok: false, error: "invalid_signature" });
  }

  if (new Date(assertion.notOnOrAfter) < new Date()) {
    delete samlAssertions[assertionId];
    return res.status(400).json({ ok: false, error: "Assertion has expired (NotOnOrAfter violated)" });
  }

  // Consume the assertion — prevent replay attacks
  delete samlAssertions[assertionId];
  delete samlPendingRequests[inResponseTo];

  res.json({
    ok:      true,
    session: {
      nameId:        assertion.user.nameId,
      name:          assertion.user.name,
      email:         assertion.user.email,
      role:          assertion.user.role,
      department:    assertion.user.department,
      issuer:        assertion.issuer,
      sessionExpiry: assertion.sessionExpiry,
    },
  });
});

websocketServer.on("connection", (socket) => {
  socket.send(
    JSON.stringify({
      type: "stream.ready",
      payload: { transport: "websocket" },
      at: new Date().toISOString()
    })
  );

  socket.on("message", (data) => {
    try {
      const parsed = JSON.parse(data);
      if (parsed.type === "chat.message") {
        broadcastRealtime("chat.message", parsed.payload);
      }
    } catch (err) {
      console.error("Failed to parse websocket message", err);
    }
  });
});

setInterval(() => {
  const now = Date.now();
  sweepExpiredObject(ssoSessions, (entry) => Date.parse(entry.expiresAt || 0) <= now);
  sweepExpiredObject(authCodes, (entry) => Date.parse(entry.expiresAt || 0) <= now);
  sweepExpiredObject(accessTokens, (entry) => Date.parse(entry.expiresAt || 0) <= now);
  sweepExpiredObject(oidcAuthCodes, (entry) => Date.parse(entry.expiresAt || 0) <= now);
  sweepExpiredObject(oidcAccessTokens, (entry) => Date.parse(entry.expiresAt || 0) <= now);
  sweepExpiredObject(samlPendingRequests, (entry) => Date.parse(entry.issuedAt || 0) + 10 * 60 * 1000 <= now);
  sweepExpiredObject(samlAssertions, (entry) => Date.parse(entry.notOnOrAfter || 0) <= now);
}, 60 * 1000);

server.listen(port, () => {
  console.log(`Webhook demo server running on port ${port}`);
});
