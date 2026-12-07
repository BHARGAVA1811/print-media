import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { MOCK_BRANCHES } from '../mock/branches';
import { MOCK_FINANCIAL_YEARS } from '../mock/companies';

function getBranchCode(branchName) {
  const match = MOCK_BRANCHES.find(
    (b) => b.name.toUpperCase() === String(branchName || '').toUpperCase()
  );
  return match?.code || String(branchName || 'HO').slice(0, 3).toUpperCase();
}

function getFyShortCode(financialYearId) {
  const match = MOCK_FINANCIAL_YEARS.find((f) => f.id === financialYearId);
  return match?.code || '26-27';
}

function extractTrailingSequence(roNumber = '', prefix = '') {
  if (!roNumber.startsWith(prefix)) return 0;
  const tail = roNumber.slice(prefix.length);
  const num = Number.parseInt(tail, 10);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Generates monotonic RO numbers in configurable format e.g. BHM-26-27-RO-P-0001 / BHM-26-27-RO-E-0001.
 * Cancelled RO numbers remain permanently retired via roNumberCounters.
 * NOTE: Authoritative concurrent RO numbering will be assigned server-side by the ASP.NET Core Web API.
 */
export const roNumberService = {
  buildPrefix(branchId, financialYearId, mediaType = 'Print') {
    const branchCode = getBranchCode(branchId);
    const fyCode = getFyShortCode(financialYearId);
    const mediaCode = mediaType === 'Electronic' ? 'E' : 'P';
    return `${branchCode}-${fyCode}-RO-${mediaCode}-`;
  },

  async previewNextRONumber({ companyId, branchId, financialYearId, mediaType = 'Print' }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/release-orders/next-number', {
        params: { companyId, branchId, financialYearId, mediaType },
      });
    }

    const db = mockDataService.getDatabase();
    const prefix = this.buildPrefix(branchId, financialYearId, mediaType);
    const counterKey = `${companyId}::${branchId}::${financialYearId}::${mediaType}`;
    const counters = db.roNumberCounters || {};
    const recordedHighWater = Number(counters[counterKey] || 0);

    const existingROs = (db.releaseOrders || []).filter(
      (r) =>
        r.companyId === companyId &&
        r.financialYearId === financialYearId &&
        r.mediaType === mediaType
    );

    const maxUsed = existingROs.reduce(
      (max, r) => Math.max(max, extractTrailingSequence(r.roNumber, prefix)),
      recordedHighWater
    );

    const nextSeq = maxUsed + 1;
    return mockDelay(`${prefix}${String(nextSeq).padStart(4, '0')}`, 40);
  },

  reserveRONumber({ companyId, branchId, financialYearId, mediaType = 'Print', candidateNumber = '' }) {
    const db = mockDataService.getDatabase();
    const prefix = this.buildPrefix(branchId, financialYearId, mediaType);
    const counterKey = `${companyId}::${branchId}::${financialYearId}::${mediaType}`;
    const counters = db.roNumberCounters || {};

    const existingROs = (db.releaseOrders || []).filter(
      (r) => r.companyId === companyId && r.financialYearId === financialYearId
    );

    const maxUsed = existingROs.reduce(
      (max, r) => Math.max(max, extractTrailingSequence(r.roNumber, prefix)),
      Number(counters[counterKey] || 0)
    );

    let assigned = String(candidateNumber || '').trim().toUpperCase();
    const dup = existingROs.some((r) => String(r.roNumber || '').toUpperCase() === assigned);

    if (!assigned || dup) {
      const nextSeq = maxUsed + 1;
      assigned = `${prefix}${String(nextSeq).padStart(4, '0')}`;
    }

    const usedSeq = Math.max(maxUsed, extractTrailingSequence(assigned, prefix));
    mockDataService.saveCollection('roNumberCounters', {
      ...counters,
      [counterKey]: usedSeq,
    });

    return assigned;
  },

  isRONumberUnique({ companyId, financialYearId, roNumber, excludeId = null }) {
    const db = mockDataService.getDatabase();
    const target = String(roNumber || '').trim().toUpperCase();
    if (!target) return false;
    return !(db.releaseOrders || []).some(
      (r) =>
        r.companyId === companyId &&
        r.financialYearId === financialYearId &&
        r.id !== excludeId &&
        String(r.roNumber || '').toUpperCase() === target
    );
  },
};
