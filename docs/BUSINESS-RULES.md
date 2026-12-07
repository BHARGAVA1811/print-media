# Business Rules & Demonstration Assumptions

> **Scope:** Phase 1–5 frontend demonstration (`Billing Software for Print Media`). All datasets reside in centralized mock repositories and persist locally in `localStorage` (`agency_mock_db_v1`) via `mockDataService.js` using non-destructive key migration.

---

## 1. Phase 3 — Dashboard & Favorites Rules

### 1.1 Company, Branch, and Financial Year Filtering
- All KPI figures, charts, recent transaction tables, and pending task counts react dynamically to **Company**, **Financial Year**, and **Branch** header selections plus the active **Date Range** preset.
- Custom date ranges reject any range where `Start Date > End Date`.

### 1.2 Date & Currency Conventions
- UI dates display in Indian standard `DD-MM-YYYY` format (`DD/MM/YYYY` formatting helpers).
- Monetary figures use `en-IN` lakh/crore grouping (`₹1,23,456`).

### 1.3 Aging & Payment Status Rules
- **Outstanding Receivables Aging (`OutstandingAgingChart`)** buckets open client invoices relative to the active reference date: `0–30 Days`, `31–60 Days`, `61–90 Days`, `91–120 Days`, and `120+ Days`.
- Client invoice payment statuses (`Paid`, `Partial`, `Pending`, `Overdue`) derive from allocated receipts rather than hardcoded status labels.

### 1.4 Pending Tasks & Favorites Rules
- **Pending Release Orders:** Print (`Order Confirmed` / `RO Pending`) and Electronic (`Pending Approval` / `Pending Telecast`).
- **Pending Client Bills:** Release Orders marked `Published` / `Telecasted` that have not yet been invoiced (`billingStatus === 'Unbilled'`).
- **Pending Publisher Bills:** Release Orders where supplier bills have not been recorded.
- **Favorites:** Scoped per signed-in user in `localStorage`, duplicate routes prevented, supports reordering (`Move Up` / `Move Down`) and quick star toggle in `Breadcrumb`.

---

## 2. Phase 4 — Master Data Management Rules

### 2.1 Non-Destructive Schema Migration (`mockDataService.js`)
- `migrateDbNonDestructively()` preserves existing Phase 3 user/company transactions (`releaseOrders`, `clientBills`, `publisherBills`, `cashReceipts`, `bankPayments`) and merges any missing Phase 4/5 collections (`countries`, `states`, `districts`, `cities`, `areas`, `languages`, `accountGroups`, `accounts`, `accountBranchPermissions`, `accountOpeningBalances`, `publications`, `positions`, `editions`, `executives`, `orderAttachments`, `orderNumberCounters`) without wiping user edits.

### 2.2 Billing Masters (Doc p.16–18)
1. **Publications / Channels (`publicationService.js`):**
   - `Print Media` filters to accounts with `accountCategory = 'Publisher'`; `Electronic Media` filters to `accountCategory = 'Media Company'`.
   - Duplicate names under the same Publisher/Media Company and company are blocked. Delete is blocked if referenced by Positions or Editions.
   - Legacy `image34.png` anomaly: inner section header mislabeled `"Language Details"` corrected to `"Publication / Channel Details"`.
2. **Positions / Spots (`positionService.js`):**
   - Cascading hierarchy: `Media Type → Publisher / Media Company → Publication / Channel`.
3. **Editions / Programmes (`editionService.js`):**
   - Uses dynamic field labels: **Edition Name** (`Print Media`) and **Programme Name** (`Electronic Media`).
4. **Languages (`languageService.js`):**
   - Case-insensitive duplicate check across Language Names and Codes.

### 2.3 Account Masters & GSTIN Updation (Doc p.29–31)
1. **Account Groups (`accountGroupService.js`):** Supports Table & Tree views; blocks self-parent, circular hierarchies, duplicate sibling names, and deletion when sub-groups or accounts exist.
2. **Accounts (`accountService.js`):** Dual-view List/Details + 5-section Form; Branch Permissions (`All` vs `Limited`); Opening Balances scoped to `(companyId, accountId, branchId, financialYearId)` with non-negative Dr/Cr validation. Consolidates duplicate `HSN/SAC HSN/SAC` (`image66.png`) and retains `CST No`, `TIN No`, `MFL No` (`image68.png`), and `Service Tax No` inside collapsible **Legacy Tax Information**.
3. **GSTIN Updation (`gstinService.js`):** Updates underlying account record after confirmation; `Get GST (Demo)` performs local format/state/PAN parse with explicit disclaimer (no live GST portal connection).

