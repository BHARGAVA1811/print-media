# LocalStorage & IndexedDB Persistence Mapping

All browser storage is centralized through `src/storage/storageService.js`, `src/storage/storageKeys.js`, `src/storage/storageValidation.js`, and `src/storage/storageMigration.js` (with `src/utils/storage.js` preserved as a compatibility facade). Zero `src/pages/` or `src/components/` files access `localStorage` or `sessionStorage` directly.

## 1. `pm_billing_*` Key Registry (`src/storage/storageKeys.js`)

| Storage Key | Managed By | Content Scope | Backend Transition Plan |
| :--- | :--- | :--- | :--- |
| `pm_billing_schema_version` | `storageMigration.js` | Current non-destructive schema version (`2`) | Local cache version only |
| `pm_billing_auth_user` | `authService.js` / `sessionService.js` | Active user profile summary (and temporary dev token in `mock` mode; avoid persistent insecure tokens in production) | Session profile hydrated from `GET /auth/me` + secure JWT / HttpOnly cookie |
| `pm_billing_remembered_username` | `authService.js` | Optional remembered login username | Keep locally as convenience UI preference |
| `pm_billing_selected_company` | `companyService.js` | Selected tenant company object | Hydrate from `GET /auth/companies` + `X-Company-Id` |
| `pm_billing_selected_fy` | `companyService.js` | Selected Indian FY object (`2026-2027`, etc.) | Hydrate from `GET /companies/financial-years` + `X-Financial-Year-Id` |
| `pm_billing_active_branch` | `companyService.js` | Selected branch name/ID | Hydrate from `GET /companies/branches` + `X-Branch-Id` |
| `pm_billing_sidebar_collapsed` | `appService.js` | UI sidebar collapsed boolean | Keep locally (or sync to user settings profile) |
| `pm_billing_favorites_<username>` | `favoritesService.js` | Per-user pinned quick-navigation tiles | Sync via `GET/POST/DELETE /favorites` |
| `pm_billing_notifications` | `appService.js` | Local UI alert list | Hydrate from backend notification feed |
| `pm_billing_agency_mock_db_v1` | `mockDataService.js` | All relational agency mock collections (masters, orders, ROs, client bills, supplier bills, receipts, payroll, vouchers, document settings, numbering counters) | **Mock-only** database — replaced completely per domain when `VITE_API_MODE=api`; exportable as JSON for one-time server seeding/migration |

## 2. IndexedDB Binary Stores

| IndexedDB Name | Service Owner | Stored Blobs | Backend API Equivalent |
| :--- | :--- | :--- | :--- |
| `PrintMediaDesignAttachmentsDB` | `attachmentService.js` | Order Form design creatives (`<= 5 MB`) | `POST /billing/order-forms/{id}/attachments` |
| `PrintMediaROProofAttachmentsDB` | `roDiaryService.js` | RO execution tear-sheet proofs | `POST /billing/release-orders/{id}/proofs` |
| `PrintMediaSupplierAttachmentsDB` | `supplierBillAttachmentService.js` | Original publisher/channel PDF/image bills | `POST /billing/publisher-bills/{id}/attachments` |

## 3. Non-Destructive Schema Safety Guarantees

- `localStorage.clear()` is **never** called anywhere in the codebase.
- `storageMigration.runNonDestructiveMigration()` only appends missing defaults or repairs corrupted envelopes while preserving every user-created `pm_billing_*` record and custom numbering sequence.
- Future server migration MUST map mock string IDs to SQL Server surrogate keys (`Id`), preserve original formatted document numbers as `LegacyNumber` / `DocumentNumber`, and seed numeric sequence tables above existing maximum counters so new server records never collide with imported numbers.
