import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { branchService } from './branchService';
import { getBranchOperationalKey } from '../models/branchModel';
import {
  buildEffectiveAllocationIndex,
  calculateAgeingBuckets,
  calculateClientOutstanding,
  calculateInvoiceOutstanding,
  deriveFollowUpDisplayState,
  getLocalTodayISO,
  isReceiptValidOnDate,
} from '../utils/recoveryCalculationUtils';
import { fromPaise, roundCurrency, toPaise } from '../utils/clientBillCalculationUtils';

/**
 * Resolves lookup maps and evaluates invoice & receipt standing up to `asOnDate`.
 * Intentionally ignores financialYearId for unpaid historical invoices so prior-FY receivables
 * are never dropped silently, while tagging `isPriorFY` for clarity.
 */
export function buildScopedRecoveryContext({
  companyId,
  branchId = 'ALL',
  financialYearId = '',
  asOnDate = getLocalTodayISO(),
  ageingBasis = 'Due Date',
  ageingRanges = null,
}) {
  const db = mockDataService.getDatabase();
  const statesMap = Object.fromEntries((db.states || []).map((s) => [s.id, s]));
  const citiesMap = Object.fromEntries((db.cities || []).map((c) => [c.id, c]));
  const clientMap = mockDataService.getClientMap();

  const allClientAccounts = (db.accounts || []).filter(
    (acc) => (!companyId || acc.companyId === companyId) && acc.accountCategory === 'Client'
  );
  const accountLookup = {};
  for (const legacy of db.clients || []) {
    if (!companyId || legacy.companyId === companyId) {
      accountLookup[legacy.id] = {
        ...legacy,
        code: legacy.code || legacy.id,
        accountCategory: 'Client',
      };
    }
  }
  for (const acc of allClientAccounts) {
    const stateObj = statesMap[acc.stateId];
    const cityObj = citiesMap[acc.cityId];
    accountLookup[acc.id] = {
      ...accountLookup[acc.id],
      ...acc,
      stateName: stateObj?.name || accountLookup[acc.id]?.stateName || '',
      cityName: cityObj?.name || accountLookup[acc.id]?.city || '',
      stateCode: stateObj?.gstStateCode || '',
    };
  }

  const companyBills = (db.clientBills || []).filter(
    (b) =>
      (!companyId || b.companyId === companyId) &&
      (!branchId || branchId === 'ALL' || b.branchId === branchId)
  );

  const companyReceipts = (db.cashReceipts || []).filter(
    (r) =>
      (!companyId || r.companyId === companyId) &&
      (!branchId || branchId === 'ALL' || r.branchId === branchId)
  );

  const companyCreditAdjustments = (db.creditAdjustments || []).filter(
    (c) =>
      (!companyId || c.companyId === companyId) &&
      (!branchId || branchId === 'ALL' || c.branchId === branchId)
  );

  const allocationIndex = buildEffectiveAllocationIndex({
    receiptAllocations: db.receiptAllocations || [],
    cashReceipts: companyReceipts,
    creditAdjustments: companyCreditAdjustments,
    asOnDate,
  });

  const evaluatedInvoices = companyBills.map((bill) => {
    const client = accountLookup[bill.clientId] || clientMap[bill.clientId] || {};
    const calc = calculateInvoiceOutstanding(bill, {
      asOnDate,
      ageingBasis,
      ageingRanges,
      allocationIndex,
    });
    const stateObj = statesMap[client.stateId];
    const cityObj = citiesMap[client.cityId];

    return {
      ...bill,
      ...calc,
      billDate: bill.billDate || bill.transactionDate || '',
      clientName: bill.billingNameSnapshot || client.name || bill.clientName || bill.clientId || '—',
      clientCode: client.code || bill.clientId || '—',
      clientCategory: client.clientCategory || client.accountCategory || 'Client',
      stateId: client.stateId || '',
      stateName: bill.billingState || stateObj?.name || '',
      cityId: client.cityId || '',
      cityName: bill.city || cityObj?.name || '',
      isPriorFY: Boolean(financialYearId && bill.financialYearId && bill.financialYearId !== financialYearId),
    };
  });

  const followUps = (db.collectionFollowUps || []).filter(
    (fu) =>
      (!companyId || fu.companyId === companyId) &&
      (!branchId || branchId === 'ALL' || fu.branchId === branchId)
  );

  return {
    db,
    asOnDate,
    companyId,
    branchId,
    financialYearId,
    accountLookup,
    allClientAccounts: Object.values(accountLookup),
    states: db.states || [],
    cities: db.cities || [],
    branches: branchService.getBranchesSync(companyId),
    receipts: companyReceipts,
    receiptAllocations: db.receiptAllocations || [],
    creditAdjustments: companyCreditAdjustments,
    allocationIndex,
    evaluatedInvoices,
    followUps,
  };
}

