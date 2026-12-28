# HeritageSetu Frontend

React + Vite + modular CSS frontend foundation for HeritageSetu (ODOP & Cultural Heritage Marketplace — Hack Uttar Pradesh 2026).

---

## 1. Local Setup Commands

Run commands from the repository root (`heritagesetu/`) using `--prefix frontend`, or from inside `frontend/`:

```bash
cd frontend
npm ci
npm run dev
```

Available scripts:

- `npm ci` — clean install dependencies from `frontend/package-lock.json`
- `npm run dev` — start the local Vite dev server (default `http://localhost:5173`)
- `npm run build` — verify production bundle compilation to `frontend/dist/`
- `npm run lint` — run ESLint (`eslint .`) across all JS/JSX files
- `npm run preview` — preview the production build locally

---

## 2. Environment Configuration

Copy [frontend/.env.example](./.env.example) to `frontend/.env` when overriding local settings:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Read via [src/utils/config.js](./src/utils/config.js) (`API_BASE_URL`, `DEFAULT_REQUEST_TIMEOUT_MS`).

> **Security rule:** Every `VITE_*` variable is bundled into browser JavaScript. Never place backend JWT secrets, admin passwords, database URLs, or LLM/embedding API keys in `frontend/.env` or `frontend/.env.example`. Never commit `frontend/.env`.

---

## 3. Folder Structure

```text
frontend/
├── .env.example              # Safe public environment template (VITE_API_BASE_URL)
├── index.html                # HTML shell and HeritageSetu page title
├── package.json              # React 19, React Router 7, Vite 8, ESLint 10
├── public/                   # Static public assets
└── src/
    ├── assets/               # Brand SVG mark (heritagesetu-mark.svg)
    ├── components/
    │   ├── layout/           # PublicLayout & reusable DashboardLayout
    │   └── ui/               # Button, TextField, Card, StatusBadge, LoadingIndicator, EmptyState, ErrorState
    ├── context/              # AuthProvider (in-memory JWT session state)
    ├── features/
    │   ├── auth/             # LoginPage + registration placeholder (Amit)
    │   ├── consumer/         # Public catalog, craft/offer detail, buyer orders routes (Amit)
    │   ├── guide/            # Cultural RAG guide routes (Amit)
    │   ├── seller/           # Seller onboarding & workspace routes (Sahil)
    │   ├── admin/            # Admin moderation routes (Sahil)
    │   └── provenance/       # Public QR provenance routes (Sahil)
    ├── hooks/                # useAuth hook
    ├── routes/               # AppRoutes, ProtectedRoute, UnauthorizedPage, NotFoundPage
    ├── services/             # Fetch apiClient, ApiError normalization, authService
    ├── styles/               # Design tokens (tokens.css) & base accessibility rules (global.css)
    ├── utils/                # Runtime config helper (config.js)
    ├── App.jsx               # Root App component rendering AppRoutes
    └── main.jsx              # BrowserRouter + AuthProvider mount
```

---

## 4. Routing Conventions

Root routing lives in [src/routes/AppRoutes.jsx](./src/routes/AppRoutes.jsx) and delegates to feature-owned route modules so Amit and Sahil rarely need to touch root files:

