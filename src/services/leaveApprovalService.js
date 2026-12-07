import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { calculateLeaveLedgerBalance } from '../utils/leaveCalculationUtils';
import { getPayrollPermissions } from '../utils/payrollValidationUtils';
import { getPayrollTodayISO } from '../utils/payrollDateUtils';

const APPS_COL = 'leaveApplications';
const HIST_COL = 'leaveApprovalHistory';
const LEDGER_COL = 'leaveLedger';

function getActorUser() {
  return authService.getStoredSession();
}

export const leaveApprovalService = {
  async getApprovalQueue({
    companyId,
    branchId = 'ALL',
    departmentId = '',
    employeeId = '',
    leaveTypeCode = '',
    status = 'Pending Approval',
    appDateFrom = '',
    appDateTo = '',
    leaveDateFrom = '',
    leaveDateTo = '',
  }) {
    const db = mockDataService.getDatabase();
    const empMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));
    const deptMap = Object.fromEntries((db.departments || []).map((d) => [d.id, d]));
    const ledger = (db[LEDGER_COL] || []).filter((tx) => tx.companyId === companyId);
    const pendingApps = (db[APPS_COL] || []).filter(
      (a) => a.companyId === companyId && a.status === 'Pending Approval'
    );
    const allAttendance = (db.attendanceRecords || []).filter((r) => r.companyId === companyId);
    const histList = db[HIST_COL] || [];
    const todayISO = getPayrollTodayISO();

    const rows = (db[APPS_COL] || [])
      .filter((a) => !companyId || a.companyId === companyId)
      .filter((a) => !branchId || branchId === 'ALL' || a.branchId === branchId)
      .filter((a) => !departmentId || a.departmentId === departmentId)
      .filter((a) => !employeeId || a.employeeId === employeeId)
      .filter((a) => !leaveTypeCode || a.leaveTypeCode === leaveTypeCode)
      .filter((a) => status === 'all' || a.status === status)
      .filter((a) => !appDateFrom || a.applicationDate >= appDateFrom)
      .filter((a) => !appDateTo || a.applicationDate <= appDateTo)
      .filter((a) => !leaveDateFrom || a.toDate >= leaveDateFrom)
      .filter((a) => !leaveDateTo || a.fromDate <= leaveDateTo)
      .map((a) => {
        const emp = empMap[a.employeeId] || {};
        const bal = calculateLeaveLedgerBalance({
          ledgerTransactions: ledger,
          employeeId: a.employeeId,
          leaveTypeCode: a.leaveTypeCode,
          asOnDate: todayISO,
          pendingApplications: pendingApps.filter((p) => p.id !== a.id),
        });
        const attendanceConflicts = allAttendance.filter(
          (r) =>
            r.employeeId === a.employeeId &&
            r.date >= a.fromDate &&
            r.date <= a.toDate &&
            ['Present', 'Work From Home', 'On Duty'].includes(r.status)
        );
        const peerLeaves = (db[APPS_COL] || []).filter(
          (o) =>
            o.id !== a.id &&
            o.companyId === a.companyId &&
            o.departmentId === a.departmentId &&
            o.status === 'Approved' &&
            o.fromDate <= a.toDate &&
            a.fromDate <= o.toDate
        );

        return {
          ...a,
          employeeCode: emp.code || a.employeeId,
          employeeName: emp.name || a.employeeId,
          departmentName: deptMap[a.departmentId]?.name || emp.departmentName || '—',
          availableBalance: bal.availableBalance,
          projectedRemaining: Number((bal.availableBalance - Number(a.requestedDays || 0)).toFixed(2)),
          attendanceConflicts,
          peerApprovedLeavesCount: peerLeaves.length,
          history: histList
            .filter((h) => h.applicationId === a.id)
            .sort((x, y) => String(y.performedAt || '').localeCompare(String(x.performedAt || ''))),
        };
      })
      .sort((a, b) => String(b.applicationDate || '').localeCompare(String(a.applicationDate || '')));

    return mockDelay(rows, 50);
  },

  async approveLeaveApplication(applicationId, { approvedDate = getPayrollTodayISO(), remarks = '' } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.post(`/payroll/leave/applications/${applicationId}/approve`, {
        approvedDate,
        remarks,
      });
    }

    const user = getActorUser();
    const perms = getPayrollPermissions(user);
    if (!perms.canApproveLeave) {
      throw new Error('Your active demonstration role is not authorized to approve leave requests.');
    }

    const db = mockDataService.getDatabase();
    const app = (db[APPS_COL] || []).find((a) => a.id === applicationId);
    if (!app) throw new Error('Leave application not found.');
    if (app.status !== 'Pending Approval') {
      throw new Error(`Only Pending Approval requests can be approved (current status: ${app.status}).`);
    }

    // Prevent unauthorized self-approval
    if (user?.employeeId && user.employeeId === app.employeeId) {
      throw new Error('Self-approval of your own leave application is blocked.');
    }

    // Re-validate duplicate deduction protection & current balance immediately prior to approval
    const existingDeduction = (db[LEDGER_COL] || []).some(
      (tx) => tx.applicationId === app.id && tx.transactionType === 'APPROVED_DEDUCTION'
    );
    if (existingDeduction) {
      throw new Error('Leave balance deduction already exists for this application (duplicate approval blocked).');
    }

    const policy = (db.leavePolicies || []).find(
      (p) => p.companyId === app.companyId && p.leaveTypeCode === app.leaveTypeCode && p.status !== 'Inactive'
    );

    const bal = calculateLeaveLedgerBalance({
      ledgerTransactions: db[LEDGER_COL] || [],
      employeeId: app.employeeId,
      leaveTypeCode: app.leaveTypeCode,
      policyPeriod: policy?.policyPeriod || '2026-2027',
      asOnDate: getPayrollTodayISO(),
      pendingApplications: [],
    });

    if (policy && !policy.isLossOfPay && !policy.allowNegativeBalance && Number(app.requestedDays) > bal.availableBalance) {
      throw new Error(
        `Insufficient ${app.leaveTypeName} balance (${bal.availableBalance} available vs ${app.requestedDays} requested).`
      );
    }

    const actor = user?.username || 'admin';
    const nowIso = new Date().toISOString();
    const updated = {
      ...app,
      status: 'Approved',
      approvedDays: app.requestedDays,
      approvedDate: approvedDate || getPayrollTodayISO(),
      approvedBy: actor,
      approvalRemarks: String(remarks || '').trim(),
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const ledgerTx = policy?.isLossOfPay
      ? null
      : {
          id: `LL-APP-${app.id}`,
          companyId: app.companyId,
          employeeId: app.employeeId,
          leaveTypeCode: app.leaveTypeCode,
          policyPeriod: policy?.policyPeriod || '2026-2027',
          transactionType: 'APPROVED_DEDUCTION',
          days: Number(app.requestedDays),
          applicationId: app.id,
          transactionDate: updated.approvedDate,
          remarks: `Approved ${app.applicationNumber} (${app.fromDate} to ${app.toDate})`,
          createdBy: actor,
        };

    const hist = {
      id: `LVH-${app.id}-${Date.now()}`,
      applicationId: app.id,
      previousStatus: 'Pending Approval',
      newStatus: 'Approved',
      action: 'Approved',
      performedBy: actor,
      performedAt: nowIso,
      remarks: updated.approvalRemarks || 'Leave approved.',
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [APPS_COL]: (cur[APPS_COL] || []).map((a) => (a.id === applicationId ? updated : a)),
      [LEDGER_COL]: ledgerTx ? [...(cur[LEDGER_COL] || []), ledgerTx] : cur[LEDGER_COL] || [],
      [HIST_COL]: [hist, ...(cur[HIST_COL] || [])],
    }));

    return mockDelay(updated, 60);
  },

  async rejectLeaveApplication(applicationId, { approvedDate = getPayrollTodayISO(), remarks = '' } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.post(`/payroll/leave/applications/${applicationId}/reject`, {
        approvedDate,
        remarks,
      });
    }
    const cleanRemarks = String(remarks || '').trim();
    if (!cleanRemarks) {
      throw new Error('Rejection remarks are mandatory when rejecting a leave application.');
    }

    const user = getActorUser();
    const perms = getPayrollPermissions(user);
    if (!perms.canApproveLeave) {
      throw new Error('Your active role is not authorized to reject leave requests.');
    }

    const db = mockDataService.getDatabase();
    const app = (db[APPS_COL] || []).find((a) => a.id === applicationId);
    if (!app) throw new Error('Leave application not found.');
    if (app.status !== 'Pending Approval') {
      throw new Error(`Only Pending Approval requests can be rejected (current: ${app.status}).`);
    }

    const actor = user?.username || 'admin';
    const nowIso = new Date().toISOString();
    const updated = {
      ...app,
      status: 'Rejected',
      approvedDays: 0,
      approvedDate: approvedDate || getPayrollTodayISO(),
      approvedBy: actor,
      approvalRemarks: cleanRemarks,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const hist = {
      id: `LVH-${app.id}-${Date.now()}`,
      applicationId: app.id,
      previousStatus: 'Pending Approval',
      newStatus: 'Rejected',
      action: 'Rejected',
      performedBy: actor,
      performedAt: nowIso,
      remarks: cleanRemarks,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [APPS_COL]: (cur[APPS_COL] || []).map((a) => (a.id === applicationId ? updated : a)),
      [HIST_COL]: [hist, ...(cur[HIST_COL] || [])],
    }));

    return mockDelay(updated, 55);
  },

  async returnLeaveForCorrection(applicationId, { remarks = '' } = {}) {
    const cleanRemarks = String(remarks || '').trim();
    if (!cleanRemarks) throw new Error('Please provide correction instructions before returning.');

    const db = mockDataService.getDatabase();
    const app = (db[APPS_COL] || []).find((a) => a.id === applicationId);
    if (!app || app.status !== 'Pending Approval') {
      throw new Error('Only Pending Approval requests can be returned for correction.');
    }

    const actor = getActorUser()?.username || 'admin';
    const nowIso = new Date().toISOString();
    const updated = {
      ...app,
      status: 'Returned for Correction',
      approvalRemarks: cleanRemarks,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    const hist = {
      id: `LVH-${app.id}-${Date.now()}`,
      applicationId: app.id,
      previousStatus: 'Pending Approval',
      newStatus: 'Returned for Correction',
      action: 'Returned for Correction',
      performedBy: actor,
      performedAt: nowIso,
      remarks: cleanRemarks,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [APPS_COL]: (cur[APPS_COL] || []).map((a) => (a.id === applicationId ? updated : a)),
      [HIST_COL]: [hist, ...(cur[HIST_COL] || [])],
    }));

    return mockDelay(updated, 50);
  },
};
