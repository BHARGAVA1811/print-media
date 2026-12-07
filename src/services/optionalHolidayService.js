import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { getPayrollPermissions } from '../utils/payrollValidationUtils';
import { getPayrollTodayISO } from '../utils/payrollDateUtils';

const APPS_COL = 'optionalHolidayApplications';
const LEDGER_COL = 'optionalHolidayLedger';
const HIST_COL = 'leaveApprovalHistory';

function getActorUser() {
  return authService.getStoredSession();
}

function nextOptNumber(apps = []) {
  let maxNum = 0;
  for (const a of apps) {
    const m = String(a.applicationNumber || '').match(/(\d+)$/);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return `OH-26-27-${String(maxNum + 1).padStart(3, '0')}`;
}

export function computeOptionalHolidayBalance(ledger = [], employeeId, policyPeriod = '2026-2027') {
  let entitlement = 0;
  let used = 0;
  let reversed = 0;
  const seenApp = new Set();

  for (const tx of ledger || []) {
    if (tx.employeeId !== employeeId) continue;
    if (policyPeriod && tx.policyPeriod && tx.policyPeriod !== policyPeriod) continue;
    if (tx.transactionType === 'ENTITLEMENT' || tx.transactionType === 'ADJUSTMENT') {
      entitlement += Number(tx.days || 0);
    } else if (tx.transactionType === 'APPROVED_DEDUCTION') {
      if (tx.applicationId && seenApp.has(`${tx.applicationId}::DED`)) continue;
      if (tx.applicationId) seenApp.add(`${tx.applicationId}::DED`);
      used += Math.abs(Number(tx.days || 0));
    } else if (tx.transactionType === 'CANCELLATION_REVERSAL') {
      if (tx.applicationId && seenApp.has(`${tx.applicationId}::REV`)) continue;
      if (tx.applicationId) seenApp.add(`${tx.applicationId}::REV`);
      reversed += Math.abs(Number(tx.days || 0));
    }
  }

  const netUsed = Math.max(0, used - reversed);
  return {
    entitlement,
    used: netUsed,
    availableBalance: Math.max(0, entitlement - netUsed),
  };
}

export const optionalHolidayService = {
  async getOptionalHolidayBalance(companyId, employeeId, policyPeriod = '2026-2027') {
    if (!companyId || !employeeId) {
      return mockDelay({ entitlement: 0, used: 0, availableBalance: 0 }, 20);
    }
    const db = mockDataService.getDatabase();
    const emp = (db.executives || []).find((e) => e.id === employeeId);
    if (!emp || emp.optionalHolidayEligible === false) {
      return mockDelay({ entitlement: 0, used: 0, availableBalance: 0, eligible: false }, 20);
    }
    const ledger = (db[LEDGER_COL] || []).filter((tx) => tx.companyId === companyId);
    const bal = computeOptionalHolidayBalance(ledger, employeeId, policyPeriod);
    return mockDelay({ ...bal, eligible: true }, 25);
  },

  async getOptionalHolidayApplications({
    companyId = '',
    branchId = 'ALL',
    departmentId = '',
    employeeId = '',
    holidayId = '',
    status = 'all',
    dateFrom = '',
    dateTo = '',
    search = '',
  } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/optional-holidays', {
        params: { companyId, branchId, departmentId, employeeId, holidayId, status },
      });
    }

    const db = mockDataService.getDatabase();
    const empMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));
    const deptMap = Object.fromEntries((db.departments || []).map((d) => [d.id, d]));
    const ledger = (db[LEDGER_COL] || []).filter((tx) => tx.companyId === companyId);
    const histList = db[HIST_COL] || [];
    const q = String(search || '').trim().toLowerCase();

    const rows = (db[APPS_COL] || [])
      .filter((a) => !companyId || a.companyId === companyId)
      .filter((a) => !branchId || branchId === 'ALL' || a.branchId === branchId)
      .filter((a) => !departmentId || a.departmentId === departmentId)
      .filter((a) => !employeeId || a.employeeId === employeeId)
      .filter((a) => !holidayId || a.holidayId === holidayId)
      .filter((a) => status === 'all' || a.status === status)
      .filter((a) => !dateFrom || a.holidayDate >= dateFrom)
      .filter((a) => !dateTo || a.holidayDate <= dateTo)
      .map((a) => {
        const emp = empMap[a.employeeId] || {};
        const bal = computeOptionalHolidayBalance(ledger, a.employeeId);
        return {
          ...a,
          employeeCode: emp.code || a.employeeId,
          employeeName: emp.name || a.employeeId,
          departmentName: deptMap[a.departmentId]?.name || emp.departmentName || '—',
          availableBalance: bal.availableBalance,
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
          String(a.holidayName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.applicationDate || '').localeCompare(String(a.applicationDate || '')));

    return mockDelay(rows, 45);
  },

  async createOptionalHolidayApplication(payload = {}, { submitForApproval = true } = {}) {
    const db = mockDataService.getDatabase();
    const emp = (db.executives || []).find((e) => e.id === payload.employeeId);
    if (!emp || emp.companyId !== payload.companyId) {
      throw new Error('Selected employee is invalid for active company.');
    }
    if (emp.status === 'Inactive') {
      throw new Error('Inactive employees cannot apply for Optional Holidays.');
    }
    if (emp.optionalHolidayEligible === false) {
      throw new Error(`${emp.name} is not eligible for Optional Holidays under their employment profile.`);
    }

    const holiday = (db.holidayCalendar || []).find(
      (h) =>
        h.id === payload.holidayId &&
        h.companyId === payload.companyId &&
        h.holidayType === 'Optional Holiday' &&
        h.status !== 'Inactive'
    );
    if (!holiday) throw new Error('Please select a valid Optional Holiday from the holiday calendar.');

    const dup = (db[APPS_COL] || []).find(
      (a) =>
        a.employeeId === emp.id &&
        a.holidayId === holiday.id &&
        ['Draft', 'Pending Approval', 'Approved'].includes(a.status)
    );
    if (dup) {
      throw new Error(`Optional Holiday "${holiday.name}" already has an active (${dup.status}) request for ${emp.name}.`);
    }

    const leaveOverlap = (db.leaveApplications || []).find(
      (l) =>
        l.employeeId === emp.id &&
        ['Pending Approval', 'Approved'].includes(l.status) &&
        l.fromDate <= holiday.date &&
        l.toDate >= holiday.date
    );
    if (leaveOverlap) {
      throw new Error(
        `Optional holiday date (${holiday.date}) overlaps leave application ${leaveOverlap.applicationNumber}.`
      );
    }

    const bal = computeOptionalHolidayBalance(
      (db[LEDGER_COL] || []).filter((tx) => tx.companyId === payload.companyId),
      emp.id
    );
    if (bal.availableBalance < 1) {
      throw new Error(`Insufficient Optional Holiday balance for ${emp.name} (0 days remaining).`);
    }

    const actor = getActorUser()?.username || 'admin';
    const nowIso = new Date().toISOString();
    const status = submitForApproval ? 'Pending Approval' : 'Draft';

    const record = {
      id: `OHA-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      applicationNumber: nextOptNumber(db[APPS_COL] || []),
      companyId: payload.companyId,
      branchId: payload.branchId || emp.branchId,
      departmentId: payload.departmentId || emp.departmentId,
      employeeId: emp.id,
      holidayId: holiday.id,
      holidayName: holiday.name,
      holidayDate: holiday.date,
      applicationDate: payload.applicationDate || getPayrollTodayISO(),
      remarks: String(payload.remarks || '').trim(),
      status,
      approvedDate: '',
      approvedBy: '',
      approvalRemarks: '',
      createdBy: actor,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const hist = {
      id: `LVH-${record.id}-1`,
      applicationId: record.id,
      previousStatus: '',
      newStatus: status,
      action: submitForApproval ? 'Submitted Optional Holiday' : 'Saved Draft',
      performedBy: actor,
      performedAt: nowIso,
      remarks: record.remarks || holiday.name,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [APPS_COL]: [record, ...(cur[APPS_COL] || [])],
      [HIST_COL]: [hist, ...(cur[HIST_COL] || [])],
    }));

    return mockDelay(record, 55);
  },

  async withdrawOptionalHolidayApplication(id) {
    const db = mockDataService.getDatabase();
    const existing = (db[APPS_COL] || []).find((a) => a.id === id);
    if (!existing) throw new Error('Optional Holiday request not found.');
    if (!['Draft', 'Pending Approval'].includes(existing.status)) {
      throw new Error('Only Draft or Pending requests can be withdrawn.');
    }
    const actor = getActorUser()?.username || 'admin';
    const nowIso = new Date().toISOString();
    const updated = { ...existing, status: 'Withdrawn', updatedAt: nowIso };
    const hist = {
      id: `LVH-${id}-${Date.now()}`,
      applicationId: id,
      previousStatus: existing.status,
      newStatus: 'Withdrawn',
      action: 'Withdrawn',
      performedBy: actor,
      performedAt: nowIso,
      remarks: 'Withdrawn by applicant',
    };
    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [APPS_COL]: (cur[APPS_COL] || []).map((a) => (a.id === id ? updated : a)),
      [HIST_COL]: [hist, ...(cur[HIST_COL] || [])],
    }));
    return mockDelay(updated, 45);
  },

  async approveOptionalHoliday(id, { approvedDate = getPayrollTodayISO(), remarks = '' } = {}) {
    const user = getActorUser();
    if (!getPayrollPermissions(user).canApproveOptionalHolidays) {
      throw new Error('Not authorized to approve Optional Holiday requests.');
    }

    const db = mockDataService.getDatabase();
    const app = (db[APPS_COL] || []).find((a) => a.id === id);
    if (!app) throw new Error('Optional Holiday request not found.');
    if (app.status !== 'Pending Approval') {
      throw new Error(`Only Pending Approval requests can be approved (current: ${app.status}).`);
    }
    if (user?.employeeId && user.employeeId === app.employeeId) {
      throw new Error('Self-approval of your own Optional Holiday request is blocked.');
    }

    const alreadyDeducted = (db[LEDGER_COL] || []).some(
      (tx) => tx.applicationId === id && tx.transactionType === 'APPROVED_DEDUCTION'
    );
    if (alreadyDeducted) {
      throw new Error('Optional Holiday deduction already logged.');
    }

    const bal = computeOptionalHolidayBalance(
      (db[LEDGER_COL] || []).filter((tx) => tx.companyId === app.companyId),
      app.employeeId
    );
    if (bal.availableBalance < 1) {
      throw new Error('Insufficient Optional Holiday entitlement remaining.');
    }

    const actor = user?.username || 'admin';
    const nowIso = new Date().toISOString();
    const updated = {
      ...app,
      status: 'Approved',
      approvedDate: approvedDate || getPayrollTodayISO(),
      approvedBy: actor,
      approvalRemarks: String(remarks || '').trim(),
      updatedAt: nowIso,
    };

    const ledgerTx = {
      id: `OHL-APP-${app.id}`,
      companyId: app.companyId,
      employeeId: app.employeeId,
      policyPeriod: '2026-2027',
      transactionType: 'APPROVED_DEDUCTION',
      days: 1,
      applicationId: app.id,
      transactionDate: updated.approvedDate,
      remarks: `Approved Optional Holiday: ${app.holidayName} (${app.holidayDate})`,
      createdBy: actor,
    };

    const hist = {
      id: `LVH-${app.id}-${Date.now()}`,
      applicationId: app.id,
      previousStatus: 'Pending Approval',
      newStatus: 'Approved',
      action: 'Approved Optional Holiday',
      performedBy: actor,
      performedAt: nowIso,
      remarks: updated.approvalRemarks || 'Optional holiday approved.',
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [APPS_COL]: (cur[APPS_COL] || []).map((a) => (a.id === id ? updated : a)),
      [LEDGER_COL]: [...(cur[LEDGER_COL] || []), ledgerTx],
      [HIST_COL]: [hist, ...(cur[HIST_COL] || [])],
    }));

    return mockDelay(updated, 55);
  },

  async rejectOptionalHoliday(id, { approvedDate = getPayrollTodayISO(), remarks = '' } = {}) {
    const cleanRemarks = String(remarks || '').trim();
    if (!cleanRemarks) throw new Error('Rejection remarks are required.');
    const user = getActorUser();
    if (!getPayrollPermissions(user).canApproveOptionalHolidays) {
      throw new Error('Not authorized to reject Optional Holiday requests.');
    }

    const db = mockDataService.getDatabase();
    const app = (db[APPS_COL] || []).find((a) => a.id === id);
    if (!app || app.status !== 'Pending Approval') {
      throw new Error('Only Pending Approval requests can be rejected.');
    }

    const actor = user?.username || 'admin';
    const nowIso = new Date().toISOString();
    const updated = {
      ...app,
      status: 'Rejected',
      approvedDate,
      approvedBy: actor,
      approvalRemarks: cleanRemarks,
      updatedAt: nowIso,
    };
    const hist = {
      id: `LVH-${app.id}-${Date.now()}`,
      applicationId: app.id,
      previousStatus: 'Pending Approval',
      newStatus: 'Rejected',
      action: 'Rejected Optional Holiday',
      performedBy: actor,
      performedAt: nowIso,
      remarks: cleanRemarks,
    };
    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [APPS_COL]: (cur[APPS_COL] || []).map((a) => (a.id === id ? updated : a)),
      [HIST_COL]: [hist, ...(cur[HIST_COL] || [])],
    }));
    return mockDelay(updated, 50);
  },
};
