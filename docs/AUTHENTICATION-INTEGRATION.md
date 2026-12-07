# Authentication, Authorization & Session Security Guide

## 1. Session State & Token Handling (`sessionService.js`, `authService.js`, `apiInterceptors.js`)

- **Mock Mode (`VITE_API_MODE=mock`):** Authenticates demo credentials (`admin` / `Admin@123`) locally, storing session profile under `pm_billing_auth_user` and emitting UI session events.
- **API Mode (`VITE_API_MODE=api`):** Sends credentials via `POST /api/v1/auth/login` (never stored in `.env*` or source code). Access tokens are held safely in memory/session helpers and sent **exclusively** when `isTrustedApiUrl(config.url, config.baseURL)` returns `true`, preventing token leakage to external or third-party URLs.
- **Preferred Production Token Architecture:** Configure ASP.NET Core to issue short-lived JWT access tokens + `HttpOnly; Secure; SameSite=Lax` refresh cookies (`withCredentials` configurable cleanly on the backend).

## 2. Single-Flight Refresh & Mutation Safety

When Axios receives `HTTP 401`:
1. Auth endpoints (`/auth/login`, `/auth/refresh`) never trigger recursive refresh loops.
2. Only **one** refresh request (`refreshInFlightPromise`) runs concurrently across parallel failed `GET` requests.
3. **Critical Financial Safety Rule:** Unsafe HTTP methods (`POST`, `PUT`, `PATCH`, `DELETE`) are **never** automatically replayed after a `401` token refresh or network error (`RETRY_SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']`), eliminating accidental double-invoicing, duplicate receipts, or duplicate journal postings. Instead, expired sessions trigger `window.dispatchEvent(new CustomEvent('auth-session-expired'))`, clear protected session state cleanly, and return the user to `/login`.

## 3. Permissions Model (`permissionService.js`, `usePermissions.js`)

| Role Tier | Typical Capabilities | Backend Enforcement Requirement |
| :--- | :--- | :--- |
| `Admin` / `Manager` | All CRUD, `approve`, `finalize`, `post`, `reverse`, `delete`, `manageSettings`, `manageBranding`, `manageSignatures`, `viewInternalCommercials` | ASP.NET Core `[Authorize(Roles = "Admin,Manager")]` + Policy handlers |
| `Billing` / `Accounts` | `create`, `edit`, `cancel`, `finalize`, `post`, `reverse`, `print`, `download`, `export`, `viewInternalCommercials` | ASP.NET Core Resource/Operation authorization handlers |
| `Viewer` / `Guest` | `view` only | Reject `POST`/`PUT`/`DELETE` server-side with `HTTP 403 Forbidden` |

> **Security Note:** React route guards and disabled buttons improve UX only. ASP.NET Core controllers MUST independently authorize every action and verify `(CompanyId, BranchId)` membership on every request.
