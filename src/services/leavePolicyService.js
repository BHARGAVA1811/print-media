import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';

const COLLECTION = 'leavePolicies';

export const ACCRUAL_FREQUENCIES = ['Annual', 'Monthly', 'Quarterly', 'None'];

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

export const leavePolicyService = {
  async getLeavePolicies({ companyId = '', includeInactive = false } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/leave/policies', { params: { companyId } });
    }
    const db = mockDataService.getDatabase();
    const rows = (db[COLLECTION] || [])
      .filter((p) => !companyId || p.companyId === companyId)
      .filter((p) => includeInactive || p.status !== 'Inactive')
      .sort((a, b) => String(a.leaveTypeCode || '').localeCompare(String(b.leaveTypeCode || '')));
    return mockDelay(rows, 35);
  },

  async getLeavePolicyById(id, companyId = '') {
    const db = mockDataService.getDatabase();
    const match = (db[COLLECTION] || []).find(
      (p) => p.id === id && (!companyId || p.companyId === companyId)
    );
    return mockDelay(match || null, 25);
  },

  async saveLeavePolicy(payload = {}, existingId = null) {
    if (!USE_MOCK_API) {
      return existingId
        ? apiClient.put(`/payroll/leave/policies/${existingId}`, payload)
        : apiClient.post('/payroll/leave/policies', payload);
    }
    if (!payload.companyId) throw new Error('Company is required.');
    if (!String(payload.name || '').trim()) throw new Error('Policy Name is required.');
    if (!String(payload.leaveTypeCode || '').trim()) throw new Error('Leave Type Code is required.');
    if (!String(payload.leaveTypeName || '').trim()) throw new Error('Leave Type Name is required.');
    if (Number(payload.annualEntitlement || 0) < 0) throw new Error('Annual Entitlement cannot be negative.');

    const db = mockDataService.getDatabase();
    const existing = db[COLLECTION] || [];
    const codeUpper = String(payload.leaveTypeCode).trim().toUpperCase();

    const dup = existing.find(
      (p) =>
        p.id !== existingId &&
        p.companyId === payload.companyId &&
        String(p.leaveTypeCode || '').toUpperCase() === codeUpper &&
        p.policyPeriod === (payload.policyPeriod || '2026-2027') &&
        p.status !== 'Inactive'
    );
    if (dup) {
      throw new Error(`Policy for Leave Type "${codeUpper}" already exists in this period.`);
    }

    const nowIso = new Date().toISOString();
    const actor = getActor();

    if (existingId) {
      const target = existing.find((p) => p.id === existingId);
      if (!target) throw new Error('Leave policy not found.');
      const updated = {
        ...target,
        ...payload,
        leaveTypeCode: codeUpper,
        updatedBy: actor,
        updatedAt: nowIso,
      };
      mockDataService.saveCollection(
        COLLECTION,
        existing.map((p) => (p.id === existingId ? updated : p))
      );
      return mockDelay(updated, 50);
    }

    const created = {
      ...payload,
      id: `LP-${payload.companyId}-${codeUpper}-${Date.now().toString().slice(-4)}`,
      leaveTypeCode: codeUpper,
      policyPeriod: payload.policyPeriod || '2026-2027',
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