### 2.4 Administration Places (Doc p.31–35)
- Five-level hierarchy: `Country → State → District → City → Area`. State `gstStateCode` optional; City/Area enforce 6-digit Indian PIN when `Country = India`; delete blocked on referential dependencies.
- **Areas Proposed UI:** Legacy `image73.png` (p.33) renders `HTTP 404 /Security/UnAuthorizedAccess.aspx`; Phase 4 delivers a clean **Proposed UI** (`AreasList` & `AreaForm`).

---

## 3. Phase 5 — Print & Electronic Media Order Forms Rules

### 3.1 Booking vs. Revenue Separation
- Order Forms represent **pre-release booking commitments**, not tax invoices, accounting vouchers, or release orders.
- Creating or confirming an Order Form **never** inflates Dashboard KPIs (`Total Client Billing`, `Total Collections`, `Outstanding Receivables`, `Publisher Payables`, or `Total Release Orders`) and generates zero accounting ledger postings.

### 3.2 Legacy Corrections & Configurable Fields (Doc p.3 `image4.png` & `image5.png`)
- `image4.png` erroneously titled the Print Order header card `"Release Order Details :"`. Phase 5 renames it `"Order Information"` and labels browser printouts cleanly as `"PRINT / ELECTRONIC MEDIA ADVERTISEMENT BOOKING ORDER"`.
- Legacy `Material` (Print) and `Category` (Electronic) fields remain configurable inputs with `<datalist>` suggestions rather than introducing unapproved master modules.

### 3.3 Order Numbering & Status Workflow (`orderNumberService.js`, `orderService.js`)
- Format: `<BranchCode>-<FYShortCode>-<P|E>-<0001>` (e.g., `BHM-26-27-P-0001`, `BHM-26-27-E-0001`).
- Uniqueness enforced per `(companyId, financialYearId)`. Monotonic counters (`orderNumberCounters`) guarantee **cancelled order numbers are never reused**. Final authoritative numbering will be controlled server-side by the ASP.NET Core Web API.
- Proposed statuses: `Draft`, `Confirmed`, `Partially Released`, `Released`, `Cancelled`.
  - Physical deletion allowed **only** for unreferenced `Draft` orders.
  - Cancelling a `Confirmed` order requires a mandatory cancellation reason.
  - Existing Phase 3 Release Order links (`RO-209 -> OF-01`, `RO-210 -> OF-02`) lock Branch/Client/Supplier edits, block cancellation, and block deletion of linked entries.
  - `Partially Released` and `Released` cannot be set manually by users; they derive from actual release order linkage in Phase 6.

### 3.4 Provisional Print Media Calculation Formulas (`orderCalculationUtils.js`)
> **Requires Client Confirmation:** Original measurement units (`Size Width` = Columns vs CM, `Size Height` = CM) and GST/commission exemptions on Order Forms.
- `Total Column CM = Width (Cols) × Height (CM)`
- `Base Advertisement Value = Total Column CM × Rate per Column CM`
- `Extra Amount = Base Advertisement Value × (Extra % / 100)`
- `Client Value = Base Advertisement Value + Extra Amount + Design Charges`
- `Publisher Value = Publisher Total Column CM × Publisher Rate` *(measurement and rate remain independent of client dimensions unless explicitly copied via UI button)*
- `Estimated Gross Margin = Client Value − Publisher Value` *(informational booking estimate only, not final accounting profit)*

### 3.5 Provisional Electronic Media Calculation Formulas (`orderCalculationUtils.js`)
> **Requires Client Confirmation:** Standard billing basis (`Per Second` / `Per 10 Seconds` / `Per Spot`), minimum duration rules, and category master requirements. Assumes 1 spot per telecast entry with no silent rounding.
- `Per Second`: `Base Value = Duration (sec) × Rate`
- `Per 10 Seconds`: `Base Value = (Duration (sec) / 10) × Rate`
- `Per Spot`: `Base Value = Rate`
- `Client Value = Client Base Value + Design Charges`
- `Media Company Value = Independent calculation from Media Company Duration, Rate Basis, and Rate`
- `Estimated Gross Margin = Client Value − Media Company Value`

### 3.6 Design File Storage (`attachmentService.js`)
- Validates `.pdf`, `.jpg`, `.jpeg`, `.png` up to 5 MB (configurable).
- Stores binaries locally in browser **IndexedDB** (`PrintMediaOrderAttachmentsDB`) and stores metadata in `orderAttachments` — **no large base64 strings are written into `localStorage`**, and no server upload is claimed.

---

## 4. Phase 6 — Release Orders, Operational Diaries & Reports Rules

