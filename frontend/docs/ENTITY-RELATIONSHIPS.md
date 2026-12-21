# ERP Relational Entity Relationships

Prepared for SQL Server / Entity Framework Core schema design reflecting the implemented frontend collections (`pm_billing_agency_mock_db_v1`) and JSDoc models (`src/models/`).

```mermaid
erDiagram
    COMPANY ||--o{ FINANCIAL_YEAR : scopes
    COMPANY ||--o{ BRANCH : operates
    COMPANY ||--o{ ACCOUNT_GROUP : defines
    ACCOUNT_GROUP ||--o{ ACCOUNT : classifies
    ACCOUNT ||--o{ MEDIA_ORDER : places_for_client
    ACCOUNT ||--o{ RELEASE_ORDER : bills_client
    ACCOUNT ||--o{ RELEASE_ORDER : pays_supplier
    PUBLICATION_CHANNEL ||--o{ EDITION_PROGRAMME : contains
    MEDIA_ORDER ||--o{ MEDIA_ORDER_ENTRY : schedules
    MEDIA_ORDER_ENTRY ||--o| RELEASE_ORDER_ENTRY : releases
    RELEASE_ORDER ||--|{ RELEASE_ORDER_ENTRY : contains
    RELEASE_ORDER_ENTRY ||--o| CLIENT_BILL_ENTRY : billed_via
    CLIENT_BILL ||--|{ CLIENT_BILL_ENTRY : itemizes
    RELEASE_ORDER_ENTRY ||--o| SUPPLIER_BILL_ENTRY : vendor_billed_via
    SUPPLIER_BILL ||--|{ SUPPLIER_BILL_ENTRY : reconciles
    CLIENT_BILL ||--o{ RECEIPT_ALLOCATION : settled_by
    CASH_RECEIPT ||--o{ RECEIPT_ALLOCATION : allocates
    ACCOUNT ||--o{ VOUCHER_LINE : posts_to
    VOUCHER ||--|{ VOUCHER_LINE : balances
    VOUCHER ||--o{ JOURNAL_ENTRY : writes_ledger
    EMPLOYEE ||--o{ ATTENDANCE_RECORD : marks
    EMPLOYEE ||--o{ LEAVE_APPLICATION : requests
    EMPLOYEE ||--o{ PAYSLIP : receives
```

## Core Foreign Key & Business Integrity Rules

1. **Multi-Tenant Scoping:** Every transactional table carries `CompanyId`, `BranchId`, and `FinancialYearId` (indexed composite keys).
2. **Release Order -> Order Form Sync:** Issuing a Release Order links `OrderEntryId` and updates the parent `MediaOrder` release progress (`Partially Released` -> `Completed`).
3. **One-Time Billing Lock:** Each `ReleaseOrderEntry` links at most once (`IsClientBilled` / `ClientBillEntryId`) to an active Client Bill and at most once (`IsSupplierBilled` / `SupplierBillEntryId`) to an active Publisher/Channel Bill unless cleanly released by invoice cancellation.
4. **Immutable Posted Accounting:** `ClientBill`, `SupplierBill`, `CashReceipt`, and `Voucher` rows become immutable upon Finalize/Post; corrections append reversal rows referencing `ReversedVoucherId` / `ReversalVoucherId`.
