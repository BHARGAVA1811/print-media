import { toApiDateOnly } from '../utils/dateUtils.js';

/**
 * Employee, Attendance, Leave & Payroll Payslip DTO Adapter (Phase 13).
 */
export const payrollAdapter = {
  fromEmployeeDto(dto = {}) {
    if (!dto) return null;
    return {
      ...dto,
      id: dto.id || dto.employeeId || '',
      empCode: dto.empCode || dto.code || '',
      fullName: dto.fullName || dto.name || '',
      department: dto.department || '',
      designation: dto.designation || '',
      branch: dto.branch || '',
      joiningDate: toApiDateOnly(dto.joiningDate) || dto.joiningDate || '',
      basicSalary: Number(dto.basicSalary ?? 0),
      hra: Number(dto.hra ?? 0),
      conveyanceAllowance: Number(dto.conveyanceAllowance ?? 0),
      otherAllowances: Number(dto.otherAllowances ?? 0),
      grossSalary: Number(dto.grossSalary ?? 0),
      pfDeduction: Number(dto.pfDeduction ?? 0),
      ptDeduction: Number(dto.ptDeduction ?? 0),
      tdsDeduction: Number(dto.tdsDeduction ?? 0),
      netSalary: Number(dto.netSalary ?? 0),
      status: dto.status || 'Active',
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toEmployeeRequest(model = {}) {
    return {
      id: model.id || undefined,
      empCode: String(model.empCode || '').trim(),
      fullName: String(model.fullName || '').trim(),
      department: model.department || '',
      designation: model.designation || '',
      branch: model.branch || '',
      joiningDate: toApiDateOnly(model.joiningDate),
      basicSalary: Number(model.basicSalary ?? 0),
      hra: Number(model.hra ?? 0),
      conveyanceAllowance: Number(model.conveyanceAllowance ?? 0),
      otherAllowances: Number(model.otherAllowances ?? 0),
      pfDeduction: Number(model.pfDeduction ?? 0),
      ptDeduction: Number(model.ptDeduction ?? 0),
      tdsDeduction: Number(model.tdsDeduction ?? 0),
      status: model.status || 'Active',
      ...(model.rowVersion ? { rowVersion: model.rowVersion } : {}),
    };
  },

  fromPayslipDto(dto = {}) {
    if (!dto) return null;
    return {
      ...dto,
      id: dto.id || dto.payslipId || '',
      employeeId: dto.employeeId || '',
      empCode: dto.empCode || '',
      employeeName: dto.employeeName || '',
      month: Number(dto.month ?? 1),
      year: Number(dto.year ?? 2026),
      payableDays: Number(dto.payableDays ?? 0),
      grossEarnings: Number(dto.grossEarnings ?? dto.grossSalary ?? 0),
      totalDeductions: Number(dto.totalDeductions ?? 0),
      netPay: Number(dto.netPay ?? dto.netSalary ?? 0),
      status: dto.status || 'Generated',
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toGeneratePayslipRequest({ month, year, branch = '', employeeIds = [] } = {}) {
    return {
      month: Number(month),
      year: Number(year),
      branch: branch && branch !== 'All' ? branch : undefined,
      employeeIds: Array.isArray(employeeIds) ? employeeIds : [],
    };
  },
};
