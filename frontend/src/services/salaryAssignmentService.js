import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { resolveSalaryComponents } from '../utils/payrollCalculationUtils';

const COLLECTION = 'salaryAssignments';

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

export const salaryAssignmentService = {
  async getAllAssignments({ companyId = '', employeeId = '' } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/salary-assignments', { params: { companyId, employeeId } });
    }
    const db = mockDataService.getDatabase();
    const structMap = Object.fromEntries((db.salaryStructures || []).map((s) => [s.id, s]));
    const empMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));

    const rows = (db[COLLECTION] || [])
      .filter((a) => !companyId || a.companyId === companyId)
      .filter((a) => !employeeId || a.employeeId === employeeId)
      .map((a) => {
        const structure = structMap[a.structureId] || null;
        const emp = empMap[a.employeeId] || {};
        let resolved = { earnings: [], deductions: [], monthlyGrossSalary: 0, monthlyDeductions: 0, estimatedMonthlyNet: 0 };
        if (structure) {
          resolved = resolveSalaryComponents(structure.components || [], a.componentOverrides || {});
        }
        return {
          ...a,
          employeeCode: emp.code || a.employeeId,
          employeeName: emp.name || a.employeeId,
          departmentName: emp.departmentName || '—',
          branchId: emp.branchId || '—',
          structureName: structure?.name || a.structureId,
          ...resolved,
        };
      })
      .sort((a, b) => String(b.effectiveFrom || '').localeCompare(String(a.effectiveFrom || '')));

    return mockDelay(rows, 40);
  },

  async getActiveAssignment(employeeId, companyId = '', asOnDate = '9999-12-31') {
    const list = await this.getAllAssignments({ companyId, employeeId });
    return (
      list.find(
        (a) =>
          a.status === 'Active' &&
          (!a.effectiveFrom || a.effectiveFrom <= asOnDate)
      ) || null
    );
  },

  async assignSalaryStructure(payload = {}) {
    if (!payload.companyId || !payload.employeeId || !payload.structureId) {
      throw new Error('Company, Employee, and Salary Structure are required.');
    }
    if (!payload.effectiveFrom) {
      throw new Error('Effective From Date is required.');
    }

    const db = mockDataService.getDatabase();
    const struct = (db.salaryStructures || []).find((s) => s.id === payload.structureId);
    if (!struct) throw new Error('Selected Salary Structure not found.');

    // Verify component overrides do not create invalid calculation
    resolveSalaryComponents(struct.components || [], payload.componentOverrides || {});

    const actor = getActor();
    const nowIso = new Date().toISOString();
    const existing = db[COLLECTION] || [];

    // Preserve previous assignments as Historical so finalized payroll snapshots remain untouched
    const updatedExisting = existing.map((a) =>
      a.companyId === payload.companyId &&
      a.employeeId === payload.employeeId &&
      a.status === 'Active'
        ? { ...a, status: 'Historical', effectiveTo: payload.effectiveFrom, updatedAt: nowIso }
        : a
    );

    const record = {
      id: `SALA-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      companyId: payload.companyId,
      employeeId: payload.employeeId,
      structureId: struct.id,
      structureVersion: struct.version || 1,
      effectiveFrom: payload.effectiveFrom,
      componentOverrides: payload.componentOverrides || {},
      remarks: String(payload.remarks || '').trim(),
      status: 'Active',
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    mockDataService.saveCollection(COLLECTION, [record, ...updatedExisting]);
    return mockDelay(record, 55);
  },
};
