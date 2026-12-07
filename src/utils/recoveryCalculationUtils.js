/**
 * Centralized Accounts Receivable & Recovery Calculation Engine (Phase 9).
 * Uses integer paise arithmetic to avoid floating-point drift on all monetary sums.
 *
 * Strict Financial Separation:
 * - Only valid Client Bills (receivables), Client Receipts, Receipt Allocations,
 *   and Credit Adjustments flow through this engine.
 * - Publisher Bills & Channel Bills (payables) are strictly excluded.
 * - Collection Follow-ups & Promised Payment amounts never alter receivables or cash received.
 */

import { fromPaise, roundCurrency, toPaise, toSafeNumber } from './clientBillCalculationUtils.js';
import { diffDays } from './financialUtils.js';

export const RECOVERY_AGEING_BUCKETS = [
  { key: 'not_due', label: 'Not Due / Due Today', shortLabel: 'Not Due', color: '#16A34A', tone: 'success' },
  { key: '1_30', label: '1–30 Days', shortLabel: '1–30d', color: '#2563EB', tone: 'info' },
  { key: '31_60', label: '31–60 Days', shortLabel: '31–60d', color: '#D97706', tone: 'warning' },
  { key: '61_90', label: '61–90 Days', shortLabel: '61–90d', color: '#EA580C', tone: 'orange' },
  { key: 'above_90', label: 'Above 90 Days', shortLabel: '90+d', color: '#DC2626', tone: 'danger' },
  { key: 'unknown', label: 'Due Date Not Available', shortLabel: 'No Due Date', color: '#64748B', tone: 'neutral' },
];

export function getLocalTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getEffectiveAllocationDate(alloc, receipt) {
  return alloc?.allocationDate || receipt?.transactionDate || receipt?.receiptDate || '';
}

export function isReceiptValidOnDate(receipt, asOnDate) {
  if (!receipt) return false;
  const status = String(receipt.status || 'Posted');
  if (status === 'Draft' || status === 'Cancelled' || status === 'Reversed') {
    if (status === 'Reversed' && receipt.reversedAt && asOnDate) {
      // Historically valid prior to reversal date if transaction date <= asOnDate < reversedAt
      const reversedISO = String(receipt.reversedAt).slice(0, 10);
      const txISO = String(receipt.transactionDate || receipt.receiptDate || '');
      if (txISO && txISO <= asOnDate && reversedISO > asOnDate) {
        return true;
      }
    }
    return false;
  }
  const txDate = receipt.transactionDate || receipt.receiptDate || '';
  if (asOnDate && txDate && txDate > asOnDate) return false;
  return true;
}

export function isCreditAdjustmentValidOnDate(adj, asOnDate) {
  if (!adj) return false;
  const status = String(adj.status || 'Posted');
  if (status === 'Draft' || status === 'Cancelled') return false;
  if (status === 'Reversed' || adj.isReversed) {
    if (adj.reversedAt && asOnDate) {
      const reversedISO = String(adj.reversedAt).slice(0, 10);
      const effISO = String(adj.effectiveDate || adj.adjustmentDate || '');
      if (effISO && effISO <= asOnDate && reversedISO > asOnDate) {
        return true;
      }
    }
    return false;
  }
  const effDate = adj.effectiveDate || adj.adjustmentDate || '';
  if (asOnDate && effDate && effDate > asOnDate) return false;
  return true;
}

/**
 * Checks if an invoice belongs to the active receivable population on asOnDate.
 * Excludes Draft invoices, invoices dated after asOnDate, and Cancelled invoices effective on or before asOnDate.
 */
export function isInvoiceActiveOnDate(bill, asOnDate) {
  if (!bill) return false;
  const billDate = bill.billDate || bill.transactionDate || '';
  if (asOnDate && billDate && billDate > asOnDate) return false;

  const lifecycle = bill.lifecycleStatus || 'Issued';
  if (lifecycle === 'Draft') return false;
  if (lifecycle === 'Cancelled') {
    if (bill.cancelledAt && asOnDate) {
      const cancelledISO = String(bill.cancelledAt).slice(0, 10);
      // Historically issued prior to cancellation date
      return cancelledISO > asOnDate;
    }
    return false;
  }
  return true;
}

