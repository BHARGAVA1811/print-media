# Billing Software for Print Media

Enterprise Print & Electronic Media Agency Billing, Release Order, Payroll, and Financial Accounting frontend built with **React JS + Vite**, **JavaScript/JSX**, and **Pure CSS3**.

## Current Phase Status

- **Phase 1 (Complete):** Project initialization, 27-folder enterprise architecture, pure CSS3 design tokens, reusable UI component library, Axios-compatible service contracts, and `docs/requirements-matrix.md`.
- **Phase 2 (Complete):** Global design system (`#2563EB`, `#0F172A`, `#F5F7FB`, `Inter`), split-screen Login (`admin` / `Admin@123`), Company Selection (Indian Financial Years `2024–2025` through `2027–2028`), `MainLayout`, collapsible `Sidebar`, sticky `Header` with Global Search & Profile modals, `Breadcrumb`, `Footer`, and protected routing.
- **Phase 3 (Complete):** Executive Dashboard (`DashboardHeader`, `DashboardFilters`, 8 calculated `KPICard`s, 4 Recharts charts, `QuickActions`, operational tables) and user-scoped `Favorites` module with reordering and `AddFavoriteModal`.
- **Phase 4 (Complete) — All 12 Master Modules:**
  - **Billing Masters (`src/pages/billing/masters/`):** `PublicationChannelList/Form`, `PositionsList/Form`, `EditionsList/Form` (dynamic Edition/Programme label), and `LanguagesList/Form`.
  - **Account Masters (`src/pages/accounts/masters/`):** `AccountGroupsList/Form` (Table + Hierarchical Tree View + cycle checks), `AccountsList/AccountForm/AccountDetails` (5 organized form sections, Branch Permissions, FY-scoped Opening Balances, collapsible Legacy Tax Info), and `GSTINUpdation` (format validation + Demo parse preview).
  - **Administration Places (`src/pages/admin/places/`):** `CountriesList/Form`, `StatesList/Form`, `DistrictsList/Form`, `CitiesList/Form`, and `AreasList/Form` (proposed modern UI replacing legacy p.33 HTTP 404).
  - **Master Infrastructure:** Reusable `MasterPageHeader`, `MasterFilters`, `MasterDataTable`, `FormSection`, `FormActions`, `exportCsv.js`, non-destructive LocalStorage migration (`mockDataService.js`), and duplicate/dependency validation across all 9 services.
- **Phase 5 (Complete) — Order Forms (Print Media & Electronic Media):**
  - **Print Media (`src/pages/billing/order-forms/print-media/`):** `PrintOrdersList`, `PrintOrderForm` (Multi-publication entry builder, dependent Publisher → Publication → Edition/Position & Language masters, IndexedDB Design File upload/preview), and `PrintOrderDetails` with print-friendly layout.
  - **Electronic Media (`src/pages/billing/order-forms/electronic-media/`):** `ElectronicOrdersList`, `ElectronicOrderForm` (Multi-telecast entry builder, Channel Account → Channel → Spot + Programme compatibility checks, configurable `Per Second` / `Per 10 Seconds` / `Per Spot` pricing), and `ElectronicOrderDetails`.
  - **Order Engine & Protection:** Monotonic non-reusable order numbering (`orderNumberService.js`), Release Order dependency locks, Draft deletion & Confirmed cancellation modal, Duplication as Draft, and pure unit-tested `orderCalculationUtils.js`.
- **Phase 6 (Complete) — Release Orders, Diaries & Reports:**
  - **Print & Electronic ROs (`src/pages/billing/release-orders/print-media/`, `electronic-media/`):** Dual creation (`Method A: From Order Form` + `Method B: Direct RO`), automatic partial/full Order Form release progress sync, Print independent Publisher dimensions, Electronic `From–To` telecast windows + overnight flag, Draft/Issue/Duplicate/Cancel protection, and dual-audience A4 `RODocumentPreview` (Publisher Confidential Copy vs Internal Agency Copy).
  - **Operational Diaries (`src/pages/billing/release-orders/diary/`):** `PrintMediaDiary` (Bulk Mark Published, Proof upload, Bill-to-Client direct invoicing handoff) & `ElectronicMediaDiary` (Telecast / Not Telecast / Reschedule with audit history + Bill-to-Client handoff).
  - **Reports (`src/pages/billing/release-orders/reports/`):** `PrintRODiaryReport`, `ElectronicRODiaryReport` (date-grouped outputs + CSV/Print), and `ElectronicRORegister` (expandable spots + non-double-counted header totals).
