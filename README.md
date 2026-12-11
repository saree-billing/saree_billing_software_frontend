# Saree BMS — Frontend

Admin workspace for the Saree Business Management System: weaver master data, saree
inventory and the Accounts & Billing workspace. Built with Vite, React 19 and
TypeScript, using the frozen REST contract in `../docs/API_CONTRACT.md`.

This repository currently contains **Phase 1 — the admin shell, authentication,
weavers and inventory**. Billing screens are reserved placeholders (see
[Limitations](#limitations)).

## Requirements

- Node.js **20.19+** or **22.12+** (Vite 8 requirement)
- npm 10+
- The backend API running on `http://localhost:4000` (see the sibling backend
  project) for real data. The UI still renders and reports network errors when it
  is down.

## Setup

```bash
cd saree_billing_software_frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The app redirects `/` to `/admin`, which shows the
sign-in screen until a session exists.

## Commands

| Command           | Purpose                                         |
| ----------------- | ----------------------------------------------- |
| `npm run dev`     | Vite dev server on port 5173 with API proxy     |
| `npm run build`   | Type-check (`tsc -b`) and build to `dist/`      |
| `npm run preview` | Serve the production build locally              |
| `npm run typecheck` | TypeScript project build only                |

## API proxy and environment

The browser always calls the same origin at `/api/v1`:

- In development, Vite proxies `/api` to `http://localhost:4000` (`changeOrigin`),
  so the HttpOnly session cookie stays same-origin.
- `VITE_API_BASE_URL` is optional and defaults to `/api/v1`. Copy `.env.example`
  to `.env` only when pointing a separately hosted build at another origin.

Authentication uses the session cookie: every request is sent with
`credentials: 'include'`. The frontend never reads or stores tokens. A `401`
from any request clears local auth state and returns the user to `/admin`.

## Routes

| Route              | Access        | Screen                                             |
| ------------------ | ------------- | -------------------------------------------------- |
| `/`                | Public        | Redirects to `/admin`                              |
| `/admin`           | Signed out    | Sign in (redirects to `/admin/home` when signed in) |
| `/admin/home`      | Authenticated | Home with exactly three workspace cards            |
| `/admin/weavers`   | Authenticated | Weaver list, add/edit, archive                     |
| `/admin/inventory` | Authenticated | Inventory list, add saree                          |
| `/admin/accounts`  | Authenticated | "Billing workspace" placeholder                    |
| `/print/bills/:id` | Authenticated | Invoice print placeholder, outside the admin shell |
| any other path     | Public        | 404 page                                           |

`RequireAuth` holds a session-check screen while `GET /auth/me` resolves, so
protected content never flashes before the redirect. `PublicOnly` keeps a
signed-in user out of the sign-in screen.

## What each screen does

- **Sign in** — username/password with visible validation, show/hide password,
  generic invalid-credentials and rate-limit messages, and a network error state
  when the backend is unreachable. A demo-credentials hint appears only in
  development builds; authentication is always performed by the backend.
- **Home** — three navigation cards only (Weaver Details, Inventory, Accounts &
  Billing). No dashboard charts.
- **Weaver Details** — paginated active list with ID, name and status; debounced
  search by ID or name; add/edit name (server-generated W-series ID is
  read-only); archive behind a confirmation dialog. Archiving is a soft delete:
  inventory references are retained and archived weavers disappear from active
  lists and dropdowns.
- **Inventory** — paginated list with internal S ID, saree name, HSN code, amount
  and weaver; debounced search. Add modal validates a non-negative amount with at
  most 2 decimals and requires an active weaver. If no active weaver exists, the
  page and modal link to `/admin/weavers` and offer a refresh. HSN is stored and
  submitted as text so leading zeros survive. There is no edit/delete because the
  frozen contract defines only `GET` and `POST` for inventory.
- **Accounts & Billing** — a clearly labelled placeholder for the shared bill
  form, account ledgers and the Print Account 1 action. Account 2 stays disabled
  until its sample invoice is configured.
- **Print** — reserved route for the Account 1 invoice template, rendered
  outside the admin chrome. It prints no data yet.

## Project structure

```
src/
  app/         AuthProvider, route guards, App routes, entry
  components/  shell (sidebar/topbar), UI primitives, icons
  pages/       login, home, weavers, inventory, accounts, 404
  print/       PrintBillPage placeholder and print styles
  lib/         typed API client, frozen-contract types, formatting, hooks
  styles/      tokens.css, base.css, components.css, layout.css
```

API types mirror `../docs/API_CONTRACT.md`. Responses are unwrapped from
`{ data, meta }`; failures become an `ApiError` carrying `code`, `message`,
`details` and HTTP status. Shared UI covers loading, empty, error, validation,
success notices, pagination, focus trapping in modals and `focus-visible` states.

Amounts are rendered as INR with exactly two decimals. Amount input stays a text
field (`inputMode="decimal"`) and is normalised to a 2-decimal string before
submission; HSN likewise stays `type="text"`.

## Design source

Visuals follow the SAP design system document copied verbatim to `DESIGN.md` at
the project root. Its colors, type scale, spacing and radii are mapped to CSS
custom properties in `src/styles/tokens.css`; components are plain CSS in the
same folder. No Tailwind or component library is used.

Two documented deviations:

1. **Font** — the specified `72 Brand Variable` is not publicly available, so the
   stack falls back to **Inter**, then Segoe UI/system sans. Metrics are close but
   not identical to SAP's licensed face.
2. **Semantic feedback colors** — `DESIGN.md` defines no error/success/warning
   colors. Fiori semantic values were added as an extension for validation and
   status feedback (`#bb0000`, `#256f3a`, `#e9730c`).

## Limitations

- Accounts & Billing and the print route are placeholders; bill creation,
  ledgers, invoice numbering and the Account 1 template belong to the next wave.
- Inventory supports add/list only — no edit or delete, by contract.
- Archived weavers cannot be restored from the UI.
- No offline/demo mode: real data needs the backend. The UI shows an error state
  and retry actions when requests fail.
- There is no in-repo automated test suite yet. Build, route guards and mocked
  CRUD/UI flows were verified manually with Playwright during development.
