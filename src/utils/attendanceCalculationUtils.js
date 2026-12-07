/**
 * Centralized Attendance Working Hours, Shift Punctuality & Effective Status Engine (Phase 10).
 * Rules:
 * - Never classifies Not Marked as Absent automatically.
 * - Never invents grace periods or company shift policies when shift config is missing.
 * - Supports overnight shifts via complete date-time offsets without negative hours.
 */

import { isEmployeeActiveOnDate, isWeeklyOffDate } from './payrollDateUtils.js';

export const ATTENDANCE_STATUSES = [
  'Not Marked',
  'Present',
  'Absent',
  'Half Day',
  'Approved Leave',
  'Weekly Off',
  'Holiday',
  'Work From Home',
  'On Duty',
];

export const ATTENDANCE_SHORT_CODES = {
  Present: 'P',
  Absent: 'A',
  'Half Day': 'HD',
  'Approved Leave': 'L',
  'Weekly Off': 'WO',
  Holiday: 'H',
  'Work From Home': 'WFH',
  'On Duty': 'OD',
  'Not Marked': 'NM',
};

function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

/**
 * Working Hours = Check-out - Check-in - Applicable Break Duration.
 * Handles missing check-in/out safely (returns unavailable instead of 0 or Absent)
 * and supports overnight shifts cleanly without negative numbers.
 */
export function calculateWorkingHours({
  checkInTime = '',
  checkOutTime = '',
  breakMinutes = 0,
  isOvernightShift = false,
} = {}) {
  const inMin = parseTimeToMinutes(checkInTime);
  const outMinRaw = parseTimeToMinutes(checkOutTime);

  if (inMin === null || outMinRaw === null) {
    return {
      available: false,
      hours: null,
      minutes: null,
      formatted: '—',
      isIncomplete: Boolean(inMin !== null || outMinRaw !== null),
    };
  }

  let outMin = outMinRaw;
  if (outMin < inMin) {
    if (isOvernightShift) {
      outMin += 24 * 60;
    } else {
      return {
        available: false,
        hours: null,
        minutes: null,
        formatted: 'Invalid',
        error: 'Check-out time precedes check-in time on a non-overnight shift.',
        isIncomplete: false,
      };
    }
  }

  const grossMinutes = Math.max(0, outMin - inMin);
  const breakDeduction = Math.max(0, Math.min(grossMinutes, Number(breakMinutes || 0)));
  const netMinutes = Math.max(0, grossMinutes - breakDeduction);
  const hours = Number((netMinutes / 60).toFixed(2));
  const hPart = Math.floor(netMinutes / 60);
  const mPart = netMinutes % 60;

  return {
    available: true,
    hours,
    minutes: netMinutes,
    formatted: `${hPart}h ${String(mPart).padStart(2, '0')}m`,
    isIncomplete: false,
  };
}

/**
 * Derives independent Late Arrival and Early Departure flags strictly from configured shift + grace.
 * If shift timing or grace configuration is absent, marks punctuality calculation unavailable.
 */
