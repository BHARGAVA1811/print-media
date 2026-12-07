import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { buildAccountBalanceIndex } from '../utils/accountBalanceUtils';
import { getAccountingTodayISO } from '../utils/accountingDateUtils';

export const accountBalanceService = {
  async getAllBalances({
    companyId,
    branchId = 'ALL',
    financialYearId = '',
    fromDate = '',
    toDate = getAccountingTodayISO(),
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/balances', {
        params: { companyId, branchId, financialYearId, fromDate, toDate },
      });
    }
    const db = mockDataService.getDatabase();
    const index = buildAccountBalanceIndex({
      accounts: db.accounts || [],
      accountGroups: db.accountGroups || [],
      openingBalances: db.accountOpeningBalances || [],
      journalEntries: db.journalEntries || [],
      companyId,
      branchId,
      financialYearId,
      fromDate,
      toDate,
    });
    return mockDelay(index, 35);
  },

  async getAccountBalance(accountId, { companyId = '', branchId = 'ALL', financialYearId = '', asOnDate = '' } = {}) {
    if (!accountId) return null;
    const db = mockDataService.getDatabase();
    const index = buildAccountBalanceIndex({
      accounts: (db.accounts || []).filter((a) => a.id === accountId),
      accountGroups: db.accountGroups || [],
      openingBalances: db.accountOpeningBalances || [],
      journalEntries: db.journalEntries || [],
      companyId,
      branchId,
      financialYearId,
      toDate: asOnDate || '9999-12-31',
    });
    return index.byAccountId[accountId] || null;
  },

  async getOpeningBalance(accountId, { companyId = '', branchId = 'ALL', financialYearId = '' } = {}) {
    const db = mockDataService.getDatabase();
    const obs = (db.accountOpeningBalances || []).filter(
      (ob) =>
        ob.accountId === accountId &&
        (!companyId || ob.companyId === companyId) &&
        (!branchId || branchId === 'ALL' || ob.branchId === branchId) &&
        (!financialYearId || ob.financialYearId === financialYearId)
    );
    return mockDelay(obs, 25);
  },
};
