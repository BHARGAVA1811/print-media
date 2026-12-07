import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonthDateList,
  datesOverlap,
  enumerateDateRangeISO,
  getDaysInMonth,
  isEmployeeActiveOnDate,
  isWeeklyOffDate,
} from '../src/utils/payrollDateUtils.js';
import {
  calculateMonthlyAttendanceSummary,
  calculateWorkingHours,
  deriveShiftPunctuality,
  resolveEffectiveAttendanceStatus,
} from '../src/utils/attendanceCalculationUtils.js';
import {
  calculateLeaveLedgerBalance,
  calculateRequestedLeaveDays,
} from '../src/utils/leaveCalculationUtils.js';
import {
  calculateEmployeePayrollLine,
  resolveSalaryComponents,
} from '../src/utils/payrollCalculationUtils.js';

describe('Phase 10 Payroll Date, Attendance, Leave & Salary Utilities', () => {
  it('computes local month days accurately for leap, non-leap, 30-day and 31-day months', () => {
    assert.equal(getDaysInMonth(2024, 2), 29);
    assert.equal(getDaysInMonth(2026, 2), 28);
    assert.equal(getDaysInMonth(2026, 4), 30);
    assert.equal(getDaysInMonth(2026, 8), 31);

    const febLeap = buildMonthDateList(2024, 2);
    assert.equal(febLeap[0].iso, '2024-02-01');
    assert.equal(febLeap[28].iso, '2024-02-29');

    assert.deepEqual(enumerateDateRangeISO('2026-08-19', '2026-08-21'), [
      '2026-08-19',
      '2026-08-20',
      '2026-08-21',
    ]);
    assert.equal(datesOverlap('2026-08-10', '2026-08-12', '2026-08-12', '2026-08-15'), true);
    assert.equal(datesOverlap('2026-08-10', '2026-08-12', '2026-08-13', '2026-08-15'), false);

    // 2026-08-23 is Sunday
    assert.equal(isWeeklyOffDate('2026-08-23', [0]), true);
    assert.equal(isWeeklyOffDate('2026-08-24', [0]), false);

    const emp = { status: 'Active', joiningDate: '2026-08-10', exitDate: '2026-08-25' };
    assert.equal(isEmployeeActiveOnDate(emp, '2026-08-09'), false);
    assert.equal(isEmployeeActiveOnDate(emp, '2026-08-10'), true);
    assert.equal(isEmployeeActiveOnDate(emp, '2026-08-25'), true);
    assert.equal(isEmployeeActiveOnDate(emp, '2026-08-26'), false);
  });

  it('computes working hours, overnight shifts, missing punch handling, and shift punctuality safely', () => {
    const dayShift = calculateWorkingHours({
      checkInTime: '09:30',
      checkOutTime: '18:30',
      breakMinutes: 30,
      isOvernightShift: false,
    });
    assert.equal(dayShift.available, true);
    assert.equal(dayShift.hours, 8.5);

    const overnightShift = calculateWorkingHours({
      checkInTime: '22:00',
      checkOutTime: '06:00',
      breakMinutes: 30,
      isOvernightShift: true,
    });
    assert.equal(overnightShift.available, true);
    assert.equal(overnightShift.hours, 7.5);

    const missingOut = calculateWorkingHours({ checkInTime: '09:30', checkOutTime: '' });
    assert.equal(missingOut.available, false);
    assert.equal(missingOut.isIncomplete, true);

    const noGrace = deriveShiftPunctuality({
      checkInTime: '09:45',
      checkOutTime: '18:00',
      shift: { startTime: '09:30', endTime: '18:30' },
    });
    assert.equal(noGrace.available, false);

    const shiftWithGrace = {
      startTime: '09:30',
      endTime: '18:30',
      graceInMinutes: 10,
      graceOutMinutes: 10,
      isOvernight: false,
    };
    const punct = deriveShiftPunctuality({
      checkInTime: '09:50',
      checkOutTime: '18:00',
      shift: shiftWithGrace,
    });
    assert.equal(punct.available, true);
    assert.equal(punct.isLateArrival, true);
    assert.equal(punct.lateMinutes, 20);
    assert.equal(punct.isEarlyDeparture, true);
    assert.equal(punct.earlyMinutes, 30);
  });

  it('never classifies Not Marked as Absent and flags attendance vs approved leave conflicts cleanly', () => {
    const emp = { id: 'E1', status: 'Active', joiningDate: '2025-01-01' };

    const unmarked = resolveEffectiveAttendanceStatus({
      dateISO: '2026-08-21',
      employee: emp,
      recordedRecord: null,
      weeklyOffDays: [0],
    });
    assert.equal(unmarked.effectiveStatus, 'Not Marked');

    const conflict = resolveEffectiveAttendanceStatus({
      dateISO: '2026-08-21',
      employee: emp,
      recordedRecord: { status: 'Present', checkInTime: '09:35', checkOutTime: '18:30' },
      approvedLeave: { id: 'LV-1', status: 'Approved', isHalfDay: false },
      weeklyOffDays: [0],
    });
    assert.equal(conflict.hasLeaveConflict, true);
    assert.equal(conflict.effectiveStatus, 'Present');

    const summary = calculateMonthlyAttendanceSummary([
      unmarked,
      { activeOnDate: true, effectiveStatus: 'Present', punctuality: { isLateArrival: true } },
      { activeOnDate: true, effectiveStatus: 'Absent' },
      { activeOnDate: true, effectiveStatus: 'Half Day' },
    ]);
    assert.equal(summary.unmarkedDays, 1);
    assert.equal(summary.presentDays, 1);
    assert.equal(summary.absentDays, 1);
    assert.equal(summary.halfDays, 1);
    assert.equal(summary.lateCount, 1);
  });

  it('calculates leave days cleanly and deduplicates ledger deductions & cancellation reversals', () => {
    const req = calculateRequestedLeaveDays({
      fromDate: '2026-08-22',
      toDate: '2026-08-24', // Sat, Sun(off), Mon
      isHalfDay: false,
      policy: { excludeHolidays: true, excludeWeeklyOffs: true, leaveTypeName: 'Casual Leave' },
      companyHolidays: [{ date: '2026-08-24', holidayType: 'Public Holiday', status: 'Active' }],
      weeklyOffDays: [0],
    });
    assert.equal(req.valid, true);
    assert.equal(req.days, 1);
    assert.equal(req.excludedWeeklyOffs, 1);
    assert.equal(req.excludedHolidays, 1);

    const halfInvalid = calculateRequestedLeaveDays({
      fromDate: '2026-08-20',
      toDate: '2026-08-21',
      isHalfDay: true,
    });
    assert.equal(halfInvalid.valid, false);

    const bal = calculateLeaveLedgerBalance({
      employeeId: 'EXC-01',
      leaveTypeCode: 'CL',
      asOnDate: '2026-08-21',
      ledgerTransactions: [
        { employeeId: 'EXC-01', leaveTypeCode: 'CL', transactionType: 'OPENING_BALANCE', days: 4, transactionDate: '2026-04-01' },
        { employeeId: 'EXC-01', leaveTypeCode: 'CL', transactionType: 'ACCRUAL', days: 4, transactionDate: '2026-08-01' },
        { employeeId: 'EXC-01', leaveTypeCode: 'CL', transactionType: 'APPROVED_DEDUCTION', days: 2, applicationId: 'A1', transactionDate: '2026-08-10' },
        // Duplicate application deduction ignored
        { employeeId: 'EXC-01', leaveTypeCode: 'CL', transactionType: 'APPROVED_DEDUCTION', days: 2, applicationId: 'A1', transactionDate: '2026-08-10' },
        { employeeId: 'EXC-01', leaveTypeCode: 'CL', transactionType: 'CANCELLATION_REVERSAL', days: 1, applicationId: 'A2', transactionDate: '2026-08-15' },
        // Future credit after asOnDate ignored
        { employeeId: 'EXC-01', leaveTypeCode: 'CL', transactionType: 'ACCRUAL', days: 3, transactionDate: '2026-09-01' },
      ],
      pendingApplications: [
        { employeeId: 'EXC-01', leaveTypeCode: 'CL', status: 'Pending Approval', requestedDays: 1.5, applicationDate: '2026-08-18' },
      ],
    });
    assert.equal(bal.totalCredits, 8);
    assert.equal(bal.approvedTaken, 1);
    assert.equal(bal.availableBalance, 7);
    assert.equal(bal.projectedBalance, 5.5);
  });

  it('guards against circular salary formulas, avoids double LOP subtraction, and flags negative net pay', () => {
    assert.throws(
      () =>
        resolveSalaryComponents([
          { code: 'A', category: 'Earning', calculationType: 'PERCENT_OF_COMPONENT', baseComponentCode: 'B', percentage: 50 },
          { code: 'B', category: 'Earning', calculationType: 'PERCENT_OF_COMPONENT', baseComponentCode: 'A', percentage: 50 },
        ]),
      /Circular salary component dependency/
    );

    const structure = {
      id: 'STR-1',
      name: 'Standard',
      components: [
        { code: 'BASIC', name: 'Basic', category: 'Earning', calculationType: 'FIXED', defaultAmount: 30000 },
        { code: 'HRA', name: 'HRA', category: 'Earning', calculationType: 'PERCENT_OF_COMPONENT', baseComponentCode: 'BASIC', percentage: 50 },
        { code: 'PT', name: 'Prof Tax', category: 'Deduction', calculationType: 'FIXED', defaultAmount: 200 },
      ],
    };

    const line = calculateEmployeePayrollLine({
      employee: { id: 'E1', code: 'EX-01', name: 'Staff 1' },
      assignment: { id: 'AS-1', componentOverrides: {} },
      structure,
      attendanceSummary: { absentDays: 2, scheduledWorkingDays: 26, unmarkedDays: 0, conflictCount: 0 },
      unpaidLeaveDays: 1,
      prorationBasis: 'FIXED_30_DAYS',
      daysInMonth: 30,
    });
    // Total gross = 45000. 30 - 3 unpaid = 27/30 = 0.90 -> 40500 gross - 200 PT = 40300 (no double LOP deduction)
    assert.equal(line.paidDays, 27);
    assert.equal(line.unpaidDays, 3);
    assert.equal(line.grossEarnings, 40500);
    assert.equal(line.totalDeductions, 200);
    assert.equal(line.netPay, 40300);
    assert.equal(line.isNegativeNetPay, false);

    const negativeLine = calculateEmployeePayrollLine({
      employee: { id: 'E1', code: 'EX-01', name: 'Staff 1' },
      assignment: { id: 'AS-1', componentOverrides: {} },
      structure,
      attendanceSummary: { absentDays: 30, scheduledWorkingDays: 26, unmarkedDays: 0, conflictCount: 0 },
      unpaidLeaveDays: 0,
      prorationBasis: 'FIXED_30_DAYS',
      daysInMonth: 30,
    });
    assert.equal(negativeLine.grossEarnings, 0);
    assert.equal(negativeLine.netPay, -200);
    assert.equal(negativeLine.isNegativeNetPay, true);
  });
});
