import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { accountService } from './accountService';
import { isValidGSTIN } from '../utils/validators';

export const gstinService = {
  async getEligibleAccounts({ companyId, branchId = '', accountCategory = '' } = {}) {
    return accountService.getAll({
      companyId,
      branchId: branchId === 'ALL' ? '' : branchId,
      accountCategory,
      status: 'all',
    });
  },

  async updateAccountGstin({ accountId, gstin, hsnSac }) {
    if (!USE_MOCK_API) {
      return apiClient.patch(`/accounts/masters/gstin/${accountId}`, { gstin, hsnSac });
    }
    const cleanGstin = (gstin || '').trim().toUpperCase();
    if (!cleanGstin) {
      throw new Error('GSTIN is required.');
    }
    if (!isValidGSTIN(cleanGstin)) {
      throw new Error('Invalid GSTIN format. Expected 15-character GSTIN (e.g., 37AABCS1122D1Z1).');
    }

    const db = mockDataService.getDatabase();
    const existing = (db.accounts || []).find((a) => a.id === accountId);
    if (!existing) throw new Error('Selected account not found.');

    const updated = {
      ...existing,
      gstin: cleanGstin,
      hsnSac: (hsnSac ?? existing.hsnSac ?? '').trim(),
      taxType: existing.taxType === 'Unregistered' ? 'GST' : existing.taxType,
      updatedAt: new Date().toISOString(),
    };

    mockDataService.saveCollection(
      'accounts',
      (db.accounts || []).map((a) => (a.id === accountId ? updated : a))
    );

    return mockDelay(updated, 120);
  },

  async getDemoGstDetails(gstin) {
    const clean = (gstin || '').trim().toUpperCase();
    if (!isValidGSTIN(clean) || !clean) {
      throw new Error('Enter a valid 15-character GSTIN to preview demonstration GST lookup.');
    }
    return mockDelay(
      {
        gstin: clean,
        stateCode: clean.slice(0, 2),
        pan: clean.slice(2, 12),
        note: 'Demonstration lookup only — does not connect to or verify with the live GST portal.',
      },
      150
    );
  },
};