/**
 * Returns valid deduplicated receipt & credit totals allocated to each clientBillId effective <= asOnDate.
 */
export function buildEffectiveAllocationIndex({
  receiptAllocations = [],
  cashReceipts = [],
  creditAdjustments = [],
  asOnDate = getLocalTodayISO(),
}) {
  const receiptMap = new Map();
  for (const r of cashReceipts || []) {
    if (r?.id) receiptMap.set(r.id, r);
  }

  const seenAllocIds = new Set();
  const billReceiptPaise = new Map();
  const receiptAllocatedPaise = new Map();
  const billAllocRowsMap = new Map();

  for (const alloc of receiptAllocations || []) {
    if (!alloc || !alloc.clientBillId) continue;
    if (alloc.id && seenAllocIds.has(alloc.id)) continue;
    if (alloc.id) seenAllocIds.add(alloc.id);

    if (alloc.isReversed && (!alloc.reversedAt || String(alloc.reversedAt).slice(0, 10) <= asOnDate)) {
      continue;
    }

    const parentReceipt = alloc.receiptId ? receiptMap.get(alloc.receiptId) : null;
    if (alloc.receiptId && parentReceipt && !isReceiptValidOnDate(parentReceipt, asOnDate)) {
      continue;
    }

    const effDate = getEffectiveAllocationDate(alloc, parentReceipt);
    if (asOnDate && effDate && effDate > asOnDate) continue;

    const amtPaise = Math.max(0, toPaise(alloc.amount));
    if (amtPaise === 0) continue;

    billReceiptPaise.set(
      alloc.clientBillId,
      (billReceiptPaise.get(alloc.clientBillId) || 0) + amtPaise
    );

    if (alloc.receiptId) {
      receiptAllocatedPaise.set(
        alloc.receiptId,
        (receiptAllocatedPaise.get(alloc.receiptId) || 0) + amtPaise
      );
    }

    const rows = billAllocRowsMap.get(alloc.clientBillId) || [];
    rows.push({
      ...alloc,
      effectiveDate: effDate,
      voucherNo: parentReceipt?.voucherNo || alloc.receiptId || '—',
      paymentMethod: parentReceipt?.paymentMethod || 'Cash / Bank',
      receiptStatus: parentReceipt?.status || 'Posted',
    });
    billAllocRowsMap.set(alloc.clientBillId, rows);
  }

  const seenCreditIds = new Set();
  const billCreditPaise = new Map();
  const billCreditRowsMap = new Map();

  for (const adj of creditAdjustments || []) {
    if (!adj || !adj.clientBillId) continue;
    if (adj.id && seenCreditIds.has(adj.id)) continue;
    if (adj.id) seenCreditIds.add(adj.id);
    if (!isCreditAdjustmentValidOnDate(adj, asOnDate)) continue;

    const amtPaise = Math.max(0, toPaise(adj.amount));
    if (amtPaise === 0) continue;

    billCreditPaise.set(
      adj.clientBillId,
      (billCreditPaise.get(adj.clientBillId) || 0) + amtPaise
    );
    const rows = billCreditRowsMap.get(adj.clientBillId) || [];
    rows.push(adj);
    billCreditRowsMap.set(adj.clientBillId, rows);
  }

  return {
    billReceiptPaise,
    billCreditPaise,
    receiptAllocatedPaise,
    billAllocRowsMap,
    billCreditRowsMap,
  };
}

/**
 * Calculates overdue days (Due Date basis) or invoice age (Invoice Date basis).
 * Returns null if basis === 'Due Date' and invoice lacks a reliable dueDate.
 */
export function calculateOverdueDays(bill, asOnDate = getLocalTodayISO(), basis = 'Due Date') {
  if (!bill || !asOnDate) return 0;
  if (basis === 'Invoice Date') {
    const invDate = bill.billDate || bill.transactionDate || '';
    if (!invDate) return null;
    return Math.max(0, diffDays(asOnDate, invDate));
  }
  if (!bill.dueDate) return null;
  // Invoices due today (dueDate === asOnDate) -> 0 (Due Today, NOT overdue)
  return Math.max(0, diffDays(asOnDate, bill.dueDate));
}

