# Saree BMS — Frontend

Admin workspace for the Saree Business Management System: masters, weaver and saree
records, the Accounts & Billing workspace, and the Account 1 invoice print view.
Built with Vite, React 19 and TypeScript, using the frozen REST contract in
`../docs/API_CONTRACT.md`.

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

| Command             | Purpose                                         |
| ------------------- | ----------------------------------------------- |
| `npm run dev`       | Vite dev server on port 5173 with API proxy     |
| `npm run build`     | Type-check (`tsc -b`) and build to `dist/`      |
| `npm run preview`   | Serve the production build locally              |
| `npm run typecheck` | TypeScript project build only                   |

## API proxy and environment

The browser always calls the same origin at `/api/v1`:

- In development, Vite proxies `/api` to `http://localhost:4000` (`changeOrigin`),
  so the HttpOnly session cookie stays same-origin.
- Use `http://localhost:5173` to open the app. The backend validates the request
  `Origin`; the `127.0.0.1` spelling of the same dev server is rejected with
  `403 Request origin is not allowed.`
- `VITE_API_BASE_URL` is optional and defaults to `/api/v1`. Copy `.env.example`
  to `.env` only when pointing a separately hosted build at another origin.

Authentication uses the session cookie: every request is sent with
`credentials: 'include'`. The frontend never reads or stores tokens. A `401`
from any request clears local auth state and returns the user to `/admin`.

## Routes

| Route                    | Access        | Screen                                                     |
| ------------------------ | ------------- | ---------------------------------------------------------- |
| `/`                      | Public        | Redirects to `/admin`                                      |
| `/admin`                 | Signed out    | Sign in (redirects to `/admin/home` when signed in)        |
| `/admin/home`            | Authenticated | Dashboard with five workspace cards                        |
| `/admin/dashboard`       | Authenticated | Alias of `/admin/home`                                     |
| `/admin/customers`       | Authenticated | Customer Master (UI preview)                               |
| `/admin/suppliers`       | Authenticated | Supplier Master (UI preview)                               |
| `/admin/weavers`         | Authenticated | Weaver Master — name, add and archive saved to the API     |
| `/admin/third-parties`   | Authenticated | Third-Party Master (UI preview)                            |
| `/admin/financial-years` | Authenticated | Financial Year master (UI preview)                         |
| `/admin/weavers-sarees`  | Authenticated | Weavers Sarees entry screen (local preview)                |
| `/admin/inventory`       | Authenticated | Inventory list and add saree                               |
| `/admin/accounts`        | Authenticated | Accounts & Billing — New Bill and History tabs             |
| `/print/bills/:id`       | Authenticated | Saved bill as the Account 1 invoice, outside the admin shell |
| any other path           | Public        | 404 page                                                   |

`RequireAuth` holds a session-check screen while `GET /auth/me` resolves, so
protected content never flashes before the redirect. `PublicOnly` keeps a
signed-in user out of the sign-in screen.

## What each screen does

- **Sign in** — username/password with visible validation, show/hide password,
  generic invalid-credentials and rate-limit messages, and a network error state
  when the backend is unreachable. A demo-credentials hint appears only in
  development builds; authentication is always performed by the backend.
- **Dashboard** — five workspace cards (Masters, Weaver Details, Inventory,
  Accounts & Billing, Sarees Entry) plus an overview band with the business name,
  the fixed financial-year label and the two billing ledgers. No charts.
- **Masters** — Customer, Supplier, Third-Party and Financial Year pages are
  layout previews: the grid and form work, but nothing is saved and each page says
  so. **Weaver Master** is wired to the contract for name, add and archive;
  W-series IDs are server-generated and read-only, and archiving is a soft delete
  so inventory references are kept. The extra screenshot fields (Short Code,
  State, State Code, Opening Balance, Address, Advance rows) are preview-only
  until the owner confirms the weaver schema. The top bar's financial-year label
  is a UI constant for now.
- **Sarees Entry** — local entry grid for weaver sarees with weaver selection,
  brand/item names, quantity, HSN-style code and a per-row local image preview.
  Entries are not sent to the backend yet.
- **Inventory** — paginated list with internal S ID, saree name, HSN code, amount
  and weaver; debounced search. Add modal validates a non-negative amount with at
  most 2 decimals and requires an active weaver. If no active weaver exists, the
  page and modal link to `/admin/weavers` and offer a refresh. HSN is stored and
  submitted as text so leading zeros survive. There is no edit/delete because the
  frozen contract defines only `GET` and `POST` for inventory.
- **Accounts & Billing** — two tabs. **New Bill** validates customer details,
  prefills lines from active inventory, previews discount/tax totals, and saves an
  idempotent bill under `ACCOUNT_1`. **History** shows the per-account ledgers and
  view/reprint actions. Client-facing names (`SP. Arul Baalaji Silks`,
  `Sri Laxmi Traders`) are display labels only — requests and records keep
  `ACCOUNT_1` / `ACCOUNT_2`. Account 2 issuance stays disabled until its invoice
  sample is configured; its separate ledger is visible and empty.
- **Print** — `/print/bills/:id` loads the saved bill snapshot and renders the
  Account 1 invoice outside the admin chrome, with print and back actions.

## Project structure

```
src/
  app/         AuthProvider, route guards, App routes, entry
  components/  shell (sidebar/topbar), UI primitives, icons
  features/    billing (new bill form, inventory picker, history, totals)
  pages/       login, home, masters, sarees, inventory, accounts, 404
  print/       snapshot-driven Account 1 invoice and print styles
  lib/         typed API client, contract types, billing math, formatting, hooks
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

- Customer, Supplier, Third-Party and Financial Year masters and the Sarees Entry
  screen are UI previews; they do not persist yet. The top-bar financial year is a
  fixed label, not data from the Financial Year master.
- The Weaver Master persists only the name. Its extra fields and advance rows are
  preview-only until the weaver schema is confirmed.
- Inventory supports add/list only — no edit or delete, by contract.
- Account 2 cannot issue bills until its invoice template is configured.
- Archived weavers cannot be restored from the UI.
- No offline/demo mode: real data needs the backend. The UI shows an error state
  and retry actions when requests fail.
- There is no in-repo automated test suite. This build was verified with
  `npm run build`, a 52-check Playwright pass against mocked API responses
  (guards, masters, inventory, billing, print, responsive), and a 24-check live
  pass against the running backend (sign-in, every route, live weaver
  add/rename/archive, inventory load, both ledgers and reprinting a saved
  invoice). The only expected failure recorded was the initial `401` session
  probe before sign-in.
