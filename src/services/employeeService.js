import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { branchService } from './branchService';
import { getBranchOperationalKey } from '../models/branchModel';
import { validateEmployeeRecord } from '../utils/payrollValidationUtils';
import { triggerCsvDownload } from './clientBillReportService';

const COLLECTION = 'executives';

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

export const EMPLOYMENT_TYPES = ['Permanent', 'Contract', 'Temporary', 'Intern', 'Part-time'];

export const employeeService = {
  async getMasters(companyId = '') {
    const db = mockDataService.getDatabase();
    const departments = (db.departments || []).filter((d) => !companyId || d.companyId === companyId);
    const designations = (db.designations || []).filter((d) => !companyId || d.companyId === companyId);
    const shifts = (db.workShifts || []).filter((s) => !companyId || s.companyId === companyId);
    const branches = branchService.getBranchesSync(companyId, { activeOnly: true }).map((b) => ({
      id: getBranchOperationalKey(b),
      branchRecordId: b.id,
      code: b.code,
      name: b.name,
      isDefault: b.isDefault,
    }));
    return mockDelay({ departments, designations, shifts, branches }, 25);
  },

  async generateNextEmployeeCode(companyId = '') {
    const db = mockDataService.getDatabase();
    const existing = (db[COLLECTION] || []).filter((e) => !companyId || e.companyId === companyId);
    let maxNum = 0;
    for (const e of existing) {
      const match = String(e.code || '').match(/(\d+)$/);
      if (match) maxNum = Math.max(maxNum, Number(match[1]));
    }
    return `EX-${String(maxNum + 1).padStart(3, '0')}`;
  },

  async getEmployees({
    companyId = '',
    branchId = 'ALL',
    departmentId = '',
    designation = '',
    status = 'all',
    employmentType = 'all',
    search = '',
  } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/employees', {
        params: { companyId, branchId, departmentId, designation, status, employmentType, search },
      });
    }

    const db = mockDataService.getDatabase();
    const deptMap = Object.fromEntries((db.departments || []).map((d) => [d.id, d]));
    const shiftMap = Object.fromEntries((db.workShifts || []).map((s) => [s.id, s]));
    const empNameMap = Object.fromEntries((db[COLLECTION] || []).map((e) => [e.id, e.name]));

    const q = String(search || '').trim().toLowerCase();

    const rows = (db[COLLECTION] || [])
      .filter((e) => !companyId || e.companyId === companyId)
      .filter(
        (e) =>
          !branchId ||
          branchId === 'ALL' ||
          branchService.matchesBranchScope(e.branchId, branchId, companyId || e.companyId)
      )
      .filter((e) => !departmentId || e.departmentId === departmentId)
      .filter((e) => !designation || e.designation === designation)
      .filter((e) => status === 'all' || e.status === status)
      .filter((e) => employmentType === 'all' || e.employmentType === employmentType)
      .map((e) => ({
        ...e,
        branchName: branchService.resolveBranchLabel(e.branchId, e.companyId),
        departmentName: deptMap[e.departmentId]?.name || e.departmentName || '—',
        shiftName: shiftMap[e.shiftId]?.name || 'Not Assigned',
        reportingManagerName: empNameMap[e.reportingManagerId] || '—',
      }))
      .filter((e) => {
        if (!q) return true;
        return (
          String(e.name || '').toLowerCase().includes(q) ||
          String(e.code || '').toLowerCase().includes(q) ||
          String(e.mobile || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(a.code || '').localeCompare(String(b.code || '')));

    return mockDelay(rows, 50);
  },

  async getEmployeeById(id, companyId = '') {
    if (!USE_MOCK_API) {
      return apiClient.get(`/payroll/employees/${id}`, { params: { companyId } });
    }
    const db = mockDataService.getDatabase();
    const match = (db[COLLECTION] || []).find(
      (e) => e.id === id && (!companyId || e.companyId === companyId)
    );
    if (!match) return mockDelay(null, 30);

    const deptMap = Object.fromEntries((db.departments || []).map((d) => [d.id, d]));
    const shiftMap = Object.fromEntries((db.workShifts || []).map((s) => [s.id, s]));
    const mgr = (db[COLLECTION] || []).find((e) => e.id === match.reportingManagerId);

    const hasAttendance = (db.attendanceRecords || []).some((a) => a.employeeId === match.id);
    const hasLeave = (db.leaveApplications || []).some((l) => l.employeeId === match.id);
    const hasPayroll = (db.payrollBatches || []).some((b) =>
      (b.lines || []).some((ln) => ln.employeeId === match.id)
    );

    return mockDelay(
      {
        ...match,
        departmentName: deptMap[match.departmentId]?.name || match.departmentName || '—',
        shift: shiftMap[match.shiftId] || null,
        shiftName: shiftMap[match.shiftId]?.name || 'Not Assigned',
        reportingManagerName: mgr?.name || '—',
        hasHistoricalRecords: hasAttendance || hasLeave || hasPayroll,
      },
      40
    );
  },

  async createEmployee(payload = {}) {
    if (!USE_MOCK_API) {
      return apiClient.post('/payroll/employees', payload);
    }
    const db = mockDataService.getDatabase();
    const existing = db[COLLECTION] || [];
    const errors = validateEmployeeRecord(payload, existing);
    if (errors.length > 0) throw new Error(errors[0]);

    const dept = (db.departments || []).find((d) => d.id === payload.departmentId);
    const fullName =
      payload.name ||
      [payload.firstName, payload.lastName].filter(Boolean).join(' ').trim();
    const nowIso = new Date().toISOString();
    const actor = getActor();

    const record = {
      ...payload,
      id: `EXC-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      name: fullName,
      departmentName: dept?.name || payload.departmentName || '',
      status: payload.status || 'Active',
      employmentType: payload.employmentType || 'Permanent',
      optionalHolidayEligible: Boolean(payload.optionalHolidayEligible),
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    // Seed initial opening leave balances if provided on creation (via ledger transactions)
    const ledgerAdditions = [];
    const policyPeriod = payload.policyPeriod || db.payrollConfig?.leavePolicyPeriod || '2026-2027';
    if (Array.isArray(payload.openingBalances)) {
      payload.openingBalances.forEach((ob) => {
        const days = Number(ob.days || 0);
        if (days > 0 && ob.leaveTypeCode) {
          ledgerAdditions.push({
            id: `LL-${record.id}-${ob.leaveTypeCode}-OP-${Date.now()}`,
            companyId: record.companyId,
            employeeId: record.id,
            leaveTypeCode: ob.leaveTypeCode,
            policyPeriod,
            transactionType: 'OPENING_BALANCE',
            days,
            transactionDate: record.joiningDate || nowIso.slice(0, 10),
            remarks: 'Initial opening leave balance entered during employee onboarding',
            createdBy: actor,
          });
        }
      });
    }

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [COLLECTION]: [...(cur[COLLECTION] || []), record],
      leaveLedger: [...(cur.leaveLedger || []), ...ledgerAdditions],
    }));

    return mockDelay(record, 60);
  },

  async updateEmployee(id, payload = {}) {
    if (!USE_MOCK_API) {
      return apiClient.put(`/payroll/employees/${id}`, payload);
    }
    const db = mockDataService.getDatabase();
    const existing = db[COLLECTION] || [];
    const current = existing.find((e) => e.id === id);
    if (!current) throw new Error('Employee record not found.');

    const merged = { ...current, ...payload };
    const errors = validateEmployeeRecord(merged, existing, id);
    if (errors.length > 0) throw new Error(errors[0]);

    const dept = (db.departments || []).find((d) => d.id === merged.departmentId);
    const fullName =
      payload.name ||
      [merged.firstName, merged.lastName].filter(Boolean).join(' ').trim() ||
      current.name;

    const updated = {
      ...merged,
      name: fullName,
      departmentName: dept?.name || merged.departmentName || '',
      updatedBy: getActor(),
      updatedAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(
      COLLECTION,
      existing.map((e) => (e.id === id ? updated : e))
    );
    return mockDelay(updated, 60);
  },

  async toggleEmployeeStatus(id) {
    const db = mockDataService.getDatabase();
    const current = (db[COLLECTION] || []).find((e) => e.id === id);
    if (!current) throw new Error('Employee not found.');
    const nextStatus = current.status === 'Active' ? 'Inactive' : 'Active';
    return this.updateEmployee(id, {
      status: nextStatus,
      employmentEndDate:
        nextStatus === 'Inactive'
          ? current.employmentEndDate || new Date().toISOString().slice(0, 10)
          : '',
    });
  },

  exportEmployeesCsv(rows = []) {
    const headers = [
      'Employee Code',
      'Employee Name',
      'Branch',
      'Department',
      'Designation',
      'Mobile',
      'Email',
      'Joining Date',
      'Employment Type',
      'Reporting Manager',
      'Status',
    ];
    const csvRows = rows.map((e) => [
      e.code,
      e.name,
      e.branchId,
      e.departmentName,
      e.designation,
      e.mobile,
      e.email,
      e.joiningDate,
      e.employmentType,
      e.reportingManagerName,
      e.status,
    ]);
    triggerCsvDownload(`employee-directory-${new Date().toISOString().slice(0, 10)}.csv`, headers, csvRows);
  },
};