| Path | Owner | Layout | Access | Feature Module |
|---|---|---|---|---|
| `/` | Amit | `PublicLayout` | Public | `src/features/consumer/ConsumerRoutes.jsx` |
| `/crafts`, `/crafts/:designId`, `/offers/:offerId` | Amit | `PublicLayout` | Public | `src/features/consumer/ConsumerRoutes.jsx` |
| `/orders` | Amit | `PublicLayout` | `consumer` | `src/features/consumer/ConsumerRoutes.jsx` |
| `/guide` | Amit | `PublicLayout` | Public | `src/features/guide/GuideRoutes.jsx` |
| `/login`, `/register` | Amit | `PublicLayout` (`ConsumerAuthShell`) | Public | `src/features/auth/AuthRoutes.jsx` |
| `/seller/login`, `/seller/register` | Sahil / Shared Auth | `ArtisanAuthShell` | Public | `src/features/seller/SellerRoutes.jsx` |
| `/seller/*` | Sahil | `DashboardLayout` | `seller` | `src/features/seller/SellerRoutes.jsx` |
| `/admin/login` | Sahil / Shared Auth | Standalone (`AdminLoginPage`) | Public | `src/features/admin/AdminRoutes.jsx` |
| `/admin/*` | Sahil | `DashboardLayout` | `admin` | `src/features/admin/AdminRoutes.jsx` |
| `/verify/:publicId` | Sahil | `PublicLayout` | Public | `src/features/provenance/ProvenanceRoutes.jsx` |
| `/unauthorized` | Shared | `PublicLayout` | Public | `src/routes/UnauthorizedPage.jsx` |
| `/design-system` | Shared | `PublicLayout` | Public | `src/components/ui/DesignSystemPreview.jsx` |
| `*` | Shared | `PublicLayout` | Public | `src/routes/NotFoundPage.jsx` |

Notes for adding sub-routes:

- **Sahil**: add nested seller routes inside `src/features/seller/SellerRoutes.jsx` (and pass updated `navItems` to `DashboardLayout`), nested admin routes inside `src/features/admin/AdminRoutes.jsx`, and provenance routes inside `src/features/provenance/ProvenanceRoutes.jsx`. Do not duplicate `DashboardLayout`.
- **Canonical role strings**: backend JWT responses use `'consumer'`, `'seller'`, and `'admin'`. Always use `'seller'` (never `'artisan'`) in `ProtectedRoute` `allowedRoles`.
- **QR route coordination**: frontend `/verify/:publicId` is separate from backend API paths (`GET /verify/{public_id}` and `GET /verify/{public_id}/qr`). Coordinate QR target alignment separately without modifying backend QR generation unexpectedly.
- **ESLint rule**: `.jsx` files must only export React components (`react-refresh/only-export-components`). Keep helper constants/functions in `.js` files or unexported inside `.jsx`.

---

## 5. API Client Usage

Use `apiClient` from [src/services/index.js](./src/services/index.js) (`GET`, `POST`, `PATCH`, cancellation, query params, error normalization, and binary responses):

```js
import { apiClient, ApiError } from '../../services'

// GET with query parameters and AbortSignal cancellation
const catalog = await apiClient.get('/designs/10/offers', {
  params: { max_price_inr: 2200 },
  signal,
})

// POST / PATCH (Bearer token is injected automatically when logged in)
const order = await apiClient.post('/orders', {
  items: [{ offer_id: 101, quantity: 1 }],
})

await apiClient.patch(`/admin/sellers/${publicId}/verify`, {
  status: 'approved',
  reason: 'Credentials reviewed',
})

// Non-JSON / image Blob response
const qrBlob = await apiClient.get(`/verify/${publicId}/qr`)
```

Error & status handling:

- **FastAPI 422 normalization**: `detail` arrays (`[{ loc, msg }]`) normalize into `error.message` and `error.fieldErrors` (keyed by field name, e.g. `error.fieldErrors.email`).
- **HTTP `401`**: on authenticated requests (`skipAuthHandler` false), clears the expired in-memory session and prompts re-login without redirect loops.
- **HTTP `403`**: throws `ApiError` (`code === 'FORBIDDEN'`) while keeping the active user session intact.
- **HTTP `404`, `409`, `5xx`, network offline, and `AbortError`**: normalized cleanly into `ApiError` (`status`, `code`, `fieldErrors`, `isAborted`).

---

## 6. Authentication Provider Usage

Wrap root routing with `<AuthProvider>` (already mounted in `src/main.jsx`) and read session state with `useAuth()` from [src/hooks/useAuth.js](./src/hooks/useAuth.js):