### 4.1 Creation Methods (`ROCreationMethod.jsx`, `releaseOrderService.js`)
- **Method A — Create from Order Form (Default Recommended):** Fetches confirmed or partially released orders matching Company & authorized Branch, lets users check specific unreleased `sourceOrderEntryId` entries, blocks duplicate active release of an already-released source entry, and preserves source Order Form records unchanged.
- **Method B — Create Direct RO (`sourceType = 'DIRECT'`):** Configurable demonstration shortcut allowing standalone RO entry from active masters without generating a fake Order Form.

### 4.2 Monotonic RO Numbering (`roNumberService.js`)
- Format: `<BranchCode>-<FYShortCode>-RO-<P|E>-<0001>` (e.g., `BHM-26-27-RO-P-0001`, `BHM-26-27-RO-E-0001`).
- Uniqueness checked per `(companyId, financialYearId)`. `roNumberCounters` permanently retires issued/cancelled numbers. Backend ASP.NET Core Web API will issue authoritative concurrent numbers in production.

### 4.3 Three Independent Status Axes (`ROStatusBadge.jsx`)
1. **RO Lifecycle Status:** `Draft`, `Issued`, `Cancelled`. Drafts & Cancelled ROs never count toward `Total Release Orders` on Dashboard or Diaries.
2. **Advertisement Execution Status:**
   - Print: `Pending`, `Published`, `Cancelled`.
   - Electronic: `Pending`, `Telecast`, `Not Telecast`, `Cancelled`.
   - Scheduled dates passing do **not** auto-mark entries Published/Telecast.
3. **Billing Status:** `Not Billed`, `Partially Billed`, `Billed to Client`. Can never be manually flipped without actual invoice linkage (Phase 7).

### 4.4 Derived Order Form Release Progress (`orderService.recalculateOrderReleaseProgress`)
- Whenever an RO is issued or an unexecuted RO/entry is cancelled, source Order Form progress recalculates strictly from active Issued RO entries:
  - `0` active released entries → `Confirmed`
  - `1..N-1` active released entries → `Partially Released`
  - `N/N` active released entries → `Released`
- Manual edits cannot override `Partially Released` or `Released`.

### 4.5 Telecast Windows, Publisher Measurements & Confidential Document Preview
- Electronic RO enforces `Telecast Time From` < `Telecast Time To` unless `Overnight / Ends Next Day` is explicitly checked; spot duration (seconds) remains separate from programme broadcast window.
- Print RO retains independent `Publisher Size Width`, `Publisher Size Height`, `Publisher Total Col CM`, and `Publisher Rate`, offering an explicit `"Use Client Dimensions"` button.
- `RODocumentPreview` defaults to **Publisher / Media Company Copy** hiding Client Rates, Client Value, and Agency Margin; an explicit toggle reveals **Internal Agency Copy**. Never labeled Tax Invoice or claiming a digital signature.

### 4.6 Operational Diaries & Reports (`roDiaryService.js`, `roReportService.js`)
- Cancelling an RO or Diary entry requires a reason and is blocked if already `Published` / `Telecast` or `Billed to Client` (future credit-note / reversal workflow applies in Phase 7).
- Electronic Diary `Reschedule` preserves original scheduling history in `entry.rescheduleHistory` on the existing entry instead of creating duplicate billable rows.
- Print Diary **Bill To Client Handoff** launches Print Client Bill creation preloaded with eligible `Published` + `Not Billed` entries for a selected Client/Branch without fabricating invoices.
- **Electronic RO Register** displays one header row per RO with expandable child spots and calculates totals strictly at header level to avoid double-counting.

---

## 5. Phase 7 — Client Bills Rules & Provisional Assumptions

### 5.1 Eligible RO Entry Fetching (`clientBillService.js`, `EligibleROSelectionModal.jsx`)
- Print invoices fetch `Issued` Print RO entries with `Published` execution status; Electronic invoices fetch `Issued` Electronic RO entries with `Telecast` execution status. Billing before publication/telecast (`Pending`, `Not Telecast`, `Cancelled`) is blocked by default pending client confirmation.
- Entries already linked to another active `Issued` Client Bill cannot be billed a second time (`checkEntriesAvailability` validates both draft opens and Issue submissions).
- Combining multiple ROs for the **same Client, Company, and Branch** into one invoice is supported when tax treatments are compatible. Entries are strictly locked to source RO values.

