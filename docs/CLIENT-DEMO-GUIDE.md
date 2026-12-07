# Client Demonstration Guide — Billing Software for Print Media

> **Notice:** This build runs in **Frontend Demonstration Mode** (`VITE_API_MODE=mock`) using fictional pre-seeded sample records stored locally in browser `LocalStorage` (`pm_billing_*`) and `IndexedDB`. No live ASP.NET Core backend, SQL Server database, email/OTP gateway, or GSTN portal is connected.

## 1. Demonstration Startup & Sign-In

1. Start the application (`npm run dev` or `npm run preview`).
2. On the **Login** screen, sign in with the demonstration account (use the **Autofill** button in Mock Mode):
   - **Username:** `admin`
   - **Password:** `Admin@123`
3. On **Company & Financial Year Selection**, select:
   - **Company:** `Kalyani Communications Private Limited (KCPL)`
   - **Financial Year:** `FY 2026–27` (`2026-2027`)
   - Click **Enter Workspace**.
4. Switch active branch anytime from the top **Header** branch dropdown (e.g., `BHIMAVARAM`, `VIJAYAWADA`, `HYDERABAD`) to observe dynamic branch scoping.

## 2. Guided Module Walkthrough

1. **Executive Dashboard (`/dashboard`) & Favorites (`/favorites`):**
   - Review KPI cards, billing vs. collections trends, ageing breakdown, pending tasks, quick actions, and pin/unpin screens via the **Favorite** button in Breadcrumbs.
2. **Masters (`/billing/masters`, `/accounts/masters`, `/admin/places`):**
   - Inspect **Publications & Channels**, **Editions / Programmes**, **Positions / Spots**, **Languages**, hierarchical **Account Groups**, **Accounts** (Client / Publisher / Bank / Cash with Branch Permissions & GSTIN checks), **GSTIN Updation**, and cascading **Places** (`Country -> State -> District -> City -> Area`).
3. **Print Media End-to-End Flow:**
   - **Order Forms (`/billing/order-forms/print`):** Create & confirm a multi-publication Order (`Cols × CM`, `Extra %`, `Design Charges`).
   - **Release Orders (`/billing/release-orders/print`):** Issue an RO directly or from the confirmed Order Form; toggle **Publisher Copy** vs **Internal Agency Copy** in Preview.
   - **Print Operational Diary (`/billing/release-orders/diary-print`):** Mark scheduled ROs `Published` (or bulk publish) and click **Bill to Client**.
   - **Print Client Bills (`/billing/client-bills/print`):** Select executed ROs, inspect auto-populated CGST+SGST / IGST, finalize sequential bill number, and preview/download the canonical A4 Invoice PDF.
   - **Publisher Bills (`/billing/publisher-bills/print`):** Record supplier bill against executed ROs with discount cascade and reconciliation variance tracking.
4. **Electronic Media End-to-End Flow:**
   - Repeat via **Electronic Orders** (`Per Second` / `Per 10 Seconds` / `Per Spot`), **Electronic RO** (overnight time-window check), **Electronic Diary** (`Telecast` status), **Electronic Client Bills**, and **Channel Bills**.
5. **Recovery & Accounts Receivable (`/billing/recovery`):**
   - Review **Recovery Dashboard**, **Outstanding Statement (Ranges)** (`As On Date` + Print/PDF/CSV), **Client Outstanding Details**, **Invoice Ageing Report**, **Collection Follow-Ups**, and **Collection History**.
6. **Accounts & Financial Reports (`/accounts`):**
   - Post a **Cash Receipt** allocating against an open Client Invoice, record a **Bank Deposit** contra entry, settle a supplier bill via **Bank Payment**, then verify **Trial Balance** (`Dr = Cr`), **Day Book**, **Cash/Bank Book**, **Accounts Ledger**, and separate **Print / Electronic Media GST Registers**.
7. **Payroll, Attendance & Leave (`/payroll`):**
   - Inspect **Employees**, mark **Daily/Monthly Attendance**, submit/approve **Leave Applications** and **Optional Holidays**, view **Leave Balances** & **Holiday Calendar**. *(Note: Salary Processing / Payslips live behind the optional `salaryModuleEnabled` demonstration toggle.)*
8. **Document Templates & Exports (`/settings/documents`):**
   - Switch between **Corporate Blue**, **Minimal Monochrome**, and **Modern Accent** themes, configure paper size (`A4`/`A5`), margins, bank details, and test PDF/Excel `.xlsx`/CSV downloads on any invoice or report.