- **Phase 7 (Complete) — Client Bills Module:**
  - **Print & Electronic Client Bills (`src/pages/billing/client-bills/print-media/`, `electronic-media/`):** Multi-RO selection from executed (`Published` / `Telecast`) unbilled Release Orders, auto-fetched client GST/address/credit snapshots, read-only Previous Due (Electronic), paise-accurate `clientBillCalculationUtils.js` (no design-charge double-counting, percentage/fixed discounts, CGST+SGST vs IGST vs Exempt), monotonic non-reusable bill numbering, Draft vs Issued vs Cancelled lifecycle protection, and receipt-allocation payment tracking.
  - **Canonical A4 Invoice Preview, Print & Selectable-Text PDF (`ClientInvoiceDocument`, `invoiceDocumentService.js`):** Shared view-model powering Preview, Browser Print, Batch Print, and `jspdf` + `jspdf-autotable` PDF downloads with `DRAFT`/`CANCELLED` watermarks and Indian Rupees-in-words.
  - **Client Bill Reports (`src/pages/billing/client-bills/reports/`):** `PrintBillsForClient` (batch print & batch PDF), `PrintClientBillsPending` (Print Client Bill Register), and `ElectronicClientBillsPending` (As-On-Date unbilled Telecast snapshot), plus synced Dashboard KPIs and RO Billing Status links.
- **Phase 8 (Complete) — Publisher Bills & Channel Bills Module:**
  - **Print Publisher Bills & Electronic Channel Bills (`src/pages/billing/publisher-bills/print-media/`, `electronic-media/`):** Executed RO entry fetching (`Published` / `Telecast` not yet vendor-billed), Expected vs Actual Cost Variance with mandatory reasons, sequential Print Trade + Additional Discounts (`AFTER_TRADE` or `GROSS`), Box & Postage / Misc. Charges, CGST+SGST vs IGST vs Exempt + opt-in legacy Electronic Education Cess (`0` default), Invoice Stated-Total Reconciliation check (`±₹5` note vs mismatch block), duplicate vendor invoice number protection, Draft/Recorded/Cancelled lifecycle locking, and IndexedDB original vendor invoice attachment upload/preview (`PrintMediaSupplierAttachmentsDB`).
  - **Internal Record PDF & Margin Comparison (`SupplierBillDocument`, `MarginComparison`, `supplierBillDocumentService.js`):** Canonical A4 internal vendor record document + `jspdf` selectable-text PDFs (keeping Client & Margin data strictly out of external documents) alongside consistent **tax-exclusive** Revenue vs Expected/Actual Supplier Cost margin panels.
  - **Vendor Billing Reports & Cross-Module Integration (`src/pages/billing/publisher-bills/reports/`):** `PublisherBillsPending`, `PublisherBillsRegister` (with derived Supplier/Branch `State` filter + Landscape PDF/CSV), `ChannelBillsPending` (As-On-Date Telecast snapshot), and `ChannelBillsRegister`, synced with Diary Handoffs, RO Details Vendor Billing Status badges, `QuickActions`, and Dashboard Recorded Payables & Unrecorded Supplier Cost KPIs.
- **Phase 9 (Complete) — Recovery & Accounts Receivable Module:**
  - **Recovery Dashboard & Outstanding Statement (Ranges) (`src/pages/billing/recovery/`):** Full receivables dashboard (6 dynamic KPIs, Ageing bar/donut toggle, 6-month actual receipt trend, Branch-wise & Top Clients charts, Follow-up summary, Outstanding Clients table) alongside modernized original **Outstanding Statement (Ranges)** (`Branch`, `As On Date`, `Run`, `Back`, `Add to Favorites`, advanced filters, Client-wise expandable & Invoice-wise modes, canonical A4 Print & `jspdf` PDF/CSV exports).
  - **Client Outstanding, Ageing, Follow-ups & Collection History (`src/pages/billing/recovery/`):** `ClientOutstandingList` & 6-tab `ClientOutstandingDetails` (reusing Phase 7 `ClientInvoiceDocument`), `InvoiceAgeingReport` (Due Date vs Invoice Date basis + configurable buckets), `CollectionFollowUps` & `CollectionFollowUpDetails` (with `FollowUpActivityTimeline` & `PaymentReminderModal` drafts), and read-only `CollectionHistory` ledger synced with `cashReceipts` & `receiptAllocations`.
  - **Cross-Module Integration:** Added Recovery actions & overdue indicators in Print & Electronic Client Bills, `"Recovery & Receivables Overview"` in Client Master `AccountDetails`, and `Pending collection follow-ups` + Recovery Quick Actions on the main Dashboard.
