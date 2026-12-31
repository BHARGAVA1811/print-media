import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import {
  deriveFinancialYearShortCode,
  resolveFinancialYearIdFromDate,
} from '../models/financialYearModel';

function getFyShortCode(financialYearId) {
  return deriveFinancialYearShortCode(financialYearId);
}

function extractTrailingSequence(refNumber = '', prefix = '') {
  if (!refNumber.startsWith(prefix)) return 0;
  const tail = refNumber.slice(prefix.length);
  const num = Number.parseInt(tail, 10);
  return Number.isFinite(num) ? num : 0;
}

export function normalizeInvoiceNo(str = '') {
  return String(str || '').replace(/\s+/g, '').trim().toUpperCase();
}

export function resolveIndianFYFromDate(isoDate, fallbackFY = '') {
  const resolved = resolveFinancialYearIdFromDate(isoDate, null, '');
  if (resolved) return resolved;
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return fallbackFY;
  const [y, m] = isoDate.split('-').map(Number);
  const startYear = m >= 4 ? y : y - 1;
  return `${startYear}-${startYear + 1}`;
}

/**
 * Generates Internal Reference Numbers (PB-26-27-0001 / CB-26-27-0001)
 * and enforces supplier invoice number uniqueness scoped to (companyId, supplierId, supplierInvoiceFY).
 * Authoritative concurrency & numbering in production MUST live in ASP.NET Core Web API.
 */
export const supplierBillNumberService = {
  buildInternalPrefix(financialYearId, mediaType = 'Print') {
    const fyCode = getFyShortCode(financialYearId);
    const code = mediaType === 'Electronic' ? 'CB' : 'PB';
    return `${code}-${fyCode}-`;
  },

  async previewNextInternalReference({ companyId, financialYearId, mediaType = 'Print', isDraft = false }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/supplier-bills/next-reference', {
        params: { companyId, financialYearId, mediaType, isDraft },
      });
    }

    const db = mockDataService.getDatabase();
    const collection = mediaType === 'Electronic' ? db.channelBills || [] : db.publisherBills || [];
    const fyCode = getFyShortCode(financialYearId);

    if (isDraft) {
      const dPrefix = mediaType === 'Electronic' ? `CB-${fyCode}-DRAFT-` : `PB-${fyCode}-DRAFT-`;
      const maxDraft = collection
        .filter((b) => b.companyId === companyId && b.lifecycleStatus === 'Draft')
        .reduce((max, b) => Math.max(max, extractTrailingSequence(b.internalReferenceNumber, dPrefix)), 0);
      return mockDelay(`${dPrefix}${String(maxDraft + 1).padStart(2, '0')}`, 25);
    }

    const prefix = this.buildInternalPrefix(financialYearId, mediaType);
    const counterKey = `${companyId}::${financialYearId}::${mediaType}`;
    const counters = db.supplierBillNumberCounters || {};
    const highWater = Number(counters[counterKey] || 0);

    const maxUsed = collection
      .filter((b) => b.companyId === companyId && b.financialYearId === financialYearId && b.lifecycleStatus !== 'Draft')
      .reduce((max, b) => Math.max(max, extractTrailingSequence(b.internalReferenceNumber, prefix)), highWater);

    return mockDelay(`${prefix}${String(maxUsed + 1).padStart(4, '0')}`, 25);
  },

  reserveInternalReference({
    companyId,
    financialYearId,
    mediaType = 'Print',
    candidateRef = '',
    excludeId = null,
  }) {
    const db = mockDataService.getDatabase();
    const collection = mediaType === 'Electronic' ? db.channelBills || [] : db.publisherBills || [];
    const prefix = this.buildInternalPrefix(financialYearId, mediaType);
    const counterKey = `${companyId}::${financialYearId}::${mediaType}`;
    const counters = db.supplierBillNumberCounters || {};

    const existing = collection.filter(
      (b) => b.companyId === companyId && b.financialYearId === financialYearId && b.id !== excludeId && b.lifecycleStatus !== 'Draft'
    );

    const maxUsed = existing.reduce(
      (max, b) => Math.max(max, extractTrailingSequence(b.internalReferenceNumber, prefix)),
      Number(counters[counterKey] || 0)
    );

    const cleanCandidate = String(candidateRef || '').trim().toUpperCase();
    const isDraftPlaceholder = cleanCandidate.includes('DRAFT');
    const dup = existing.some(
      (b) => String(b.internalReferenceNumber || '').toUpperCase() === cleanCandidate
    );

    let assigned = cleanCandidate;
    if (!assigned || isDraftPlaceholder || dup) {
      assigned = `${prefix}${String(maxUsed + 1).padStart(4, '0')}`;
    }

    const usedSeq = Math.max(maxUsed, extractTrailingSequence(assigned, prefix));
    mockDataService.saveCollection('supplierBillNumberCounters', {
      ...counters,
      [counterKey]: usedSeq,
    });

    return assigned;
  },

  /**
   * Validates manual supplierBillNumber uniqueness within (companyId + supplierId + supplierInvoiceFY).
   * Cancelled bills preserve their retired invoice record, while allowing re-entry only under confirmed business rules;
   * by default active Recorded & Draft bills with the same supplier invoice number in same FY are blocked.
   */
  isSupplierInvoiceUnique({
    companyId,
    supplierId,
    supplierBillNumber,
    supplierInvoiceFY,
    excludeId = null,
  }) {
    const target = normalizeInvoiceNo(supplierBillNumber);
    if (!target || !supplierId) return false;
    const db = mockDataService.getDatabase();
    const allSupplierBills = [...(db.publisherBills || []), ...(db.channelBills || [])];

    return !allSupplierBills.some(
      (b) =>
        b.companyId === companyId &&
        b.supplierId === supplierId &&
        b.id !== excludeId &&
        (b.lifecycleStatus || 'Recorded') !== 'Cancelled' &&
        (b.supplierInvoiceFinancialYear || resolveIndianFYFromDate(b.billDate || b.transactionDate, b.financialYearId)) === supplierInvoiceFY &&
        normalizeInvoiceNo(b.supplierBillNumber || b.billNumber) === target
    );
  },
};