export function deriveShiftPunctuality({
  checkInTime = '',
  checkOutTime = '',
  shift = null,
} = {}) {
  if (!shift || !shift.startTime || !shift.endTime) {
    return {
      available: false,
      isLateArrival: false,
      lateMinutes: 0,
      isEarlyDeparture: false,
      earlyMinutes: 0,
    };
  }

  const shiftStartMin = parseTimeToMinutes(shift.startTime);
  const shiftEndRaw = parseTimeToMinutes(shift.endTime);
  if (shiftStartMin === null || shiftEndRaw === null) {
    return {
      available: false,
      isLateArrival: false,
      lateMinutes: 0,
      isEarlyDeparture: false,
      earlyMinutes: 0,
    };
  }

  const graceIn = Number.isFinite(Number(shift.graceInMinutes)) ? Number(shift.graceInMinutes) : null;
  const graceOut = Number.isFinite(Number(shift.graceOutMinutes)) ? Number(shift.graceOutMinutes) : null;
  if (graceIn === null || graceOut === null) {
    return {
      available: false,
      isLateArrival: false,
      lateMinutes: 0,
      isEarlyDeparture: false,
      earlyMinutes: 0,
    };
  }

  const isOvernight = Boolean(shift.isOvernight);
  const shiftEndMin = isOvernight && shiftEndRaw <= shiftStartMin ? shiftEndRaw + 24 * 60 : shiftEndRaw;

  const inMin = parseTimeToMinutes(checkInTime);
  const outMinRaw = parseTimeToMinutes(checkOutTime);

  let isLateArrival = false;
  let lateMinutes = 0;
  if (inMin !== null && inMin > shiftStartMin + graceIn) {
    isLateArrival = true;
    lateMinutes = inMin - shiftStartMin;
  }

  let isEarlyDeparture = false;
  let earlyMinutes = 0;
  if (outMinRaw !== null) {
    let outMin = outMinRaw;
    if (isOvernight && inMin !== null && outMin < inMin) outMin += 24 * 60;
    else if (isOvernight && outMin < shiftStartMin) outMin += 24 * 60;

    if (outMin < shiftEndMin - graceOut) {
      isEarlyDeparture = true;
      earlyMinutes = shiftEndMin - outMin;
    }
  }

  return {
    available: true,
    isLateArrival,
    lateMinutes,
    isEarlyDeparture,
    earlyMinutes,
  };
}

/**
 * Resolves effective attendance state without overwriting recorded check-in/out or duplicating records.
 */
export function resolveEffectiveAttendanceStatus({
  dateISO,
  employee,
  recordedRecord = null,
  approvedLeave = null,
  approvedOptionalHoliday = null,
  publicHoliday = null,
  weeklyOffDays = [0],
  shift = null,
}) {
  const activeOnDate = isEmployeeActiveOnDate(employee, dateISO);
  const isWeeklyOff = isWeeklyOffDate(dateISO, weeklyOffDays);
  const hasApprovedLeave = Boolean(approvedLeave && approvedLeave.status === 'Approved');
  const hasApprovedOptHoliday = Boolean(
    approvedOptionalHoliday && approvedOptionalHoliday.status === 'Approved'
  );
  const hasHoliday = Boolean(publicHoliday || hasApprovedOptHoliday);

  const recordedStatus = recordedRecord?.status || 'Not Marked';
  const hasPhysicalPunch = Boolean(recordedRecord?.checkInTime || recordedRecord?.checkOutTime);
  const isWorkingRecorded = ['Present', 'Work From Home', 'On Duty', 'Half Day'].includes(
    recordedStatus
  );

  // Flag conflict cleanly without silently overwriting actual punch or approved leave
  const hasLeaveConflict =
    hasApprovedLeave &&
    !approvedLeave.isHalfDay &&
    (isWorkingRecorded || hasPhysicalPunch);

  let effectiveStatus = recordedStatus;
  let lockedReason = '';

  if (!activeOnDate) {
    effectiveStatus = 'Not Applicable';
    lockedReason = 'Employee inactive or outside employment period on this date';
  } else if (hasApprovedLeave && !isWorkingRecorded) {
    effectiveStatus = approvedLeave.isHalfDay ? 'Half Day' : 'Approved Leave';
    lockedReason = `Approved ${approvedLeave.leaveTypeName || 'Leave'} (${approvedLeave.applicationNumber || approvedLeave.id})`;
  } else if (hasHoliday && recordedStatus === 'Not Marked') {
    effectiveStatus = 'Holiday';
    lockedReason = publicHoliday?.name || approvedOptionalHoliday?.holidayName || 'Holiday';
  } else if (isWeeklyOff && recordedStatus === 'Not Marked') {
    effectiveStatus = 'Weekly Off';
    lockedReason = 'Scheduled Weekly Off';
  }

  const workingHours = calculateWorkingHours({
    checkInTime: recordedRecord?.checkInTime || '',
    checkOutTime: recordedRecord?.checkOutTime || '',
    breakMinutes: shift?.breakMinutes || 0,
    isOvernightShift: Boolean(shift?.isOvernight),
  });

  const punctuality = deriveShiftPunctuality({
    checkInTime: recordedRecord?.checkInTime || '',
    checkOutTime: recordedRecord?.checkOutTime || '',
    shift,
  });

  return {
    dateISO,
    activeOnDate,
    effectiveStatus,
    recordedStatus,
    shortCode: ATTENDANCE_SHORT_CODES[effectiveStatus] || '—',
    lockedReason,
    isCalendarProtected: hasApprovedLeave || hasHoliday || isWeeklyOff,
    hasApprovedLeave,
    hasHoliday,
    isWeeklyOff,
    hasLeaveConflict,
    checkInTime: recordedRecord?.checkInTime || '',
    checkOutTime: recordedRecord?.checkOutTime || '',
    remarks: recordedRecord?.remarks || '',
    workingHours,
    punctuality,
    recordId: recordedRecord?.id || null,
  };
}

