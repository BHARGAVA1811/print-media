# API Contract Specification (ASP.NET Core Web API Integration)

> **Status Boundary:** All endpoint URLs, headers, and DTO shapes documented here are **Proposed Backend API Contracts** prepared for future **ASP.NET Core Web API** development. The frontend HTTP client, interceptors, error normalizer, response unwrapper, and DTO adapters (`src/api/`, `src/providers/`, `src/adapters/`) are **implemented** and verified in mock/controlled-adapter mode; the ASP.NET Core server and SQL Server database are **not built** in this repository.

## 1. Base Configuration & Environment Variables

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `VITE_API_MODE` | `mock` | `'mock'` uses LocalStorage/IndexedDB via `mockDataProvider`; `'api'` uses Axios HTTP via `httpDataProvider` |
| `VITE_API_BASE_URL` | `http://localhost:5000/api/v1` | Target ASP.NET Core Web API base URL |
| `VITE_API_TIMEOUT` | `30000` | Request timeout in milliseconds |
| `VITE_ENABLE_API_LOGGING` | `false` | Dev-only redacted request/response timing logs |

## 2. Standard Request Headers

Attached automatically by `src/api/apiInterceptors.js` **only** on requests targeting the configured `API_CONFIG.baseURL` origin (`isTrustedApiUrl`):

| Header | Condition | Purpose |
| :--- | :--- | :--- |
| `Authorization` | Authenticated session token exists & trusted origin | `Bearer <accessToken>` |
| `X-Company-Id` | Active company selected | Multi-company tenant scope |
| `X-Branch-Id` | Active branch selected | Branch operational scope |
| `X-Financial-Year-Id` | Active FY selected | Indian FY (`Apr–Mar`) ledger/register scope |
| `X-Correlation-Id` | Always | Unique trace ID (`req_<ts>_<rand>`) for ASP.NET logs |
| `Idempotency-Key` | Critical mutations via `withIdempotencyConfig` | Duplicate-submission protection on Invoice/RO/Receipt/Voucher/Payroll creates & posts |
| `If-Match` | Updates passing `rowVersion` / `etag` via `withConcurrencyConfig` | Optimistic concurrency verification against stale overwrites |
| `Content-Type` | JSON requests (`application/json`); omitted on `FormData` | Allows browser to generate multipart upload boundaries cleanly |

## 3. Standard Response Envelope (`src/api/apiResponseHandler.js`)

Accepted ASP.NET Core response shapes:

### Single / Standard Action Envelope
```json
{
  "success": true,
  "message": "Client bill issued successfully.",
  "data": { "id": "CB-101", "billNumber": "BHM/CB/26-27/0014", "rowVersion": "AAAAAAAAB9E=" },
  "errors": null
}
```
Raw unwrapped JSON payloads (`HTTP 200/201`) and empty `HTTP 204 No Content` responses are also handled cleanly by `normalizeHttpResponse`.

### Paginated Collection Envelope (`PagedResult<T>`)
```json
{
  "success": true,
  "data": {
    "items": [],
    "page": 1,
    "pageSize": 25,
    "totalCount": 148,
    "totalPages": 6
  }
}
```
Also accepts camelCase/PascalCase variants (`Items`, `TotalCount`, `PageNumber`, `PageSize`).

## 4. Standard Error Envelope & ASP.NET Core `ProblemDetails` (`src/api/apiErrorHandler.js`)

The frontend maps HTTP `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `502`, `503`, `504`, `ECONNABORTED`, `ERR_CANCELED`, and RFC 7807 `ProblemDetails` / `ValidationProblemDetails`:

```json
{
  "type": "https://tools.ietf.org/html/rfc7231#section-6.5.1",
  "title": "One or more validation errors occurred.",
  "status": 422,
  "detail": "GSTIN format does not match State Code 09.",
  "traceId": "00-7d1e9a4b...-01",
  "errors": {
    "ClientGstin": ["GSTIN state code mismatch."],
    "Lines[0].Amount": ["Amount must be greater than zero."]
  }
}
```
`normalizeApiError()` transforms `errors` keys into camelCase (`clientGstin`, `lines[0].amount`) so React form fields bind inline validation messages seamlessly.

## 5. Date, Decimal & Concurrency Conventions

- **Date-Only Fields (`orderDate`, `roDate`, `billDate`, `receiptDate`, `voucherDate`, `joiningDate`):** Sent as strict `YYYY-MM-DD` (`DateOnly` in ASP.NET Core) via `toApiDateOnly()`, avoiding UTC midnight day shifts.
- **Audit Timestamps (`createdAt`, `updatedAt`, `lastLogin`):** UTC ISO-8601 (`DateTimeOffset`).
- **Monetary Values:** Server stores SQL Server `decimal(18, 2)` and performs authoritative GST/TDS/rounding/balance validation. Frontend adapters pass historical persisted amounts verbatim without recalculating.
- **Unsafe Retry Rule:** `POST`, `PUT`, `PATCH`, and `DELETE` requests are **never** automatically replayed after `401` token refresh or network timeouts; only `GET` idempotent reads may resume cleanly, while mutations prompt safe user confirmation with a fresh/explicit `Idempotency-Key`.