### 5.2 Provisional Financial & Tax Calculation Engine (`clientBillCalculationUtils.js`)
- Integer paise arithmetic avoids floating-point drift across all monetary steps:
  1. `Advertisement Base Value = Σ entry.advertisementBaseValue`
  2. `Extra Charges = Σ entry.extraCharges`
  3. `Bill Value = Advertisement Base Value + Extra Charges` *(excludes Design Charges to prevent double counting)*
  4. `Design Charges = Σ entry.designCharges`
  5. `Gross Amount = Bill Value + Design Charges + Other Charges` (`Others Description` mandatory when `Other Charges > 0`)
  6. `Discount`: mutually exclusive `NONE | PERCENTAGE | FIXED` capped at `Gross Amount`; requires `Adjustment Reason` when `> 0`.
  7. `Taxable Value = Gross Amount - Eligible Pre-Tax Discount`
  8. `Tax Breakdown`: Intra-state `GST` splits configured rate equally into `CGST + SGST`; inter-state `IGST` applies full configured rate; `EXEMPT` applies `0%`. Supports line-level tax rate grouping when lines vary, and **never** applies CGST, SGST, and IGST simultaneously to the same taxable component.
  9. `Round Off`: optional standard nearest-Rupee rounding.
  10. `Grand Total = Taxable Value + Tax Amount + Round Off` *(clamped ≥ ₹0)*.
- **Confirmation Required Before Production:** Exact GST SAC codes (`998361`), place-of-supply statutory determination, pre-tax vs post-tax discount eligibility, and handling of additional charges remain provisional demonstration defaults.

### 5.3 Monotonic Client Bill Numbering (`clientBillNumberService.js`)
- Preserves seeded numbering series (`GST/{BRANCH}-{FY}/{001+}` for Print; `{BRANCH}-{FY}/E/{001+}` for Electronic) and supports custom sequence configuration.
- Draft invoices carry temporary `DRAFT-{P|E}-{FY}-##` references until **Issue**. Issued and cancelled invoice numbers remain permanently retired via `clientBillNumberCounters`. Authoritative concurrent invoice numbering MUST live in ASP.NET Core Web API in production.

### 5.4 Lifecycle, Payments & Cancellation Protection
- Lifecycle (`Draft` / `Issued` / `Cancelled`) is independent of derived Payment Status (`Unpaid` / `Partially Paid` / `Paid`, plus derived `Overdue` flag when positive outstanding exists past `Due Date`).
- `Outstanding Amount = Grand Total - Valid Allocated Receipts` (no automatic or fictional collections generated).
- Electronic **Previous Due** is displayed read-only from open invoices and NEVER added to current GST Taxable Value.
- **Drafts** are editable/deletable and do NOT reserve RO entries or inflate Dashboard receivables/billing.
- **Issued Invoices** lock header/financial/entry edits and preserve historical Client snapshots; cancelling requires a reason, blocks if any receipt allocations exist (`> ₹0`), retires the invoice number, and unlinks RO entries cleanly. Statutory Credit Notes require Phase 9/11 implementation.

### 5.5 Canonical Invoice Document & Reporting (`invoiceDocumentService.js`, `ClientInvoiceDocument.jsx`)
- Single canonical view-model renders Client Invoice Preview, `@media print` A4 Browser/Batch Print, and crisp multi-page selectable-text A4 PDFs via `jspdf` + `jspdf-autotable` (`DRAFT` and `CANCELLED` watermarks included; publisher costs and margins strictly omitted).
- **Electronic Client Bills Pending (`As On Date`):** Explicitly labeled as a current unbilled Telecast snapshot filtered by `telecastDate ≤ As On Date` since full historical invoice timeline replay requires backend audit logs.

---

## 6. Phase 8 — Publisher Bills & Channel Bills Rules & Provisional Assumptions

### 6.1 Independent Vendor Billing Workflow (`supplierBillService.js`)
- Release Orders maintain **independent** Client Billing (`Not Billed | Partially Billed | Billed to Client`) and Supplier/Vendor Billing (`Not Billed | Partially Billed | Fully Billed`) axes.
- Vendor bills cannot be recorded before execution proof (`Published` for Print RO entries, `Telecast` for Electronic RO entries), and duplicate recording for an already-linked RO entry (`publisherBillId`) is blocked at both UI modal and service validation layers.
- Multiple executed RO entries belonging to the **same Publisher / Media Company, Company, and Branch** can be combined into one Supplier Bill (even across multiple clients/campaigns — displayed in the summary table with client names, while optional client pre-filter remains available for focused reconciliation).

### 6.2 Print vs Electronic Financial Formulas & Ambiguous Legacy Fields (`supplierBillCalculationUtils.js`)
- **Print Sequential vs Gross Discounts (CL-25):** Print bills support `Trade Discount` (`NONE | PERCENTAGE | FIXED` on Gross) followed by `Additional Discount` (`NONE | PERCENTAGE | FIXED`). Configurable base defaults to `AFTER_TRADE` (`(Gross - Trade Disc) × Addl%`) with an explicit option for `GROSS` (`Gross × Addl%`), safely capped at remaining value after Trade Discount.
- **Box & Postage / Misc. Charges / Other Charges:** Print supports `Box & Postage` + `Other Charges`; Electronic supports `Miscellaneous Charges` (`Misc. Charges`) + `Other Charges`. All taxable charge additions flow into Taxable Amount using integer paise arithmetic.
- **Ambiguous Legacy `Bold/Tick` Field (CL-24):** Preserved on Print `PublisherBillForm` as an explicit optional flag/remark (`boldTickFlag` + `boldTickRemarks`) clearly marked *(Pending client clarification — informational flag, zero silent financial adjustment)*.
- **Legacy Electronic `Education Cess` (CL-26):** Preserved as an opt-in legacy tax toggle (`legacyCessEnabled`, **disabled and `₹0` by default**) on Electronic `ChannelBillForm`, never added silently under standard GST (`5%`/`12%`/`18%` CGST+SGST vs IGST vs Exempt).

