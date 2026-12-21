/**
 * Centralized Validation & Permission Rules for Payroll, Attendance, Leave & Holidays (Phase 10).
 * Note: Frontend role permissions are demonstration controls; production enforcement belongs in ASP.NET Core Web API.
 */

import { datesOverlap, isEmployeeActiveOnDate } from './payrollDateUtils.js';

export function getPayrollPermissions(user = null) {
  const role = String(user?.role || '').toLowerCase();
  const isAdmin = role.includes('admin') || role.includes('payroll') || role.includes('hr');
  const isManager = isAdmin || role.includes('manager');

  return {
    canViewEmployees: true,
    canManageEmployees: isAdmin,
    canMarkAttendance: isAdmin || isManager,
    canEditAttendance: isAdmin || isManager,
    canViewAttendanceReports: true,
    canApplyLeave: true,
    canApproveLeave: isAdmin || isManager,
    canManageLeavePolicies: isAdmin,
    canApproveOptionalHolidays: isAdmin || isManager,
    canManageHolidayCalendar: isAdmin,
    canViewSalary: isAdmin,
    canManageSalaryStructures: isAdmin,
    canProcessPayroll: isAdmin,
    canFinalizePayroll: isAdmin,
    canViewPayslips: isAdmin || isManager,
  };
}

export function validateEmployeeRecord(payload = {}, existingEmployees = [], excludeId = null) {
  const errors = [];
  if (!String(payload.companyId || '').trim()) errors.push('Company is required.');
  if (!String(payload.branchId || '').trim()) errors.push('Branch is required.');
  if (!String(payload.code || '').trim()) errors.push('Employee Code is required.');
  if (!String(payload.firstName || payload.name || '').trim()) errors.push('First Name is required.');
  if (!String(payload.departmentId || '').trim()) errors.push('Department is required.');
  if (!String(payload.designation || '').trim()) errors.push('Designation is required.');
  if (!String(payload.joiningDate || '').trim()) errors.push('Date of Joining is required.');

  if (payload.joiningDate && payload.employmentEndDate && payload.employmentEndDate < payload.joiningDate) {
    errors.push('Employment End Date cannot precede Date of Joining.');
  }

  const codeUpper = String(payload.code || '').trim().toUpperCase();
  if (
    codeUpper &&
    existingEmployees.some(
      (e) =>
        e.id !== excludeId &&
        e.companyId === payload.companyId &&
        String(e.code || '').trim().toUpperCase() === codeUpper
    )
  ) {
    errors.push(`Employee Code "${payload.code}" already exists in the selected company.`);
  }

  return errors;
}

export function validateLeaveApplicationPayload({
  employee,
  companyId,
  branchId,
  leaveTypeCode,
  fromDate,
  toDate,
  isHalfDay = false,
  reason = '',
  requestedDays = 0,
  policy = null,
  availableBalance = 0,
  existingLeaveApps = [],
  existingOptionalHolidayApps = [],
  excludeAppId = null,
}) {
  const errors = [];
  if (!employee) {
    return ['Selected Employee was not found.'];
  }
  if (companyId && employee.companyId !== companyId) {
    errors.push('Employee does not belong to the selected company.');
  }
  if (branchId && branchId !== 'ALL' && employee.branchId && employee.branchId !== branchId) {
    errors.push('Employee belongs to another branch.');
  }
  if (!leaveTypeCode) {
    errors.push('Leave Type is required.');
  }
  if (!fromDate || !toDate) {
    errors.push('Leave From Date and Leave To Date are required.');
  } else if (fromDate > toDate) {
    errors.push('Leave From Date cannot be later than Leave To Date.');
  }
  if (fromDate && !isEmployeeActiveOnDate(employee, fromDate)) {
    errors.push('Employee is inactive or not yet joined on Leave From Date.');
  }
  if (isHalfDay && fromDate !== toDate) {
    errors.push('Half-day request is valid only when From Date and To Date are the same date.');
  }
  if (!String(reason || '').trim()) {
    errors.push('Leave Reason is required.');
  }
  if (requestedDays <= 0) {
    errors.push('Calculated leave duration must exceed 0 days.');
  }

  // Overlap check against active Pending/Approved leaves
  const activeOverlap = (existingLeaveApps || []).find(
    (app) =>
      app.id !== excludeAppId &&
      app.employeeId === employee.id &&
      ['Pending Approval', 'Approved', 'Returned for Correction'].includes(app.status) &&
      datesOverlap(fromDate, toDate, app.fromDate, app.toDate)
  );
  if (activeOverlap) {
    errors.push(
      `Leave dates overlap existing ${activeOverlap.status} application (${activeOverlap.applicationNumber || activeOverlap.id}: ${activeOverlap.fromDate} to ${activeOverlap.toDate}).`
    );
  }

  // Overlap check against approved Optional Holidays
  const optOverlap = (existingOptionalHolidayApps || []).find(
    (opt) =>
      opt.employeeId === employee.id &&
      opt.status === 'Approved' &&
      opt.holidayDate >= fromDate &&
      opt.holidayDate <= toDate
  );
  if (optOverlap) {
    errors.push(
      `Leave dates overlap approved Optional Holiday "${optOverlap.holidayName}" (${optOverlap.holidayDate}).`
    );
  }

  if (policy) {
    if (policy.maxContinuousDays > 0 && requestedDays > policy.maxContinuousDays) {
      errors.push(
        `Requested ${requestedDays} day(s) exceed maximum continuous limit (${policy.maxContinuousDays} days) for ${policy.leaveTypeName}.`
      );
    }
    const isUnpaidType = Boolean(policy.isLossOfPay);
    if (!isUnpaidType && !policy.allowNegativeBalance && requestedDays > availableBalance) {
      errors.push(
        `Insufficient ${policy.leaveTypeName} balance (${availableBalance} day(s) available; ${requestedDays} requested). Choose Loss of Pay / LOP only if authorized.`
      );
    }
  }

  return errors;
}
