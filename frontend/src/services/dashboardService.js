import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { releaseOrderService } from './releaseOrderService';
import { clientBillService } from './clientBillService';
import { publisherBillService } from './publisherBillService';
import { voucherService } from './voucherService';
import { collectionFollowUpService } from './collectionFollowUpService';
import { leaveService } from './leaveService';
import { optionalHolidayService } from './optionalHolidayService';
import {
  AGING_BUCKETS,
  INDIAN_FY_MONTHS,
  classifyAgingBucket,
  computeAllocatedAmount,
  computePercentChange,
  isWithinDateRange,
  parseISODate,
  resolveDateRange,
  resolveInvoicePaymentStatus,
} from '../utils/financialUtils';
import { formatDateDDMMYYYY } from '../utils/dateUtils';

async function loadScopedEntities(filters) {
  const scope = {
    companyId: filters.companyId,
    branchId: filters.branchId,
    financialYearId: filters.financialYearId,
  };

  const [
    releaseOrders,
    clientBills,
    receiptAllocations,
    supplierBills,
    paymentAllocations,
    cashReceipts,
    followUpsRes,
    leaveApps,
    ohApps,
  ] = await Promise.all([
    releaseOrderService.getReleaseOrders(scope),
    clientBillService.getClientBills(scope),
    clientBillService.getReceiptAllocations(),
    publisherBillService.getPublisherAndChannelBills(scope),
    publisherBillService.getPaymentAllocations(),
    voucherService.getCashReceipts(scope),
    collectionFollowUpService.getCollectionFollowUps({
      companyId: filters.companyId,
      branchId: filters.branchId,
      financialYearId: filters.financialYearId,
    }),
    leaveService.getLeaveApplications({
      companyId: filters.companyId,
      branchId: filters.branchId,
      status: 'Pending Approval',
    }),
    optionalHolidayService.getOptionalHolidayApplications({
      companyId: filters.companyId,
      branchId: filters.branchId,
      status: 'Pending Approval',
    }),
  ]);

  const range = resolveDateRange({
    preset: filters.datePreset || 'this_fy',
    customStart: filters.customStart,
    customEnd: filters.customEnd,
    fy: filters.fy,
  });

  const issuedClientBills = (clientBills || []).filter(
    (b) => (b.lifecycleStatus || 'Issued') === 'Issued' && b.status !== 'Cancelled'
  );
  const recordedSupplierBills = (supplierBills || []).filter(
    (b) => (b.lifecycleStatus || 'Recorded') === 'Recorded' && b.status !== 'Cancelled'
  );

  return {
    releaseOrders,
    clientBills: issuedClientBills,
    receiptAllocations,
    supplierBills: recordedSupplierBills,
    paymentAllocations,
    cashReceipts,
    followUpsSummary: followUpsRes?.summary || { dueToday: 0, overdue: 0, upcoming: 0 },
    followUpRows: followUpsRes?.rows || [],
    leaveApps: leaveApps || [],
    ohApps: ohApps || [],
    range,
  };
}

