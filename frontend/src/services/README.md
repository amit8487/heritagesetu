# Services

Shared native `fetch` HTTP client and domain API modules targeting `API_BASE_URL` (`VITE_API_BASE_URL`).

## Usage

```js
import { apiClient, ApiError } from '../services'

const data = await apiClient.get('/designs', { signal })
await apiClient.post('/orders', { items: [{ offer_id: 101, quantity: 1 }] })
await apiClient.patch(`/admin/sellers/${publicId}/verify`, { status: 'approved' })
```

- Bearer tokens and 401 expiry callbacks are wired automatically by `AuthProvider`.
- HTTP `401` on authenticated calls clears expired in-memory sessions; HTTP `403` leaves the session intact and surfaces `ApiError` (`code === 'FORBIDDEN'`).
- FastAPI `422` validation arrays are normalized into `error.message` and `error.fieldErrors`.
- Non-JSON responses (`204`, `text/*`, `image/png`, `blob`) are parsed automatically based on `Content-Type` or `responseType`.
