/**
 * Centralized Optional Salary Structure & Proration Calculation Engine (Phase 10 Proposed Demo).
 * Uses integer paise arithmetic via clientBillCalculationUtils helpers to prevent floating-point drift.
 *
 * Strictly behind `salaryModuleEnabled` feature flag.
 * Does NOT hardcode statutory Indian PF/ESI/PT/TDS rates unless manually configured on a structure.
 * Does NOT double-subtract Loss of Pay when unpaid days already prorate gross earnings.
 */

import { fromPaise, roundCurrency, toPaise, toSafeNumber } from './clientBillCalculationUtils.js';

export const PRORATION_BASES = [
  { value: 'CALENDAR_DAYS', label: 'Calendar Days in Month (28/29/30/31)' },
  { value: 'SCHEDULED_WORKING_DAYS', label: 'Scheduled Working Days (Excl. Weekly Offs & Holidays)' },
  { value: 'FIXED_30_DAYS', label: 'Fixed 30-Day Standard Month' },
];

/**
 * Resolves salary structure component amounts with explicit cycle detection.
 */
export function resolveSalaryComponents(components = [], manualOverrides = {}) {
  const compMap = new Map();
  for (const c of components || []) {
    if (c?.code) compMap.set(c.code, c);
  }

  const resolvedPaise = new Map();
  const visiting = new Set();

  function evaluateComponent(code) {
    if (resolvedPaise.has(code)) return resolvedPaise.get(code);
    if (visiting.has(code)) {
      throw new Error(`Circular salary component dependency detected involving "${code}".`);
    }
    const comp = compMap.get(code);
    if (!comp) return 0;

    visiting.add(code);
    let amtPaise = 0;
    const override = manualOverrides[code];

    if (comp.calculationType === 'MANUAL') {
      amtPaise = Math.max(0, toPaise(override ?? comp.defaultAmount ?? 0));
    } else if (comp.calculationType === 'PERCENT_OF_COMPONENT') {
      const baseCode = comp.baseComponentCode;
      if (!baseCode || !compMap.has(baseCode)) {
        amtPaise = 0;
      } else {
        const basePaise = evaluateComponent(baseCode);
        const pct = Math.max(0, toSafeNumber(comp.percentage));
        amtPaise = Math.round((basePaise * pct) / 100);
      }
    } else {
      // FIXED
      amtPaise = Math.max(0, toPaise(override ?? comp.defaultAmount ?? 0));
    }

    visiting.delete(code);
    resolvedPaise.set(code, amtPaise);
    return amtPaise;
  }

  const earnings = [];
  const deductions = [];
  let monthlyGrossPaise = 0;
  let monthlyDeductionsPaise = 0;

  for (const comp of components || []) {
    const paise = evaluateComponent(comp.code);
    const item = {
      ...comp,
      monthlyAmount: fromPaise(paise),
    };
    if (comp.category === 'Deduction') {
      monthlyDeductionsPaise += paise;
      deductions.push(item);
    } else {
      monthlyGrossPaise += paise;
      earnings.push(item);
    }
  }

  return {
    earnings,
    deductions,
    monthlyGrossSalary: fromPaise(monthlyGrossPaise),
    monthlyDeductions: fromPaise(monthlyDeductionsPaise),
    estimatedMonthlyNet: roundCurrency(fromPaise(monthlyGrossPaise - monthlyDeductionsPaise)),
  };
}

/**
 * Computes one employee's payroll calculation snapshot for a payroll period.
 * Prevents double-counting LOP: unpaid days strictly reduce Paid Days / Proration Ratio once.
 */
