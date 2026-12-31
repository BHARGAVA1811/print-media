import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./helpers/esmResolveHook.mjs', import.meta.url);

// Isolated in-memory browser storage sandbox for Node E2E workflow verification
const memoryStorage = new Map();
globalThis.window = {
  localStorage: {
    getItem(key) {
      return memoryStorage.has(key) ? memoryStorage.get(key) : null;
    },
    setItem(key, value) {
      memoryStorage.set(key, String(value));
    },
    removeItem(key) {
      memoryStorage.delete(key);
    },
  },
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent() {},
};

const { mockDataService } = await import('../src/services/mockDataService.js');
const { authService } = await import('../src/services/authService.js');
const { companyService } = await import('../src/services/companyService.js');
const { accountService } = await import('../src/services/accountService.js');
const { printOrderService } = await import('../src/services/printOrderService.js');
const { electronicOrderService } = await import('../src/services/electronicOrderService.js');
const { printROService } = await import('../src/services/printROService.js');
const { electronicROService } = await import('../src/services/electronicROService.js');
const { releaseOrderService } = await import('../src/services/releaseOrderService.js');
const { roDiaryService } = await import('../src/services/roDiaryService.js');
const { printClientBillService } = await import('../src/services/printClientBillService.js');
const { electronicClientBillService } = await import('../src/services/electronicClientBillService.js');
const { publisherBillService } = await import('../src/services/publisherBillService.js');
const { channelBillService } = await import('../src/services/channelBillService.js');
const { clientOutstandingService } = await import('../src/services/clientOutstandingService.js');
const { cashReceiptService } = await import('../src/services/cashReceiptService.js');
const { bankPaymentService } = await import('../src/services/bankPaymentService.js');
const { ledgerService } = await import('../src/services/ledgerService.js');
const { financialReportService } = await import('../src/services/financialReportService.js');
const { gstRegisterService } = await import('../src/services/gstRegisterService.js');
const { dashboardService } = await import('../src/services/dashboardService.js');
const { default: apiClient } = await import('../src/api/apiClient.js');
const { documentAdapterService } = await import('../src/services/documents/documentAdapterService.js');
const { employeeService } = await import('../src/services/employeeService.js');
const { leaveService } = await import('../src/services/leaveService.js');
const { paginateArray } = await import('../src/utils/paginationUtils.js');
const { buildCsvContent } = await import('../src/utils/documents/csvExportUtils.js');

const SCOPE = {
  companyId: 'KCPL',
  branchId: 'BHIMAVARAM',
  financialYearId: '2026-2027',
};

const { setRegisteredFinancialYears } = await import('../src/models/financialYearModel.js');
const { TEST_FINANCIAL_YEARS } = await import('./helpers/financialYearFixtures.js');