### 6.3 Expected vs Actual Cost Variance & Invoice Reconciliation
- Each linked RO entry tracks immutable `expectedSupplierCost` (from RO `publisherValue`/`mediaCompanyValue`) alongside editable `actualSupplierCost` (defaulting to expected). Whenever `|Actual - Expected| > ₹0.01`, an explicit `Variance Reason` is mandatory.
- **Reconciliation Check (`SupplierBillReconciliation`):** Compares `Supplier Invoice Stated Total` (paper/PDF invoice figure) against Calculated `Net Payable`:
  - `±₹0.01`: `Matched`
  - `±₹0.02 – ±₹5.00`: `Within Tolerance` (requires an explicit Reconciliation Note before saving as Recorded)
  - `> ±₹5.00`: `Material Mismatch` (blocks recording until entry costs, discounts, charges, or taxes reconcile).

### 6.4 Attachments, Lifecycle, Duplicate Detection & Internal Margin
- **Original Vendor Invoice Attachments (`supplierBillAttachmentService.js`):** Actual PDF/JPG/PNG vendor invoice scans store binary blobs in IndexedDB (`PrintMediaSupplierAttachmentsDB`) and metadata references in LocalStorage.
- **Canonical Record Preview vs PDF (`supplierBillDocumentService.js`):** Preview and selectable-text A4 PDF (`SupplierBillDocument.jsx`) are clearly labeled **"SUPPLIER BILL RECORD (INTERNAL)"** (separate from attached vendor PDFs) and strictly exclude internal Client Billing & Margin comparisons.
- **Monotonic Internal Ref & Vendor Duplicate Check (`supplierBillNumberService.js`):** System assigns `PB-{FY}-0001+` / `CB-{FY}-0001+` (and `DRAFT-*` before recording). Vendor invoice number uniqueness is validated within `(companyId, supplierId, supplierInvoiceFY)` among non-cancelled bills.
- **Recorded Lock & Cancel Protection:** Recorded bills lock entry/financial edits (`Draft` bills are freely editable/deletable and do NOT update RO/Dashboard figures). Cancelling a Recorded bill requires a reason, blocks if any `paymentAllocations` (`> ₹0`) exist, retires the internal ref, and unlinks RO entries cleanly (`publisherBillingStatus` reverts cleanly). Production concurrency & statutory ITC/TDS/AP voucher posting require ASP.NET Core Web API (Phase 10+).
- **Consistent Tax-Exclusive Margin Comparison (`MarginComparison.jsx`):** Compares **tax-exclusive** `Client Advertisement Revenue` against **tax-exclusive** `Expected Supplier Cost` and `Actual Net Supplier Cost` (`Net Advertisement Amount`), never mixing tax-inclusive totals or claiming zero cost for unrecorded vendor bills.

### 6.5 Publisher & Channel Reports (`supplierBillReportService.js`)
- **Print – Publisher Bills Pending & Electronic – Channel Bill Pending:** Explicitly labeled as current unrecorded `Published`/`Telecast` RO entry **As-On-Date snapshots** (`executionDate ≤ As On Date`) synced from live RO execution records; legacy `Media Company` filter uses Supplier Accounts (`SUP-E1..SUP-E3`) filtered to `Electronic Media Company`.
- **Print – Publisher Bills Register & Electronic – Channel Bill Register:** Explicit `State` filter (legacy doc p.14) derives from the Supplier Account's registered `stateId` with fallback to Branch State for bills missing a supplier state, defaulting to `Recorded` bills (Drafts & Cancelled excluded by default with explicit toggle) plus Landscape A4 PDF & CSV exports.

---

## 7. Phase 9 — Recovery Module Rules & Proposed Enhancements

### 7.1 Original Requirement vs Proposed Modern Recovery Suite
- **Original Legacy Screen (Doc p.15–16):** `Outstanding Statement (Ranges)` containing `Branch`, `As On Date`, `Run`, `Back`, and `Add To Favorites` (`image31.png`, `image32.png`).
- **Proposed Modern Recovery Enhancements:** `Recovery Dashboard`, modern multi-filter `Outstanding Statement (Ranges)` (Client-wise Summary & Invoice-wise Detailed Statement), `Client Outstanding` list & 6-tab client profile, `Invoice Ageing Report` (Due Date vs Invoice Date basis + configurable buckets), `Collection Follow-ups` with activity timeline & `Payment Reminder Modal`, and `Collection History`.

