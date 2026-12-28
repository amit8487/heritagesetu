# Context

`AuthProvider` ([AuthContext.jsx](./AuthContext.jsx)) manages authentication state for the HeritageSetu frontend:

- Calls `POST /auth/login` via `loginWithCredentials` and stores `{ token, role, email, expiresAt }` strictly in memory (no `localStorage` or `sessionStorage`). Refreshing the page clears the session and requires logging in again.
- Automatically configures `apiClient` with the active Bearer token and handles expired/unauthorized (`401`) responses by clearing the in-memory session without causing redirect loops.
- Leaves the session active when API endpoints return `403 Forbidden`.
- Wrap the router tree inside `<AuthProvider>` in `src/main.jsx`, and access via `useAuth()` (`src/hooks/useAuth.js`).