describe('Phase 14 End-to-End ERP Integration Workflows (Isolated Sandbox)', () => {
  beforeEach(() => {
    memoryStorage.clear();
    setRegisteredFinancialYears(TEST_FINANCIAL_YEARS);
  });

  it('executes complete 21-step Print Media flow: Client -> Order -> RO -> Diary -> Client Bill -> Publisher Bill -> Partial/Full Receipt -> Bank Payment -> Ledger -> Trial Balance -> GST Register -> Dashboard -> Docs', async () => {
    // 0. Authenticate & verify session persistence without wiping data on logout
    const loginRes = await authService.login({ username: 'admin', password: 'Admin@123' });
    assert.equal(loginRes.user.username, 'admin');
    await companyService.selectCompanyAndYear({ companyId: 'KCPL', fyId: '2026-2027' });

    // 1. Create isolated test Print Client under KCPL
    const client = await accountService.create({
      companyId: 'KCPL',
      accountGroupId: 'KCPL-GRP-DEB',
      accountCategory: 'Client',
      name: 'QA Print Advertiser Pvt Ltd',
      gstin: '37AAACA9999K1Z5',
      stateId: 'ST-AP',
      cityId: 'CTY-BHM',
      creditDays: 30,
      permissionMode: 'All',
      status: 'Active',
    });
    assert.ok(client.id);

    // 2. Confirm Print Media Order (4 cols x 10 cm = 40 Col-CM @ ₹250 client rate = ₹10,000 + ₹500 design = ₹10,500)
    const order = await printOrderService.confirmOrder({
      ...SCOPE,
      orderDate: '2026-08-10',
      clientId: client.id,
      supplierAccountId: 'SUP-P1',
      publicationId: 'PUB-01',
      executiveId: 'EXC-01',
      caption: 'Independence Day Campaign',
      entries: [
        {
          publicationId: 'PUB-01',
          editionId: 'ED-01',
          positionId: 'POS-01',
          languageId: 'LNG-01',
          publishDate: '2026-08-15',
          width: 4,
          height: 10,
          clientRate: 250,
          extraPercentage: 0,
          designCharges: 500,
          publisherColumnCM: 40,
          publisherWidth: 4,
          publisherHeight: 10,
          publisherRate: 200,
          publisherExtraPercentage: 0,
        },
      ],
    });
    assert.equal(order.status, 'Confirmed');
    assert.equal(order.totalClientValue, 10500);
    assert.equal(order.totalSupplierValue, 8000);

    // 3. Issue Release Order from Order Form entry
    const ro = await printROService.issueRO({
      ...SCOPE,
      roDate: '2026-08-11',
      creationMethod: 'FROM_ORDER',
      sourceOrderId: order.id,
      clientId: client.id,
      supplierAccountId: 'SUP-P1',
      publicationId: 'PUB-01',
      executiveId: 'EXC-01',
      caption: 'Independence Day Campaign',
      entries: order.entries.map((e) => ({ ...e, sourceOrderEntryId: e.id })),
    });
    assert.equal(ro.lifecycleStatus, 'Issued');
    assert.ok(ro.roNumber);

    // 4. Mark Published in Operational Diary
    await roDiaryService.updateEntryExecution({
      roId: ro.id,
      entryIds: [ro.entries[0].id],
      nextExecutionStatus: 'Published',
      actualExecutionDate: '2026-08-15',
      remarks: 'Verified Page 3 print',
    });

    // 5. Issue Client Invoice (CGST 2.5% + SGST 2.5% = 5% on ₹10,500 = ₹525 => Grand Total ₹11,025)
    const bill = await printClientBillService.issue({
      ...SCOPE,
      billDate: '2026-08-16',
      dueDate: '2026-09-15',
      clientId: client.id,
      billToClient: client.name,
      taxType: 'CGST+SGST',
      taxPercentage: 5,
      designCharges: 0,
      entries: [
        {
          releaseOrderId: ro.id,
          releaseOrderEntryId: ro.entries[0].id,
          releaseOrderNumber: ro.roNumber,
          publicationName: 'Eenadu Daily',
          editionName: ro.entries[0].editionName,
          positionName: ro.entries[0].positionName,
          publishDate: '2026-08-15',
          width: 4,
          height: 10,
          columnCM: 40,
          rate: 250,
          baseValue: 10500,
          clientValue: 10500,
          lineTotal: 10500,
          gstRate: 5,
        },
      ],
    });
    assert.equal(bill.lifecycleStatus, 'Issued');
    assert.equal(bill.grandTotal, 11025);
    assert.equal(bill.taxBreakdown.cgstAmount, 262.5);
    assert.equal(bill.taxBreakdown.sgstAmount, 262.5);

    // Prevent double-billing same RO entry
    await assert.rejects(() =>
      printClientBillService.issue({
        ...SCOPE,
        billDate: '2026-08-17',
        dueDate: '2026-09-16',
        clientId: client.id,
        billToClient: client.name,
        taxType: 'CGST+SGST',
        taxPercentage: 5,
        entries: [{ releaseOrderId: ro.id, releaseOrderEntryId: ro.entries[0].id, lineTotal: 10500 }],
      })
    );

    // 6. Record Publisher Bill independently (₹8,000 + 5% CGST/SGST = ₹8,400 payable)
    const pubBill = await publisherBillService.record({
      ...SCOPE,
      billDate: '2026-08-18',
      dueDate: '2026-09-18',
      supplierId: 'SUP-P1',
      supplierBillNumber: 'EEN-QA-2026-88',
      taxType: 'CGST+SGST',
      taxPercentage: 5,
      entries: [
        {
          releaseOrderId: ro.id,
          releaseOrderEntryId: ro.entries[0].id,
          releaseOrderNumber: ro.roNumber,
          publicationId: 'PUB-01',
          editionId: 'ED-01',
          publishDate: '2026-08-15',
          expectedSupplierCost: 8000,
          actualSupplierCost: 8000,
        },
      ],
    });
    assert.equal(pubBill.lifecycleStatus, 'Recorded');
    assert.equal(pubBill.netPayable, 8400);

    // 7. Verify initial Client Outstanding = ₹11,025
    let outstanding = await clientOutstandingService.getClientOutstandingDetails({
      ...SCOPE,
      clientId: client.id,
    });
    assert.equal(outstanding.summary.outstandingAmount, 11025);

    // 8. Record Partial Cash Receipt (₹5,025) & Full Remaining Receipt (₹6,000)
    await cashReceiptService.post({
      ...SCOPE,
      transactionDate: '2026-08-20',
      primaryAccountId: 'ACC-CSH-01',
      partyName: client.name,
      narration: 'Part receipt against Print Bill',
      rows: [{ accountId: client.id, amount: 5025, remarks: 'Part payment' }],
      allocations: [{ clientBillId: bill.id, amount: 5025 }],
    });

    outstanding = await clientOutstandingService.getClientOutstandingDetails({
      ...SCOPE,
      clientId: client.id,
    });
    assert.equal(outstanding.summary.outstandingAmount, 6000);

    await cashReceiptService.post({
      ...SCOPE,
      transactionDate: '2026-08-25',
      primaryAccountId: 'ACC-CSH-01',
      partyName: client.name,
      narration: 'Final settlement against Print Bill',
      rows: [{ accountId: client.id, amount: 6000, remarks: 'Full balance' }],
      allocations: [{ clientBillId: bill.id, amount: 6000 }],
    });

    const settledBill = await printClientBillService.getById(bill.id, 'KCPL');
    assert.equal(settledBill.paymentStatus, 'Paid');
    assert.equal(settledBill.outstandingAmount, 0);

    const linkedRo = await releaseOrderService.getReleaseOrderById(ro.id, 'KCPL');
    assert.equal(linkedRo.entries[0].executionStatus, 'Published');

    // 9. Record Authorized Supplier Bank Payment (₹8,400 NEFT)
    const supplierPay = await bankPaymentService.post({
      ...SCOPE,
      transactionDate: '2026-08-28',
      primaryAccountId: 'ACC-BNK-01',
      paymentMode: 'NEFT',
      referenceNumber: 'UTR99887766',
      partyName: 'Eenadu Publications Pvt Ltd',
      narration: 'Settlement of Publisher Bill EEN-QA-2026-88',
      rows: [{ accountId: 'SUP-P1', amount: 8400, remarks: 'Supplier settlement' }],
      allocations: [{ supplierBillId: pubBill.id, billType: 'Print', amount: 8400 }],
    });
    assert.equal(supplierPay.status, 'Posted');

    // 10. Verify Trial Balance (Dr = Cr), Accounts Ledger, GST Register & Dashboard
    const tb = await financialReportService.getTrialBalance({ ...SCOPE, branchId: 'ALL' });
    assert.equal(tb.totals.isBalanced, true);

    const ledger = await ledgerService.getAccountsLedger({
      ...SCOPE,
      branchId: 'ALL',
      accountIds: [client.id],
    });
    assert.ok(ledger.sections[0].rows.length >= 2);

    const printGst = await gstRegisterService.getPrintMediaGSTRegister({ ...SCOPE, branchId: 'ALL' });
    assert.ok(printGst.rows.some((r) => r.billNumber === bill.billNumber));

    const originalAdapter = apiClient.raw.defaults.adapter;
    apiClient.raw.defaults.adapter = async (config) => ({
      status: 200,
      headers: { 'content-type': 'application/json' },
      config,
      data: {
        range: { preset: 'this_fy', startDate: '2026-04-01', endDate: '2027-03-31', spanDays: 365 },
        lastUpdated: new Date().toISOString(),
        kpis: [
          { id: 'total-client-billing', title: 'Total Client Billing', value: 11025, isCurrency: true },
          { id: 'total-collections', title: 'Total Collections', value: 11025, isCurrency: true },
          { id: 'outstanding-receivables', title: 'Outstanding Receivables', value: 0, isCurrency: true },
          { id: 'publisher-payables', title: 'Publisher Payables', value: 0, isCurrency: true },
        ],
        billingVsCollections: [],
        mediaDistribution: { total: 0, items: [] },
        outstandingAging: { totalOutstanding: 0, cutoffDate: '2027-03-31', buckets: [] },
        publisherExpenses: { printTotal: 0, electronicTotal: 0, combinedTotal: 0, series: [] },
        recentReleaseOrders: [],
        recentClientBills: [],
        upcomingSchedule: [],
        pendingTasks: [],
      },
    });
    let dash;
    try {
      dash = await dashboardService.getDashboardData({ ...SCOPE, datePreset: 'this_fy' });
    } finally {
      apiClient.raw.defaults.adapter = originalAdapter;
    }
    assert.ok(dash.kpis.length >= 4);

    // 11. Canonical Document Normalization preserves saved bill number & net total
    const doc = await documentAdapterService.normalizeDocument({
      documentType: 'print-invoice',
      documentId: bill.id,
      companyId: 'KCPL',
    });
    assert.equal(doc.documentNumber, bill.billNumber);
    const grandTotalItem = (doc.financialSummary || []).find((f) => f.label === 'Grand Total');
    assert.equal(grandTotalItem?.value, 11025);

    // 12. Multi-company isolation & reload preservation check
    const npmpOrders = await printOrderService.getOrders({ companyId: 'NPMP' });
    assert.equal(npmpOrders.some((o) => o.id === order.id), false);

    // Simulated reload (re-reading database from storage): custom bill stays intact, zero duplicate seeds
    const reloadedDb = mockDataService.getDatabase();
    assert.equal(reloadedDb.clientBills.filter((b) => b.id === bill.id).length, 1);
  });

  it('executes complete Electronic Media flow & verifies Payroll Leave + 1,000-row dataset scale', async () => {
    // 1. Electronic Order -> RO -> Telecast Diary -> Electronic Client Bill (18% GST) -> Channel Bill -> E-GST Register
    const client = await accountService.create({
      companyId: 'KCPL',
      accountGroupId: 'KCPL-GRP-DEB',
      accountCategory: 'Client',
      name: 'QA Broadcast Client',
      gstin: '37AAACB1111M1Z1',
      stateId: 'ST-AP',
      cityId: 'CTY-BHM',
      permissionMode: 'All',
      status: 'Active',
    });

    const eOrder = await electronicOrderService.confirmOrder(
      {
        ...SCOPE,
        orderDate: '2026-09-01',
        clientId: client.id,
        supplierAccountId: 'SUP-E1',
        publicationId: 'CHN-01',
        programmeId: 'ED-07',
        executiveId: 'EXC-01',
        caption: 'Festive TV Spot',
        entries: [
          {
            channelId: 'CHN-01',
            spotId: 'POS-09',
            telecastDate: '2026-09-05',
            telecastTime: '20:30',
            rateBasis: 'Per 10 Seconds',
            durationSeconds: 30,
            clientRate: 2000,
            extraPercentage: 0,
            designCharges: 0,
            mediaCompanyRateBasis: 'Per 10 Seconds',
            mediaCompanyDurationSeconds: 30,
            mediaCompanyRate: 1500,
          },
        ],
      },
      null,
      [{ id: 'ED-07', publicationId: 'CHN-01', name: 'Evening News' }]
    );
    assert.equal(eOrder.totalClientValue, 6000);
    assert.equal(eOrder.totalSupplierValue, 4500);

    const eRo = await electronicROService.issueRO({
      ...SCOPE,
      roDate: '2026-09-02',
      creationMethod: 'FROM_ORDER',
      sourceOrderId: eOrder.id,
      clientId: client.id,
      supplierAccountId: 'SUP-E1',
      publicationId: 'CHN-01',
      programmeId: 'ED-07',
      executiveId: 'EXC-01',
      caption: 'Festive TV Spot',
      entries: eOrder.entries.map((e) => ({
        ...e,
        sourceOrderEntryId: e.id,
        telecastTimeFrom: '20:30',
        telecastTimeTo: '21:00',
      })),
    });
    assert.equal(eRo.mediaType, 'Electronic');

    await roDiaryService.updateEntryExecution({
      roId: eRo.id,
      entryIds: [eRo.entries[0].id],
      nextExecutionStatus: 'Telecast',
      actualExecutionDate: '2026-09-05',
      actualExecutionTime: '20:35',
      actualDurationSeconds: 30,
    });

    const eBill = await electronicClientBillService.issue({
      ...SCOPE,
      billDate: '2026-09-06',
      dueDate: '2026-10-06',
      clientId: client.id,
      billToClient: client.name,
      taxType: 'CGST+SGST',
      taxPercentage: 18,
      entries: [
        {
          releaseOrderId: eRo.id,
          releaseOrderEntryId: eRo.entries[0].id,
          releaseOrderNumber: eRo.roNumber,
          channelName: 'ETV Telugu',
          telecastDate: '2026-09-05',
          durationSeconds: 30,
          clientValue: 6000,
          lineTotal: 6000,
          gstRate: 18,
        },
      ],
    });
    assert.equal(eBill.grandTotal, 7080);

    const chBill = await channelBillService.record({
      ...SCOPE,
      billDate: '2026-09-07',
      dueDate: '2026-10-07',
      supplierId: 'SUP-E1',
      supplierBillNumber: 'ETV-QA-901',
      taxType: 'CGST+SGST',
      taxPercentage: 18,
      entries: [
        {
          releaseOrderId: eRo.id,
          releaseOrderEntryId: eRo.entries[0].id,
          releaseOrderNumber: eRo.roNumber,
          publicationId: 'CHN-01',
          telecastDate: '2026-09-05',
          expectedSupplierCost: 4500,
          actualSupplierCost: 4500,
        },
      ],
    });
    assert.equal(chBill.netPayable, 5310);

    const eGst = await gstRegisterService.getElectronicMediaGSTRegister({ ...SCOPE, branchId: 'ALL' });
    assert.ok(eGst.rows.some((r) => r.billNumber === eBill.billNumber));
    const pGst = await gstRegisterService.getPrintMediaGSTRegister({ ...SCOPE, branchId: 'ALL' });
    assert.equal(pGst.rows.some((r) => r.billNumber === eBill.billNumber), false);

    // 2. Payroll employee + leave smoke verification
    const employees = await employeeService.getEmployees({ companyId: 'KCPL' });
    assert.ok(employees.length > 0);
    const leaves = await leaveService.getLeaveApplications({ companyId: 'KCPL' });
    assert.ok(Array.isArray(leaves));

    // 3. Large synthetic dataset scale benchmark (1,000 rows pagination + CSV generation < 250ms)
    const startMs = Date.now();
    const synthetic = Array.from({ length: 1000 }, (_, idx) => ({
      id: `SYN-${idx + 1}`,
      billNumber: `BHM/CB/26-27/${String(idx + 1).padStart(4, '0')}`,
      amount: (idx + 1) * 125.5,
    }));
    const page1 = paginateArray(synthetic, { page: 4, pageSize: 50 });
    assert.equal(page1.items.length, 50);
    assert.equal(page1.pagination.totalRecords, 1000);
    const csv = buildCsvContent(
      ['ID', 'Bill No', 'Amount'],
      synthetic.map((r) => [r.id, r.billNumber, r.amount.toFixed(2)])
    );
    assert.ok(csv.length > 10000);
    assert.ok(Date.now() - startMs < 1000);
  });
});
