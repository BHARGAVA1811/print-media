import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { resolveSalaryComponents } from '../utils/payrollCalculationUtils';

const COLLECTION = 'salaryStructures';

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

export const salaryStructureService = {
  async getSalaryStructures(companyId = '') {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/salary-structures', { params: { companyId } });
    }
    const db = mockDataService.getDatabase();
    const rows = (db[COLLECTION] || [])
      .filter((s) => !companyId || s.companyId === companyId)
      .map((s) => {
        try {
          const preview = resolveSalaryComponents(s.components || []);
          return { ...s, ...preview, hasCycleError: false };
        } catch (err) {
          return {
            ...s,
            monthlyGrossSalary: 0,
            monthlyDeductions: 0,
            estimatedMonthlyNet: 0,
            hasCycleError: true,
            cycleError: err.message,
          };
        }
      });
    return mockDelay(rows, 40);
  },

  async getSalaryStructureById(id, companyId = '') {
    const all = await this.getSalaryStructures(companyId);
    return all.find((s) => s.id === id) || null;
  },

  async saveSalaryStructure(payload = {}, existingId = null) {
    if (!payload.companyId) throw new Error('Company is required.');
    if (!String(payload.name || '').trim()) throw new Error('Structure Name is required.');
    if (!String(payload.code || '').trim()) throw new Error('Structure Code is required.');
    if (!Array.isArray(payload.components) || payload.components.length === 0) {
      throw new Error('At least one salary component is required.');
    }

    // Validate no circular dependency before persisting
    resolveSalaryComponents(payload.components);

    const db = mockDataService.getDatabase();
    const existing = db[COLLECTION] || [];
    const actor = getActor();
    const nowIso = new Date().toISOString();

    if (existingId) {
      const target = existing.find((s) => s.id === existingId);
      if (!target) throw new Error('Salary structure not found.');
      const updated = {
        ...target,
        ...payload,
        version: Number(target.version || 1) + 1,
        updatedBy: actor,
        updatedAt: nowIso,
      };
      mockDataService.saveCollection(
        COLLECTION,
        existing.map((s) => (s.id === existingId ? updated : s))
      );
      return mockDelay(updated, 50);
    }

    const created = {
      ...payload,
      id: `SAL-STR-${Date.now()}`,
      version: 1,
      isDemo: true,
      status: payload.status || 'Active',
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
    };
    mockDataService.saveCollection(COLLECTION, [...existing, created]);
    return mockDelay(created, 50);
  },
};