- **Phase 10 (Complete) — Payroll, Attendance, Leave & Holidays Module:**
  - **Core Legacy & Modern HR/Leave Scope (`src/pages/payroll/`):** `PayrollDashboard`, shared Employee Master (`EmployeeList`, `EmployeeForm`, `EmployeeDetails` backed by `db.executives`), `DailyAttendance`, `MonthlyAttendance` matrix, `AttendanceReport`, `LeaveManagementDashboard`, `LeaveApplicationList`, `LeaveApplicationForm` (legacy `Leave Creation` fields preserved), `LeaveApproval` (legacy `Leave Approval` + drawer/history + ledger deductions/reversals), `LeaveBalanceReport`, `LeavePolicyList/Form`, `OptionalHolidayApplicationList/Form`, `OptionalHolidayApproval`, `HolidayCalendar`, and `PayrollReports`.
  - **Optional Isolated Salary Processing Demo (`salaryModuleEnabled`, Disabled by Default):** Toggleable demonstration mode covering `SalaryStructureList/Form`, `EmployeeSalaryAssignment`, `SalaryProcessing`, `PayrollRunDetails`, and `PayslipList/Details` (`jspdf` payslips with `DRAFT`/`DEMONSTRATION` watermarks; never writes Accounts Vouchers or bank disbursements).
- **Phase 11 (Complete) — Accounts, Vouchers, Ledgers, Books & GST Registers Module:**
  - **Double-Entry Vouchers (`src/pages/accounts/vouchers/`):** `AccountsDashboard`, `VouchersDashboard`, `VoucherList` (All Vouchers), `VoucherDetails` (with A4 Printable/PDF `VoucherDocument` & timeline), `CashReceiptList/Form` (with `InvoiceAllocationModal`), `BankDepositList/Form` (contra Cash-to-Bank rule blocking same-account transfers and excluding contra income), `CashPaymentList/Form` (insufficient cash balance warning/block + optional `BillAllocationModal`), and `BankPaymentList/Form` (conditional Cheque/UTR modes + `BillAllocationModal`), with `Draft` isolation, `Post Voucher`, and immutable `Reverse Voucher` workflows.
  - **Financial Reports, Ledgers & GST Registers (`src/pages/accounts/financial-reports/`, `ledgers/`, `registers/`):** `BankBook`, `CashBook`, `DayBook` (expandable Dr/Cr lines), `TrialBalance` (Dr = Cr check + CSV/PDF), `AccountsLedger` (separate multi-account statements & voucher drill-down), `GroupAccountsLedger` (subgroup-deduped hierarchical consolidation), `GSTRegisterPrintMedia`, and `GSTRegisterElectronicMedia` (mixed-media line proration without historical tax recalculation), plus optional feature-flagged statements (`ProfitAndLoss`, `BalanceSheet`, manual `BankReconciliation` behind `advancedReportsEnabled = false`).
  - **Account Masters Extensions (`src/pages/accounts/masters/`):** Reuses Phase 4 `AccountGroup`, `Account`, and `GSTINUpdation` while adding `GSTINUpdateHistory`, `AccountsMastersDashboard`, and live posted balances & ledger transaction views on `AccountDetails`.
- **Phase 12 (Complete) — Professional Document Templates, Viewer, Printing, PDF & Export System:**
  - **Canonical Document Pipeline (`src/services/documents/`):** Unified `Business Record -> documentAdapterService -> CanonicalDocumentRenderer -> DocumentViewer -> Print / PDF / CSV & Excel (.xlsx)` architecture supporting 27 document types (Orders, Release Orders with confidential `Publisher Copy` vs `Internal Agency Copy`, Client Invoices, Credit/Debit Notes, Publisher & Channel Bills, Recovery Receipts in A4/A5, Vouchers, HR Payslips & Reports, Financial Books, Ledgers, and Media GST Registers).
  - **Templates, Settings & Exports (`src/pages/settings/documents/DocumentSettings.jsx`, `src/pages/documents/DocumentPreviewPage.jsx`):** Three cohesive CSS3 templates (`Corporate Blue`, `Minimal Monochrome`, `Modern Accent`), per-company Branding/Logo/Signature/Margins/Bank/Terms persistence, Zoom/Fit/Fullscreen/Multi-page `@media print`, lazy-loaded searchable `jsPDF` vectors with sanitized filenames, formula-safe CSV exports, and pure-JS OOXML `.xlsx` Excel workbooks. See [Document System Guide](docs/DOCUMENT-SYSTEM.md).