/**
 * Summarizes an employee's monthly resolved cells using configured scheduled working days.
 */
export function calculateMonthlyAttendanceSummary(resolvedCells = [], policyBasis = 'Scheduled Working Days') {
  let presentDays = 0;
  let absentDays = 0;
  let leaveDays = 0;
  let halfDays = 0;
  let weeklyOffDays = 0;
  let holidayDays = 0;
  let wfhDays = 0;
  let onDutyDays = 0;
  let unmarkedDays = 0;
  let lateCount = 0;
  let earlyDepartureCount = 0;
  let activeCalendarDays = 0;
  let conflictCount = 0;

  for (const cell of resolvedCells || []) {
    if (!cell.activeOnDate) continue;
    activeCalendarDays += 1;
    if (cell.hasLeaveConflict) conflictCount += 1;
    if (cell.punctuality?.isLateArrival) lateCount += 1;
    if (cell.punctuality?.isEarlyDeparture) earlyDepartureCount += 1;

    switch (cell.effectiveStatus) {
      case 'Present':
        presentDays += 1;
        break;
      case 'Work From Home':
        wfhDays += 1;
        break;
      case 'On Duty':
        onDutyDays += 1;
        break;
      case 'Absent':
        absentDays += 1;
        break;
      case 'Approved Leave':
        leaveDays += 1;
        break;
      case 'Half Day':
        halfDays += 1;
        break;
      case 'Weekly Off':
        weeklyOffDays += 1;
        break;
      case 'Holiday':
        holidayDays += 1;
        break;
      case 'Not Marked':
      default:
        unmarkedDays += 1;
        break;
    }
  }

  const scheduledWorkingDays = Math.max(0, activeCalendarDays - weeklyOffDays - holidayDays);
  const workedEquivalentDays = presentDays + wfhDays + onDutyDays + halfDays * 0.5;
  const attendancePercentage =
    scheduledWorkingDays > 0
      ? Number(((workedEquivalentDays / scheduledWorkingDays) * 100).toFixed(1))
      : 0;

  return {
    activeCalendarDays,
    scheduledWorkingDays,
    presentDays,
    wfhDays,
    onDutyDays,
    totalWorkedPresent: presentDays + wfhDays + onDutyDays,
    absentDays,
    leaveDays,
    halfDays,
    weeklyOffDays,
    holidayDays,
    unmarkedDays,
    lateCount,
    earlyDepartureCount,
    conflictCount,
    workedEquivalentDays,
    attendancePercentage,
    percentageBasis: `${policyBasis}: (${workedEquivalentDays} worked days ÷ ${scheduledWorkingDays} scheduled working days) × 100`,
  };
}
