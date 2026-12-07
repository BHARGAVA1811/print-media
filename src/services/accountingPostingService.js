import { mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { authService } from './authService';
import {
  buildBillingInvoiceJournalLines,
  buildSupplierBillJournalLines,
} from '../utils/accountingEngine';

function getActor() {
  return authService.getStoredSession()?.username || 'admin';
}

export const accountingPostingService = {
  async getUnpostedBillingDocuments({ companyId, branchId = 'ALL', financialYearId = '' }) {
    const db = mockDataService.getDatabase();
    const postedDocIds = new Set(
      (db.journalEntries || [])
        .filter((je) => je.companyId === companyId && je.postingStatus === 'Posted')
        .map((je) => je.sourceDocumentId)
    );

    const eligibleClientBills = (db.clientBills || []).filter(
      (b) =>
        b.companyId === companyId &&
        (!branchId || branchId === 'ALL' || b.branchId === branchId) &&
        (!financialYearId || b.financialYearId === financialYearId) &&
        (b.lifecycleStatus || 'Issued') === 'Issued' &&
        !b.isDummy &&
        b.status !== 'Cancelled'
    );

    const unpostedClientBills = eligibleClientBills.filter((b) => !postedDocIds.has(b.id));
    const postedClientBills = eligibleClientBills.filter((b) => postedDocIds.has(b.id));

    const eligibleSupplierBills = [
      ...(db.publisherBills || []),
      ...(db.channelBills || []),
    ].filter(
      (b) =>
        b.companyId === companyId &&
        (!branchId || branchId === 'ALL' || b.branchId === branchId) &&
        (!financialYearId || b.financialYearId === financialYearId) &&
        (b.lifecycleStatus || 'Recorded') === 'Recorded' &&
        b.status !== 'Cancelled'
    );

    const unpostedSupplierBills = eligibleSupplierBills.filter((b) => !postedDocIds.has(b.id));
    const postedSupplierBills = eligibleSupplierBills.filter((b) => postedDocIds.has(b.id));

    return mockDelay(
      {
        unpostedClientBills,
        postedClientBills,
        unpostedSupplierBills,
        postedSupplierBills,
      },
      35
    );
  },

  async postAllEligibleBillingDocuments({ companyId, branchId = 'ALL', financialYearId = '' }) {
    const db = mockDataService.getDatabase();
    const mapping = (db.accountingMappings || []).find((m) => m.companyId === companyId);
    if (!mapping || !mapping.advertisingRevenueAccountId || !mapping.outputGstAccountId) {
      throw new Error(
        'Cannot post billing documents: Advertising Revenue and Output GST mappings are missing for this company.'
      );
    }

    const accountsById = Object.fromEntries((db.accounts || []).map((a) => [a.id, a]));
    const actor = getActor();
    const existingJournal = db.journalEntries || [];
    const postedDocIds = new Set(
      existingJournal
        .filter((je) => je.companyId === companyId && je.postingStatus === 'Posted')
        .map((je) => je.sourceDocumentId)
    );

    const newLines = [];
    let postedInvoices = 0;
    let postedSupplierBills = 0;

    for (const bill of db.clientBills || []) {
      if (bill.companyId !== companyId) continue;
      if (branchId && branchId !== 'ALL' && bill.branchId !== branchId) continue;
      if (financialYearId && bill.financialYearId !== financialYearId) continue;
      if ((bill.lifecycleStatus || 'Issued') !== 'Issued' || bill.isDummy) continue;
      if (postedDocIds.has(bill.id)) continue;

      const lines = buildBillingInvoiceJournalLines({ bill, mapping, accountsById, actor });
      newLines.push(...lines);
      postedDocIds.add(bill.id);
      postedInvoices += 1;
    }

    for (const sBill of [...(db.publisherBills || []), ...(db.channelBills || [])]) {
      if (sBill.companyId !== companyId) continue;
      if (branchId && branchId !== 'ALL' && sBill.branchId !== branchId) continue;
      if (financialYearId && sBill.financialYearId !== financialYearId) continue;
      if ((sBill.lifecycleStatus || 'Recorded') !== 'Recorded') continue;
      if (postedDocIds.has(sBill.id)) continue;

      const lines = buildSupplierBillJournalLines({ bill: sBill, mapping, accountsById, actor });
      newLines.push(...lines);
      postedDocIds.add(sBill.id);
      postedSupplierBills += 1;
    }

    if (newLines.length === 0) {
      return mockDelay({ postedInvoices: 0, postedSupplierBills: 0, addedLines: 0 }, 30);
    }

    const act = {
      id: `ACT-${Date.now()}`,
      companyId,
      entityType: 'PostingAdapter',
      entityId: companyId,
      action: 'Authorized Batch Billing Journal Posting',
      performedBy: actor,
      performedAt: new Date().toISOString(),
      remarks: `Posted ${postedInvoices} Client Invoice(s) and ${postedSupplierBills} Supplier Bill(s) idempotently.`,
    };

    mockDataService.updateDatabase((cur) => ({
      ...cur,
      journalEntries: [...(cur.journalEntries || []), ...newLines],
      accountingActivity: [act, ...(cur.accountingActivity || [])],
    }));

    return mockDelay(
      { postedInvoices, postedSupplierBills, addedLines: newLines.length },
      60
    );
  },
};
