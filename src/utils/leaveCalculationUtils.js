/**
 * Centralized Leave & Optional Holiday Calculation & Ledger Engine (Phase 10).
 * Rules:
 * - Transaction-based leave ledger: Opening, Accrual, Adjustment, Carry Forward, Approved Deduction, Reversal, Expiry.
 * - Available Balance = Valid Credits - Valid Approved Deductions <= asOnDate.
 * - Projected Balance = Available Balance - Pending Requested Days.
 * - Deduplicates deductions and reversals per applicationId so double-deduction/double-reversal never occurs.
 */

import { enumerateDateRangeISO, isWeeklyOffDate } from './payrollDateUtils.js';

export function roundLeaveDays(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Counts requested leave days strictly on local calendar dates according to leave policy configuration.
 */
export function calculateRequestedLeaveDays({
  fromDate,
  toDate,
  isHalfDay = false,
  policy = null,
  companyHolidays = [],
  weeklyOffDays = [0],
}) {
  if (!fromDate || !toDate || fromDate > toDate) {
    return {
      days: 0,
      calendarDays: 0,
      excludedHolidays: 0,
      excludedWeeklyOffs: 0,
      valid: false,
      error: 'From Date cannot be later than To Date.',
    };
  }

  if (isHalfDay) {
    if (fromDate !== toDate) {
      return {
        days: 0,
        calendarDays: 0,
        excludedHolidays: 0,
        excludedWeeklyOffs: 0,
        valid: false,
        error: 'Half-day leave can only be applied for a single calendar date.',
      };
    }
    if (policy && policy.halfDayAllowed === false) {
      return {
        days: 0,
        calendarDays: 1,
        excludedHolidays: 0,
        excludedWeeklyOffs: 0,
        valid: false,
        error: `${policy.leaveTypeName || 'Selected leave policy'} does not allow half-day leave.`,
      };
    }
    return {
      days: 0.5,
      calendarDays: 1,
      excludedHolidays: 0,
      excludedWeeklyOffs: 0,
      valid: true,
    };
  }

  const dates = enumerateDateRangeISO(fromDate, toDate);
  const holidaySet = new Set(
    (companyHolidays || [])
      .filter((h) => h.status !== 'Inactive' && h.holidayType !== 'Optional Holiday')
      .map((h) => h.date)
  );

  // Respect explicit policy flags; default to false if not configured so holidays aren't silently stripped
  const excludeHolidays = Boolean(policy?.excludeHolidays);
  const excludeWeeklyOffs = Boolean(policy?.excludeWeeklyOffs);

  let counted = 0;
  let excludedHolidays = 0;
  let excludedWeeklyOffs = 0;

  for (const d of dates) {
    const isOff = isWeeklyOffDate(d, weeklyOffDays);
    const isHol = holidaySet.has(d);
    if (excludeHolidays && isHol) {
      excludedHolidays += 1;
      continue;
    }
    if (excludeWeeklyOffs && isOff) {
      excludedWeeklyOffs += 1;
      continue;
    }
    counted += 1;
  }

  return {
    days: roundLeaveDays(counted),
    calendarDays: dates.length,
    excludedHolidays,
    excludedWeeklyOffs,
    valid: true,
  };
}

/**
 * Evaluates a single leave type balance from ledger transactions <= asOnDate.
 */
export function calculateLeaveLedgerBalance({
  ledgerTransactions = [],
  employeeId,
  leaveTypeCode,
  leaveTypeId = '',
  policyPeriod = '',
  asOnDate = '9999-12-31',
  pendingApplications = [],
}) {
  let openingBalance = 0;
  let accruedLeave = 0;
  let adjustments = 0;
  let carryForward = 0;
  let approvedTaken = 0;
  let reversals = 0;
  let expiredLeave = 0;

  const seenAppTx = new Set();

  for (const tx of ledgerTransactions || []) {
    if (!tx || tx.employeeId !== employeeId) continue;
    if (leaveTypeCode && tx.leaveTypeCode !== leaveTypeCode && (!leaveTypeId || tx.leavePolicyId !== leaveTypeId)) {
      continue;
    }
    if (policyPeriod && tx.policyPeriod && tx.policyPeriod !== policyPeriod) continue;
    const effDate = String(tx.transactionDate || tx.effectiveDate || '').slice(0, 10);
    if (asOnDate && effDate && effDate > asOnDate) continue;

    // Prevent duplicate deduction / reversal per application
    if (tx.applicationId && (tx.transactionType === 'APPROVED_DEDUCTION' || tx.transactionType === 'CANCELLATION_REVERSAL')) {
      const dedupeKey = `${tx.applicationId}::${tx.transactionType}`;
      if (seenAppTx.has(dedupeKey)) continue;
      seenAppTx.add(dedupeKey);
    }

    const days = Number(tx.days || 0);
    switch (tx.transactionType) {
      case 'OPENING_BALANCE':
        openingBalance += days;
        break;
      case 'ACCRUAL':
        accruedLeave += days;
        break;
      case 'CARRY_FORWARD':
        carryForward += days;
        break;
      case 'MANUAL_ADJUSTMENT':
        adjustments += days;
        break;
      case 'APPROVED_DEDUCTION':
        approvedTaken += Math.abs(days);
        break;
      case 'CANCELLATION_REVERSAL':
        reversals += Math.abs(days);
        break;
      case 'EXPIRY':
        expiredLeave += Math.abs(days);
        break;
      default:
        break;
    }
  }

  const netTaken = Math.max(0, roundLeaveDays(approvedTaken - reversals));
  const totalCredits = roundLeaveDays(openingBalance + accruedLeave + carryForward + adjustments);
  const availableBalance = roundLeaveDays(totalCredits - netTaken - expiredLeave);

  const pendingRequestedDays = roundLeaveDays(
    (pendingApplications || [])
      .filter(
        (app) =>
          app.employeeId === employeeId &&
          app.status === 'Pending Approval' &&
          (!leaveTypeCode || app.leaveTypeCode === leaveTypeCode) &&
          (!asOnDate || !app.applicationDate || app.applicationDate <= asOnDate)
      )
      .reduce((s, app) => s + Number(app.requestedDays || 0), 0)
  );

  const projectedBalance = roundLeaveDays(availableBalance - pendingRequestedDays);

  return {
    openingBalance: roundLeaveDays(openingBalance),
    accruedLeave: roundLeaveDays(accruedLeave),
    adjustments: roundLeaveDays(adjustments),
    carryForward: roundLeaveDays(carryForward),
    approvedTaken: netTaken,
    reversals: roundLeaveDays(reversals),
    expiredLeave: roundLeaveDays(expiredLeave),
    totalCredits,
    availableBalance,
    pendingRequestedDays,
    projectedBalance,
  };
}