export function classifyRecoveryAgeingBucket({
  overdueDays,
  hasDueDate = true,
  basis = 'Due Date',
  ranges = { d1End: 30, d2End: 60, d3End: 90 },
}) {
  if (basis === 'Due Date' && !hasDueDate) return 'unknown';
  const days = toSafeNumber(overdueDays);
  if (days <= 0) return 'not_due';
  const d1 = toSafeNumber(ranges?.d1End || 30);
  const d2 = toSafeNumber(ranges?.d2End || 60);
  const d3 = toSafeNumber(ranges?.d3End || 90);
  if (days <= d1) return '1_30';
  if (days <= d2) return '31_60';
  if (days <= d3) return '61_90';
  return 'above_90';
}

/**
 * Computes comprehensive receivable standing for a single Client Bill as of `asOnDate`.
 * Uses strictly integer paise math; never invents payments or mutates records.
 */
export function calculateInvoiceOutstanding(
  bill,
  {
    receiptAllocations = [],
    cashReceipts = [],
    creditAdjustments = [],
    asOnDate = getLocalTodayISO(),
    ageingBasis = 'Due Date',
    ageingRanges = null,
    allocationIndex = null,
  } = {}
) {
  const netAmountPaise = Math.max(0, toPaise(bill?.grandTotal ?? bill?.totalAmount ?? 0));
  const netAmount = fromPaise(netAmountPaise);
  const activeOnDate = isInvoiceActiveOnDate(bill, asOnDate);

  if (!activeOnDate) {
    const lifecycle = bill?.lifecycleStatus || 'Issued';
    return {
      isActiveReceivable: false,
      lifecycleStatus: lifecycle,
      invoiceAmount: netAmount,
      receivedAmount: 0,
      creditAdjustments: 0,
      rawBalance: 0,
      outstandingAmount: 0,
      overpaymentCredit: 0,
      paymentStatus: lifecycle === 'Cancelled' ? 'Cancelled' : 'Draft',
      isOverdue: false,
      overdueDays: 0,
      hasDueDate: Boolean(bill?.dueDate),
      ageingBucket: 'not_due',
      allocations: [],
      credits: [],
    };
  }

  const index =
    allocationIndex ||
    buildEffectiveAllocationIndex({
      receiptAllocations,
      cashReceipts,
      creditAdjustments,
      asOnDate,
    });

  const receivedPaise = index.billReceiptPaise.get(bill.id) || 0;
  const creditPaise = index.billCreditPaise.get(bill.id) || 0;
  const settledPaise = receivedPaise + creditPaise;
  const rawBalancePaise = netAmountPaise - settledPaise;
  const reportablePaise = Math.max(0, rawBalancePaise);
  const overpaymentPaise = rawBalancePaise < 0 ? Math.abs(rawBalancePaise) : 0;

  let paymentStatus = 'Unpaid';
  if (reportablePaise === 0 && netAmountPaise > 0) {
    paymentStatus = 'Paid';
  } else if (settledPaise > 0 && reportablePaise > 0) {
    paymentStatus = 'Partially Paid';
  }

  const hasDueDate = Boolean(bill?.dueDate);
  const rawOverdue = calculateOverdueDays(bill, asOnDate, ageingBasis);
  const dueDateOverdueDays =
    ageingBasis === 'Due Date' ? rawOverdue : calculateOverdueDays(bill, asOnDate, 'Due Date');

  const isOverdue =
    reportablePaise > 0 &&
    dueDateOverdueDays !== null &&
    dueDateOverdueDays > 0;

  const ageingBucket =
    reportablePaise > 0
      ? classifyRecoveryAgeingBucket({
          overdueDays: rawOverdue ?? 0,
          hasDueDate: ageingBasis === 'Due Date' ? hasDueDate : Boolean(bill?.billDate || bill?.transactionDate),
          basis: ageingBasis,
          ranges: ageingRanges,
        })
      : 'not_due';

  const allocations = index.billAllocRowsMap.get(bill.id) || [];
  const lastReceiptDate = allocations
    .map((a) => a.effectiveDate)
    .filter(Boolean)
    .sort()
    .slice(-1)[0] || null;

  return {
    isActiveReceivable: true,
    lifecycleStatus: 'Issued',
    invoiceAmount: netAmount,
    receivedAmount: fromPaise(receivedPaise),
    creditAdjustments: fromPaise(creditPaise),
    rawBalance: fromPaise(rawBalancePaise),
    outstandingAmount: fromPaise(reportablePaise),
    overpaymentCredit: fromPaise(overpaymentPaise),
    paymentStatus,
    isOverdue,
    overdueDays: rawOverdue ?? 0,
    dueDateOverdueDays: dueDateOverdueDays ?? 0,
    hasDueDate,
    ageingBucket,
    lastReceiptDate,
    allocations,
    credits: index.billCreditRowsMap.get(bill.id) || [],
  };
}