### 7.2 Accounts Receivable Separation & Outstanding Calculation Engine (`recoveryCalculationUtils.js`)
- **Strict AR/AP Separation:** Recovery strictly tracks **Client Bills** (receivables) and **valid Client Receipts / Allocations / Credit Adjustments**. Publisher Bills, Channel Bills, Bank Payments, and supplier payment allocations are never mixed into Recovery balances.
- **Integer Paise Outstanding Formula:**
  $$\text{Outstanding Balance} = \text{Invoice Net Amount} - \text{Valid Allocated Receipts} (\le \text{As On Date}) - \text{Valid Credit Adjustments} (\le \text{As On Date})$$
  - `Reportable Outstanding = max(0, Outstanding Balance)`.
  - If an invoice is overpaid (`Outstanding Balance < 0`), excess credit is surfaced separately as `Overpayment Credit` rather than silently discarded.
  - Excludes `Draft` invoices and `Cancelled` invoices effective `<= As On Date`, `Draft`/`Cancelled`/`Reversed` receipt allocations, and any invoice or allocation dated after `As On Date`. Deduplicates by `allocation.id` to prevent double counting.
  - **Unapplied Client Advances:** Posted receipts minus valid allocations on those receipts are surfaced separately without silently offsetting unrelated open invoices.

### 7.3 Historical Reporting, Prior Financial Years & Opening Balances
- Active unpaid Client Bills from prior financial years are **included** across selected company & authorized branches as long as `billDate <= As On Date` (`Prior FY` tagged).
- **Ledger Opening Balance (`accountOpeningBalances`):** Surfaced distinctly on `ClientOutstandingDetails` as informational Account Master metadata — never added onto invoice totals so carried-forward invoices and opening ledger rows cannot double-count.
- **Historical `As On Date` Snapshot Limitation:** Receipts and allocations filter strictly by transaction/allocation date `<= As On Date` and cancellation/reversal timestamps where present; full mid-lifecycle audit replay requires backend event history in future ASP.NET Core Web API integration.

### 7.4 Ageing Calculation Rules & Missing Due Dates (`ageingReportService.js`)
- **Due Date Basis (Default):** `Overdue Days = max(0, diffDays(As On Date, Due Date))`. Invoices due on `As On Date` count as `Not Due / Due Today` (0 overdue days). Missing due dates map strictly to `Due Date Not Available` and are never assumed overdue.
- **Invoice Date Basis:** Computes invoice age (`diffDays(As On Date, Bill Date)`).
- Every open invoice maps into one mutually exclusive bucket (`Not Due / Due Today`, `1–30 Days`, `31–60 Days`, `61–90 Days`, `Above 90 Days`, `Due Date Not Available`), guaranteeing `Sum(Buckets) === Total Reportable Outstanding`.

### 7.5 Follow-ups, Payment Promises, Reminders & Future Accounts Integration
- **No Ledger Mutation:** Collection follow-ups, completion status, and `Promised Payment Amount` track recovery commitments only — they never generate receipts or reduce invoice balances. Completed follow-ups cannot be physically deleted.
- **Payment Reminder Modal (`paymentReminderService.js`):** Prepares single-client editable drafts (5 templates) for user review (`Copy`, `mailto:`, `wa.me/`), never sending messages or claiming delivery automatically, and never exposing another client's invoices.
- **Accounts Module & Backend Production Requirements:** Built so future Receipt Vouchers, Advance Receipts, Credit Notes, Reversals, and Opening Receivable Bills update Recovery automatically via shared services, with RBAC authorization, server-side As-On-Date ledger snapshots, and atomic receipt allocation locks enforced by ASP.NET Core Web API.

---

## 8. Phase 10 — Payroll, Attendance, Leave & Optional Salary Rules

