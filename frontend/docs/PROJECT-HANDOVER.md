# Project Handover Dossier — Billing Software for Print Media

## 1. Architecture Summary
- **Stack:** React `19.3.1`, Vite `8.4.0`, React Router `7.18.7`, Axios `1.21.1`, Recharts `3.11.3`, Lucide React `1.85.0`, `jsPDF` `4.2.1` + `jspdf-autotable` `5.0.9`.
- **Code Style:** 100% JavaScript/JSX + Pure CSS3 (`301` paired `.jsx`/`.css` screen, layout, and component modules). Zero TypeScript, Tailwind CSS, Bootstrap, or Material UI.
- **Directory Layers (`src/`):**
  - `api/` — `apiConfig.js`, `apiEndpoints.js`, `apiClient.js`, `apiInterceptors.js`, `apiErrorHandler.js`, `apiResponseHandler.js`
  - `providers/` — `dataProvider.js`, `mockDataProvider.js`, `httpDataProvider.js`
  - `storage/` — `storageKeys.js`, `storageValidation.js`, `storageMigration.js`, `storageService.js`
  - `models/` — JSDoc entity contracts (`client`, `publisher`, `order`, `releaseOrder`, `invoice`, `receipt`, `employee`, `voucher`, `report`)
  - `adapters/` — 11 bidirectional DTO mappers (`auth`, `company`, `client`, `publisher`, `order`, `releaseOrder`, `invoice`, `recovery`, `payroll`, `voucher`, `report`)
  - `services/` — 80+ domain services + Phase 12 canonical document/PDF/export pipeline (`src/services/documents/`) + Phase 13 unified gateways (`sessionService`, `permissionService`, `fileService`, `printMediaOrderService`, `electronicMediaOrderService`, `clientInvoiceService`, `reportService`)
  - `hooks/` & `context/` — `AuthContext`, `CompanyContext`, `AppContext`, `ToastContext`, `useApi`, `useApiQuery`, `useApiMutation`, `usePermissions`, `useDebounce`, `usePagination`
  - `routes/` & `components/` — Lazy-split React Router configuration (`AppRouter.jsx`), `ErrorBoundary`, `PageLoader`, `NotFoundPage`

## 2. Backend Developer Handover Checklist (ASP.NET Core Web API)

Complete integration blueprints are maintained in:
- [API Contract Specification](API-CONTRACT.md)
- [Backend Integration Guide](BACKEND-INTEGRATION.md)
- [API Endpoint Matrix](API-ENDPOINT-MATRIX.md)
- [Data Models & DTO Adapters](DATA-MODELS.md)
- [LocalStorage Persistence Mapping](LOCALSTORAGE-MAPPING.md)
- [Authentication & Security Guide](AUTHENTICATION-INTEGRATION.md)
- [Entity Relationships](ENTITY-RELATIONSHIPS.md)
- [OpenAPI 3.0 Draft](openapi-draft.yaml)

### Critical Rules Confirmed for Backend Implementation
1. **Tenancy Scope Enforcement:** Validate `X-Company-Id`, `X-Branch-Id`, and `X-Financial-Year-Id` against authenticated user claims on every controller endpoint.
2. **Authoritative Monetary & Numbering Control:** SQL Server `decimal(18,2)` arithmetic, GST split (`CGST`/`SGST`/`IGST`), Print (`Cols × CM`) & Electronic (`Duration`/`Spot`) totals, allocation bounds, and serialized document numbers (`Order`, `RO`, `ClientBill`, `SupplierBill`, `Receipt`, `Voucher`) must be calculated and locked server-side inside database transactions.
3. **Immutability & Concurrency:** Return `rowVersion` / `ETag` (`If-Match` -> `409 Conflict`). Reject direct edits/deletions on finalized invoices or posted vouchers; expose explicit Cancellation or Reversal Voucher workflows.
4. **Idempotency & Safe Retries:** Honor `Idempotency-Key` headers on Invoice/RO/Receipt/Voucher/Payroll creates and posts; never expect client auto-replay of `POST`/`PUT`/`DELETE` after `401`.
5. **Upload Hygiene:** Validate MIME/size and store binary creatives, RO tear-sheet proofs, vendor PDFs, logos, and signatures safely outside web roots or behind authorized blob endpoints.
6. **Module Connectivity Priority:** Connect `authService`, `companyService`, `accountService`, `locationService`, `orderService`/`printMediaOrderService`/`electronicMediaOrderService`, `releaseOrderService`, `clientBillService`/`clientInvoiceService`, `publisherBillService`/`channelBillService`, `recoveryService`, `voucherService`, `payrollService`, `documentService`, and `reportService`.