function buildBillingCollectionsSeries(clientBills, cashReceipts, range) {
  if (range.preset === 'this_fy') {
    return INDIAN_FY_MONTHS.map(({ monthIndex, label }) => {
      const billing = clientBills
        .filter((b) => {
          const d = parseISODate(b.transactionDate);
          return d && d.getMonth() === monthIndex && isWithinDateRange(b.transactionDate, range.startDate, range.endDate);
        })
        .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

      const collections = cashReceipts
        .filter((r) => {
          const d = parseISODate(r.transactionDate);
          return d && d.getMonth() === monthIndex && isWithinDateRange(r.transactionDate, range.startDate, range.endDate);
        })
        .reduce((sum, r) => sum + Number(r.amount || 0), 0);

      return { period: label, billing, collections };
    });
  }

  // Group dynamically by date (for <= 31 days) or by month (for multi-month custom/quarter)
  const bucketMap = new Map();
  const useDaily = range.spanDays <= 35;

  const getKey = (isoDate) => {
    if (useDaily) return formatDateDDMMYYYY(isoDate);
    const d = parseISODate(isoDate);
    if (!d) return isoDate;
    return d.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
  };

  for (const bill of clientBills) {
    if (!isWithinDateRange(bill.transactionDate, range.startDate, range.endDate)) continue;
    const key = getKey(bill.transactionDate);
    const entry = bucketMap.get(key) || { period: key, sortKey: bill.transactionDate, billing: 0, collections: 0 };
    entry.billing += Number(bill.totalAmount || 0);
    bucketMap.set(key, entry);
  }

  for (const rcpt of cashReceipts) {
    if (!isWithinDateRange(rcpt.transactionDate, range.startDate, range.endDate)) continue;
    const key = getKey(rcpt.transactionDate);
    const entry = bucketMap.get(key) || { period: key, sortKey: rcpt.transactionDate, billing: 0, collections: 0 };
    entry.collections += Number(rcpt.amount || 0);
    bucketMap.set(key, entry);
  }

  return Array.from(bucketMap.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map(({ period, billing, collections }) => ({ period, billing, collections }));
}

function buildPublisherExpensesSeries(supplierBills, range) {
  if (range.preset === 'this_fy') {
    return INDIAN_FY_MONTHS.map(({ monthIndex, label }) => {
      const printExpense = supplierBills
        .filter((b) => {
          const d = parseISODate(b.transactionDate);
          return b.mediaType === 'Print' && d && d.getMonth() === monthIndex && isWithinDateRange(b.transactionDate, range.startDate, range.endDate);
        })
        .reduce((sum, b) => sum + Number((b.netPayable ?? b.netAmount) || 0), 0);

      const electronicExpense = supplierBills
        .filter((b) => {
          const d = parseISODate(b.transactionDate);
          return b.mediaType === 'Electronic' && d && d.getMonth() === monthIndex && isWithinDateRange(b.transactionDate, range.startDate, range.endDate);
        })
        .reduce((sum, b) => sum + Number((b.netPayable ?? b.netAmount) || 0), 0);

      return { period: label, printExpense, electronicExpense };
    });
  }

  const bucketMap = new Map();
  const useDaily = range.spanDays <= 35;

  const getKey = (isoDate) => {
    if (useDaily) return formatDateDDMMYYYY(isoDate);
    const d = parseISODate(isoDate);
    return d ? d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }) : isoDate;
  };

  for (const bill of supplierBills) {
    if (!isWithinDateRange(bill.transactionDate, range.startDate, range.endDate)) continue;
    const key = getKey(bill.transactionDate);
    const entry = bucketMap.get(key) || {
      period: key,
      sortKey: bill.transactionDate,
      printExpense: 0,
      electronicExpense: 0,
    };
    if (bill.mediaType === 'Print') {
      entry.printExpense += Number((bill.netPayable ?? bill.netAmount) || 0);
    } else {
      entry.electronicExpense += Number((bill.netPayable ?? bill.netAmount) || 0);
    }
    bucketMap.set(key, entry);
  }

  return Array.from(bucketMap.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map(({ period, printExpense, electronicExpense }) => ({
      period,
      printExpense,
      electronicExpense,
    }));
}

