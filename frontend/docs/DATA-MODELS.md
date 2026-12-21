# Frontend Data Models & DTO Adapters (`src/models/`, `src/adapters/`)

All data contracts are implemented as JavaScript JSDoc `@typedef` definitions (`src/models/`) and explicit bidirectional DTO mappers (`src/adapters/`) without TypeScript or runtime overhead.

| Model File | Adapter File | Core Primary Key & Number Fields | Key Monetary / Precision Fields |
| :--- | :--- | :--- | :--- |
| `src/models/clientModel.js` | `src/adapters/clientAdapter.js` | `id`, `clientCode`, `gstin`, `pan` | `creditDays`, `creditLimit`, `openingBalance` |
| `src/models/publisherModel.js` | `src/adapters/publisherAdapter.js` | `id`, `code`, `mediaType`, `gstin` | `defaultCommissionPct` |
| `src/models/orderModel.js` | `src/adapters/orderAdapter.js` | `id`, `orderNumber`, `orderDate` | `grossAmount`, `discountAmount`, `commissionAmount`, `taxAmount`, `netAmount` |
| `src/models/releaseOrderModel.js` | `src/adapters/releaseOrderAdapter.js` | `id`, `roNumber`, `roDate`, `scheduledDate` | `grossAmount`, `agencyDiscountAmount`, `netPayableToSupplier`, `billableAmount` |
| `src/models/invoiceModel.js` | `src/adapters/invoiceAdapter.js` | `id`, `billNumber`, `billDate`, `dueDate` / `supplierBillNumber` | `taxableValue`, `cgstAmount`, `sgstAmount`, `igstAmount`, `roundOff`, `netAmount`, `collectedAmount`, `balanceAmount`, `tdsAmount`, `netPayable` |
| `src/models/receiptModel.js` | `src/adapters/recoveryAdapter.js` | `id`, `receiptNumber`, `receiptDate`, `paymentMode` | `receivedAmount`, `tdsDeducted`, `totalSettled` |
| `src/models/employeeModel.js` | `src/adapters/payrollAdapter.js` | `id`, `empCode`, `joiningDate` | `basicSalary`, `hra`, `conveyanceAllowance`, `otherAllowances`, `grossSalary`, `pfDeduction`, `ptDeduction`, `tdsDeduction`, `netSalary` |
| `src/models/voucherModel.js` | `src/adapters/voucherAdapter.js` | `id`, `voucherNumber`, `voucherType`, `voucherDate` | `totalDebit`, `totalCredit`, line `drCr` & `amount` |
| `src/models/reportModel.js` | `src/adapters/reportAdapter.js` | `reportType`, `fromDate`, `toDate`, `branch` | `rows`, `summaryTotals`, `pagination` |
| *(Auth & Context)* | `src/adapters/authAdapter.js`, `src/adapters/companyAdapter.js` | `id`, `username`, `role`, `companyId`, `fyId`, `branchId` | — |

## Adapter Invariants

1. **Historical Immutability:** `fromDto` and `fromClientBillDto` / `fromSupplierBillDto` map stored numbers verbatim (`Number(dto.field ?? 0)`) and never recalculate tax, round-off, or commissions on previously finalized records.
2. **Timezone-Safe Dates:** All `DateOnly` calendar fields pass through `toApiDateOnly()` (`YYYY-MM-DD`) so `2026-11-30` is never shifted to `2026-11-29` by UTC offsets.
3. **Concurrency Token Preservation:** `rowVersion` / `etag` travels round-trip between API GET/list responses and PUT/POST updates (`If-Match` + payload `rowVersion`).
4. **PascalCase & camelCase Compatibility:** Adapters normalize common C# JSON serialization casings (`Id`/`id`, `ClientName`/`clientName`, `TotalCount`/`totalCount`) smoothly.
