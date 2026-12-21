import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { attendanceService } from './attendanceService';
import { calculateEmployeePayrollLine } from '../utils/payrollCalculationUtils';
import { enumerateDateRangeISO, getDaysInMonth, getMonthPeriodBounds, isEmployeeActiveOnDate } from '../utils/payrollDateUtils';
import { fromPaise, toPaise } from '../utils/clientBillCalculationUtils';

const BATCHES_COL = 'payrollBatches';
const ACTIVITY_COL = 'payrollActivity';

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

function nextRunNumber(batches = [], year, month) {
  const ym = `${String(year).slice(-2)}${String(month).padStart(2, '0')}`;
  let maxSeq = 0;
  for (const b of batches) {
    const m = String(b.runNumber || '').match(/(\d+)$/);
    if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
  }
  return `PR-${ym}-${String(maxSeq + 1).padStart(3, '0')}`;
}

export const payrollProcessingService = {
  async getPayrollBatches({ companyId = '', branchId = 'ALL', year = '', month = '' } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/runs', { params: { companyId, branchId, year, month } });
    }
    const db = mockDataService.getDatabase();
    const rows = (db[BATCHES_COL] || [])
      .filter((b) => !companyId || b.companyId === companyId)
      .filter((b) => !branchId || branchId === 'ALL' || b.branchId === 'ALL' || b.branchId === branchId)
      .filter((b) => !year || Number(b.year) === Number(year))
      .filter((b) => !month || Number(b.month) === Number(month))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return mockDelay(rows, 45);
  },

  async getPayrollRunDetails(runId, companyId = '') {
    if (!USE_MOCK_API) {
      return apiClient.get(`/payroll/runs/${runId}`);
    }
    const db = mockDataService.getDatabase();
    const match = (db[BATCHES_COL] || []).find(
      (b) => b.id === runId && (!companyId || b.companyId === companyId)
    );
    if (!match) return mockDelay(null, 30);
    const activities = (db[ACTIVITY_COL] || [])
      .filter((a) => a.runId === match.id)
      .sort((x, y) => String(y.performedAt || '').localeCompare(String(x.performedAt || '')));
    return mockDelay({ ...match, activities }, 40);
  },

  async calculatePayroll({
    companyId,
    branchId = 'ALL',
    departmentId = '',
    year,
    month,
    prorationBasis = 'CALENDAR_DAYS',
    employeeOverrides = {},
  }) {
    const db = mockDataService.getDatabase();
    const matrix = await attendanceService.getMonthlyAttendance({
      companyId,
      branchId,
      departmentId,
      year: Number(year),
      month: Number(month),
    });

    const periodBounds = getMonthPeriodBounds(year, month);
    const daysInMonth = getDaysInMonth(year, month);
    const structMap = Object.fromEntries((db.salaryStructures || []).map((s) => [s.id, s]));
    const assignments = (db.salaryAssignments || []).filter((a) => a.companyId === companyId);
    const empMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));
    const approvedLeaves = (db.leaveApplications || []).filter(
      (l) => l.companyId === companyId && l.status === 'Approved'
    );
    const lopPolicyCodes = new Set(
      (db.leavePolicies || []).filter((p) => p.companyId === companyId && p.isLossOfPay).map((p) => p.leaveTypeCode)
    );

    const monthDates = enumerateDateRangeISO(periodBounds.startDate, periodBounds.endDate);

    const lines = matrix.rows.map((row) => {
      const emp = empMap[row.employeeId];
      const assignment =
        assignments.find(
          (a) =>
            a.employeeId === row.employeeId &&
            a.status === 'Active' &&
            (!a.effectiveFrom || a.effectiveFrom <= periodBounds.endDate)
        ) ||
        assignments.find((a) => a.employeeId === row.employeeId);
      const structure = assignment ? structMap[assignment.structureId] || null : null;

      const activeDaysInMonth = monthDates.filter((d) => isEmployeeActiveOnDate(emp, d)).length;

      // Count unpaid leave days explicitly tied to LOP policy inside month
      let unpaidLeaveDays = 0;
      const empLopLeaves = approvedLeaves.filter(
        (l) =>
          l.employeeId === row.employeeId &&
          lopPolicyCodes.has(l.leaveTypeCode) &&
          l.fromDate <= periodBounds.endDate &&
          l.toDate >= periodBounds.startDate
      );
      empLopLeaves.forEach((lv) => {
        if (lv.isHalfDay) unpaidLeaveDays += 0.5;
        else {
          const overlapDays = monthDates.filter((d) => d >= lv.fromDate && d <= lv.toDate).length;
          unpaidLeaveDays += overlapDays;
        }
      });

      const overrides = employeeOverrides[row.employeeId] || {};
      return calculateEmployeePayrollLine({
        employee: { ...emp, departmentName: row.departmentName },
        assignment,
        structure,
        attendanceSummary: row.summary,
        unpaidLeaveDays,
        additionalEarnings: overrides.additionalEarnings || 0,
        manualDeductionAdjustment: overrides.manualDeductionAdjustment || 0,
        prorationBasis,
        daysInMonth,
        activeDaysInMonth,
      });
    });

    const validLines = lines.filter((l) => l.valid);
    const grossP = validLines.reduce((s, l) => s + toPaise(l.grossEarnings), 0);
    const dedP = validLines.reduce((s, l) => s + toPaise(l.totalDeductions), 0);
    const netP = validLines.reduce((s, l) => s + toPaise(l.netPay), 0);

    return mockDelay(
      {
        companyId,
        branchId,
        departmentId,
        year: Number(year),
        month: Number(month),
        periodLabel: periodBounds.label,
        prorationBasis,
        lines,
        summary: {
          eligibleEmployees: lines.length,
          configuredEmployees: validLines.length,
          grossEarnings: fromPaise(grossP),
          totalDeductions: fromPaise(dedP),
          netPayable: fromPaise(netP),
          employeesWithAttendanceIssues: validLines.filter((l) => l.hasAttendanceIssues).length,
          negativeNetPayCount: validLines.filter((l) => l.isNegativeNetPay).length,
        },
      },
      75
    );
  },

  async savePayrollDraft(calcResult, existingRunId = null) {
    if (!USE_MOCK_API) {
      return apiClient.post('/payroll/runs/draft', calcResult);
    }
    const db = mockDataService.getDatabase();
    const batches = db[BATCHES_COL] || [];
    const actor = getActor();
    const nowIso = new Date().toISOString();

    if (!existingRunId) {
      // Prevent duplicate active payroll batches for same company/branch/year/month
      const duplicate = batches.find(
        (b) =>
          b.companyId === calcResult.companyId &&
          b.branchId === calcResult.branchId &&
          Number(b.year) === Number(calcResult.year) &&
          Number(b.month) === Number(calcResult.month) &&
          b.status !== 'Cancelled'
      );
      if (duplicate) {
        throw new Error(
          `An active payroll run (${duplicate.runNumber}) already exists for ${calcResult.periodLabel} (${calcResult.branchId}). Open or cancel it before creating another.`
        );
      }
    }

    const validLines = (calcResult.lines || []).filter((l) => l.valid);
    if (validLines.length === 0) {
      throw new Error('No employees with valid active Salary Structure assignments found in selection.');
    }

    if (existingRunId) {
      const target = batches.find((b) => b.id === existingRunId);
      if (!target) throw new Error('Payroll batch not found.');
      if (target.status === 'Finalized') {
        throw new Error('Finalized payroll snapshots are immutable and cannot be overwritten.');
      }
      const updated = {
        ...target,
        lines: validLines,
        summary: calcResult.summary,
        prorationBasis: calcResult.prorationBasis,
        status: 'Calculated',
        updatedBy: actor,
        updatedAt: nowIso,
      };
      const act = {
        id: `PA-${Date.now()}`,
        runId: existingRunId,
        action: 'Recalculated Draft Batch',
        performedBy: actor,
        performedAt: nowIso,
        remarks: `${validLines.length} employee snapshot(s) updated.`,
      };
      mockDataService.updateDatabase((cur) => ({
        ...cur,
        [BATCHES_COL]: (cur[BATCHES_COL] || []).map((b) => (b.id === existingRunId ? updated : b)),
        [ACTIVITY_COL]: [act, ...(cur[ACTIVITY_COL] || [])],
      }));
      return mockDelay(updated, 60);
    }

    const record = {
      id: `PRUN-${Date.now()}`,
      runNumber: nextRunNumber(batches, calcResult.year, calcResult.month),
      companyId: calcResult.companyId,
      branchId: calcResult.branchId,
      departmentId: calcResult.departmentId || '',
      year: calcResult.year,
      month: calcResult.month,
      periodLabel: calcResult.periodLabel,
      prorationBasis: calcResult.prorationBasis,
      status: 'Calculated',
      paymentStatus: 'Unpaid (Accounts Voucher Pending)',
      lines: validLines,
      summary: calcResult.summary,
      isDemo: true,
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
      finalizedBy: '',
      finalizedAt: null,
    };

    const act = {
      id: `PA-${Date.now()}`,
      runId: record.id,
      action: 'Created Demonstration Payroll Batch',
      performedBy: actor,
      performedAt: nowIso,
      remarks: `${record.runNumber} calculated for ${record.periodLabel}.`,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [BATCHES_COL]: [record, ...(cur[BATCHES_COL] || [])],
      [ACTIVITY_COL]: [act, ...(cur[ACTIVITY_COL] || [])],
    }));
    return mockDelay(record, 65);
  },

  async finalizePayroll(runId) {
    const db = mockDataService.getDatabase();
    const run = (db[BATCHES_COL] || []).find((b) => b.id === runId);
    if (!run) throw new Error('Payroll run not found.');
    if (run.status === 'Finalized') {
      throw new Error('This payroll batch is already Finalized.');
    }
    if (run.status === 'Cancelled') {
      throw new Error('Cancelled payroll runs cannot be finalized.');
    }

    const issueEmps = (run.lines || []).filter((l) => l.hasAttendanceIssues);
    if (issueEmps.length > 0) {
      throw new Error(
        `Cannot finalize payroll while ${issueEmps.length} employee(s) have Unmarked or conflicting attendance (${issueEmps.map((e) => e.employeeName).slice(0, 3).join(', ')}). Resolve attendance first.`
      );
    }
    const negEmps = (run.lines || []).filter((l) => l.isNegativeNetPay);
    if (negEmps.length > 0) {
      throw new Error(
        `Cannot finalize payroll with negative Net Pay for ${negEmps.map((e) => e.employeeName).join(', ')}. Adjust deductions first.`
      );
    }

    const actor = getActor();
    const nowIso = new Date().toISOString();
    const updated = {
      ...run,
      status: 'Finalized',
      // Important rule: Finalized never claims Paid unless Accounts records an actual payment voucher
      paymentStatus: 'Finalized — Payment Voucher Pending',
      finalizedBy: actor,
      finalizedAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
    };
    const act = {
      id: `PA-${Date.now()}`,
      runId: run.id,
      action: 'Finalized Payroll Snapshot (Demo)',
      performedBy: actor,
      performedAt: nowIso,
      remarks: 'Snapshot locked. No accounting or bank disbursement created automatically.',
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [BATCHES_COL]: (cur[BATCHES_COL] || []).map((b) => (b.id === runId ? updated : b)),
      [ACTIVITY_COL]: [act, ...(cur[ACTIVITY_COL] || [])],
    }));
    return mockDelay(updated, 60);
  },
};
