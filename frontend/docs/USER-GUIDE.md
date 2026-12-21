# User Guide — Billing Software for Print Media

## 1. Logging In & Selecting Workspace Context

- **Login (`/login`):** Enter your username and password and click **Sign In**. Use the eye toggle inside the Password field to inspect typed characters safely.
- **Company & Financial Year Selection (`/company-selection`):** Choose your Company and Indian Financial Year (`01 Apr – 31 Mar`). Use the **Header** bar at any time to switch active Branch or switch Company/FY.
- **Sign Out:** Click your user badge in the top-right Header and choose **Sign Out**. Your business records stored locally remain preserved across sessions.

## 2. Navigation, Search & Favorites

- **Left Sidebar:** Expand or collapse modules (**Dashboard**, **Billing**, **Recovery**, **Payroll**, **Accounts**, **Administration**, **Document Settings**). Use the collapse toggle or mobile drawer icon on narrow screens.
- **Global Search:** Click the search bar in the top Header to jump directly to any module or screen.
- **Favorites:** Click the **Favorite** star next to the breadcrumb on any screen to pin it to `/favorites`, where cards can be reordered or removed.

## 3. Managing Master Data

- **Billing Masters:** Maintain Publications/Channels, Editions/Programmes, Positions/Spots, and Languages under `/billing/masters`. Referenced records used in existing orders cannot be deleted; toggle status to **Inactive** instead.
- **Account Masters:** Manage Account Groups (Table & Hierarchical Tree view), Client/Publisher/Bank/Cash Accounts with credit terms, GSTIN, state codes, branch permissions, and FY opening balances under `/accounts/masters`.
- **Places:** Manage cascading `Countries -> States -> Districts -> Cities -> Areas` under `/admin/places`.

## 4. Media Orders, Release Orders & Operational Diaries

- **Order Forms:** Create Print Media (`Cols × CM`) or Electronic Media (`Duration/Spot`) orders, save as **Draft**, or **Confirm** to allocate sequential order numbers. Upload reference creatives safely (PDF/PNG/JPG).
- **Release Orders:** Generate ROs from confirmed orders (**From Order Form**) or standalone (**Direct RO**). Issued ROs lock source order quantities; download `Publisher Copy` without internal agency margins.
- **Operational Diaries:** Filter pending insertions (`Print Media Diary`) or telecasts (`Electronic Media Diary`), record **Published / Telecast / Rescheduled / Cancelled** statuses, attach execution proofs, and launch direct invoicing.

## 5. Client Bills, Publisher/Channel Bills & Recovery

- **Client Bills:** Pick executed (`Published`/`Telecast`) unbilled RO entries. Verify CGST+SGST vs IGST and discounts, **Save Draft**, or **Issue Bill** to lock immutable numbering. Draft bills can be deleted; issued bills require formal **Cancellation**.
- **Publisher & Channel Bills:** Select executed ROs to record incoming newspaper/channel invoices, log expected vs. actual rate variance reasons, check stated total tolerance (`±₹5`), and attach vendor PDF copies.
- **Recovery:** Use **Outstanding Statement (Ranges)**, **Invoice Ageing Report**, **Client Outstanding Details**, and **Collection Follow-Ups** to monitor due invoices and log payment reminder drafts.

## 6. Accounting Vouchers, Ledgers & Registers

- **Vouchers (`/accounts/vouchers`):** Create and post **Cash Receipts**, **Bank Deposits** (Cash-to-Bank contra), **Cash Payments**, and **Bank Payments** with bill allocations. Posted vouchers are immutable; use **Reverse Voucher** for corrections.
- **Financial Reports & Registers:** Run **Day Book**, **Bank Book**, **Cash Book**, **Trial Balance**, **Accounts Ledger**, **Group Accounts Ledger**, **Print Media GST Register**, and **Electronic Media GST Register**.

## 7. Printing, PDF Downloads & Spreadsheet Exports

- Every document details page and report supports **View Document**, **Print** (A4/A5 CSS print formatting excluding menus), **Download PDF** (on-demand searchable vector PDF), **Export CSV**, and **Export Excel (.xlsx)** workbooks.
- Customize logos, signatures, paper sizes, margins, bank details, and terms per company under **Document Settings (`/settings/documents`)**.