export function calculateEmployeePayrollLine({
  employee,
  assignment = null,
  structure = null,
  attendanceSummary = null,
  unpaidLeaveDays = 0,
  additionalEarnings = 0,
  manualDeductionAdjustment = 0,
  prorationBasis = 'CALENDAR_DAYS',
  daysInMonth = 30,
  activeDaysInMonth = null,
}) {
  if (!assignment || !structure) {
    return {
      valid: false,
      error: 'Missing active salary structure assignment for employee.',
      employeeId: employee?.id || '',
      grossMonthlySalary: 0,
      scheduledWorkingDays: attendanceSummary?.scheduledWorkingDays || 0,
      paidDays: 0,
      unpaidDays: 0,
      proratedEarnings: 0,
      additionalEarnings: 0,
      grossEarnings: 0,
      totalDeductions: 0,
      netPay: 0,
      isNegativeNetPay: false,
      hasAttendanceIssues: false,
      earningsBreakdown: [],
      deductionsBreakdown: [],
    };
  }

  const resolved = resolveSalaryComponents(
    structure.components || [],
    assignment.componentOverrides || {}
  );

  const basisDenominator =
    prorationBasis === 'FIXED_30_DAYS'
      ? 30
      : prorationBasis === 'SCHEDULED_WORKING_DAYS'
        ? Math.max(1, Number(attendanceSummary?.scheduledWorkingDays || daysInMonth))
        : Math.max(1, Number(daysInMonth || 30));

  const unmarkedDays = Number(attendanceSummary?.unmarkedDays || 0);
  const absentDays = Number(attendanceSummary?.absentDays || 0);
  const halfDays = Number(attendanceSummary?.halfDays || 0);
  const activeSpan = activeDaysInMonth !== null ? Math.max(0, Number(activeDaysInMonth)) : basisDenominator;

  // Unpaid days = explicitly Absent days + explicit Loss Of Pay leave days + half of Half-Days (unless covered by paid half-leave)
  const rawUnpaidDays = Math.max(0, absentDays + Number(unpaidLeaveDays || 0));
  const midMonthNonEmploymentDays =
    prorationBasis === 'SCHEDULED_WORKING_DAYS'
      ? 0
      : Math.max(0, basisDenominator - activeSpan);

  let paidDays = 0;
  if (prorationBasis === 'SCHEDULED_WORKING_DAYS') {
    paidDays = Math.max(0, basisDenominator - rawUnpaidDays - halfDays * 0.5);
  } else {
    paidDays = Math.max(0, basisDenominator - midMonthNonEmploymentDays - rawUnpaidDays);
  }

  const prorationRatio = Math.min(1, Math.max(0, paidDays / basisDenominator));

  const earningsBreakdown = resolved.earnings.map((e) => {
    const basePaise = toPaise(e.monthlyAmount);
    const proratedPaise = Math.round(basePaise * prorationRatio);
    return {
      code: e.code,
      name: e.name,
      monthlyAmount: e.monthlyAmount,
      amount: fromPaise(proratedPaise),
    };
  });

  const extraEarnPaise = Math.max(0, toPaise(additionalEarnings));
  if (extraEarnPaise > 0) {
    earningsBreakdown.push({
      code: 'ADDL_EARN',
      name: 'Additional Approved Earnings',
      monthlyAmount: fromPaise(extraEarnPaise),
      amount: fromPaise(extraEarnPaise),
    });
  }

  const grossEarningsPaise =
    earningsBreakdown.reduce((s, e) => s + toPaise(e.amount), 0);

  const deductionsBreakdown = resolved.deductions.map((d) => {
    const amtPaise = toPaise(d.monthlyAmount);
    return {
      code: d.code,
      name: d.name,
      amount: fromPaise(amtPaise),
    };
  });

  const extraDedPaise = Math.max(0, toPaise(manualDeductionAdjustment));
  if (extraDedPaise > 0) {
    deductionsBreakdown.push({
      code: 'ADDL_DED',
      name: 'Manual / Recovery Deduction',
      amount: fromPaise(extraDedPaise),
    });
  }

  const totalDeductionsPaise = deductionsBreakdown.reduce((s, d) => s + toPaise(d.amount), 0);
  const netPayPaise = grossEarningsPaise - totalDeductionsPaise;
  const isNegativeNetPay = netPayPaise < 0;

  return {
    valid: true,
    employeeId: employee.id,
    employeeCode: employee.code,
    employeeName: employee.name,
    departmentName: employee.departmentName || '',
    structureId: structure.id,
    structureName: structure.name,
    structureVersion: structure.version || 1,
    grossMonthlySalary: resolved.monthlyGrossSalary,
    prorationBasis,
    basisDenominator,
    scheduledWorkingDays: attendanceSummary?.scheduledWorkingDays || basisDenominator,
    paidDays: Number(paidDays.toFixed(2)),
    unpaidDays: Number((rawUnpaidDays + midMonthNonEmploymentDays).toFixed(2)),
    additionalEarnings: fromPaise(extraEarnPaise),
    grossEarnings: fromPaise(grossEarningsPaise),
    totalDeductions: fromPaise(totalDeductionsPaise),
    // Never silently clamp negative net salary to 0 — flag explicitly for Payroll review
    netPay: fromPaise(netPayPaise),
    isNegativeNetPay,
    hasAttendanceIssues: unmarkedDays > 0 || Number(attendanceSummary?.conflictCount || 0) > 0,
    unmarkedDays,
    earningsBreakdown,
    deductionsBreakdown,
  };
}
