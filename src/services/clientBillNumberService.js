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

function extractTrailingSequence(billNumber = '', prefix = '') {
  if (!billNumber.startsWith(prefix)) return 0;
  const tail = billNumber.slice(prefix.length);
  const num = Number.parseInt(tail, 10);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Generates monotonic Client Bill numbers within company + financialYear scope.
 * Uses existing seed numbering conventions:
 * - Print Media: GST/{BRANCH}-{FY}/{001+}  (e.g. GST/BHM-26-27/007)
 * - Electronic Media: {BRANCH}-{FY}/E/{001+} (e.g. BHM-26-27/E/004)
 * - Draft temporary refs: DRAFT-{P|E}-{FY}-{seq}
 * Cancelled issued invoice numbers are permanently retired via clientBillNumberCounters.
 * NOTE: Production numbering & concurrency MUST be enforced server-side by ASP.NET Core Web API.
 */
export const clientBillNumberService = {
  buildPrefix(branchId, financialYearId, mediaType = 'Print') {
    const branchCode = getBranchCode(branchId);
    const fyCode = getFyShortCode(financialYearId);
    return mediaType === 'Electronic'
      ? `${branchCode}-${fyCode}/E/`
      : `GST/${branchCode}-${fyCode}/`;
  },

  async previewNextBillNumber({ companyId, branchId, financialYearId, mediaType = 'Print', isDraft = false }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/client-bills/next-number', {
        params: { companyId, branchId, financialYearId, mediaType, isDraft },
      });
    }

    const db = mockDataService.getDatabase();
    if (isDraft) {
      const fyCode = getFyShortCode(financialYearId);
      const code = mediaType === 'Electronic' ? 'E' : 'P';
      const draftPrefix = `DRAFT-${code}-${fyCode}-`;
      const existingDrafts = (db.clientBills || []).filter(
        (b) => b.companyId === companyId && b.lifecycleStatus === 'Draft'
      );
      const maxDraft = existingDrafts.reduce(
        (max, b) => Math.max(max, extractTrailingSequence(b.billNumber, draftPrefix)),
        0
      );
      return mockDelay(`${draftPrefix}${String(maxDraft + 1).padStart(2, '0')}`, 30);
    }

    const prefix = this.buildPrefix(branchId, financialYearId, mediaType);
    const counterKey = `${companyId}::${branchId}::${financialYearId}::${mediaType}`;
    const counters = db.clientBillNumberCounters || {};
    const highWater = Number(counters[counterKey] || 0);

    const existingBills = (db.clientBills || []).filter(
      (b) =>
        b.companyId === companyId &&
        b.financialYearId === financialYearId &&
        b.mediaType === mediaType &&
        b.lifecycleStatus !== 'Draft'
    );

    const maxUsed = existingBills.reduce(
      (max, b) => Math.max(max, extractTrailingSequence(b.billNumber, prefix)),
      highWater
    );

    const nextSeq = maxUsed + 1;
    const width = nextSeq >= 1000 ? 4 : 3;
    return mockDelay(`${prefix}${String(nextSeq).padStart(width, '0')}`, 30);
  },

  reserveIssuedBillNumber({
    companyId,
    branchId,
    financialYearId,
    mediaType = 'Print',
    candidateNumber = '',
    excludeId = null,
  }) {
    const db = mockDataService.getDatabase();
    const prefix = this.buildPrefix(branchId, financialYearId, mediaType);
    const counterKey = `${companyId}::${branchId}::${financialYearId}::${mediaType}`;
    const counters = db.clientBillNumberCounters || {};

    const existingNonDraft = (db.clientBills || []).filter(
      (b) =>
        b.companyId === companyId &&
        b.financialYearId === financialYearId &&
        b.id !== excludeId &&
        b.lifecycleStatus !== 'Draft'
    );

    const maxUsed = existingNonDraft.reduce(
      (max, b) => Math.max(max, extractTrailingSequence(b.billNumber, prefix)),
      Number(counters[counterKey] || 0)
    );

    const cleanedCandidate = String(candidateNumber || '').trim().toUpperCase();
    const isDraftPlaceholder = cleanedCandidate.startsWith('DRAFT-');
    const duplicate = existingNonDraft.some(
      (b) => String(b.billNumber || '').toUpperCase() === cleanedCandidate
    );

    let assigned = cleanedCandidate;
    if (!assigned || isDraftPlaceholder || duplicate) {
      const nextSeq = maxUsed + 1;
      const width = nextSeq >= 1000 ? 4 : 3;
      assigned = `${prefix}${String(nextSeq).padStart(width, '0')}`;
    }

    const usedSeq = Math.max(maxUsed, extractTrailingSequence(assigned, prefix));
    mockDataService.saveCollection('clientBillNumberCounters', {
      ...counters,
      [counterKey]: usedSeq,
    });

    return assigned;
  },

  isBillNumberUnique({ companyId, financialYearId, billNumber, excludeId = null }) {
    const db = mockDataService.getDatabase();
    const target = String(billNumber || '').trim().toUpperCase();
    if (!target) return false;
    return !(db.clientBills || []).some(
      (b) =>
        b.companyId === companyId &&
        b.financialYearId === financialYearId &&
        b.id !== excludeId &&
        String(b.billNumber || '').toUpperCase() === target
    );
  },
};
