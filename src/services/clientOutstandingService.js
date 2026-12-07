import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { buildClientSummaryRows, buildScopedRecoveryContext } from './recoveryService';
import {
  calculateAgeingBuckets,
  deriveFollowUpDisplayState,
  getLocalTodayISO,
} from '../utils/recoveryCalculationUtils';
import { roundCurrency } from '../utils/clientBillCalculationUtils';

export const clientOutstandingService = {
  async getClientOutstandingList({
    companyId,
    branchId = 'ALL',
    financialYearId = '',
    asOnDate = getLocalTodayISO(),
    stateId = '',
    minOutstanding = '',
    ageingRange = 'all',
    paymentStatus = 'all',
    search = '',
    includeZeroBalance = false,
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/recovery/clients', {
        params: { companyId, branchId, financialYearId, asOnDate, stateId },
      });
    }

    const ctx = buildScopedRecoveryContext({
      companyId,
      branchId,
      financialYearId,
      asOnDate,
    });

    const q = String(search || '').trim().toLowerCase();
    const list = buildClientSummaryRows(ctx, { includeSettled: includeZeroBalance })
      .filter((c) => includeZeroBalance || c.outstandingAmount > 0)
      .filter((c) => !stateId || c.stateId === stateId)
      .filter((c) => minOutstanding === '' || c.outstandingAmount >= Number(minOutstanding))
      .filter((c) => {
        if (!ageingRange || ageingRange === 'all') return true;
        if (ageingRange === 'overdue') return c.overdueAmount > 0;
        return Number(c.buckets?.[ageingRange] || 0) > 0;
      })
      .filter((c) => {
        if (!paymentStatus || paymentStatus === 'all') return true;
        if (paymentStatus === 'Overdue') return c.overdueAmount > 0;
        if (paymentStatus === 'Paid') return c.outstandingAmount === 0 && c.totalBilled > 0;
        if (paymentStatus === 'Partially Paid') return c.totalReceived > 0 && c.outstandingAmount > 0;
        if (paymentStatus === 'Unpaid') return c.totalReceived === 0 && c.outstandingAmount > 0;
        return true;
      })
      .filter((c) => {
        if (!q) return true;
        return (
          String(c.clientName || '').toLowerCase().includes(q) ||
          String(c.clientCode || '').toLowerCase().includes(q) ||
          String(c.mobileNumber || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.outstandingAmount - a.outstandingAmount);

    return mockDelay(list, 60);
  },

  async getOutstandingInvoices({
    companyId,
    clientId,
    branchId = 'ALL',
    asOnDate = getLocalTodayISO(),
    includeSettled = false,
  }) {
    if (!companyId || !clientId) return mockDelay([], 20);
    const ctx = buildScopedRecoveryContext({
      companyId,
      branchId,
      asOnDate,
    });
    const rows = ctx.evaluatedInvoices
      .filter((inv) => inv.clientId === clientId && inv.isActiveReceivable)
      .filter((inv) => includeSettled || inv.outstandingAmount > 0)
      .sort((a, b) => (a.billDate || '').localeCompare(b.billDate || ''));
    return mockDelay(rows, 40);
  },

  async getClientOutstandingDetails({
    companyId,
    clientId,
    branchId = 'ALL',
    financialYearId = '',
    asOnDate = getLocalTodayISO(),
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get(`/billing/recovery/clients/${clientId}`, {
        params: { companyId, branchId, financialYearId, asOnDate },
      });
    }
    if (!companyId || !clientId) return mockDelay(null, 20);

    const ctx = buildScopedRecoveryContext({
      companyId,
      branchId,
      financialYearId,
      asOnDate,
    });
    const client = ctx.accountLookup[clientId];
    if (!client) return mockDelay(null, 30);

    const summaryRows = buildClientSummaryRows(ctx, { includeSettled: true });
    const summaryRow = summaryRows.find((r) => r.clientId === clientId) || {
      clientId,
      clientCode: client.code || clientId,
      clientName: client.name || clientId,
      totalInvoices: 0,
      outstandingInvoiceCount: 0,
      totalBilled: 0,
      totalReceived: 0,
      totalCreditAdjustments: 0,
      outstandingAmount: 0,
      overdueAmount: 0,
      overpaymentCredit: 0,
      unappliedAdvance: 0,
      lastPaymentDate: null,
      nextFollowUpDate: null,
      buckets: { not_due: 0, '1_30': 0, '31_60': 0, '61_90': 0, above_90: 0, unknown: 0 },
    };

    const allInvoices = ctx.evaluatedInvoices
      .filter((i) => i.clientId === clientId && i.isActiveReceivable)
      .sort((a, b) => (b.billDate || '').localeCompare(a.billDate || ''));
    const outstandingInvoices = allInvoices.filter((i) => i.outstandingAmount > 0);

    // Master opening balances for info-only transparency (not added to invoice totals to avoid double counting)
    const ledgerOpeningBalances = (ctx.db.accountOpeningBalances || []).filter(
      (ob) =>
        ob.companyId === companyId &&
        ob.accountId === clientId &&
        (!financialYearId || ob.financialYearId === financialYearId)
    );

    const receiptBillLookup = new Map(allInvoices.map((i) => [i.id, i]));
    const receipts = (ctx.receipts || [])
      .filter((r) => r.clientId === clientId)
      .map((r) => {
        const allocs = (ctx.receiptAllocations || []).filter((a) => a.receiptId === r.id);
        const allocatedAmt = roundCurrency(allocs.reduce((s, a) => s + Number(a.amount || 0), 0));
        return {
          ...r,
          receiptDate: r.transactionDate || r.receiptDate || '',
          paymentMethod: r.paymentMethod || 'Cash / Bank',
          allocatedAmount: allocatedAmt,
          unallocatedAmount: Math.max(0, roundCurrency(Number(r.amount || 0) - allocatedAmt)),
          allocations: allocs.map((a) => ({
            ...a,
            billNumber: receiptBillLookup.get(a.clientBillId)?.billNumber || a.clientBillId,
          })),
        };
      })
      .sort((a, b) => (b.receiptDate || '').localeCompare(a.receiptDate || ''));

    const followUps = (ctx.followUps || [])
      .filter((fu) => fu.clientId === clientId)
      .map((fu) => ({
        ...fu,
        displayState: deriveFollowUpDisplayState(fu, asOnDate),
      }))
      .sort((a, b) => (b.followUpDate || '').localeCompare(a.followUpDate || ''));

    const ageingDistribution = calculateAgeingBuckets(outstandingInvoices);

    return mockDelay(
      {
        asOnDate,
        client: {
          ...client,
          address: [client.address1, client.address2, client.address3, client.pinCode ? `PIN ${client.pinCode}` : '']
            .filter(Boolean)
            .join(', '),
          creditDays: client.creditDays ?? client.creditPeriod ?? null,
          creditLimit: client.creditLimit ?? null,
        },
        summary: summaryRow,
        outstandingInvoices,
        allInvoices,
        receipts,
        followUps,
        ageingDistribution,
        ledgerOpeningBalances,
      },
      70
    );
  },
};
