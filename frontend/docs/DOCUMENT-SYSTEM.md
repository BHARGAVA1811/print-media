# Phase 12 — Professional Document Templates, Preview, Print, PDF & Export System

## 1. Architecture Overview
Every printable and exportable business document follows one unified canonical flow:

`Existing Business Record` → `documentAdapterService` → `Document Template / CanonicalDocumentRenderer` → `DocumentViewer` → `Print / PDF Download / CSV & Excel Export`

- **Zero Independent Financial Math:** Document templates read saved record snapshots and totals verbatim without recalculating invoices, GST, release orders, payroll, or account balances.
- **Zero Side Effects:** Opening, zooming, switching preview templates, printing, or downloading PDFs never creates, edits, numbers, or posts transactions.

## 2. Supported Document Types (27 Normalized Slugs)
- **Orders:** `print-order`, `electronic-order` (`PrintMediaOrderDocument`, `ElectronicMediaOrderDocument`)
- **Release Orders:** `print-ro`, `electronic-ro` (`PrintMediaReleaseOrderDocument`, `ElectronicMediaReleaseOrderDocument`, with confidential `Publisher Copy` vs `Internal Agency Copy` toggle)
- **Client Billing:** `print-invoice`, `electronic-invoice`, `credit-note`, `debit-note` (`ClientInvoiceDocument`)
- **Supplier Billing:** `publisher-bill`, `channel-bill` (`PublisherBillDocument`, `ChannelBillDocument` clearly marked as internal verification records)
- **Recovery & Accounts Vouchers:** `recovery-receipt` (A4 & A5 portrait support), `cash-receipt`, `bank-deposit` (non-income contra transfer notice), `cash-payment`, `bank-payment` (`VoucherTemplateDocument`, internal ledger lines hidden unless permitted and toggled)
- **Payroll & HR (Permission & Config Gated):** `payslip` (requires `salaryModuleEnabled = true` and masks account numbers), `attendance-report`, `leave-report`
- **Financial Books, Ledgers & GST Registers:** `bank-book`, `cash-book`, `day-book`, `trial-balance`, `accounts-ledger`, `group-ledger`, `outstanding-statement`, `gst-register-print`, `gst-register-electronic`

## 3. Shared Components (`src/components/documents/`)
- **Layout Primitives:** `DocumentPage`, `DocumentHeader`, `DocumentFooter`, `DocumentMetadata`, `PartyDetails`, `DocumentTable`, `TaxSummary`, `DocumentTotals`, `AmountInWords`, `BankDetails`, `TermsAndConditions`, `SignatureSection`, `DocumentStatusWatermark`, `ReportDocumentActions`
- **Viewer & Preview:** `DocumentViewer`, `DocumentToolbar` (zoom `50%–150%`, Fit Width, Fit Page, Reset, Estimated Print Page navigation without fabricated pagination, Full Screen, A4/A5 & Portrait/Landscape controls, Template Switcher), `DocumentPreviewModal`, `TemplatePreview` (strictly fictional preview data)

## 4. Template Styles & Print Settings (`src/pages/settings/documents/DocumentSettings.jsx`)
Three unified visual themes powered by pure CSS3 tokens under `src/styles/documents/`:
1. **Corporate Blue** (`corporate-blue.css`) — Navy headers & soft blue summary highlights
2. **Minimal Monochrome** (`minimal-monochrome.css`) — Ink-efficient thin black/gray borders
3. **Modern Accent** (`modern-accent.css`) — Configurable primary & secondary company hex accents

Settings persist per company in LocalStorage (`db.documentSettings`) without duplicating transactional datasets. Branding uploads enforce PNG/JPEG/WebP size caps (`<= 512 KB` logo, `<= 256 KB` signature) and strictly block `.svg` / executable payloads.

## 5. Printing, PDF Generation & Spreadsheet Exports
- **Print (`printService.js` + `document-print.css`):** Dynamically injects `@page { size; margin; }`, hides navigation/toolbars via `body.is-doc-system-printing`, enables repeating `<thead>` headers on multi-page tables, and prevents row splitting (`break-inside: avoid` on `tr`, totals, and signatures). *Limitation:* browser/OS print dialogs still allow end-users to toggle browser headers/footers or hardware margins independently.
- **PDF (`pdfService.js`):** Lazy-loads `jspdf` + `jspdf-autotable` on demand and builds multi-page searchable vector PDFs directly from normalized canonical models with dynamic sanitized filenames (`Invoice_*.pdf`, `ReleaseOrder_*.pdf`, etc.). Standard built-in Helvetica vectors render currency as `Rs.` cleanly without missing `U+20B9` glyph artifacts; HTML print renders native `₹` cleanly via Inter/system fonts.
- **CSV & Excel (`exportService.js`, `csvExportUtils.js`, `excelExportUtils.js`):** Neutralizes formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`), preserves leading-zero identifiers, exports full filtered datasets (never single-page slices), and generates genuine OOXML `.xlsx` ZIP workbooks (`numeric` XML cells for amounts).

## 6. Permissions & Historical Snapshots
`documentSettingsService.getDocumentPermissions(user)` separates `View Documents`, `Print Documents`, `Download Documents`, `Export Reports`, `View Internal Commercials`, `View Payroll Documents`, `Manage Document Settings`, `Manage Branding`, and `Manage Signature Assets`. Historical company/client snapshots saved on issued invoices remain preserved cleanly during rendering. Production security & authoritative audit logging must live in ASP.NET Core Web API.


## Phase 13 API Preparation Note

Document preview, company settings, branding/signatures, and server PDF download endpoints are mapped in `API_ENDPOINTS.documents` (`src/api/apiEndpoints.js`) and `src/services/fileService.js`. When connected to ASP.NET Core Web API (`VITE_API_MODE=api`), server-rendered PDF downloads use `apiClient.downloadBlob(..., { responseType: 'blob' })`, while `VITE_API_MODE=mock` preserves 100% of the Phase 12 client-side HTML/Print/jsPDF/CSV/XLSX pipeline.