/**
 * Computes exhaustive Ageing Buckets guaranteeing Sum(buckets.amount) === Total Reportable Outstanding.
 */
export function calculateAgeingBuckets(
  outstandingInvoices = [],
  { ranges = null } = {}
) {
  const bucketLabels = ranges
    ? [
        { key: 'not_due', label: 'Not Due / Due Today', shortLabel: 'Not Due', color: '#16A34A', tone: 'success' },
        { key: '1_30', label: `1–${ranges.d1End} Days`, shortLabel: `1–${ranges.d1End}d`, color: '#2563EB', tone: 'info' },
        { key: '31_60', label: `${ranges.d1End + 1}–${ranges.d2End} Days`, shortLabel: `${ranges.d1End + 1}–${ranges.d2End}d`, color: '#D97706', tone: 'warning' },
        { key: '61_90', label: `${ranges.d2End + 1}–${ranges.d3End} Days`, shortLabel: `${ranges.d2End + 1}–${ranges.d3End}d`, color: '#EA580C', tone: 'orange' },
        { key: 'above_90', label: `Above ${ranges.d3End} Days`, shortLabel: `${ranges.d3End}+d`, color: '#DC2626', tone: 'danger' },
        { key: 'unknown', label: 'Due Date Not Available', shortLabel: 'No Due Date', color: '#64748B', tone: 'neutral' },
      ]
    : RECOVERY_AGEING_BUCKETS;

  let totalPaise = 0;
  const accum = new Map(bucketLabels.map((b) => [b.key, { amountPaise: 0, invoiceCount: 0 }]));

  for (const inv of outstandingInvoices || []) {
    const outPaise = Math.max(0, toPaise(inv.outstandingAmount));
    if (outPaise === 0) continue;
    totalPaise += outPaise;
    const key = accum.has(inv.ageingBucket) ? inv.ageingBucket : 'unknown';
    const cur = accum.get(key);
    cur.amountPaise += outPaise;
    cur.invoiceCount += 1;
  }

  const totalOutstanding = fromPaise(totalPaise);
  const buckets = bucketLabels.map((meta) => {
    const row = accum.get(meta.key) || { amountPaise: 0, invoiceCount: 0 };
    const amount = fromPaise(row.amountPaise);
    const percentage =
      totalPaise > 0 ? Number(((row.amountPaise / totalPaise) * 100).toFixed(1)) : 0;
    return {
      ...meta,
      amount,
      invoiceCount: row.invoiceCount,
      percentage,
    };
  });

  return {
    totalOutstanding,
    buckets,
  };
}

/**
 * Aggregates client-level receivables, overpayments, and unapplied client receipts without double-counting.
 */
