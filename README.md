# Learning Playground

A **local, in-browser learning lab** for integration and identity patterns. One Node.js + Express API and one React (Vite) app work together so you can read the narrative, inspect diagrams, and trigger **live, in-memory demos** without signing up for external services or running a database.

The UI is organized into **three areas** (see `client/src/topics.js` for the canonical list):

| Area | What you will practice |
|------|------------------------|
| **Webhooks & events** | Outbound delivery (retries, DLQ, HMAC), inbound reception (signature + replay checks), and **event subscriptions** (fan-out, filters, per-target secrets). |
| **Real-time communication** | **Server-Sent Events** (live feed of server activity) and **WebSockets** (bidirectional chat-style messaging). |
| **Auth & identity** | **SSO** (opaque assertions + server lookup), **OAuth 2.0** (authorization code + **PKCE**), **OpenID Connect** (ID token, UserInfo, JWT checks), and **SAML 2.0** (SP-initiated flow, demo XML + HMAC signature — not full XML-DSig). |

Together, these modules cover how HTTP-based systems hand off work, stream updates, and establish trust in teaching-oriented form.

## Repository layout

- **Root** — npm **workspaces**: `client` (React + Vite) and `server` (Express, `ws`, in-memory store).
- **`npm run dev`** — runs the API on **port 3000** and the Vite dev server on **5173** (with API proxy). Realtime UIs also connect **directly** to `http://localhost:3000` for WebSocket and SSE.
- **Data** — everything is **in memory**; restarting the server clears state.

Deeper design notes live in [Project.md](./Project.md).

## What is a webhook

A webhook is an HTTP callback: when something happens, one system sends an HTTP request to another. It is a common pattern for notifications, sync, automation, and third-party integrations. Several tutorials here build on that idea (sending, receiving, signing, and subscribing).

## Tech stack (short)

- **Client:** React 18, Vite, React Router, custom CSS, Lucide icons.  
- **Server:** Node.js, Express, `cors`, `ws`, Server-Sent Events, demo OAuth/OIDC/SAML routes with teaching-grade simplifications.  
- **Tests:** Node’s built-in test runner — `npm run test -w server` (see `server/test/`).

## How to run

**Prerequisites:** Node.js (LTS) and npm.

1. From the **repository root**, install dependencies:

   ```bash
   npm install
   ```

2. Start API + UI together:

   ```bash
   npm run dev
   ```

3. Open **http://localhost:5173** and pick a module from the home page or sidebar.

4. **Production-style** (single process, API + static UI): `npm run build` then `NODE_ENV=production npm run start:prod` (or use PM2 below). The server serves `client/dist` and treats `PUBLIC_BASE_URL` the same as in deployment.

5. (Optional) After `npm run build`, you can run `npm run preview -w client` on another port for a Vite-only preview while the API runs on 3000 in dev.

## Realtime endpoints

- `GET /api/sse` — Server-Sent Events; named event types (e.g. `stream.ready`, `delivery.attempt`, webhook events) for the **Realtime (SSE)** tutorial.
- `WebSocket` — `WS /api/ws` (path used by the demo) for the WebSocket and chat-style flows.

Broadcasts fire when webhooks are received, deliveries are attempted, or related demo actions occur. The **Realtime** page listens for both default and named SSE events so the feed matches what the server sends.

## File guide

| Path | Role |
|------|------|
| `server/index.js` | Express app: webhooks, subscriptions, simulate/send, SSE + WebSocket, OAuth/OIDC/SAML demo routes; in `NODE_ENV=production` (or `SERVE_SPA=1`) also serves `client/dist`. |
| `ecosystem.config.cjs` | PM2 process definition (EC2 / VPS). |
| `.env.example` | Environment variables for public deployment (see **Deploy**). |
| `server/lib/*.js` | HMAC, subscriptions, in-memory store, URL/safety validation. |
| `client/src/topics.js` | **Topic registry** — categories, labels, paths, and metadata for search/cards. |
| `client/src/App.jsx` | React Router map for all tutorial pages. |
| `client/src/pages/*.jsx` | Per-topic copy, SVG diagrams, and live panels. |
| `client/src/components/Layout.jsx` | Shell, sidebar, icons (`ICON_MAP` for new topics). |
| `client/src/api.js` | Shared `fetch` helpers and JSON handling. |
| `client/src/styles.css` | App styling. |

## Quick walkthrough (webhooks & subscriptions)

1. In **Inbound**, keep signature validation on (the demo enforces it) and align secrets with the sender.
2. Add **subscription** targets or use the default receiver; filter by event type where applicable.
3. From **Outbound** or the simulator, send an event. The server signs, delivers, **retries** on failure, and records **idempotency** / **DLQ** behavior.
4. Open **Realtime (SSE)** and compare the same server activity over **WebSocket** vs **SSE**.

