import { mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { gstinService } from './gstinService';
import { getAccountingTodayISO } from '../utils/accountingDateUtils';

const HIST_COL = 'gstinUpdateHistory';

export const GSTIN_ENTITY_TYPES = ['Client', 'Publisher', 'Media Company', 'Other'];

export const gstinUpdateService = {
  getEligibleAccounts: gstinService.getEligibleAccounts.bind(gstinService),
  getDemoGstDetails: gstinService.getDemoGstDetails.bind(gstinService),

  async updateGSTIN({
    accountId,
    gstin,
    hsnSac,
    effectiveDate = getAccountingTodayISO(),
    remarks = '',
  }) {
    const db = mockDataService.getDatabase();
    const prevAccount = (db.accounts || []).find((a) => a.id === accountId);
    const prevGstin = prevAccount?.gstin || '';

    const updated = await gstinService.updateAccountGstin({ accountId, gstin, hsnSac });
    const actor = authService.getStoredSession()?.username || 'admin';
    const nowIso = new Date().toISOString();

    const histEntry = {
      id: `GSTH-${Date.now()}`,
      companyId: updated.companyId,
      accountId: updated.id,
      entityName: updated.name,
      entityType: updated.accountCategory || 'Account',
      branchId: updated.permissionMode === 'All' ? 'ALL' : (updated.allowedBranches?.[0] || 'BHIMAVARAM'),
      previousGstin: prevGstin || '—',
      updatedGstin: updated.gstin,
      hsnSac: updated.hsnSac || '',
      effectiveDate,
      remarks: (remarks || 'Updated via GSTIN Updation').trim(),
      updatedBy: actor,
      updatedAt: nowIso,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [HIST_COL]: [histEntry, ...(cur[HIST_COL] || [])],
    }));

    return { updated, historyRecord: histEntry };
  },

  async getGSTINUpdateHistory({
    companyId = '',
    branchId = 'ALL',
    entityType = '',
    fromDate = '',
    toDate = '',
    search = '',
  } = {}) {
    const db = mockDataService.getDatabase();
    const q = String(search || '').trim().toLowerCase();

    const rows = (db[HIST_COL] || [])
      .filter((h) => !companyId || h.companyId === companyId)
      .filter((h) => !branchId || branchId === 'ALL' || h.branchId === 'ALL' || h.branchId === branchId)
      .filter((h) => !entityType || h.entityType === entityType)
      .filter((h) => !fromDate || !h.effectiveDate || h.effectiveDate >= fromDate)
      .filter((h) => !toDate || !h.effectiveDate || h.effectiveDate <= toDate)
      .filter((h) => {
        if (!q) return true;
        return (
          String(h.entityName || '').toLowerCase().includes(q) ||
          String(h.previousGstin || '').toLowerCase().includes(q) ||
          String(h.updatedGstin || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

    return mockDelay(rows, 35);
  },
};
