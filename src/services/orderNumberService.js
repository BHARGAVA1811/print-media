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
  return match?.code || String(financialYearId || '26-27').slice(2, 4) + '-' + String(financialYearId || '').slice(7, 9);
}

function extractTrailingSequence(orderNumber = '', prefix = '') {
  if (!orderNumber.startsWith(prefix)) return 0;
  const tail = orderNumber.slice(prefix.length);
  const num = Number.parseInt(tail, 10);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Generates sequential, non-reusable order numbers (e.g., BHM-26-27-P-0001).
 * Cancelled order numbers remain permanently retired via monotonic high-water counters.
 * Final authoritative order numbering will be issued server-side by the ASP.NET Core Web API.
 */
export const orderNumberService = {
  buildPrefix(branchId, financialYearId, mediaType = 'Print') {
    const branchCode = getBranchCode(branchId);
    const fyCode = getFyShortCode(financialYearId);
    const mediaCode = mediaType === 'Electronic' ? 'E' : 'P';
    return `${branchCode}-${fyCode}-${mediaCode}-`;
  },

  async previewNextOrderNumber({ companyId, branchId, financialYearId, mediaType = 'Print' }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/order-forms/next-number', {
        params: { companyId, branchId, financialYearId, mediaType },
      });
    }

    const db = mockDataService.getDatabase();
    const prefix = this.buildPrefix(branchId, financialYearId, mediaType);
    const counterKey = `${companyId}::${branchId}::${financialYearId}::${mediaType}`;

    const existingCounters = db.orderNumberCounters || {};
    const recordedHighWater = Number(existingCounters[counterKey] || 0);

    const existingOrders = (db.orderForms || []).filter(
      (o) =>
        o.companyId === companyId &&
        o.financialYearId === financialYearId &&
        o.mediaType === mediaType
    );

    const maxUsed = existingOrders.reduce(
      (max, o) => Math.max(max, extractTrailingSequence(o.orderNumber, prefix)),
      recordedHighWater
    );

    const nextSeq = maxUsed + 1;
    const formatted = `${prefix}${String(nextSeq).padStart(4, '0')}`;
    return mockDelay(formatted, 40);
  },

  /**
   * Reserves and advances the monotonic sequence counter when persisting an order so
   * cancelled numbers can never be reused.
   */
  reserveOrderNumber({ companyId, branchId, financialYearId, mediaType = 'Print', candidateNumber = '' }) {
    const db = mockDataService.getDatabase();
    const prefix = this.buildPrefix(branchId, financialYearId, mediaType);
    const counterKey = `${companyId}::${branchId}::${financialYearId}::${mediaType}`;
    const counters = db.orderNumberCounters || {};

    const existingOrders = (db.orderForms || []).filter(
      (o) => o.companyId === companyId && o.financialYearId === financialYearId
    );

    const maxUsed = existingOrders.reduce(
      (max, o) => Math.max(max, extractTrailingSequence(o.orderNumber, prefix)),
      Number(counters[counterKey] || 0)
    );

    let assigned = String(candidateNumber || '').trim().toUpperCase();
    const duplicateExists = existingOrders.some(
      (o) => o.orderNumber.toUpperCase() === assigned
    );

    if (!assigned || duplicateExists) {
      const nextSeq = maxUsed + 1;
      assigned = `${prefix}${String(nextSeq).padStart(4, '0')}`;
    }

    const usedSeq = Math.max(maxUsed, extractTrailingSequence(assigned, prefix));
    mockDataService.saveCollection('orderNumberCounters', {
      ...counters,
      [counterKey]: usedSeq,
    });

    return assigned;
  },

  isOrderNumberUnique({ companyId, financialYearId, orderNumber, excludeId = null }) {
    const db = mockDataService.getDatabase();
    const target = String(orderNumber || '').trim().toUpperCase();
    if (!target) return false;
    return !(db.orderForms || []).some(
      (o) =>
        o.companyId === companyId &&
        o.financialYearId === financialYearId &&
        o.id !== excludeId &&
        String(o.orderNumber || '').toUpperCase() === target
    );
  },
};
