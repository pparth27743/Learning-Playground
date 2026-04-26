# Project.md

Architecture, design decisions, and operational reference for the DevPlayground codebase. The authoritative source of truth for how this system is built and why.

---

## Vision

An interactive, browser-based learning platform for backend and real-time communication concepts. Developers learn by doing — running live demos, exploring real API flows, and interacting with working implementations directly in the browser. The problem domain is applied developer education: bridging the gap between reading documentation and understanding systems in practice.

---

## Core Objectives

**Goals**
- Deliver hands-on, topic-driven tutorials covering webhooks, real-time protocols, and auth patterns.
- Make each concept immediately interactive after local `npm install` + `npm run dev`; no database or external services required.
- Maintain a low-friction local development experience.

**Non-Goals**
- Persistent user accounts or authentication.
- Production deployment at scale.
- A general-purpose content management system.
- Multi-tenant or team features.

---

## Tech Stack

| Layer | Choice | Justification |
|---|---|---|
| Frontend | React 18 + Vite | Component model for tutorial pages; Vite for fast HMR and build |
| Routing | React Router DOM | Declarative nested routing; `<Outlet>` for shared layout |
| Icons | Lucide React | Lightweight, individually imported; mapped via `ICON_MAP` |
| Styling | Custom CSS (`styles.css`) | Full design control; no runtime overhead; design-token driven |
| Backend | Node.js + Express.js | Minimal, flexible; sufficient for demo API endpoints |
| State | In-memory (`server/lib/store.js`) | Intentional simplicity — persistence is not a project goal |
| Packages | npm workspaces | Monorepo coordination for client and server |

---

## Architecture

**Style:** Monorepo, client-server, feature-organized pages.

**Boundaries:**
- `client/` — all UI concerns: React components, routing, styles, topic registry.
- `server/` — all API concerns: Express routes, in-memory state, business logic modules.
- No shared code layer between client and server — the interface is HTTP.

**Rationale:** The architecture matches the scope. Simple, understandable, free of accidental complexity. Each tutorial topic maps to one page component and one or more API routes. Adding a topic does not require changes outside a well-defined checklist.

---

## Design Philosophy

- **Simplicity over extensibility** at the infrastructure level. No plugin system. No CMS.
- **Scalability in content** — the topic registry pattern allows new tutorials without touching core infrastructure.
- **Performance as correctness** — diagrams must not use layout-invisible techniques (e.g. `transform: scale()`). Interactions must feel immediate.
- **Security as a demonstration** — where security concepts are taught (HMAC, OAuth, SSO), the implementation must be correct, not just illustrative.
- **CSS variables as the design contract** — all visual tokens declared once, referenced everywhere. No hardcoded values.

---

## Design Patterns

**Adopted**
- **Registry pattern** — `topics.js` is the single source of truth for navigation, search, and home page content. Nav links are never hardcoded elsewhere.
- **Layout + Outlet** — shared app shell via `Layout.jsx`; pages render into `<Outlet>`.
- **Module extraction** — complex server logic lives in `server/lib/`; `index.js` holds only route definitions.
- **Wrapper component** — `DiagramWrap` encapsulates all zoom, pan, and modal behavior for SVG diagrams.
- **Design token system** — CSS custom properties define all colors, spacing, and surface values.

**Avoided**
- CSS-in-JS — runtime style injection adds overhead and fragments the design system.
- Global state libraries — scope does not justify the complexity.
- Deep inheritance — behavior is composed through props and small components.
- Database — persistence adds operational complexity with no educational benefit at this scope.

**Layering:** Presentation → HTTP boundary → Route handlers → Logic modules → In-memory store. Dependencies flow inward only.

---

## Code Organization

```
client/src/
  topics.js        — Topic and category registry (single source of truth)
  api.js           — Shared fetch helpers
  App.jsx          — Router and route definitions
  styles.css       — Complete design system (CSS variables + utility classes)
  components/      — Shared, reusable UI components
  pages/           — One file per tutorial topic

server/
  index.js         — All Express route definitions
  lib/             — Domain logic modules (one concern per file)
```

Each module has one clear reason to exist. Pages own their UI. `server/lib/` owns logic. `topics.js` owns navigation data.

**Adding a new topic — checklist:**
1. Add entry to `client/src/topics.js`
2. Create `client/src/pages/NewTopic.jsx`
3. Add `<Route>` in `client/src/App.jsx`
4. Add icon to `ICON_MAP` in `Layout.jsx` and `Home.jsx`
5. Add backend route(s) to `server/index.js` (extract to `server/lib/` if complex)

---

## Testing Strategy

- **Unit:** Core helpers in `server/lib/` are covered by Node's built-in test runner, including retention, validation, and webhook HMAC contracts.
- **Integration:** API endpoints are verified with `curl` or browser demos after every route change.
- **E2E:** Browser interactions verified manually during development. No automated E2E suite in scope at this stage.
- **Build gate:** `npm run build` or `npm run build -w client` must pass with zero errors before any change is complete.