Then branch into **WebSockets** for chat-style messaging and the **Auth & identity** pages for OAuth, OIDC, SAML, and SSO — each page calls out what is *real* vs *simplified* in this codebase.

## Notes

- In-memory data resets when the server restarts.
- To see signature failures, change the receiver or subscription secret without updating the sender.
- The server can **auto-free port 3000** before start to reduce `EADDRINUSE` during local demos.
- **Backend tests:** `npm run test -w server`.

## Deploy on AWS EC2 (PM2)

This app is a **teaching demo**; a public instance should still use a **security group**, **HTTPS in front** (e.g. Application Load Balancer or nginx + Let’s Encrypt), and your own hardening. The steps below get a **single Node process** serving the built React app and the API (port **3000** by default).

1. **Launch an EC2 instance** (Amazon Linux or Ubuntu) in a security group that allows **SSH** from your IP. Temporarily allow **inbound TCP 3000** (or **80/443** if you terminate TLS on nginx) from the internet for testing; tighten later.

2. **Install Node.js (LTS)** and **git** on the instance, then clone this repository and `cd` into it.

3. **Install dependencies and build the client** (from the repo root):

   ```bash
   npm install
   npm run build
   ```

4. **Set the public base URL** the browser will use (no trailing slash). It must match how users open the app (e.g. `http` + public IP or DNS + port):

   ```bash
   export PUBLIC_BASE_URL="http://YOUR_PUBLIC_IP:3000"
   ```

   This updates **CORS**, **OAuth / OIDC redirect allowlists**, **OIDC `iss` in the ID token**, and the **default subscription** webhook URL. The React client already uses `window.location` for most flows; the server must agree via `PUBLIC_BASE_URL`.

5. **Allow outbound webhooks to your own host** (optional): the demo blocks non-loopback target URLs unless you allow them:

   ```bash
   # Example: your EC2 hostname, or a comma-separated list; * allows any (insecure, demo only)
   export ALLOWED_WEBHOOK_TARGET_HOSTS="YOUR_PUBLIC_HOST_OR_IP"
   # or: export ALLOWED_WEBHOOK_TARGET_HOSTS="*"
   ```

6. **Install PM2 globally** (once per instance):

   ```bash
   sudo npm install -g pm2
   ```

7. **Start the app** with the ecosystem file (picks up `env` and your exported variables):

   ```bash
   pm2 start ecosystem.config.cjs
   pm2 save
   pm2 startup
   # follow the printed `sudo` command so PM2 restarts on reboot
   ```

   Alternatively: `npm run pm2:start` (builds, then `pm2 start`).

8. **Smoke test:** open `http://YOUR_PUBLIC_IP:3000`, walk through a tutorial, and (if you allowed targets) use **Outbound** with target `http://YOUR_PUBLIC_IP:3000/api/webhooks/receive`.

9. **Hardening:** use **HTTPS** (ALB, CloudFront, or nginx with certificates), **restrict** the security group to **80/443** only, put the app **behind authentication** if you need access control, and do **not** treat demo secrets or SAML/OIDC behavior as production-grade. See [`.env.example`](./.env.example) for `TRUST_PROXY`, `CORS_ALLOWED_ORIGINS`, and `PORT`.

**Useful PM2 commands:** `pm2 logs learning-playground`, `pm2 restart learning-playground`, `pm2 stop learning-playground`.

## Security boundaries (demo only)

This project is for **learning**. Demo credentials, optional permissive flags (`ALLOWED_WEBHOOK_TARGET_HOSTS=*`), and teaching shortcuts (e.g. SAML HMAC) are not a production security baseline. If you expose it, combine network controls, TLS, and a real review—especially for internet-facing webhooks and identity flows.

## Troubleshooting

- **Port 3000 in use:** `lsof -nP -iTCP:3000 -sTCP:LISTEN` then `kill -9 <PID>`, or stop the other process.
- **Port 5173 in use:** `lsof -nP -iTCP:5173 -sTCP:LISTEN` then `kill -9 <PID>`, or run Vite on another port per its docs.
- Retry `npm run dev` after ports are free.

## API check (signed inbound webhook)

The receiver expects a **timestamped HMAC** (see Inbound/Outbound copy for header names). A simple check is to let the **simulator** sign the body:

```bash
curl -X POST http://localhost:3000/api/simulate/send \
  -H "Content-Type: application/json" \
  -d '{"eventType":"order.created","targetUrl":"http://localhost:3000/api/webhooks/receive","payload":{"orderId":"ord_test"}}'
```

For more contract-level behavior, run `npm run test -w server`.