- **Phase 13 (Complete) — Backend API Integration Preparation & Frontend Architecture Standardization:**
  - **Environment, Centralized API & Data Provider (`src/api/`, `src/providers/`, `.env*.example`):** Dual-mode `VITE_API_MODE=mock|api` switcher (`mock` default offline mode; zero silent fallback on failed `api` mode), trusted-origin-only JWT/Context headers (`X-Company-Id`, `X-Branch-Id`, `X-Financial-Year-Id`, `X-Correlation-Id`), single-flight token refresh without replaying unsafe financial `POST`/`PUT`/`DELETE` mutations, RFC 7807 ASP.NET Core `ProblemDetails` & `ValidationProblemDetails` field-level normalization, `Idempotency-Key` & `If-Match` concurrency helpers, and multipart `FormData` upload handling.
  - **Centralized Storage, Models, Adapters & Standardized Gateways (`src/storage/`, `src/models/`, `src/adapters/`, `src/services/`, `src/hooks/`):** Unified `pm_billing_*` LocalStorage validation & non-destructive schema migration (`src/storage/storageService.js`), JSDoc domain models, 11 DTO adapters preserving historical amounts and timezone-safe `YYYY-MM-DD` dates, context-scoped `apiCache` invalidated on `app-context-changed` and mutations, `useApi`/`useApiQuery`/`useApiMutation`/`usePermissions`, and complete OpenAPI + ASP.NET Core integration documentation (`docs/`).
- **Phase 14 (Complete) — Final Testing, Optimization, UI/UX Polish & Delivery Readiness:**
  - **Bundle & Performance Optimization (`src/routes/AppRouter.jsx`, `src/utils/documents/pdfLoader.js`, `vite.config.js`):** Lazy-loaded all 130+ application screens via `React.lazy`/`Suspense` and deferred `jsPDF` + `jspdf-autotable` dynamically across all 13 PDF services, cutting main JS entry size from `3,149.39 kB` down to `953.99 kB` (`222.70 kB` gzip) and isolating PDF dependencies (`vendor-pdf`).
  - **Resilience, Accessibility & Security Hygiene (`ErrorBoundary`, `NotFoundPage`, `Login.jsx`, `global.css`, `Modal.jsx`):** Added multi-level React `ErrorBoundary` recovery UI, clean `404` route screen, `isMockApiMode()` guard hiding demonstration credentials in API builds, keyboard `:focus-visible` outlines, and ARIA `aria-labelledby` modal semantics.
  - **Delivery & Testing Suite (`tests/e2eWorkflows.test.js`, `vercel.json`, `netlify.toml`, `docs/`):** Executed 47 automated tests across 10 suites (`oxlint` 0 errors/warnings on 516 files, `npm audit` 0 vulnerabilities, chunked `vite build` & `vite preview` HTTP 200 verification) alongside complete Demo, User, Deployment, Handover, Limitations, Test Report, and Changelog docs.

## Backend Integration Mode (`mock` vs `api`)

- Copy `.env.example` to `.env.local` to customize API settings.
- Keep `VITE_API_MODE=mock` for offline demonstration using LocalStorage (`pm_billing_*`) and IndexedDB.
- Set `VITE_API_MODE=api` and `VITE_API_BASE_URL=https://localhost:7001/api/v1` (or your ASP.NET Core server URL) when integrating with a live backend. See [Backend Integration Guide](docs/BACKEND-INTEGRATION.md) and [API Contract](docs/API-CONTRACT.md).

## Demonstration Credentials

- **Username:** `admin`
- **Password:** `Admin@123`

> **Note:** Frontend demonstration only—no backend, database, or live GST portal verification is included. Designed for future ASP.NET Core Web API integration via `src/services/apiClient.js`.

## Getting Started

```bash
npm install
npm run dev
```

*(In Windows PowerShell if `npm.ps1` execution policy is restricted, run `cmd /c "npm run dev"`.)*

### Verification Commands

```bash
cmd /c "npm run lint"
cmd /c "npm test"
cmd /c "npm run build"
```

## Documentation

- [Requirements Matrix & Clarification Log](docs/requirements-matrix.md)
- [Business Rules & Demonstration Assumptions](docs/BUSINESS-RULES.md)
- [Document System Guide](docs/DOCUMENT-SYSTEM.md)
- [API Contract Specification](docs/API-CONTRACT.md)
- [Backend Integration Guide (ASP.NET Core)](docs/BACKEND-INTEGRATION.md)
- [API Endpoint Matrix](docs/API-ENDPOINT-MATRIX.md)
- [Data Models & DTO Adapters](docs/DATA-MODELS.md)
- [LocalStorage Persistence Mapping](docs/LOCALSTORAGE-MAPPING.md)
- [Authentication & Security Guide](docs/AUTHENTICATION-INTEGRATION.md)
- [Entity Relationships](docs/ENTITY-RELATIONSHIPS.md)
- [OpenAPI 3.0 Draft Specification](docs/openapi-draft.yaml)
- [Client Demonstration Guide](docs/CLIENT-DEMO-GUIDE.md)
- [User Guide](docs/USER-GUIDE.md)
- [Deployment Guide](docs/DEPLOYMENT-GUIDE.md)
- [Final Test Report](docs/FINAL-TEST-REPORT.md)
- [Known Limitations](docs/KNOWN-LIMITATIONS.md)
- [Project Handover Dossier](docs/PROJECT-HANDOVER.md)
- [Changelog](docs/CHANGELOG.md)