---

## Deployment Philosophy

- **Local-first.** Designed to run with a single `npm run dev` command. No cloud infrastructure required.
- **Port separation:** Backend on `3000`, frontend on `5173`. Conflicts resolved by killing the occupying process.
- **No production infra in scope.** No CI/CD pipeline, containers, or cloud deployment currently planned.
- **Future path:** Containerize client (static build + web server) and server (Node process) independently. Config via environment variables.

## Security Boundaries (Demo Only)

This codebase is designed for local, educational use. It demonstrates concepts and flows, not production-grade security controls.

- Some security-sensitive flows are intentionally simplified to keep learning paths understandable.
- Secrets/credentials may appear in demo configuration for ease of local setup.
- Route-level hardening controls (for example full authZ, abuse prevention, and operational protections) are not the primary goal at this stage.

If production deployment is ever considered, use this project as a reference and establish a separate hardening track before release.

---

## Future Direction

- **Content scaling:** The registry pattern supports unlimited topic growth without architectural change.
- **Persistence:** Replacing `store.js` with SQLite or Redis is the natural next step if session state is ever needed.
- **Type contracts:** If client-server interface complexity grows, a shared JSON Schema or TypeScript types layer would enforce the API contract.
- **Testing maturity:** Automated integration tests against the Express API are the highest-leverage investment once the topic surface is stable.
- **Static export:** The frontend builds to static assets today. CDN deployment requires only a static host and an API host — no framework changes.

---

## Operational Reference

Working specifications for the codebase. Keep these current as the project evolves.

---

## Project Structure

```
/
├── client/
│   ├── src/
│   │   ├── App.jsx              — Router + route definitions
│   │   ├── main.jsx             — Entry point
│   │   ├── styles.css           — All CSS (single file, design-token driven)
│   │   ├── topics.js            — ⚡ Single source of truth for all topics & categories
│   │   ├── api.js               — Shared fetch helpers
│   │   ├── components/
│   │   │   ├── Layout.jsx       — App shell: sidebar + <Outlet>
│   │   │   └── DiagramWrap.jsx  — Universal diagram wrapper (zoom, modal, legend)
│   │   └── pages/               — One file per tutorial topic
└── server/
    ├── index.js                 — Express routes
    └── lib/
        ├── store.js             — In-memory state
        ├── subscriptions.js     — Subscription logic
        └── webhook.js           — Webhook helpers
```

---

## Topics Registry

`client/src/topics.js` is the **single source of truth** for all navigation, search, and home page content. Never hardcode nav links anywhere else.

### Category shape
```js
{ id, label, description, accent, accentBg, accentLight }
```

### Topic shape
```js
{
  id, title, shortDesc, longDesc,
  path,        // e.g. "/outbound"
  icon,        // Lucide icon name string, e.g. "Send"
  categoryId,  // must match a category id
  difficulty,  // "Beginner" | "Intermediate" | "Advanced"
  duration,    // e.g. "15 min"
  tags,        // string[] — shown as pills in cards and search
}
```

### Current categories
| ID | Label | Accent |
|---|---|---|
| `webhooks` | Webhooks & Events | `#3b82f6` (blue) |
| `realtime` | Real-time Communication | `#10b981` (green) |
| `auth` | Auth & Identity | `#8b5cf6` (purple) |

### Current topics (auth category)
| ID | Title | Path | Icon | Difficulty |
|---|---|---|---|---|
| `sso` | Single Sign-On (SSO) | `/sso` | `Users` | Intermediate |
| `oauth` | OAuth 2.0 | `/oauth` | `Key` | Advanced |
| `oidc` | OpenID Connect | `/oidc` | `Fingerprint` | Advanced |
| `saml` | SAML 2.0 | `/saml` | `FileKey` | Advanced |

### Adding a new topic — checklist
1. Add entry to `client/src/topics.js`
2. Create `client/src/pages/NewTopic.jsx`
3. Add `<Route>` in `client/src/App.jsx`
4. Add icon to `ICON_MAP` in both `Layout.jsx` and `Home.jsx`
5. Add backend route(s) to `server/index.js` (and `server/lib/` if complex)

---

## UI Architecture

### App shell
```
.app-container
├── .sidebar  [collapsible — 260px expanded, 52px icon-only collapsed]
│   ├── .sidebar-brand-row  (.sidebar-brand + .sidebar-toggle-btn)
│   ├── .sidebar-search
│   ├── .sidebar-nav  (auto-generated from topics.js)
│   └── .sidebar-footer
└── .main-content  (flex:1 — expands when sidebar collapses)
    └── .page-shell → <Outlet />
```

### Tutorial page layout
```
.tutorial-layout  (2-column grid)
├── .tutorial-content   — .prose + DiagramWrap + .info-box  (sticky left)
└── .tutorial-interactive — .card with live demo form  (right)
```