export function calculateClientOutstanding({
  clientInvoices = [],
  clientReceipts = [],
  allocationIndex = null,
  asOnDate = getLocalTodayISO(),
}) {
  let totalBilledPaise = 0;
  let totalReceivedPaise = 0;
  let totalCreditsPaise = 0;
  let outstandingPaise = 0;
  let overduePaise = 0;
  let overpaymentCreditPaise = 0;
  let outstandingInvoiceCount = 0;

  const bucketPaise = {
    not_due: 0,
    '1_30': 0,
    '31_60': 0,
    '61_90': 0,
    above_90: 0,
    unknown: 0,
  };

  let oldestUnpaidInvoice = null;
  let lastPaymentDate = null;

  for (const inv of clientInvoices || []) {
    if (!inv.isActiveReceivable) continue;
    totalBilledPaise += toPaise(inv.invoiceAmount);
    totalReceivedPaise += toPaise(inv.receivedAmount);
    totalCreditsPaise += toPaise(inv.creditAdjustments);

    if (inv.lastReceiptDate && (!lastPaymentDate || inv.lastReceiptDate > lastPaymentDate)) {
      lastPaymentDate = inv.lastReceiptDate;
    }

    const overPaise = toPaise(inv.overpaymentCredit);
    if (overPaise > 0) overpaymentCreditPaise += overPaise;

    const outPaise = toPaise(inv.outstandingAmount);
    if (outPaise > 0) {
      outstandingInvoiceCount += 1;
      outstandingPaise += outPaise;
      if (inv.isOverdue) overduePaise += outPaise;
      const bKey = bucketPaise[inv.ageingBucket] !== undefined ? inv.ageingBucket : 'unknown';
      bucketPaise[bKey] += outPaise;

      const invDate = inv.billDate || inv.transactionDate || '';
      if (
        !oldestUnpaidInvoice ||
        (invDate && invDate < (oldestUnpaidInvoice.billDate || oldestUnpaidInvoice.transactionDate || '9999-99-99'))
      ) {
        oldestUnpaidInvoice = inv;
      }
    }
  }

  // Unapplied Advance = Posted receipts <= asOnDate minus allocations from those receipts <= asOnDate
  let unappliedAdvancePaise = 0;
  for (const rcpt of clientReceipts || []) {
    if (!isReceiptValidOnDate(rcpt, asOnDate)) continue;
    const txDate = rcpt.transactionDate || rcpt.receiptDate || '';
    if (txDate && (!lastPaymentDate || txDate > lastPaymentDate)) {
      lastPaymentDate = txDate;
    }
    const rcptTotalPaise = Math.max(0, toPaise(rcpt.amount));
    const allocatedPaise = allocationIndex?.receiptAllocatedPaise.get(rcpt.id) || 0;
    const unapplied = Math.max(0, rcptTotalPaise - allocatedPaise);
    unappliedAdvancePaise += unapplied;
  }

  return {
    totalInvoices: (clientInvoices || []).filter((i) => i.isActiveReceivable).length,
    outstandingInvoiceCount,
    totalBilled: fromPaise(totalBilledPaise),
    totalReceived: fromPaise(totalReceivedPaise),
    totalCreditAdjustments: fromPaise(totalCreditsPaise),
    outstandingAmount: fromPaise(outstandingPaise),
    overdueAmount: fromPaise(overduePaise),
    overpaymentCredit: fromPaise(overpaymentCreditPaise),
    unappliedAdvance: fromPaise(unappliedAdvancePaise),
    oldestUnpaidInvoice,
    lastPaymentDate,
    buckets: {
      not_due: fromPaise(bucketPaise.not_due),
      '1_30': fromPaise(bucketPaise['1_30']),
      '31_60': fromPaise(bucketPaise['31_60']),
      '61_90': fromPaise(bucketPaise['61_90']),
      above_90: fromPaise(bucketPaise.above_90),
      unknown: fromPaise(bucketPaise.unknown),
    },
  };
}

/**
 * Derives operational display status of a Collection Follow-up relative to referenceDate.
 */
export function deriveFollowUpDisplayState(followUp, referenceDate = getLocalTodayISO()) {
  const status = followUp?.status || 'Scheduled';
  if (status === 'Completed') {
    return { category: 'Completed', isOverdue: false, isDueToday: false, badgeStatus: 'Completed' };
  }
  if (status === 'Cancelled') {
    return { category: 'Cancelled', isOverdue: false, isDueToday: false, badgeStatus: 'Cancelled' };
  }
  const fDate = followUp?.followUpDate || '';
  if (fDate && fDate < referenceDate) {
    return { category: 'Overdue', isOverdue: true, isDueToday: false, badgeStatus: status };
  }
  if (fDate && fDate === referenceDate) {
    return { category: 'Due Today', isOverdue: false, isDueToday: true, badgeStatus: status };
  }
  return { category: 'Upcoming', isOverdue: false, isDueToday: false, badgeStatus: status };
}

export function roundRecoveryCurrency(val) {
  return roundCurrency(val);
}
