import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { triggerCsvDownload } from './clientBillReportService';
import { buildClientSummaryRows, buildScopedRecoveryContext } from './recoveryService';
import { calculateAgeingBuckets, getLocalTodayISO } from '../utils/recoveryCalculationUtils';
import { fromPaise, toPaise } from '../utils/clientBillCalculationUtils';
import { formatDateDDMMYYYY } from '../utils/dateUtils';

export const ageingReportService = {
  async getAgeingReport({
    companyId,
    branchId = 'ALL',
    financialYearId = '',
    asOnDate = getLocalTodayISO(),
    ageingBasis = 'Due Date', // 'Due Date' | 'Invoice Date'
    clientId = '',
    mediaType = 'All',
    stateId = '',
    ageingRange = 'all',
    minOutstanding = '',
    customRanges = null,
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/recovery/ageing-report', {
        params: { companyId, branchId, financialYearId, asOnDate, ageingBasis },
      });
    }

    const ctx = buildScopedRecoveryContext({
      companyId,
      branchId,
      financialYearId,
      asOnDate,
      ageingBasis,
      ageingRanges: customRanges,
    });

    const filteredInvoices = ctx.evaluatedInvoices.filter((inv) => {
      if (!inv.isActiveReceivable || inv.outstandingAmount <= 0) return false;
      if (clientId && inv.clientId !== clientId) return false;
      if (mediaType && mediaType !== 'All' && inv.mediaType !== mediaType) return false;
      if (stateId && inv.stateId !== stateId) return false;
      if (minOutstanding !== '' && inv.outstandingAmount < Number(minOutstanding)) return false;
      if (ageingRange && ageingRange !== 'all') {
        if (ageingRange === 'overdue' && !inv.isOverdue) return false;
        else if (ageingRange !== 'overdue' && inv.ageingBucket !== ageingRange) return false;
      }
      return true;
    });

    const filteredCtx = { ...ctx, evaluatedInvoices: filteredInvoices };
    const clientRows = buildClientSummaryRows(filteredCtx, { includeSettled: false })
      .sort((a, b) => b.outstandingAmount - a.outstandingAmount);

    const ageingSummary = calculateAgeingBuckets(filteredInvoices, { ranges: customRanges });

    let totalOverdueP = 0;
    for (const inv of filteredInvoices) {
      if (inv.isOverdue) totalOverdueP += toPaise(inv.outstandingAmount);
    }

    const bucketTotals = Object.fromEntries(
      ageingSummary.buckets.map((b) => [b.key, b.amount])
    );

    return mockDelay(
      {
        asOnDate,
        ageingBasis,
        isHistoricalDate: asOnDate < getLocalTodayISO(),
        clientRows,
        invoiceRows: filteredInvoices.sort((a, b) => b.overdueDays - a.overdueDays),
        ageingSummary,
        totals: {
          totalOutstanding: ageingSummary.totalOutstanding,
          totalOverdue: fromPaise(totalOverdueP),
          clientCount: clientRows.length,
          invoiceCount: filteredInvoices.length,
          buckets: bucketTotals,
        },
      },
      75
    );
  },

  exportAgeingReport({ asOnDate, ageingBasis = 'Due Date', clientRows = [], invoiceRows = [], mode = 'client' }) {
    const dateTag = asOnDate || getLocalTodayISO();
    if (mode === 'invoice') {
      const headers = [
        'Client Name',
        'Invoice Number',
        'Invoice Date',
        'Due Date',
        'Branch',
        'Media',
        'Outstanding Amount',
        ageingBasis === 'Invoice Date' ? 'Invoice Age (Days)' : 'Overdue Days',
        'Ageing Bucket',
      ];
      const rows = invoiceRows.map((inv) => [
        inv.clientName,
        inv.billNumber,
        formatDateDDMMYYYY(inv.billDate),
        inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'Not Available',
        inv.branchId,
        inv.mediaType,
        inv.outstandingAmount.toFixed(2),
        inv.overdueDays,
        inv.ageingBucket,
      ]);
      triggerCsvDownload(`invoice-ageing-detailed-${dateTag}.csv`, headers, rows);
      return;
    }

    const headers = [
      'Client Code',
      'Client Name',
      'Branch',
      'Not Due / Due Today',
      '1-30 Days',
      '31-60 Days',
      '61-90 Days',
      'Above 90 Days',
      'Unknown Due Date',
      'Total Outstanding',
      'Total Overdue',
    ];
    const rows = clientRows.map((c) => [
      c.clientCode,
      c.clientName,
      c.branchId,
      c.buckets.not_due.toFixed(2),
      c.buckets['1_30'].toFixed(2),
      c.buckets['31_60'].toFixed(2),
      c.buckets['61_90'].toFixed(2),
      c.buckets.above_90.toFixed(2),
      c.buckets.unknown.toFixed(2),
      c.outstandingAmount.toFixed(2),
      c.overdueAmount.toFixed(2),
    ]);
    triggerCsvDownload(`invoice-ageing-clients-${dateTag}.csv`, headers, rows);
  },
};