```jsx
import { useAuth } from '../../hooks/useAuth'

const {
  isInitializing,
  isAuthenticated,
  role,          // 'consumer' | 'seller' | 'admin' | null
  user,          // { email, role } | null
  sessionNotice,
  hasRole,       // (allowedRoles) => boolean
  login,         // ({ email, password, role }, { signal }) => Promise
  logout,        // (reason?) => void
} = useAuth()
```

- **In-memory prototype storage**: JWT tokens are kept strictly in React memory (not `localStorage` or `sessionStorage`). Refreshing the browser clears the session and requires signing in again.
- **UX-only guard boundary**: `<ProtectedRoute allowedRoles={[...]} />` prevents unauthorized screens from rendering in the UI and handles redirects cleanly, but all authorization enforcement still depends on backend JWT checks.

---

## 7. Reusable Component Usage

Import shared UI components from [src/components/ui/index.js](./src/components/ui/index.js) (full component guide in [src/components/ui/README.md](./src/components/ui/README.md)):

- `Button` (`variant`: `'primary' | 'secondary' | 'outline'`, `size`, `loading`, `fullWidth`, `as={Link}`)
- `TextField` (`label`, `hint`, `error`, `multiline`, `endAdornment`, `required`, `disabled`)
- `Card`, `CardHeader`, `CardBody`, `CardFooter` (`as`, `accent`: `'none' | 'gold' | 'terracotta' | 'forest'`, `padding`, `interactive`)
- `SellerStatusBadge` (`'approved' | 'pending' | 'rejected'`) and `ProductEvidenceBadge` (`'reviewed' | 'pending' | 'rejected'`) — keep seller verification strictly separate from demo product evidence without implying government certification.
- `LoadingIndicator`, `EmptyState`, `ErrorState` (with `onRetry`).

---

## 8. Design-Token Conventions

All CSS custom properties live in [src/styles/tokens.css](./src/styles/tokens.css) and base rules in [src/styles/global.css](./src/styles/global.css). Use modular CSS (`*.module.css`) referencing `--hs-*` tokens instead of hardcoded hex codes:

- Canvas ivory `--hs-color-ivory` (`#F8F3E8`), surfaces `--hs-color-surface` (`#FFFDF8`) & `--hs-color-surface-alt` (`#F2ECE0`)
- Terracotta `--hs-color-terracotta` (`#7D3528`), forest green `--hs-color-forest` (`#234638`), charcoal text `--hs-color-charcoal` (`#29231F`)
- Antique gold `--hs-color-gold` (`#BB9655`) for borders/rules/accents only; gold-toned text must use `--hs-color-gold-ink` (`#5B4115`) on `--hs-color-gold-soft` (`#F6EEDC`) for accessible contrast
- Semantic status palettes `--hs-status-{approved,reviewed,pending,rejected,info}-{bg,border,ink}`
- Keep CSS transitions/animations paired with `@media (prefers-reduced-motion: reduce)`.

---

## 9. Developer Ownership Boundaries

- **Amit** owns:
  - `src/features/consumer/` (home, craft catalog, offer comparison, buyer orders)
  - `src/features/guide/` (grounded cultural heritage RAG guide)
  - `src/features/auth/` (login and consumer registration)
  - **Designated owner of the shared frontend foundation** (`src/components/`, `src/context/`, `src/hooks/`, `src/routes/`, `src/services/`, `src/styles/`, `src/utils/`)
- **Sahil** owns:
  - `src/features/seller/` (`GET/PATCH /seller/me`, offers, seller orders, artisan registration)
  - `src/features/admin/` (pending seller & offer evidence moderation queues)
  - `src/features/provenance/` (`GET /verify/{public_id}`, QR provenance view)
- Any changes needed in shared components, layouts, API client helpers, auth context, tokens, or root routing must be coordinated with Amit to avoid merge conflicts.
