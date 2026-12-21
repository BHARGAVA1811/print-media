import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { triggerCsvDownload } from './clientBillReportService';
import {
  calculateLeaveLedgerBalance,
  calculateRequestedLeaveDays,
} from '../utils/leaveCalculationUtils';
import { validateLeaveApplicationPayload } from '../utils/payrollValidationUtils';
import { getPayrollTodayISO } from '../utils/payrollDateUtils';

const APPS_COL = 'leaveApplications';
const HIST_COL = 'leaveApprovalHistory';
const LEDGER_COL = 'leaveLedger';

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

function nextApplicationNumber(apps = []) {
  let maxNum = 0;
  for (const a of apps) {
    const match = String(a.applicationNumber || '').match(/(\d+)$/);
    if (match) maxNum = Math.max(maxNum, Number(match[1]));
  }
  return `LV-26-27-${String(maxNum + 1).padStart(3, '0')}`;
}

export const leaveService = {
  async calculateLeaveDays({
    companyId,
    branchId = 'ALL',
    leaveTypeCode,
    fromDate,
    toDate,
    isHalfDay = false,
  }) {
    const db = mockDataService.getDatabase();
    const policy = (db.leavePolicies || []).find(
      (p) =>
        p.companyId === companyId &&
        p.leaveTypeCode === leaveTypeCode &&
        p.status !== 'Inactive'
    );
    const holidays = (db.holidayCalendar || []).filter(
      (h) =>
        h.companyId === companyId &&
        h.status !== 'Inactive' &&
        ((h.applicableBranches || ['ALL']).includes('ALL') ||
          (branchId && (h.applicableBranches || []).includes(branchId)))
    );
    const weeklyOffDays = db.payrollConfig?.weeklyOffDays || [0];

    return calculateRequestedLeaveDays({
      fromDate,
      toDate,
      isHalfDay,
      policy,
      companyHolidays: holidays,
      weeklyOffDays,
    });
  },

  async getLeaveApplications({
    companyId = '',
    branchId = 'ALL',
    departmentId = '',
    employeeId = '',
    leaveTypeCode = '',
    status = 'all',
    dateFrom = '',
    dateTo = '',
    search = '',
  } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/leave/applications', {
        params: { companyId, branchId, departmentId, employeeId, leaveTypeCode, status },
      });
    }

    const db = mockDataService.getDatabase();
    const empMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));
    const deptMap = Object.fromEntries((db.departments || []).map((d) => [d.id, d]));
    const histList = db[HIST_COL] || [];
    const q = String(search || '').trim().toLowerCase();

    const rows = (db[APPS_COL] || [])
      .filter((a) => !companyId || a.companyId === companyId)
      .filter((a) => !branchId || branchId === 'ALL' || a.branchId === branchId)
      .filter((a) => !departmentId || a.departmentId === departmentId)
      .filter((a) => !employeeId || a.employeeId === employeeId)
      .filter((a) => !leaveTypeCode || a.leaveTypeCode === leaveTypeCode)
      .filter((a) => status === 'all' || a.status === status)
      .filter((a) => !dateFrom || !a.fromDate || a.toDate >= dateFrom)
      .filter((a) => !dateTo || !a.toDate || a.fromDate <= dateTo)
      .map((a) => {
        const emp = empMap[a.employeeId] || {};
        return {
          ...a,
          employeeCode: emp.code || a.employeeId,
          employeeName: emp.name || a.employeeId,
          departmentName: deptMap[a.departmentId]?.name || emp.departmentName || '—',
          history: histList
            .filter((h) => h.applicationId === a.id)
            .sort((x, y) => String(y.performedAt || '').localeCompare(String(x.performedAt || ''))),
        };
      })
      .filter((a) => {
        if (!q) return true;
        return (
          String(a.applicationNumber || '').toLowerCase().includes(q) ||
          String(a.employeeName || '').toLowerCase().includes(q) ||
          String(a.employeeCode || '').toLowerCase().includes(q) ||
          String(a.reason || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.applicationDate || '').localeCompare(String(a.applicationDate || '')));

    return mockDelay(rows, 50);
  },

  async getLeaveApplicationById(id, companyId = '') {
    const rows = await this.getLeaveApplications({ companyId });
    return rows.find((r) => r.id === id) || null;
  },

  async createLeaveApplication(payload = {}, { submitForApproval = true } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.post('/payroll/leave/applications', { ...payload, submitForApproval });
    }
    const db = mockDataService.getDatabase();
    const emp = (db.executives || []).find((e) => e.id === payload.employeeId);
    const policy = (db.leavePolicies || []).find(
      (p) =>
        p.companyId === payload.companyId &&
        p.leaveTypeCode === payload.leaveTypeCode &&
        p.status !== 'Inactive'
    );

    const daysCalc = await this.calculateLeaveDays({
      companyId: payload.companyId,
      branchId: payload.branchId || emp?.branchId,
      leaveTypeCode: payload.leaveTypeCode,
      fromDate: payload.fromDate,
      toDate: payload.toDate,
      isHalfDay: payload.isHalfDay,
    });
    if (!daysCalc.valid) throw new Error(daysCalc.error || 'Invalid leave dates.');

    const bal = calculateLeaveLedgerBalance({
      ledgerTransactions: db[LEDGER_COL] || [],
      employeeId: payload.employeeId,
      leaveTypeCode: payload.leaveTypeCode,
      policyPeriod: policy?.policyPeriod || '2026-2027',
      asOnDate: getPayrollTodayISO(),
      pendingApplications: (db[APPS_COL] || []).filter((a) => a.status === 'Pending Approval'),
    });

    const errors = validateLeaveApplicationPayload({
      employee: emp,
      companyId: payload.companyId,
      branchId: payload.branchId,
      leaveTypeCode: payload.leaveTypeCode,
      fromDate: payload.fromDate,
      toDate: payload.toDate,
      isHalfDay: payload.isHalfDay,
      reason: payload.reason,
      requestedDays: daysCalc.days,
      policy,
      availableBalance: bal.availableBalance,
      existingLeaveApps: (db[APPS_COL] || []).filter((a) => a.companyId === payload.companyId),
      existingOptionalHolidayApps: (db.optionalHolidayApplications || []).filter(
        (o) => o.companyId === payload.companyId
      ),
    });
    if (errors.length > 0) throw new Error(errors[0]);

    const actor = getActor();
    const nowIso = new Date().toISOString();
    const status = submitForApproval ? 'Pending Approval' : 'Draft';

    const record = {
      id: `LVA-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      applicationNumber: nextApplicationNumber(db[APPS_COL] || []),
      companyId: payload.companyId,
      branchId: payload.branchId || emp.branchId,
      departmentId: payload.departmentId || emp.departmentId,
      employeeId: emp.id,
      applicationDate: payload.applicationDate || getPayrollTodayISO(),
      leaveTypeCode: payload.leaveTypeCode,
      leaveTypeName: policy?.leaveTypeName || payload.leaveTypeCode,
      fromDate: payload.fromDate,
      toDate: payload.toDate,
      isHalfDay: Boolean(payload.isHalfDay),
      halfDaySession: payload.isHalfDay ? payload.halfDaySession || 'First Half' : '',
      requestedDays: daysCalc.days,
      approvedDays: 0,
      lossOfPayDays: policy?.isLossOfPay ? daysCalc.days : 0,
      reason: String(payload.reason || '').trim(),
      contactAddress: String(payload.contactAddress || emp.address || '').trim(),
      contactPhone: String(payload.contactPhone || emp.mobile || '').trim(),
      documentRef: String(payload.documentRef || '').trim(),
      status,
      approvedDate: '',
      approvedBy: '',
      approvalRemarks: '',
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const hist = {
      id: `LVH-${record.id}-1`,
      applicationId: record.id,
      previousStatus: '',
      newStatus: status,
      action: submitForApproval ? 'Submitted for Approval' : 'Saved as Draft',
      performedBy: actor,
      performedAt: nowIso,
      remarks: record.reason,
    };

    // Important: never deduct leave balance on application creation! Deduction occurs strictly on Approval.
    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [APPS_COL]: [record, ...(cur[APPS_COL] || [])],
      [HIST_COL]: [hist, ...(cur[HIST_COL] || [])],
    }));

    return mockDelay(record, 60);
  },

  async updateLeaveApplication(id, payload = {}, { submitForApproval = false } = {}) {
    const db = mockDataService.getDatabase();
    const existing = (db[APPS_COL] || []).find((a) => a.id === id);
    if (!existing) throw new Error('Leave application not found.');
    if (!['Draft', 'Pending Approval', 'Returned for Correction'].includes(existing.status)) {
      throw new Error(`Cannot edit application in "${existing.status}" status.`);
    }

    const emp = (db.executives || []).find((e) => e.id === existing.employeeId);
    const leaveTypeCode = payload.leaveTypeCode || existing.leaveTypeCode;
    const fromDate = payload.fromDate || existing.fromDate;
    const toDate = payload.toDate || existing.toDate;
    const isHalfDay = payload.isHalfDay ?? existing.isHalfDay;
    const policy = (db.leavePolicies || []).find(
      (p) => p.companyId === existing.companyId && p.leaveTypeCode === leaveTypeCode && p.status !== 'Inactive'
    );

    const daysCalc = await this.calculateLeaveDays({
      companyId: existing.companyId,
      branchId: payload.branchId || existing.branchId,
      leaveTypeCode,
      fromDate,
      toDate,
      isHalfDay,
    });
    if (!daysCalc.valid) throw new Error(daysCalc.error || 'Invalid leave dates.');

    const bal = calculateLeaveLedgerBalance({
      ledgerTransactions: db[LEDGER_COL] || [],
      employeeId: existing.employeeId,
      leaveTypeCode,
      policyPeriod: policy?.policyPeriod || '2026-2027',
      asOnDate: getPayrollTodayISO(),
      pendingApplications: (db[APPS_COL] || []).filter(
        (a) => a.id !== id && a.status === 'Pending Approval'
      ),
    });

    const errors = validateLeaveApplicationPayload({
      employee: emp,
      companyId: existing.companyId,
      branchId: payload.branchId || existing.branchId,
      leaveTypeCode,
      fromDate,
      toDate,
      isHalfDay,
      reason: payload.reason ?? existing.reason,
      requestedDays: daysCalc.days,
      policy,
      availableBalance: bal.availableBalance,
      existingLeaveApps: (db[APPS_COL] || []).filter((a) => a.companyId === existing.companyId),
      existingOptionalHolidayApps: (db.optionalHolidayApplications || []).filter(
        (o) => o.companyId === existing.companyId
      ),
      excludeAppId: id,
    });
    if (errors.length > 0) throw new Error(errors[0]);

    const nextStatus = submitForApproval ? 'Pending Approval' : existing.status;
    const actor = getActor();
    const nowIso = new Date().toISOString();

    const updated = {
      ...existing,
      ...payload,
      leaveTypeCode,
      leaveTypeName: policy?.leaveTypeName || leaveTypeCode,
      fromDate,
      toDate,
      isHalfDay: Boolean(isHalfDay),
      requestedDays: daysCalc.days,
      lossOfPayDays: policy?.isLossOfPay ? daysCalc.days : 0,
      status: nextStatus,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const hist = {
      id: `LVH-${id}-${Date.now()}`,
      applicationId: id,
      previousStatus: existing.status,
      newStatus: nextStatus,
      action: submitForApproval ? 'Submitted for Approval' : 'Updated Application',
      performedBy: actor,
      performedAt: nowIso,
      remarks: payload.reason || existing.reason,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [APPS_COL]: (cur[APPS_COL] || []).map((a) => (a.id === id ? updated : a)),
      [HIST_COL]: [hist, ...(cur[HIST_COL] || [])],
    }));

    return mockDelay(updated, 50);
  },

  async withdrawLeaveApplication(id, remarks = 'Withdrawn by applicant') {
    const db = mockDataService.getDatabase();
    const existing = (db[APPS_COL] || []).find((a) => a.id === id);
    if (!existing) throw new Error('Leave application not found.');
    if (!['Draft', 'Pending Approval', 'Returned for Correction'].includes(existing.status)) {
      throw new Error(`Only Draft or Pending applications can be withdrawn (current: ${existing.status}).`);
    }

    const actor = getActor();
    const nowIso = new Date().toISOString();
    const updated = {
      ...existing,
      status: 'Withdrawn',
      updatedBy: actor,
      updatedAt: nowIso,
    };
    const hist = {
      id: `LVH-${id}-${Date.now()}`,
      applicationId: id,
      previousStatus: existing.status,
      newStatus: 'Withdrawn',
      action: 'Withdrawn',
      performedBy: actor,
      performedAt: nowIso,
      remarks,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [APPS_COL]: (cur[APPS_COL] || []).map((a) => (a.id === id ? updated : a)),
      [HIST_COL]: [hist, ...(cur[HIST_COL] || [])],
    }));
    return mockDelay(updated, 50);
  },

  /**
   * Authorized cancellation of an already Approved leave.
   * Reverses the exact leave ledger deduction ONCE (duplicate reversal prevented).
   */
  async cancelApprovedLeave(id, reason = '') {
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) {
      throw new Error('Cancellation reason is required to reverse an approved leave.');
    }

    const db = mockDataService.getDatabase();
    const existing = (db[APPS_COL] || []).find((a) => a.id === id);
    if (!existing) throw new Error('Leave application not found.');
    if (existing.status !== 'Approved') {
      throw new Error('Only Approved leave applications require cancellation reversal.');
    }

    const alreadyReversed = (db[LEDGER_COL] || []).some(
      (tx) => tx.applicationId === id && tx.transactionType === 'CANCELLATION_REVERSAL'
    );
    const hasDeduction = (db[LEDGER_COL] || []).find(
      (tx) => tx.applicationId === id && tx.transactionType === 'APPROVED_DEDUCTION'
    );

    const actor = getActor();
    const nowIso = new Date().toISOString();
    const updated = {
      ...existing,
      status: 'Cancelled',
      cancelledAt: nowIso,
      cancelledBy: actor,
      cancellationReason: cleanReason,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const reversalTx =
      !alreadyReversed && hasDeduction
        ? {
            id: `LL-REV-${id}-${Date.now()}`,
            companyId: existing.companyId,
            employeeId: existing.employeeId,
            leaveTypeCode: existing.leaveTypeCode,
            policyPeriod: hasDeduction.policyPeriod || '2026-2027',
            transactionType: 'CANCELLATION_REVERSAL',
            days: Math.abs(Number(hasDeduction.days || existing.approvedDays || existing.requestedDays)),
            applicationId: id,
            transactionDate: getPayrollTodayISO(),
            remarks: `Cancelled Approved Leave ${existing.applicationNumber}: ${cleanReason}`,
            createdBy: actor,
          }
        : null;

    const hist = {
      id: `LVH-${id}-${Date.now()}`,
      applicationId: id,
      previousStatus: 'Approved',
      newStatus: 'Cancelled',
      action: 'Cancelled Approved Leave',
      performedBy: actor,
      performedAt: nowIso,
      remarks: cleanReason,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [APPS_COL]: (cur[APPS_COL] || []).map((a) => (a.id === id ? updated : a)),
      [LEDGER_COL]: reversalTx ? [...(cur[LEDGER_COL] || []), reversalTx] : cur[LEDGER_COL] || [],
      [HIST_COL]: [hist, ...(cur[HIST_COL] || [])],
    }));

    return mockDelay(updated, 60);
  },

  exportLeaveApplicationsCsv(rows = []) {
    triggerCsvDownload(
      `leave-applications-${getPayrollTodayISO()}.csv`,
      [
        'App No',
        'Emp Code',
        'Employee Name',
        'Branch',
        'Department',
        'Leave Type',
        'Applied Date',
        'From Date',
        'To Date',
        'Requested Days',
        'Approved Days',
        'Status',
        'Reason',
      ],
      rows.map((r) => [
        r.applicationNumber,
        r.employeeCode,
        r.employeeName,
        r.branchId,
        r.departmentName,
        r.leaveTypeName,
        r.applicationDate,
        r.fromDate,
        r.toDate,
        r.requestedDays,
        r.approvedDays,
        r.status,
        r.reason,
      ])
    );
  },
};