export const dashboardService = {
  async getDashboardData(filters) {
    if (!USE_MOCK_API) {
      return apiClient.get('/dashboard/overview', { params: filters });
    }

    const {
      releaseOrders,
      clientBills,
      receiptAllocations,
      supplierBills,
      paymentAllocations,
      cashReceipts,
      followUpsSummary,
      leaveApps,
      ohApps,
      range,
    } = await loadScopedEntities(filters);

    // 1. Period-filtered Client Billing & Collections
    const periodClientBills = clientBills.filter((b) =>
      isWithinDateRange(b.transactionDate, range.startDate, range.endDate)
    );
    const prevClientBills = clientBills.filter((b) =>
      isWithinDateRange(b.transactionDate, range.prevStartDate, range.prevEndDate)
    );
    const totalClientBilling = periodClientBills.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
    const prevClientBilling = prevClientBills.reduce((s, b) => s + Number(b.totalAmount || 0), 0);

    const periodReceipts = cashReceipts.filter((r) =>
      isWithinDateRange(r.transactionDate, range.startDate, range.endDate)
    );
    const prevReceipts = cashReceipts.filter((r) =>
      isWithinDateRange(r.transactionDate, range.prevStartDate, range.prevEndDate)
    );
    const totalCollections = periodReceipts.reduce((s, r) => s + Number(r.amount || 0), 0);
    const prevCollections = prevReceipts.reduce((s, r) => s + Number(r.amount || 0), 0);

    // 2. Outstanding Receivables as of cutoffDate (invoices issued <= cutoffDate minus allocated receipts <= cutoffDate)
    const billsUpToCutoff = clientBills.filter((b) => b.transactionDate <= range.cutoffDate);
    const enrichedBills = billsUpToCutoff.map((bill) => {
      const receivedAmount = Math.min(
        Number(bill.totalAmount || 0),
        computeAllocatedAmount(receiptAllocations, 'clientBillId', bill.id, range.cutoffDate)
      );
      const outstandingAmount = Math.max(0, Number(bill.totalAmount || 0) - receivedAmount);
      const paymentStatus = resolveInvoicePaymentStatus(
        bill.totalAmount,
        receivedAmount,
        bill.dueDate,
        range.cutoffDate
      );
      return {
        ...bill,
        receivedAmount,
        outstandingAmount,
        paymentStatus,
      };
    });

    const openReceivableBills = enrichedBills.filter((b) => b.outstandingAmount > 0);
    const outstandingReceivables = openReceivableBills.reduce((s, b) => s + b.outstandingAmount, 0);
    const overdueReceivables = openReceivableBills
      .filter((b) => b.paymentStatus === 'Overdue')
      .reduce((s, b) => s + b.outstandingAmount, 0);

    // 3. Publisher & Channel Payables as of cutoffDate (strictly Recorded & non-Cancelled)
    const supplierBillsUpToCutoff = supplierBills.filter((b) => b.transactionDate <= range.cutoffDate);
    let publisherPayables = 0;
    let overduePayables = 0;
    let openPayableBillsCount = 0;
    supplierBillsUpToCutoff.forEach((bill) => {
      const billTotal = Number((bill.netPayable ?? bill.netAmount) || 0);
      const paid = Math.min(
        billTotal,
        computeAllocatedAmount(paymentAllocations, 'supplierBillId', bill.id, range.cutoffDate)
      );
      const balance = Math.max(0, billTotal - paid);
      if (balance > 0) {
        openPayableBillsCount += 1;
        publisherPayables += balance;
        if (bill.dueDate && bill.dueDate < range.cutoffDate) {
          overduePayables += balance;
        }
      }
    });

    // 4. Release Order KPIs (strictly excludes Draft and Cancelled ROs)
    const issuedReleaseOrders = releaseOrders.filter(
      (ro) => (ro.lifecycleStatus || 'Issued') === 'Issued' && ro.status !== 'Cancelled'
    );
    const periodROs = issuedReleaseOrders.filter((ro) =>
      isWithinDateRange(ro.transactionDate, range.startDate, range.endDate)
    );
    const prevPeriodROs = issuedReleaseOrders.filter((ro) =>
      isWithinDateRange(ro.transactionDate, range.prevStartDate, range.prevEndDate)
    );

    const pendingROs = issuedReleaseOrders.filter(
      (ro) => ro.status === 'Pending' && ro.transactionDate <= range.cutoffDate
    );

    // Unbilled eligible ROs & entry value (Published / Telecast / Partially Billed entries without active Client Bill)
    const clientBillsPendingROs = issuedReleaseOrders.filter(
      (ro) =>
        ro.transactionDate <= range.cutoffDate &&
        (ro.entries || []).some(
          (e) =>
            (e.executionStatus === 'Published' || e.executionStatus === 'Telecast') &&
            e.billingStatus !== 'Billed to Client' &&
            !e.clientBillId
        )
    );
    const unbilledAdvertisementValue = clientBillsPendingROs.reduce((sum, ro) => {
      const entrySum = (ro.entries || [])
        .filter(
          (e) =>
            (e.executionStatus === 'Published' || e.executionStatus === 'Telecast') &&
            e.billingStatus !== 'Billed to Client' &&
            !e.clientBillId
        )
        .reduce((es, e) => es + Number(e.clientValue || 0), 0);
      return sum + entrySum;
    }, 0);

    const publisherBillsPendingROs = issuedReleaseOrders.filter(
      (ro) =>
        ro.transactionDate <= range.cutoffDate &&
        (ro.entries || []).some(
          (e) =>
            (e.executionStatus === 'Published' || e.executionStatus === 'Telecast') &&
            !e.publisherBillId &&
            e.publisherBillingStatus !== 'Billed'
        )
    );
    const unrecordedPublisherCost = publisherBillsPendingROs
      .filter((ro) => ro.mediaType === 'Print')
      .reduce(
        (sum, ro) =>
          sum +
          (ro.entries || [])
            .filter(
              (e) =>
                e.executionStatus === 'Published' &&
                !e.publisherBillId &&
                e.publisherBillingStatus !== 'Billed'
            )
            .reduce((es, e) => es + Number(e.publisherValue ?? e.netSupplierCost ?? e.netCost ?? 0), 0),
        0
      );
    const unrecordedChannelCost = publisherBillsPendingROs
      .filter((ro) => ro.mediaType === 'Electronic')
      .reduce(
        (sum, ro) =>
          sum +
          (ro.entries || [])
            .filter(
              (e) =>
                e.executionStatus === 'Telecast' &&
                !e.publisherBillId &&
                e.publisherBillingStatus !== 'Billed'
            )
            .reduce((es, e) => es + Number(e.mediaCompanyValue ?? e.netSupplierCost ?? e.netCost ?? 0), 0),
        0
      );

    const kpis = [
      {
        id: 'total-client-billing',
        title: 'Total Client Billing',
        value: totalClientBilling,
        isCurrency: true,
        changePct: computePercentChange(totalClientBilling, prevClientBilling),
        description: `${periodClientBills.length} client invoice(s) in period`,
        statusTone: 'info',
        icon: 'Receipt',
        to: '/billing/client-bills',
      },
      {
        id: 'total-collections',
        title: 'Total Collections',
        value: totalCollections,
        isCurrency: true,
        changePct: computePercentChange(totalCollections, prevCollections),
        description: `${periodReceipts.length} cash receipt voucher(s)`,
        statusTone: 'success',
        icon: 'Wallet',
        to: '/accounts/vouchers/cash-receipts',
      },
      {
        id: 'outstanding-receivables',
        title: 'Outstanding Receivables',
        value: outstandingReceivables,
        isCurrency: true,
        changePct: null,
        description: `${openReceivableBills.length} open · Overdue: ₹${Math.round(overdueReceivables).toLocaleString('en-IN')}`,
        statusTone: outstandingReceivables > 0 ? 'warning' : 'success',
        icon: 'Clock',
        to: '/billing/recovery',
      },
      {
        id: 'publisher-payables',
        title: 'Publisher Payables',
        value: publisherPayables,
        isCurrency: true,
        changePct: null,
        description: `${openPayableBillsCount} open (${supplierBillsUpToCutoff.length} recorded) · Overdue: ₹${Math.round(overduePayables).toLocaleString('en-IN')}`,
        statusTone: overduePayables > 0 ? 'warning' : 'neutral',
        icon: 'Landmark',
        to: '/billing/publisher-bills',
      },
      {
        id: 'total-release-orders',
        title: 'Total Release Orders',
        value: periodROs.length,
        isCurrency: false,
        changePct: computePercentChange(periodROs.length, prevPeriodROs.length),
        description: `${periodROs.filter((r) => r.mediaType === 'Print').length} Print · ${periodROs.filter((r) => r.mediaType === 'Electronic').length} Electronic`,
        statusTone: 'info',
        icon: 'FileSpreadsheet',
        to: '/billing/release-orders',
      },
      {
        id: 'pending-release-orders',
        title: 'Pending Release Orders',
        value: pendingROs.length,
        isCurrency: false,
        changePct: null,
        description: 'Awaiting publication or telecast',
        statusTone: pendingROs.length > 0 ? 'warning' : 'success',
        icon: 'Hourglass',
        to: '/billing/release-orders/diary-print',
      },
      {
        id: 'client-bills-pending',
        title: 'Client Bills Pending',
        value: clientBillsPendingROs.length,
        isCurrency: false,
        changePct: null,
        description: `Unbilled Ad Value: ₹${Math.round(unbilledAdvertisementValue).toLocaleString('en-IN')}`,
        statusTone: clientBillsPendingROs.length > 0 ? 'warning' : 'success',
        icon: 'FileWarning',
        to: '/billing/client-bills/print-pending',
      },
      {
        id: 'publisher-bills-pending',
        title: 'Publisher Bills Pending',
        value: publisherBillsPendingROs.length,
        isCurrency: false,
        changePct: null,
        description: `Unrecorded Print: ₹${Math.round(unrecordedPublisherCost).toLocaleString('en-IN')} · Channel: ₹${Math.round(unrecordedChannelCost).toLocaleString('en-IN')}`,
        statusTone: publisherBillsPendingROs.length > 0 ? 'danger' : 'success',
        icon: 'Building',
        to: '/billing/publisher-bills/print-pending',
      },
    ];

    // 5. Billing vs Collections chart
    const billingVsCollections = buildBillingCollectionsSeries(
      clientBills,
      cashReceipts,
      range
    );

    // 6. Media Distribution donut
    const printBilling = periodClientBills
      .filter((b) => b.mediaType === 'Print')
      .reduce((s, b) => s + Number(b.totalAmount || 0), 0);
    const electronicBilling = periodClientBills
      .filter((b) => b.mediaType === 'Electronic')
      .reduce((s, b) => s + Number(b.totalAmount || 0), 0);
    const totalMediaBilling = printBilling + electronicBilling;

    const mediaDistribution = {
      total: totalMediaBilling,
      items:
        totalMediaBilling === 0
          ? []
          : [
              {
                name: 'Print Media',
                value: printBilling,
                percentage: Number(((printBilling / totalMediaBilling) * 100).toFixed(1)),
                color: '#7C3AED',
              },
              {
                name: 'Electronic Media',
                value: electronicBilling,
                percentage: Number(((electronicBilling / totalMediaBilling) * 100).toFixed(1)),
                color: '#B794F6',
              },
            ],
    };

    // 7. Outstanding Receivables Aging
    const agingBuckets = AGING_BUCKETS.map((bucket) => {
      const matched = openReceivableBills.filter(
        (b) => classifyAgingBucket(b.dueDate, range.cutoffDate) === bucket.key
      );
      const amount = matched.reduce((s, b) => s + b.outstandingAmount, 0);
      const percentage =
        outstandingReceivables > 0
          ? Number(((amount / outstandingReceivables) * 100).toFixed(1))
          : 0;
      return {
        ...bucket,
        amount,
        percentage,
        invoiceCount: matched.length,
      };
    });

    const outstandingAging = {
      totalOutstanding: outstandingReceivables,
      cutoffDate: range.cutoffDate,
      buckets: agingBuckets,
    };

    // 8. Publisher & Channel Expenses (separate from payable balances)
    const periodSupplierBills = supplierBills.filter((b) =>
      isWithinDateRange(b.transactionDate, range.startDate, range.endDate)
    );
    const printExpenseTotal = periodSupplierBills
      .filter((b) => b.mediaType === 'Print')
      .reduce((s, b) => s + Number((b.netPayable ?? b.netAmount) || 0), 0);
    const electronicExpenseTotal = periodSupplierBills
      .filter((b) => b.mediaType === 'Electronic')
      .reduce((s, b) => s + Number((b.netPayable ?? b.netAmount) || 0), 0);

    const publisherExpenses = {
      printTotal: printExpenseTotal,
      electronicTotal: electronicExpenseTotal,
      combinedTotal: printExpenseTotal + electronicExpenseTotal,
      series: buildPublisherExpensesSeries(supplierBills, range),
    };

    // 9. Recent Release Orders (latest 8 Issued ROs in scope)
    const roSorted = [...issuedReleaseOrders]
      .filter((ro) => isWithinDateRange(ro.transactionDate, range.startDate, range.endDate))
      .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
      .slice(0, 8);

    // 10. Recent Client Bills (latest 5 in period)
    const recentClientBills = [...enrichedBills]
      .filter((b) => isWithinDateRange(b.transactionDate, range.startDate, range.endDate))
      .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
      .slice(0, 5);

    // 11. Upcoming Publication & Telecast Schedule (scheduleDate >= cutoff or Pending on Issued ROs)
    const scheduleAnchor = '2026-12-01';
    const upcomingSchedule = [...issuedReleaseOrders]
      .filter((ro) => ro.scheduleDate >= scheduleAnchor || ro.status === 'Pending')
      .sort((a, b) => {
        const cmp = (a.scheduleDate || '').localeCompare(b.scheduleDate || '');
        if (cmp !== 0) return cmp;
        return (a.telecastTime || '').localeCompare(b.telecastTime || '');
      });

    // 12. Pending Tasks (6 operational counts derived from Issued ROs)
    const awaitingPrintPub = issuedReleaseOrders.filter(
      (ro) => ro.mediaType === 'Print' && ro.status === 'Pending'
    ).length;
    const awaitingTelecast = issuedReleaseOrders.filter(
      (ro) => ro.mediaType === 'Electronic' && ro.status === 'Pending'
    ).length;
    const publishedUnbilled = issuedReleaseOrders.filter(
      (ro) =>
        ro.mediaType === 'Print' &&
        ['Published', 'Bill to Client'].includes(ro.status) &&
        !ro.billedToClient
    ).length;
    const telecastUnbilled = issuedReleaseOrders.filter(
      (ro) =>
        ro.mediaType === 'Electronic' &&
        ro.status === 'Telecast' &&
        !ro.billedToClient
    ).length;
    const overdueInvoices = openReceivableBills.filter(
      (b) => b.paymentStatus === 'Overdue'
    ).length;

    const pendingTasks = [
      {
        id: 'task-awaiting-pub',
        label: 'Release orders awaiting publication',
        count: awaitingPrintPub,
        tone: awaitingPrintPub > 0 ? 'warning' : 'success',
        to: '/billing/release-orders/diary-print',
        rule: 'Print ROs with status = Pending',
      },
      {
        id: 'task-awaiting-telecast',
        label: 'Release orders awaiting telecast',
        count: awaitingTelecast,
        tone: awaitingTelecast > 0 ? 'warning' : 'success',
        to: '/billing/release-orders/diary-electronic',
        rule: 'Electronic ROs with status = Pending',
      },
      {
        id: 'task-print-unbilled',
        label: 'Published ads awaiting client billing',
        count: publishedUnbilled,
        tone: publishedUnbilled > 0 ? 'warning' : 'success',
        to: '/billing/client-bills/print-pending',
        rule: 'Print ROs Published / Bill to Client without Client Bill',
      },
      {
        id: 'task-elec-unbilled',
        label: 'Telecast ads awaiting client billing',
        count: telecastUnbilled,
        tone: telecastUnbilled > 0 ? 'warning' : 'success',
        to: '/billing/client-bills/electronic-pending',
        rule: 'Electronic ROs Telecast without Client Bill',
      },
      {
        id: 'task-pub-bills-pending',
        label: 'Pending publisher bills',
        count: publisherBillsPendingROs.length,
        tone: publisherBillsPendingROs.length > 0 ? 'warning' : 'success',
        to: '/billing/publisher-bills/print-pending',
        rule: 'Published/Telecast ROs without logged Publisher/Channel Bill',
      },
      {
        id: 'task-overdue-invoices',
        label: 'Overdue client invoices',
        count: overdueInvoices,
        tone: overdueInvoices > 0 ? 'danger' : 'success',
        to: '/billing/recovery/ageing-report',
        rule: 'Client bills with balance > 0 and Due Date < Cutoff Date',
      },
      {
        id: 'task-pending-followups',
        label: 'Pending collection follow-ups',
        count: (followUpsSummary?.dueToday || 0) + (followUpsSummary?.overdue || 0) + (followUpsSummary?.upcoming || 0),
        tone: (followUpsSummary?.overdue || 0) > 0 ? 'danger' : (followUpsSummary?.dueToday || 0) > 0 ? 'warning' : 'success',
        to: '/billing/recovery/follow-ups',
        rule: `${followUpsSummary?.dueToday || 0} due today · ${followUpsSummary?.overdue || 0} overdue`,
      },
      {
        id: 'task-pending-leaves',
        label: 'Pending leave & optional holiday approvals',
        count: (leaveApps?.length || 0) + (ohApps?.length || 0),
        tone: (leaveApps?.length || 0) + (ohApps?.length || 0) > 0 ? 'warning' : 'success',
        to: '/payroll/leave/approvals',
        rule: `${leaveApps?.length || 0} leaves · ${ohApps?.length || 0} optional holidays`,
      },
    ];

    return mockDelay(
      {
        range,
        lastUpdated: new Date().toISOString(),
        kpis,
        billingVsCollections,
        mediaDistribution,
        outstandingAging,
        publisherExpenses,
        recentReleaseOrders: roSorted,
        recentClientBills,
        upcomingSchedule,
        pendingTasks,
      },
      160
    );
  },
};