---

## Design System

### Key CSS variables
| Variable | Value | Usage |
|---|---|---|
| `--sidebar-bg` | `#0f172a` | Dark sidebar |
| `--primary` | `#4f46e5` | Brand color, buttons |
| `--bg-app` | `#f1f5f9` | Page background |
| `--bg-card` | `#ffffff` | Card surfaces |
| `--border` | `#e2e8f0` | Borders |
| `--text-main` | `#0f172a` | Primary text |
| `--text-muted` | `#64748b` | Secondary text |
| `--text-subtle` | `#94a3b8` | Tertiary / hints |

Semantic color pairs (each has a `-bg` and `-light` variant):
`--blue`, `--green`, `--purple`, `--orange`, `--red`, `--teal`

### Utility classes (quick ref)
| Class | Purpose |
|---|---|
| `.prose` | Body text + headings typography |
| `.info-box` | Blue "Try it out" callout |
| `.card` / `.card-header` | Interactive panel |
| `.btn.btn-primary` | Primary CTA button |
| `.difficulty-badge` | Beginner / Intermediate / Advanced pill |
| `.tag-pill` | Monospace topic tag |
| `.badge.bg-blue` etc. | Inline status chip |

### Difficulty colors
- Beginner → `#10b981` (green)
- Intermediate → `#f59e0b` (amber)
- Advanced → `#ef4444` (red)

---

## Diagram System

Every page must have at least one SVG diagram. All diagrams use `<DiagramWrap>`.

### DiagramWrap props
| Prop | Required | Description |
|---|---|---|
| `title` | ✅ | Title bar label |
| `accent` | — | Third traffic-light dot color (default `#4f46e5`) |
| `legend` | — | `[{ color, label, type: "dot"\|"line"\|"dashed" }]` |
| `children` | ✅ | The `<svg>` element |

### Zoom & interaction
- **Scroll** → zoom in/out (width-based: `.diagram-zoom-canvas` width = `${zoom*100}%`)
- **Shift+Scroll** → pan left/right (real DOM overflow, `el.scrollLeft += e.deltaY`)
- **Expand button** → full-screen modal with independent zoom, closes on Esc / backdrop click
- Range: 50%–300%, step 0.08 (wheel), 0.15 (buttons)
- **Never** use `transform: scale()` for zoom — it's layout-invisible and breaks scroll panning
- **Never** use React's synthetic `onWheel` — use `addEventListener("wheel", h, { passive: false })`

### SVG authoring rules
1. Always `viewBox="0 0 W H" width="100%"` — no fixed pixel dimensions
2. Use CSS variable colors (`var(--blue-bg)`, `var(--blue)`) not raw hex
3. viewBox height: 200–400px typical; taller diagrams rely on the expand modal
4. All `<text>` must fit inside its bounding `<rect>`:
   - JetBrains Mono char width ≈ `fontSize × 0.6` px
   - Left-aligned: `x + chars×charWidth ≤ rect.x + rect.width`
   - Centered: `(chars×charWidth)/2 ≤ (rect.x + rect.width) - x`
   - Fix overflows by abbreviating text first, then splitting into multiple `<text>` lines
5. SVGs must be purely declarative — no JS inside SVG

---

## Backend Conventions

- All routes in `server/index.js`; complex logic extracted to `server/lib/`
- In-memory store only — no persistence, no database
- CORS enabled for `http://localhost:5173`
- Webhook signature validation uses HMAC-SHA256 with `crypto.timingSafeEqual`
- Retry logic, idempotency, and subscription fan-out are all demonstrated features
- OAuth and OIDC public-client demos use PKCE S256 and `state`; OAuth/OIDC UserInfo responses are scope-aware.
- OIDC ID tokens are signed JWTs (HMAC-SHA256 / `base64url` helper inline in `index.js`) and verified through `/api/oidc/verify-id-token` — demo key only
- SAML assertions are generated as template-literal XML, Base64-encoded, and verified with a demo HMAC signature plus server-side assertion lookup; assertions are consumed on first use to prevent replay

---

## Development

```bash
# Requires Node.js LTS and npm.

# Install all deps (root workspace)
npm install

# Run both servers concurrently
npm run dev

# Build frontend only
npm run build -w client

# Run backend tests
npm run test -w server

# Verify a signed webhook path through the simulator
curl -X POST http://localhost:3000/api/simulate/send \
  -H "Content-Type: application/json" \
  -d '{"eventType":"order.created","targetUrl":"http://localhost:3000/api/webhooks/receive","payload":{"orderId":"ord_test"}}'
```

Ports in use: `3000` (backend), `5173` (frontend). Kill conflicts:
```bash
kill -9 $(lsof -tiTCP:3000 -sTCP:LISTEN)
kill -9 $(lsof -tiTCP:5173 -sTCP:LISTEN)
```