function buildMonthSequenceEndingAt(asOnDate, count = 6) {
  const [yStr, mStr] = String(asOnDate || getLocalTodayISO()).split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const monthIdx = (Number(mStr) || new Date().getMonth() + 1) - 1;
  const list = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(year, monthIdx - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
    list.push({ ym, label });
  }
  return list;
}

export const recoveryService = {
  async getAuthorizedBranches(companyId = '') {
    const db = mockDataService.getDatabase();
    const companyBranches = branchService.getBranchesSync(companyId, { activeOnly: true });
    const accPerms = (db.accountBranchPermissions || [])
      .filter((p) => !companyId || p.companyId === companyId)
      .map((p) => p.branchId);
    const branchSet = new Set([
      ...companyBranches.map((b) => getBranchOperationalKey(b)),
      ...accPerms,
    ]);
    return mockDelay(
      companyBranches.filter((b) => branchSet.has(getBranchOperationalKey(b))),
      20
    );
  },

  async getReferenceLookups(companyId = '') {
    const db = mockDataService.getDatabase();
    const clientMap = mockDataService.getClientMap();
    const clients = Object.values(clientMap)
      .filter((c) => !companyId || c.companyId === companyId)
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    return mockDelay(
      {
        clients,
        states: db.states || [],
        cities: db.cities || [],
        branches: branchService.getBranchesSync(companyId),
      },
      25
    );
  },

  async getMonthlyCollections({
    companyId,
    branchId = 'ALL',
    asOnDate = getLocalTodayISO(),
    months = 6,
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/recovery/monthly-collections', {
        params: { companyId, branchId, asOnDate, months },
      });
    }
    const db = mockDataService.getDatabase();
    const buckets = buildMonthSequenceEndingAt(asOnDate, months);
    const receipts = (db.cashReceipts || []).filter(
      (r) =>
        (!companyId || r.companyId === companyId) &&
        (!branchId || branchId === 'ALL' || r.branchId === branchId) &&
        isReceiptValidOnDate(r, asOnDate)
    );

    const series = buckets.map(({ ym, label }) => {
      let amountPaise = 0;
      let count = 0;
      for (const r of receipts) {
        const tx = String(r.transactionDate || r.receiptDate || '');
        if (tx.startsWith(ym)) {
          amountPaise += Math.max(0, toPaise(r.amount));
          count += 1;
        }
      }
      return {
        monthKey: ym,
        period: label,
        collectedAmount: fromPaise(amountPaise),
        receiptCount: count,
      };
    });

    return mockDelay(series, 40);
  },

  async getBranchWiseOutstanding({
    companyId,
    financialYearId = '',
    asOnDate = getLocalTodayISO(),
  }) {
    const ctx = buildScopedRecoveryContext({
      companyId,
      branchId: 'ALL',
      financialYearId,
      asOnDate,
    });

    const branchMap = new Map();
    for (const inv of ctx.evaluatedInvoices) {
      if (!inv.isActiveReceivable || inv.outstandingAmount <= 0) continue;
      const key = inv.branchId || 'UNASSIGNED';
      const entry = branchMap.get(key) || {
        branchId: key,
        outstandingPaise: 0,
        overduePaise: 0,
        invoiceCount: 0,
        clients: new Set(),
      };
      const outP = toPaise(inv.outstandingAmount);
      entry.outstandingPaise += outP;
      if (inv.isOverdue) entry.overduePaise += outP;
      entry.invoiceCount += 1;
      entry.clients.add(inv.clientId);
      branchMap.set(key, entry);
    }

    const result = Array.from(branchMap.values())
      .map((b) => ({
        branchId: b.branchId,
        outstandingAmount: fromPaise(b.outstandingPaise),
        overdueAmount: fromPaise(b.overduePaise),
        notDueAmount: fromPaise(Math.max(0, b.outstandingPaise - b.overduePaise)),
        invoiceCount: b.invoiceCount,
        clientCount: b.clients.size,
      }))
      .sort((a, b) => b.outstandingAmount - a.outstandingAmount);

    return mockDelay(result, 40);
  },

  async getTopOutstandingClients({
    companyId,
    branchId = 'ALL',
    financialYearId = '',
    asOnDate = getLocalTodayISO(),
    limit = 10,
  }) {
    const ctx = buildScopedRecoveryContext({
      companyId,
      branchId,
      financialYearId,
      asOnDate,
    });
    const rows = buildClientSummaryRows(ctx)
      .filter((c) => c.outstandingAmount > 0)
      .sort((a, b) => b.outstandingAmount - a.outstandingAmount)
      .slice(0, limit);
    return mockDelay(rows, 40);
  },

  async getRecoveryDashboardSummary({
    companyId,
    branchId = 'ALL',
    financialYearId = '',
    asOnDate = getLocalTodayISO(),
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/recovery/dashboard', {
        params: { companyId, branchId, financialYearId, asOnDate },
      });
    }

    const ctx = buildScopedRecoveryContext({
      companyId,
      branchId,
      financialYearId,
      asOnDate,
    });

    const outstandingInvoices = ctx.evaluatedInvoices.filter(
      (i) => i.isActiveReceivable && i.outstandingAmount > 0
    );

    let totalOutstandingPaise = 0;
    let totalOverduePaise = 0;
    const distinctClients = new Set();

    for (const inv of outstandingInvoices) {
      const p = toPaise(inv.outstandingAmount);
      totalOutstandingPaise += p;
      if (inv.isOverdue) totalOverduePaise += p;
      if (inv.clientId) distinctClients.add(inv.clientId);
    }

    // Monthly collections strictly from valid Cash Receipts inside reporting month <= asOnDate
    const targetYM = String(asOnDate || getLocalTodayISO()).slice(0, 7);
    let collectedThisMonthPaise = 0;
    let receiptsThisMonthCount = 0;
    for (const r of ctx.receipts) {
      if (!isReceiptValidOnDate(r, asOnDate)) continue;
      const txDate = String(r.transactionDate || r.receiptDate || '');
      if (txDate.startsWith(targetYM)) {
        collectedThisMonthPaise += Math.max(0, toPaise(r.amount));
        receiptsThisMonthCount += 1;
      }
    }

    // Follow-up summary relative to asOnDate
    const fuSummary = {
      dueToday: 0,
      overdue: 0,
      upcoming: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const fu of ctx.followUps) {
      const state = deriveFollowUpDisplayState(fu, asOnDate);
      if (state.category === 'Due Today') fuSummary.dueToday += 1;
      else if (state.category === 'Overdue') fuSummary.overdue += 1;
      else if (state.category === 'Upcoming') fuSummary.upcoming += 1;
      else if (state.category === 'Completed') fuSummary.completed += 1;
      else fuSummary.cancelled += 1;
    }

    const ageingDistribution = calculateAgeingBuckets(outstandingInvoices);
    const clientSummaryRows = buildClientSummaryRows(ctx)
      .filter((c) => c.outstandingAmount > 0)
      .sort((a, b) => b.overdueAmount - a.overdueAmount || b.outstandingAmount - a.outstandingAmount);

    // Build branch-wise directly from unfiltered-branch context if branchId === 'ALL' else single branch
    const branchCtx =
      branchId === 'ALL'
        ? ctx
        : buildScopedRecoveryContext({ companyId, branchId: 'ALL', financialYearId, asOnDate });
    const branchMap = new Map();
    for (const inv of branchCtx.evaluatedInvoices) {
      if (!inv.isActiveReceivable || inv.outstandingAmount <= 0) continue;
      const key = inv.branchId || 'UNASSIGNED';
      const item = branchMap.get(key) || {
        branchId: key,
        outstandingPaise: 0,
        overduePaise: 0,
        invoiceCount: 0,
      };
      const outP = toPaise(inv.outstandingAmount);
      item.outstandingPaise += outP;
      if (inv.isOverdue) item.overduePaise += outP;
      item.invoiceCount += 1;
      branchMap.set(key, item);
    }
    const branchWiseOutstanding = Array.from(branchMap.values())
      .map((b) => ({
        branchId: b.branchId,
        outstandingAmount: fromPaise(b.outstandingPaise),
        overdueAmount: fromPaise(b.overduePaise),
        notDueAmount: fromPaise(Math.max(0, b.outstandingPaise - b.overduePaise)),
        invoiceCount: b.invoiceCount,
      }))
      .sort((a, b) => b.outstandingAmount - a.outstandingAmount);

    // 6-month actual collections trend
    const buckets = buildMonthSequenceEndingAt(asOnDate, 6);
    const validReceipts = ctx.receipts.filter((r) => isReceiptValidOnDate(r, asOnDate));
    const monthlyCollections = buckets.map(({ ym, label }) => {
      let amtPaise = 0;
      let count = 0;
      for (const r of validReceipts) {
        if (String(r.transactionDate || r.receiptDate || '').startsWith(ym)) {
          amtPaise += Math.max(0, toPaise(r.amount));
          count += 1;
        }
      }
      return {
        monthKey: ym,
        period: label,
        collectedAmount: fromPaise(amtPaise),
        receiptCount: count,
      };
    });

    const isHistoricalDate = asOnDate < getLocalTodayISO();

    return mockDelay(
      {
        asOnDate,
        isHistoricalDate,
        kpis: {
          totalOutstanding: fromPaise(totalOutstandingPaise),
          totalOverdue: fromPaise(totalOverduePaise),
          collectedThisMonth: fromPaise(collectedThisMonthPaise),
          receiptsThisMonthCount,
          clientsWithOutstanding: distinctClients.size,
          outstandingInvoices: outstandingInvoices.length,
          followUpsDueToday: fuSummary.dueToday,
          followUpsOverdue: fuSummary.overdue,
        },
        ageingDistribution: {
          ...ageingDistribution,
          asOnDate,
        },
        monthlyCollections,
        branchWiseOutstanding,
        topClients: clientSummaryRows.slice(0, 8),
        followUpSummary: [
          { key: 'dueToday', label: 'Due Today', count: fuSummary.dueToday, color: '#7C3AED' },
          { key: 'overdue', label: 'Overdue', count: fuSummary.overdue, color: '#DC2626' },
          { key: 'upcoming', label: 'Upcoming', count: fuSummary.upcoming, color: '#D97706' },
          { key: 'completed', label: 'Completed', count: fuSummary.completed, color: '#047857' },
        ],
        outstandingClients: clientSummaryRows,
        lastUpdated: new Date().toISOString(),
      },
      110
    );
  },
};

