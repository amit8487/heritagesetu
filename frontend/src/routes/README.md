# HeritageSetu Routing & Layout Architecture

- **Root Router (`src/routes/AppRoutes.jsx`)**: Delegates route groups to feature modules without needing frequent root edits.
- **Route Guards & Error Pages**:
  - `ProtectedRoute.jsx` — Role-aware route guard backed by `AuthContext` (`consumer`, `seller`, `admin`). Displays a loading state while auth initializes, redirects unauthenticated users to `/login`, and sends wrong-role users to `/unauthorized` without clearing their session.
  - `UnauthorizedPage.jsx` — Accessible 403 restriction page (`/unauthorized`).
  - `NotFoundPage.jsx` — Accessible 404 fallback page (`*`).
- **Feature Route Modules**:
  - **Amit**: `src/features/consumer/ConsumerRoutes.jsx` (`/`, `/crafts`, `/crafts/:designId`, `/offers/:offerId`, `/orders`), `src/features/auth/AuthRoutes.jsx` (`/login`, `/register`), `src/features/guide/GuideRoutes.jsx` (`/guide`)
  - **Sahil (reserved feature folders)**: `src/features/seller/SellerRoutes.jsx` (`/seller`, `/seller/register`), `src/features/admin/AdminRoutes.jsx` (`/admin`), `src/features/provenance/ProvenanceRoutes.jsx` (`/verify/:publicId`)
- **Layouts (`src/components/layout/`)**:
  - `PublicLayout.jsx` — Sticky header, HeritageSetu wordmark, primary nav, responsive mobile menu drawer, footer.
  - `DashboardLayout.jsx` — Shared sidebar + mobile drawer + account/logout slot reused by both Seller and Admin dashboards.