### 8.1 Original Doc Screens (Pages 19–22) vs Proposed Modern Enhancements
- **Legacy Doc Screens Preserved (`image38.png`–`image44.png`):** `Attendance` (blank legacy pane CL-33 replaced by Proposed modern `DailyAttendance`, `MonthlyAttendance` matrix, and `AttendanceReport`), `Optional Holiday Application` (`Branch*`, `Department*`, `Employee*`, `Optional Holiday*`, `Balance`, `Save`, `Save & Add`, `Cancel`, `Add To Favorites`), `Leave Creation` (`Branch*`, `Department*`, `Employee*`, `Apply Date`, `Leave Type*`, `Leave From Date*`, `Leave To Date*`, `Reasons`, `Leave Balance`, `Leave Days/Lose of Pay`, `Address`, `Ph`), `Optional Holiday Approval`, and `Leave Approval` (`Branch*`, `Department*`, `View`, `Approved Date*`, `Remarks`, `Approve`, `Reject`).
- **Proposed Modern HR Additions:** `PayrollDashboard`, shared Employee Master directory (`EmployeeList/Form/Details` extending `db.executives` without breaking Order Forms, ROs, or Recovery), `LeaveBalanceReport`, `LeavePolicyList/Form`, `HolidayCalendar`, and `PayrollReports`.
- **Optional Salary & Payslip Demo (`salaryModuleEnabled`, disabled by default):** Isolated behind `payrollConfig.salaryModuleEnabled` and hidden from Sidebar/Global Search unless toggled on; covers `SalaryStructureList/Form`, `EmployeeSalaryAssignment`, `SalaryProcessing`, `PayrollRunDetails`, and `PayslipList/Details`.

### 8.2 Attendance, Leave Ledger & Holiday Protection Rules
- **Explicit `Not Marked` Semantics:** Unmarked daily attendance never defaults to `Absent`. Bulk attendance actions skip calendar-protected rows (`Approved Leave`, `Public Holiday`, `Weekly Off`).
- **Shift Punctuality & Overnight Shifts (`attendanceCalculationUtils.js`):** Supports overnight wrap-around without negative hours, treats missing punches as unavailable rather than zero/absent, and flags `Late Arrival` / `Early Departure` only when shift start/end and grace rules are explicitly configured.
- **Transaction-Based Leave Ledger (`leaveCalculationUtils.js`, `leaveBalanceService.js`):** Balances derive strictly from `OPENING_BALANCE`, `ACCRUAL`, `CARRY_FORWARD`, `MANUAL_ADJUSTMENT`, `APPROVED_DEDUCTION`, `CANCELLATION_REVERSAL`, and `EXPIRY` transactions deduplicated per `applicationId`. Submitting or leaving a request `Pending Approval` never deducts balances; cancelling an approved leave inserts a compensating reversal entry rather than deleting history.
- **Optional Holidays Never Auto-Applied:** Optional holidays only count for employees who have an `Approved` Optional Holiday Application; balances never deduct until approval.

### 8.3 Optional Salary Demo & Accounting Isolation
- **Single-Pass Integer Paise Proration (`payrollCalculationUtils.js`):** Unpaid days reduce paid days once (no double LOP deduction); circular component percentages are blocked prior to save; negative Net Pay is flagged (`isNegativeNetPay`) rather than silently clamped to zero.
- **Zero Financial / Ledger Side Effects:** Demonstration salary batches and finalized payslips are clearly labeled **"DEMONSTRATION PAYSLIP"** and never generate Accounts Vouchers, bank transfers, statutory PF/ESI/TDS filings, or fake `Paid` disbursement statuses. Individual salary figures are never indexed in Global Search (`ALL_REGISTERED_SCREENS`).

---

## 9. Phase 11 — Accounts Module Rules & Double-Entry Engine

### 9.1 Canonical Double-Entry Architecture (`accountingEngine.js`, `voucherService.js`)
- Every posted voucher (`Cash Receipt`, `Bank Deposit`, `Cash Payment`, `Bank Payment`) generates balanced Debit and Credit journal entries (`journalEntries`) validated in integer paise (`Total Debits === Total Credits`).
- **Draft Isolation:** `Draft` and `Cancelled` vouchers never generate active journal lines and never affect Cash-in-Hand, Bank Balances, Ledgers, Trial Balance, Recovery, or Supplier Payables.
- **Immutable Posted Audit Trail:** Posted vouchers cannot be edited or deleted; corrections use an explicit `Reverse Voucher` action that marks the original voucher `Reversed` and creates a linked mirror-image contra reversal voucher preserving both records permanently.
- **Contra Bank Deposits (`Bank Deposit`):** Transfers between `Cash-in-Hand` and `Bank` accounts require a source account distinct from the destination bank account (`Dr Destination Bank, Cr Source Cash/Clearing`) and never appear as operating income.

### 9.2 Account Balances, Ledgers, Bank Book & Trial Balance (`accountBalanceUtils.js`)
- Single formula applied consistently across Dashboard KPIs, `AccountBalanceCard`, `BankBook`, `CashBook`, `TrialBalance`, `AccountsLedger`, and `GroupAccountsLedger`:
  - `Account Balance = Valid Opening Balance (added once per company/branch/FY scope) + Posted Period Debits - Posted Period Credits`.
- Group ledgers traverse hierarchical subgroups with deduplicated account sets so multi-level parent groups never double-count child balances.