/**
 * Helper shared by Dashboard, Statement, and Client Outstanding services.
 */
export function buildClientSummaryRows(ctx, { includeSettled = false } = {}) {
  const clientInvoicesMap = new Map();
  for (const inv of ctx.evaluatedInvoices) {
    if (!inv.isActiveReceivable) continue;
    if (!includeSettled && inv.outstandingAmount <= 0) continue;
    const list = clientInvoicesMap.get(inv.clientId) || [];
    list.push(inv);
    clientInvoicesMap.set(inv.clientId, list);
  }

  // Also ensure clients with receipts/unapplied advances show when includeSettled is true or open advances exist
  const clientReceiptsMap = new Map();
  for (const rcpt of ctx.receipts) {
    if (!rcpt.clientId) continue;
    const list = clientReceiptsMap.get(rcpt.clientId) || [];
    list.push(rcpt);
    clientReceiptsMap.set(rcpt.clientId, list);
  }

  const nextFollowUpMap = new Map();
  for (const fu of ctx.followUps || []) {
    if (fu.status === 'Completed' || fu.status === 'Cancelled') continue;
    if (!fu.followUpDate) continue;
    const cur = nextFollowUpMap.get(fu.clientId);
    if (!cur || fu.followUpDate < cur.followUpDate) {
      nextFollowUpMap.set(fu.clientId, fu);
    }
  }

  const clientIds = new Set([...clientInvoicesMap.keys()]);
  if (includeSettled) {
    ctx.allClientAccounts.forEach((c) => clientIds.add(c.id));
  }

  const rows = [];
  for (const clientId of clientIds) {
    const invs = clientInvoicesMap.get(clientId) || [];
    const allActiveForClient = ctx.evaluatedInvoices.filter(
      (i) => i.clientId === clientId && i.isActiveReceivable
    );
    const clientReceipts = clientReceiptsMap.get(clientId) || [];
    const client = ctx.accountLookup[clientId] || {};

    const metrics = calculateClientOutstanding({
      clientInvoices: includeSettled ? allActiveForClient : invs,
      clientReceipts,
      allocationIndex: ctx.allocationIndex,
      asOnDate: ctx.asOnDate,
    });

    if (!includeSettled && metrics.outstandingAmount <= 0) continue;

    // Distinct branches represented across active/outstanding invoices
    const branches = Array.from(
      new Set((invs.length > 0 ? invs : allActiveForClient).map((i) => i.branchId).filter(Boolean))
    );
    const primaryBranch = branches[0] || client.branchId || '—';
    const nextFu = nextFollowUpMap.get(clientId) || null;

    rows.push({
      clientId,
      clientCode: client.code || clientId,
      clientName: client.name || invs[0]?.clientName || clientId,
      contactPerson: client.personName || '—',
      mobileNumber: client.mobile || client.phone || '',
      email: client.email || '',
      gstin: client.gstin || '',
      stateId: client.stateId || '',
      stateName: client.stateName || invs[0]?.stateName || '',
      cityId: client.cityId || '',
      cityName: client.cityName || client.city || invs[0]?.cityName || '',
      clientCategory: client.clientCategory || client.accountCategory || 'Client',
      branchId: branches.length > 1 ? 'Multiple' : primaryBranch,
      branches,
      totalInvoices: allActiveForClient.length,
      outstandingInvoiceCount: metrics.outstandingInvoiceCount,
      totalBilled: roundCurrency(metrics.totalBilled),
      totalReceived: roundCurrency(metrics.totalReceived),
      totalCreditAdjustments: roundCurrency(metrics.totalCreditAdjustments),
      outstandingAmount: roundCurrency(metrics.outstandingAmount),
      overdueAmount: roundCurrency(metrics.overdueAmount),
      overpaymentCredit: roundCurrency(metrics.overpaymentCredit),
      unappliedAdvance: roundCurrency(metrics.unappliedAdvance),
      oldestUnpaidInvoice: metrics.oldestUnpaidInvoice,
      lastPaymentDate: metrics.lastPaymentDate,
      nextFollowUpDate: nextFu?.followUpDate || null,
      nextFollowUpId: nextFu?.id || null,
      buckets: metrics.buckets,
      invoices: invs.sort((a, b) => (a.billDate || '').localeCompare(b.billDate || '')),
    });
  }

  return rows;
}
