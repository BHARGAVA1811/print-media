/**
 * Centralized Financial, Date-Range, and Aging Calculation Utilities.
 * All monetary amounts are in INR.
 */

export const DATE_RANGE_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_quarter', label: 'This Quarter' },
  { value: 'this_fy', label: 'This Financial Year' },
  { value: 'custom', label: 'Custom Date Range' },
];

export const AGING_BUCKETS = [
  { key: 'not_due', label: 'Not Yet Due', tone: 'info' },
  { key: '0_30', label: '0–30 Days Overdue', tone: 'success' },
  { key: '31_60', label: '31–60 Days Overdue', tone: 'warning' },
  { key: '61_90', label: '61–90 Days Overdue', tone: 'warning' },
  { key: 'above_90', label: 'Above 90 Days Overdue', tone: 'danger' },
];

export const INDIAN_FY_MONTHS = [
  { monthIndex: 3, label: 'Apr' },
  { monthIndex: 4, label: 'May' },
  { monthIndex: 5, label: 'Jun' },
  { monthIndex: 6, label: 'Jul' },
  { monthIndex: 7, label: 'Aug' },
  { monthIndex: 8, label: 'Sep' },
  { monthIndex: 9, label: 'Oct' },
  { monthIndex: 10, label: 'Nov' },
  { monthIndex: 11, label: 'Dec' },
  { monthIndex: 0, label: 'Jan' },
  { monthIndex: 1, label: 'Feb' },
  { monthIndex: 2, label: 'Mar' },
];

export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function diffDays(laterISO, earlierISO) {
  const d1 = parseISODate(laterISO);
  const d2 = parseISODate(earlierISO);
  if (!d1 || !d2) return 0;
  return Math.round((d1.getTime() - d2.getTime()) / (1000 * 60 * 60 * 24));
}

export function addDaysISO(iso, days) {
  const d = parseISODate(iso);
  if (!d) return iso;
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/**
 * Resolves a preset or custom date range relative to the reference date and active FY.
 */
export function resolveDateRange({
  preset = 'this_fy',
  customStart = '',
  customEnd = '',
  fy = null,
  referenceDate = null,
}) {
  const now = referenceDate ? parseISODate(referenceDate) : new Date();
  const fyStart = fy?.startDate || '2026-04-01';
  const fyEnd = fy?.endDate || '2027-03-31';

  // Clamp reference anchor inside selected FY when viewing historical/future FYs
  let anchor = now;
  const fyStartDate = parseISODate(fyStart);
  const fyEndDate = parseISODate(fyEnd);
  if (fyStartDate && fyEndDate) {
    if (anchor < fyStartDate || anchor > fyEndDate) {
      anchor = fyEndDate;
    }
  }

  let startDate = fyStart;
  let endDate = fyEnd;

  if (preset === 'today') {
    startDate = toISODate(anchor);
    endDate = toISODate(anchor);
  } else if (preset === 'yesterday') {
    const yest = new Date(anchor);
    yest.setDate(yest.getDate() - 1);
    startDate = toISODate(yest);
    endDate = toISODate(yest);
  } else if (preset === 'this_week') {
    const day = anchor.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(anchor);
    monday.setDate(anchor.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    startDate = toISODate(monday);
    endDate = toISODate(sunday);
  } else if (preset === 'this_month') {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    startDate = toISODate(first);
    endDate = toISODate(last);
  } else if (preset === 'last_month') {
    const first = new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1);
    const last = new Date(anchor.getFullYear(), anchor.getMonth(), 0);
    startDate = toISODate(first);
    endDate = toISODate(last);
  } else if (preset === 'this_quarter') {
    const qStartMonth = Math.floor(anchor.getMonth() / 3) * 3;
    const first = new Date(anchor.getFullYear(), qStartMonth, 1);
    const last = new Date(anchor.getFullYear(), qStartMonth + 3, 0);
    startDate = toISODate(first);
    endDate = toISODate(last);
  } else if (preset === 'custom') {
    startDate = customStart || fyStart;
    endDate = customEnd || fyEnd;
  }

  // Previous equivalent period for comparison
  const spanDays = Math.max(1, diffDays(endDate, startDate) + 1);
  const prevEndDate = addDaysISO(startDate, -1);
  const prevStartDate = addDaysISO(prevEndDate, -(spanDays - 1));

  return {
    preset,
    startDate,
    endDate,
    prevStartDate,
    prevEndDate,
    cutoffDate: endDate,
    spanDays,
  };
}

export function isWithinDateRange(isoDate, startDate, endDate) {
  if (!isoDate) return false;
  return isoDate >= startDate && isoDate <= endDate;
}

/**
 * Computes safe percentage delta without NaN or Infinity.
 * Returns null when previous baseline is 0 so UI displays "N/A" cleanly.
 */
export function computePercentChange(currentValue, previousValue) {
  const cur = Number(currentValue || 0);
  const prev = Number(previousValue || 0);
  if (prev === 0) {
    return null;
  }
  const pct = ((cur - prev) / Math.abs(prev)) * 100;
  if (!Number.isFinite(pct)) return null;
  return Number(pct.toFixed(1));
}

export function computeAllocatedAmount(allocations, targetKey, targetId, cutoffDate = null) {
  return allocations
    .filter((alloc) => {
      if (alloc[targetKey] !== targetId) return false;
      if (cutoffDate && alloc.allocationDate > cutoffDate) return false;
      return true;
    })
    .reduce((sum, alloc) => sum + Number(alloc.amount || 0), 0);
}

/**
 * Derives invoice payment status from total, allocated receipts, and due date.
 */
export function resolveInvoicePaymentStatus(totalAmount, receivedAmount, dueDate, cutoffDate) {
  const total = Number(totalAmount || 0);
  const received = Math.min(total, Number(receivedAmount || 0));
  const outstanding = Math.max(0, total - received);

  if (outstanding <= 0 && total > 0) {
    return 'Paid';
  }
  if (dueDate && cutoffDate && dueDate < cutoffDate && outstanding > 0) {
    return 'Overdue';
  }
  if (received > 0 && outstanding > 0) {
    return 'Partially Paid';
  }
  return 'Unpaid';
}

export function classifyAgingBucket(dueDate, cutoffDate) {
  const overdueDays = diffDays(cutoffDate, dueDate);
  if (overdueDays <= 0) return 'not_due';
  if (overdueDays <= 30) return '0_30';
  if (overdueDays <= 60) return '31_60';
  if (overdueDays <= 90) return '61_90';
  return 'above_90';
}

export function formatShortINR(amount) {
  const parsed = Number(amount);
  const num = Number.isFinite(parsed) ? parsed : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}
