import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { triggerCsvDownload } from './clientBillReportService';
import { buildClientSummaryRows, buildScopedRecoveryContext } from './recoveryService';
import { calculateAgeingBuckets, getLocalTodayISO } from '../utils/recoveryCalculationUtils';
import { fromPaise, toPaise } from '../utils/clientBillCalculationUtils';
import { formatDateDDMMYYYY } from '../utils/dateUtils';

export const outstandingStatementService = {
  async getOutstandingStatement({
    companyId,
    branchId = 'ALL',
    financialYearId = '',
    asOnDate = getLocalTodayISO(),
    reportMode = 'client', // 'client' | 'invoice'
    clientId = '',
    stateId = '',
    cityId = '',
    mediaType = 'All',
    invoiceDateFrom = '',
    invoiceDateTo = '',
    dueDateFrom = '',
    dueDateTo = '',
    minOutstanding = '',
    maxOutstanding = '',
    ageingRange = 'all',
    paymentStatus = 'all',
    clientCategory = 'all',
    includeSettled = false,
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/recovery/outstanding-statement', {
        params: {
          companyId,
          branchId,
          financialYearId,
          asOnDate,
          reportMode,
          clientId,
          stateId,
          cityId,
          mediaType,
        },
      });
    }

    const ctx = buildScopedRecoveryContext({
      companyId,
      branchId,
      financialYearId,
      asOnDate,
    });

    // Apply invoice-level filters cleanly before deriving Client Summary vs Invoice Statement
    const filteredInvoices = ctx.evaluatedInvoices.filter((inv) => {
      if (!inv.isActiveReceivable) return false;
      if (!includeSettled && inv.outstandingAmount <= 0) return false;
      if (clientId && inv.clientId !== clientId) return false;
      if (stateId && inv.stateId !== stateId) return false;
      if (cityId && inv.cityId !== cityId) return false;
      if (mediaType && mediaType !== 'All' && inv.mediaType !== mediaType) return false;
      if (invoiceDateFrom && inv.billDate < invoiceDateFrom) return false;
      if (invoiceDateTo && inv.billDate > invoiceDateTo) return false;
      if (dueDateFrom && (!inv.dueDate || inv.dueDate < dueDateFrom)) return false;
      if (dueDateTo && (!inv.dueDate || inv.dueDate > dueDateTo)) return false;
      if (minOutstanding !== '' && inv.outstandingAmount < Number(minOutstanding)) return false;
      if (maxOutstanding !== '' && inv.outstandingAmount > Number(maxOutstanding)) return false;
      if (ageingRange && ageingRange !== 'all') {
        if (ageingRange === 'overdue' && !inv.isOverdue) return false;
        else if (ageingRange !== 'overdue' && inv.ageingBucket !== ageingRange) return false;
      }
      if (paymentStatus && paymentStatus !== 'all') {
        if (paymentStatus === 'Overdue') {
          if (!inv.isOverdue) return false;
        } else if (inv.paymentStatus !== paymentStatus) {
          return false;
        }
      }
      if (clientCategory && clientCategory !== 'all' && inv.clientCategory !== clientCategory) {
        return false;
      }
      return true;
    });

    const filteredCtx = { ...ctx, evaluatedInvoices: filteredInvoices };
    const clientRows = buildClientSummaryRows(filteredCtx, { includeSettled: false })
      .sort((a, b) => b.outstandingAmount - a.outstandingAmount);

    const invoiceRows = [...filteredInvoices].sort(
      (a, b) =>
        (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99') ||
        String(a.billNumber || '').localeCompare(String(b.billNumber || ''))
    );

    // Derive grand totals strictly from the same filtered dataset
    let totalBilledP = 0;
    let totalReceivedP = 0;
    let totalCreditsP = 0;
    let totalOutstandingP = 0;
    let totalOverdueP = 0;
    let totalOverpaymentP = 0;

    for (const inv of filteredInvoices) {
      totalBilledP += toPaise(inv.invoiceAmount);
      totalReceivedP += toPaise(inv.receivedAmount);
      totalCreditsP += toPaise(inv.creditAdjustments);
      totalOutstandingP += toPaise(inv.outstandingAmount);
      if (inv.isOverdue) totalOverdueP += toPaise(inv.outstandingAmount);
      totalOverpaymentP += toPaise(inv.overpaymentCredit);
    }

    // Separate display for unapplied advances on filtered clients (never offset against invoices silently)
    const relevantClientIds = new Set(filteredInvoices.map((i) => i.clientId));
    const fullClients = buildClientSummaryRows(ctx, { includeSettled: true });
    let totalUnappliedAdvanceP = 0;
    const unappliedAdvanceClients = [];
    for (const c of fullClients) {
      if (clientId && c.clientId !== clientId) continue;
      if (!clientId && relevantClientIds.size > 0 && !relevantClientIds.has(c.clientId)) continue;
      if (c.unappliedAdvance > 0) {
        totalUnappliedAdvanceP += toPaise(c.unappliedAdvance);
        unappliedAdvanceClients.push({
          clientId: c.clientId,
          clientName: c.clientName,
          unappliedAdvance: c.unappliedAdvance,
        });
      }
    }

    const ageingSummary = calculateAgeingBuckets(filteredInvoices);
    const isHistoricalDate = asOnDate < getLocalTodayISO();

    return mockDelay(
      {
        asOnDate,
        isHistoricalDate,
        populationLabel: includeSettled
          ? 'All Active Issued Invoices (Outstanding + Settled) matching filters'
          : 'Open Outstanding Invoices Only (Balance > ₹0) matching filters',
        clientRows,
        invoiceRows,
        ageingSummary,
        unappliedAdvanceClients,
        summary: {
          totalBilled: fromPaise(totalBilledP),
          totalReceived: fromPaise(totalReceivedP),
          totalCreditAdjustments: fromPaise(totalCreditsP),
          totalOutstanding: fromPaise(totalOutstandingP),
          totalOverdue: fromPaise(totalOverdueP),
          totalOverpaymentCredit: fromPaise(totalOverpaymentP),
          totalUnappliedAdvance: fromPaise(totalUnappliedAdvanceP),
          outstandingClientsCount: new Set(
            filteredInvoices.filter((i) => i.outstandingAmount > 0).map((i) => i.clientId)
          ).size,
          invoiceCount: filteredInvoices.length,
        },
      },
      80
    );
  },

  exportOutstandingStatement({ reportMode = 'client', asOnDate, clientRows = [], invoiceRows = [] }) {
    const dateTag = asOnDate || getLocalTodayISO();
    if (reportMode === 'invoice') {
      const headers = [
        'S.No',
        'Client Code',
        'Client Name',
        'Invoice Number',
        'Invoice Date',
        'Due Date',
        'Media Type',
        'Branch',
        'Invoice Amount',
        'Received Amount',
        'Credit Adjustments',
        'Outstanding Amount',
        'Overdue Days',
        'Payment Status',
      ];
      const rows = invoiceRows.map((inv, idx) => [
        idx + 1,
        inv.clientCode,
        inv.clientName,
        inv.billNumber,
        formatDateDDMMYYYY(inv.billDate),
        inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'Not Available',
        inv.mediaType,
        inv.branchId,
        inv.invoiceAmount.toFixed(2),
        inv.receivedAmount.toFixed(2),
        inv.creditAdjustments.toFixed(2),
        inv.outstandingAmount.toFixed(2),
        inv.overdueDays,
        inv.isOverdue ? `${inv.paymentStatus} (Overdue)` : inv.paymentStatus,
      ]);
      triggerCsvDownload(`outstanding-statement-invoices-${dateTag}.csv`, headers, rows);
      return;
    }

    const headers = [
      'S.No',
      'Client Code',
      'Client Name',
      'Branch',
      'Total Billed',
      'Received Amount',
      'Credit Adjustments',
      'Outstanding Amount',
      'Not Due / Due Today',
      '1-30 Days',
      '31-60 Days',
      '61-90 Days',
      'Above 90 Days',
      'Due Date Not Available',
      'Total Overdue',
    ];
    const rows = clientRows.map((c, idx) => [
      idx + 1,
      c.clientCode,
      c.clientName,
      c.branchId,
      c.totalBilled.toFixed(2),
      c.totalReceived.toFixed(2),
      c.totalCreditAdjustments.toFixed(2),
      c.outstandingAmount.toFixed(2),
      c.buckets.not_due.toFixed(2),
      c.buckets['1_30'].toFixed(2),
      c.buckets['31_60'].toFixed(2),
      c.buckets['61_90'].toFixed(2),
      c.buckets.above_90.toFixed(2),
      c.buckets.unknown.toFixed(2),
      c.overdueAmount.toFixed(2),
    ]);
    triggerCsvDownload(`outstanding-statement-clients-${dateTag}.csv`, headers, rows);
  },
};
