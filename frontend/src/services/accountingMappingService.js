import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import { signedOpeningBalancePaise, fromPaise } from '../utils/accountingCalculationUtils';

const CONFIG_COL = 'accountingConfig';
const MAP_COL = 'accountingMappings';

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

export const accountingMappingService = {
  getConfigSync() {
    const db = mockDataService.getDatabase();
    return {
      advancedReportsEnabled: Boolean(db[CONFIG_COL]?.advancedReportsEnabled),
      blockNegativeCash: db[CONFIG_COL]?.blockNegativeCash !== false,
      requireChequeFieldsOnChequeMode: db[CONFIG_COL]?.requireChequeFieldsOnChequeMode !== false,
      payrollAccountingIntegrationEnabled: Boolean(
        db[CONFIG_COL]?.payrollAccountingIntegrationEnabled
      ),
    };
  },

  async updateConfig(patch = {}) {
    mockDataService.updateDatabase((cur) => ({
      ...cur,
      [CONFIG_COL]: {
        ...(cur[CONFIG_COL] || {}),
        ...patch,
      },
    }));
    const next = this.getConfigSync();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('acc-config-changed', { detail: next }));
    }
    return mockDelay(next, 30);
  },

  async setAdvancedReportsEnabled(enabled) {
    return this.updateConfig({ advancedReportsEnabled: Boolean(enabled) });
  },

  async getCompanyMapping(companyId) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/mappings', { params: { companyId } });
    }
    const db = mockDataService.getDatabase();
    const mapping = (db[MAP_COL] || []).find((m) => m.companyId === companyId) || {
      id: `MAP-${companyId}`,
      companyId,
      defaultCashAccountId: '',
      defaultBankAccountId: '',
      advertisingRevenueAccountId: '',
      electronicRevenueAccountId: '',
      publisherExpenseAccountId: '',
      channelExpenseAccountId: '',
      adminExpenseAccountId: '',
      outputGstAccountId: '',
      inputGstAccountId: '',
      capitalAccountId: '',
    };
    return mockDelay(mapping, 25);
  },

  async saveCompanyMapping(companyId, payload = {}) {
    if (!companyId) throw new Error('Company ID is required.');
    const actor = getActor();
    const nowIso = new Date().toISOString();
    mockDataService.updateDatabase((cur) => {
      const list = cur[MAP_COL] || [];
      const exists = list.some((m) => m.companyId === companyId);
      const updated = exists
        ? list.map((m) =>
            m.companyId === companyId
              ? { ...m, ...payload, updatedBy: actor, updatedAt: nowIso }
              : m
          )
        : [
            ...list,
            {
              id: `MAP-${companyId}`,
              companyId,
              ...payload,
              updatedBy: actor,
              updatedAt: nowIso,
            },
          ];
      return { ...cur, [MAP_COL]: updated };
    });
    return this.getCompanyMapping(companyId);
  },

  async evaluateConfigurationWarnings(companyId, branchId = 'ALL', financialYearId = '2026-2027') {
    const db = mockDataService.getDatabase();
    const warnings = [];
    const mapping = (db[MAP_COL] || []).find((m) => m.companyId === companyId);

    if (!mapping || !mapping.defaultCashAccountId || !mapping.defaultBankAccountId) {
      warnings.push({
        id: 'warn-cash-bank-map',
        severity: 'warning',
        title: 'Cash / Bank Default Mapping Incomplete',
        message:
          'Configure Default Cash Account and Default Bank Account before running automated voucher defaults.',
      });
    }

    if (!mapping || !mapping.advertisingRevenueAccountId || !mapping.outputGstAccountId) {
      warnings.push({
        id: 'warn-revenue-tax-map',
        severity: 'warning',
        title: 'Client Billing Revenue / Output GST Mapping Incomplete',
        message:
          'Profit & Loss and Billing-to-Journal posting require verified Revenue and Output GST mappings.',
      });
    }

    const obs = (db.accountOpeningBalances || []).filter(
      (ob) =>
        ob.companyId === companyId &&
        (!financialYearId || ob.financialYearId === financialYearId) &&
        (!branchId || branchId === 'ALL' || ob.branchId === branchId)
    );
    const obDiffPaise = obs.reduce((sum, ob) => sum + signedOpeningBalancePaise(ob), 0);
    if (obs.length > 0 && obDiffPaise !== 0) {
      warnings.push({
        id: 'warn-ob-imbalance',
        severity: 'warning',
        title: 'Opening Balance Debit/Credit Difference Detected',
        message: `Scoped Opening Balances differ by Rs. ${fromPaise(Math.abs(obDiffPaise)).toFixed(2)} (${
          branchId !== 'ALL' ? 'branch scope or ' : ''
        }incomplete capital offset). Statements are marked Unbalanced / Incomplete until reconciled.`,
      });
    }

    const postedIds = new Set(
      (db.journalEntries || [])
        .filter((je) => je.companyId === companyId && je.postingStatus === 'Posted')
        .map((je) => je.sourceDocumentId)
    );
    const unpostedClientBills = (db.clientBills || []).filter(
      (b) =>
        b.companyId === companyId &&
        (b.lifecycleStatus || 'Issued') === 'Issued' &&
        !postedIds.has(b.id)
    ).length;
    const unpostedSupplierBills = [...(db.publisherBills || []), ...(db.channelBills || [])].filter(
      (b) =>
        b.companyId === companyId &&
        (b.lifecycleStatus || 'Recorded') === 'Recorded' &&
        !postedIds.has(b.id)
    ).length;

    if (unpostedClientBills > 0 || unpostedSupplierBills > 0) {
      warnings.push({
        id: 'warn-unposted-bills',
        severity: 'info',
        title: 'Unposted Billing Documents Pending Review',
        message: `${unpostedClientBills} issued Client Invoice(s) and ${unpostedSupplierBills} recorded Supplier Bill(s) await authorized Journal posting.`,
      });
    }

    return mockDelay(warnings, 25);
  },
};
