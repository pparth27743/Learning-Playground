# Webhook Lab

Webhook Lab is a small Node.js application with a React UI that demonstrates common webhook patterns. It includes an outbound sender, an inbound receiver, signature verification, retries with idempotency, event filtering by subscription, plus live realtime updates with WebSockets and Server-Sent Events (SSE).

## What is a webhook

A webhook is an HTTP callback. One system sends an HTTP request when an event happens, and another system receives it. Webhooks are commonly used for notifications, data synchronization, automation, and integrations between services.

## Use cases covered

- Outbound webhook sender: simulate a third-party sending events.
- Inbound webhook receiver: accept events and store them.
- Signature verification (HMAC): validate the event came from the sender.
- Retries and idempotency: retry failed deliveries and ignore duplicate events.
- Event filtering and subscriptions: send events only to interested targets.
- WebSocket stream: bidirectional realtime channel (used here for server push demo).
- SSE stream: one-way server-to-client stream for live event feed.

## How to run

1. Install dependencies from the project root:

   npm install

2. Start the server and client together:

   npm run dev

3. Open the UI at http://localhost:5173

The API server runs on http://localhost:3000 and is proxied by the Vite dev server.

## Realtime endpoints in this demo

- `GET /api/sse`: Server-Sent Events stream.
- `WS /api/ws`: WebSocket endpoint.

When a webhook is received or a delivery attempt is recorded, the server broadcasts the update to both channels. The UI panel **Realtime stream (WebSocket + SSE)** shows incoming messages from both transports.

## File guide

- server/index.js: Express API server and webhook routes.
- server/index.js: also hosts `WS /api/ws` and `GET /api/sse` realtime streams.
- server/lib/webhook.js: HMAC signature generation and delivery helper.
- server/lib/subscriptions.js: subscription storage and event filtering.
- server/lib/store.js: in-memory data store.
- client/src/App.jsx: UI logic and forms for sending and receiving webhooks.
- client/src/styles.css: visual styling.

## Quick walkthrough

1. Update the receiver secret and toggle signature validation in the UI.
2. Add subscription targets or use the default receiver target.
3. Send an event from the UI. The server will deliver it, retry if it fails, and store the result.
4. Review received events and delivery attempts to see idempotency and retries in action.
5. Watch the realtime panel to compare how the same server events arrive over WebSocket and SSE.

## Notes

- Data is in memory and resets when the server restarts.
- To test signature failures, change the receiver secret without updating the sender secret.
- The server scripts now auto-free port `3000` before startup to prevent `EADDRINUSE` in local demo runs.

## Security boundaries (demo only)

This project is intentionally scoped for local developer education and protocol exploration. It is **not** intended for production deployment.

- Auth and config routes are designed for demo flow clarity, not production-grade access control.
- Identity examples (especially SAML) are simplified for teaching and do not represent full production hardening.
- Demo credentials and secrets may exist in code/config for ease of local learning.
- Abuse controls like rate limiting and advanced anti-automation protections are out of scope.

If production use is ever required, treat this codebase as a learning reference and implement a separate hardened security baseline first.

## Troubleshooting

- If you still see `EADDRINUSE: address already in use :::3000`, run:
   - `lsof -nP -iTCP:3000 -sTCP:LISTEN`
   - `kill -9 <PID>`
- Then start again with `npm run dev`.