### 9.3 Client Invoice & Supplier Bill Allocation Links
- `Cash Receipt` vouchers allocate funds to open `Issued` Client Invoices via `InvoiceAllocationModal` (`paymentAllocationService`), automatically syncing `db.cashReceipts` and `db.receiptAllocations` so Recovery screens reflect collections cleanly.
- `Bank Payment` and `Cash Payment` vouchers allocate funds to open `Recorded` Publisher/Channel Bills via `BillAllocationModal`, keeping AP payables aligned without overwriting historical invoices/bills.

### 9.4 Print vs Electronic Media GST Registers (`gstReportUtils.js`)
- `GST Register – Print Media` and `GST Register – Electronic Media` source data directly from saved invoice `taxBreakdown` snapshots and posted Credit Note adjustments.
- Mixed-media invoices prorate cleanly at line level (`entry.mediaType === 'Print' | 'Electronic'`) so Print and Electronic GST summaries remain strictly disjoint. Both registers serve as internal ERP tax summaries and do not perform external GSTN portal filing.

### 9.5 Optional Statements & Masters Integration (`accountingConfig.advancedReportsEnabled`)
- `Profit & Loss`, `Balance Sheet`, and manual `Bank Reconciliation` remain isolated behind `accountingConfig.advancedReportsEnabled = false` by default and can be toggled in `FinancialReportsDashboard` or `AccountsMastersDashboard`.
- Reuses Phase 4 `Account Groups`, `Accounts`, `Account Opening Balances`, and `GSTIN Updation` cleanly while recording GSTIN audit trail rows in `GSTINUpdateHistory` and showing live posted balances and ledgers on `AccountDetails`.

---

## 10. Phase 12 — Document Presentation, Printing, PDF & Export Rules

### 10.1 Canonical Read-Only Document Pipeline
- All Preview, Print, PDF Download, CSV, and Excel actions read saved records via `documentAdapterService` and `documentService` without mutating balances, creating invoices, advancing numbering counters, or recalculating historical GST.
- Release Orders and Order Forms conceal confidential Client selling rates and Agency margins by default unless internal viewing permission is confirmed and `Internal Agency Copy` is explicitly selected.
- Credit Notes display explicit adjustment wording without flipping the saved signed amount; Voucher external receipts omit internal `journalEntries` lines unless explicitly enabled by an authorized user.

### 10.2 Print, PDF & Spreadsheet Integrity
- `printService` sets transient `@page` rules matching the selected `A4` / `A5` size, `portrait` / `landscape` orientation, and `mm` margins, hiding all navigation/toolbar chrome cleanly. OS printer dialogs remain controllable by the user's browser/printer driver.
- `pdfService` lazy-loads `jspdf` + `jspdf-autotable` only on demand and exports sanitized filenames preserving existing saved document numbers (`Invoice_*`, `ReleaseOrder_*`, `Receipt_*`, etc.).
- `exportService` exports the complete filtered dataset cleanly as UTF-8 BOM CSV or genuine OOXML `.xlsx` workbooks with numeric cell types (`<c t="n">`) for monetary columns and strict formula-injection neutralization (`'=` / `'@` / `'+`). See [Document System Guide](DOCUMENT-SYSTEM.md).

---

## 11. Phase 13 — Backend API Integration & Architecture Governance Rules

### 11.1 Mock Mode vs Real HTTP Mode Strictness
- `VITE_API_MODE=mock` (default) executes `mockHandler` functions against `storageService` (`pm_billing_*`) and IndexedDB without requiring a backend server.
- `VITE_API_MODE=api` executes `httpHandler` functions via `apiClient` (`src/api/apiClient.js`) against `VITE_API_BASE_URL` (`http://localhost:5000/api/v1` default). Failed API calls **never** fall back silently to mock fixtures or fabricate persisted financial records.

### 11.2 Financial Mutation, Concurrency & Historical Data Safety
- Financial creates, invoice finalizations, receipts, and accounting voucher posts/reversals attach `Idempotency-Key` headers and **never** auto-retry after timeouts or `401` token refreshes; only safe `GET` reads resume after single-flight refresh.
- Editable records propagate `rowVersion` / `etag` via `If-Match` so stale updates fail cleanly with `HTTP 409 Conflict`.
- DTO adapters preserve historical finalized amounts verbatim and format `DateOnly` calendar strings (`YYYY-MM-DD`) via `toApiDateOnly()` without UTC timezone shifts.
- `apiCache` partitions cached responses by `(CompanyId, BranchId, FinancialYearId)` and clears immediately when `app-context-changed` or `auth-session-expired` fires. See [API Contract](API-CONTRACT.md) and [Backend Integration Guide](BACKEND-INTEGRATION.md).






