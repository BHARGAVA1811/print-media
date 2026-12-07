import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { assertBalancedJournalLines } from '../utils/accountingCalculationUtils';
import { isDateWithinRange } from '../utils/accountingDateUtils';

const JOURNAL_COL = 'journalEntries';

export const accountingJournalService = {
  async getJournalEntries({
    companyId = '',
    branchId = 'ALL',
    financialYearId = '',
    accountId = '',
    voucherType = '',
    sourceModule = '',
    fromDate = '',
    toDate = '',
    postingStatus = 'Posted',
  } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/journal-entries', {
        params: {
          companyId,
          branchId,
          financialYearId,
          accountId,
          voucherType,
          sourceModule,
          fromDate,
          toDate,
          postingStatus,
        },
      });
    }

    const db = mockDataService.getDatabase();
    const rows = (db[JOURNAL_COL] || [])
      .filter((je) => !companyId || je.companyId === companyId)
      .filter((je) => !branchId || branchId === 'ALL' || je.branchId === branchId)
      .filter((je) => !financialYearId || je.financialYearId === financialYearId)
      .filter((je) => !accountId || je.accountId === accountId)
      .filter((je) => !voucherType || je.sourceDocumentType === voucherType)
      .filter((je) => !sourceModule || je.sourceModule === sourceModule)
      .filter((je) => !postingStatus || postingStatus === 'ALL' || je.postingStatus === postingStatus)
      .filter((je) => !fromDate && !toDate ? true : isDateWithinRange(je.postingDate, fromDate, toDate))
      .sort(
        (a, b) =>
          String(a.postingDate || '').localeCompare(String(b.postingDate || '')) ||
          String(a.voucherNumber || '').localeCompare(String(b.voucherNumber || ''))
      );

    return mockDelay(rows, 40);
  },

  async appendBalancedEntries(lines = []) {
    assertBalancedJournalLines(lines);
    mockDataService.updateDatabase((cur) => {
      const existing = cur[JOURNAL_COL] || [];
      const existingIds = new Set(existing.map((e) => e.id));
      const newOnes = lines.filter((l) => !existingIds.has(l.id));
      return {
        ...cur,
        [JOURNAL_COL]: [...existing, ...newOnes],
      };
    });
    return mockDelay(lines, 35);
  },
};
