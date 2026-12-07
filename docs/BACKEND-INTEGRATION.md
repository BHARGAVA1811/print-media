# Backend Integration Guide (React Frontend -> ASP.NET Core Web API)

## 1. Mode Architecture (`mock` vs `api`)

The frontend abstracts persistence behind `src/providers/dataProvider.js`:
- **`VITE_API_MODE=mock` (Default):** Executes `mockHandler` functions against `LocalStorage` (`pm_billing_*`) and `IndexedDB` binary stores. Every module runs completely offline without any backend.
- **`VITE_API_MODE=api`:** Executes `httpHandler` functions against ASP.NET Core Web API (`VITE_API_BASE_URL`). Failed HTTP requests **never** fall back silently to mock data and **never** overwrite local mock storage with fake successes.

## 2. Step-by-Step Guide to Connect an ASP.NET Core Backend

1. Copy `.env.example` to `.env.local` (git-ignored):
   ```dotenv
   VITE_API_MODE=api
   VITE_API_BASE_URL=https://localhost:7001/api/v1
   VITE_API_TIMEOUT=30000
   VITE_APP_NAME=Billing Software for Print Media
   VITE_ENABLE_API_LOGGING=true
   ```
2. Configure CORS on ASP.NET Core (`Program.cs`) allowing your Vite origin (`http://localhost:5173`), exposed headers (`Content-Disposition`, `ETag`), custom context headers (`X-Company-Id`, `X-Branch-Id`, `X-Financial-Year-Id`, `X-Correlation-Id`, `Idempotency-Key`, `If-Match`), and `AllowCredentials()` if using HttpOnly refresh cookies.
3. Implement ASP.NET Core `UseExceptionHandler` returning RFC 7807 `ProblemDetails` / `ValidationProblemDetails` with `400/409/422` status codes.
4. Implement single-flight JWT refresh (`POST /api/v1/auth/refresh`) and role/permission claim middleware (`IAuthorizationPolicyProvider`).
5. Implement server-side sequential numbering (`OrderNumber`, `RoNumber`, `BillNumber`, `ReceiptNumber`, `VoucherNumber`) inside serialized SQL transactions (`UPDLOCK`/`SERIALIZABLE` or sequence table) per `(CompanyId, BranchId, FinancialYearId)` — ignoring or validating any client-supplied preview number.

## 3. Recommended ASP.NET Core Controller Folder Structure

```text
PrintMediaErp.Api/
├── Controllers/
│   ├── AuthController.cs              -> /api/v1/auth/*
│   ├── ContextController.cs           -> /api/v1/companies/*, /favorites
│   ├── DashboardController.cs         -> /api/v1/dashboard/*
│   ├── BillingMastersController.cs    -> /api/v1/billing/masters/*
│   ├── AccountMastersController.cs    -> /api/v1/accounts/masters/*
│   ├── PlacesController.cs            -> /api/v1/admin/places/*
│   ├── OrdersController.cs            -> /api/v1/billing/order-forms/*
│   ├── ReleaseOrdersController.cs     -> /api/v1/billing/release-orders/*
│   ├── ClientBillsController.cs       -> /api/v1/billing/client-bills/*
│   ├── SupplierBillsController.cs     -> /api/v1/billing/publisher-bills/* & channel-bills/*
│   ├── RecoveryController.cs          -> /api/v1/billing/recovery/*
│   ├── PayrollController.cs           -> /api/v1/payroll/*
│   ├── VouchersController.cs          -> /api/v1/accounts/vouchers/*
│   ├── AccountingReportsController.cs -> /api/v1/accounts/ledgers/* & reports/*
│   └── DocumentsController.cs         -> /api/v1/documents/*
```

## 4. Upload, Concurrency & Idempotency Expectations

- **Multipart File Uploads (`src/services/fileService.js`):** Uploads (`POST .../attachments`) send `multipart/form-data` with validation of file extension/MIME/max size on both client and server. Never serve uploaded SVG/HTML inline without `Content-Disposition: attachment` or sanitized storage URLs.
- **Optimistic Concurrency:** Editable entities include `rowVersion` (`[Timestamp]` / `byte[]` base64 or ETag). `PUT`/`POST` updates attach `If-Match` and expect HTTP `409 Conflict` when stale.
- **Idempotency Keys:** Invoice issuance, RO issuance, Receipt posting, Voucher posting/reversal, and Payroll batch runs pass `Idempotency-Key`. Server stores `(UserId, Route, IdempotencyKey)` outcomes for at least 24 hours to prevent double-billing on slow networks.

## 5. Backend Engineering Confirmation Checklist

Before switching production traffic to ASP.NET Core, backend engineering must confirm:
- [ ] All company/branch/FY scoping enforced from validated user membership claims + `X-Company-Id` verification (preventing IDOR).
- [ ] All financial totals, GST splits (`CGST`/`SGST`/`IGST`), TDS, rounding, and RO billable eligibility recalculated & verified server-side.
- [ ] `POST`/`PUT`/`PATCH`/`DELETE` routes protected by role & granular permission policies rather than trusting frontend button visibility.
- [ ] Database constraints guarantee unique document numbers and reject modifying or deleting finalized/posted records (reversal vouchers required instead).
- [ ] One-time migration importer implemented for exporting demo/pilot `LocalStorage` data into SQL Server cleanly.
