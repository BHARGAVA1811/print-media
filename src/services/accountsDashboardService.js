import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { voucherService } from './voucherService';
import { accountBalanceService } from './accountBalanceService';
import { accountingMappingService } from './accountingMappingService';
import { paymentAllocationService } from './paymentAllocationService';
import { INDIAN_FY_MONTHS } from '../utils/financialUtils';
import { fromPaise, toPaise } from '../utils/clientBillCalculationUtils';
import { getAccountingTodayISO, getFYDateBounds } from '../utils/accountingDateUtils';

export const accountsDashboardService = {
  async getAccountsDashboardSummary({
    companyId,
    branchId = 'ALL',
    financialYearId = '2026-2027',
    fromDate = '',
    toDate = getAccountingTodayISO(),
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/dashboard', {
        params: { companyId, branchId, financialYearId, fromDate, toDate },
      });
    }

    const bounds = getFYDateBounds(financialYearId);
    const effFrom = fromDate || bounds.startDate;
    const effTo = toDate || bounds.endDate;

    const [
      balancesIndex,
      allVouchers,
      outstandingClientInvoices,
      outstandingSupplierBills,
      warnings,
    ] = await Promise.all([
      accountBalanceService.getAllBalances({
        companyId,
        branchId,
        financialYearId,
        fromDate: effFrom,
        toDate: effTo,
      }),
      voucherService.getVouchers({ companyId, branchId, financialYearId }),
      paymentAllocationService.getOutstandingClientInvoices({ companyId, branchId }),
      paymentAllocationService.getOutstandingPublisherBills({ companyId, branchId }),
      accountingMappingService.evaluateConfigurationWarnings(companyId, branchId, financialYearId),
    ]);

    let cashPaise = 0;
    let bankPaise = 0;
    const expenseDist = [];

    for (const row of balancesIndex.rows) {
      if (row.accountCategory === 'Cash') {
        cashPaise += row.closingSignedPaise;
      } else if (row.accountCategory === 'Bank') {
        bankPaise += row.closingSignedPaise;
      } else if (row.accountCategory === 'Expense' && row.closingSignedPaise > 0) {
        expenseDist.push({ name: row.accountName, value: fromPaise(row.closingSignedPaise) });
      }
    }

    const receivablesPaise = outstandingClientInvoices.reduce(
      (s, i) => s + toPaise(i.outstandingAmount || 0),
      0
    );
    const payablesPaise = outstandingSupplierBills.reduce(
      (s, b) => s + toPaise(b.outstandingAmount || 0),
      0
    );

    const periodVouchers = allVouchers.filter(
      (v) => v.transactionDate >= effFrom && v.transactionDate <= effTo
    );

    const postedVouchers = periodVouchers.filter((v) => v.status === 'Posted');
    const draftVouchers = periodVouchers.filter((v) => v.status === 'Draft');

    // Exclude internal contra Bank Deposits from external Receipts/Payments totals!
    const totalReceiptsPaise = postedVouchers
      .filter((v) => v.voucherType === 'Cash Receipt')
      .reduce((s, v) => s + toPaise(v.grandTotal), 0);
    const totalPaymentsPaise = postedVouchers
      .filter((v) => v.voucherType === 'Cash Payment' || v.voucherType === 'Bank Payment')
      .reduce((s, v) => s + toPaise(v.grandTotal), 0);

    // Monthly Receipts vs Payments & Cash Flow Trend
    const monthlySeries = INDIAN_FY_MONTHS.map(({ monthIndex, label }) => {
      let recP = 0;
      let payP = 0;
      for (const v of postedVouchers) {
        if (!v.transactionDate) continue;
        const m = Number(String(v.transactionDate).slice(5, 7)) - 1;
        if (m !== monthIndex) continue;
        if (v.voucherType === 'Cash Receipt') recP += toPaise(v.grandTotal);
        else if (v.voucherType === 'Cash Payment' || v.voucherType === 'Bank Payment') {
          payP += toPaise(v.grandTotal);
        }
      }
      return {
        month: label,
        receipts: fromPaise(recP),
        payments: fromPaise(payP),
        netCashFlow: fromPaise(recP - payP),
      };
    });

    // Branch-wise Financial Summary across vouchers
    const branchAgg = new Map();
    for (const v of postedVouchers) {
      const key = v.branchId || 'Main';
      const cur = branchAgg.get(key) || { branch: key, receipts: 0, payments: 0, deposits: 0 };
      if (v.voucherType === 'Cash Receipt') cur.receipts += Number(v.grandTotal || 0);
      else if (v.voucherType === 'Bank Deposit') cur.deposits += Number(v.grandTotal || 0);
      else cur.payments += Number(v.grandTotal || 0);
      branchAgg.set(key, cur);
    }

    const recentBankTx = postedVouchers.filter(
      (v) => v.voucherType === 'Bank Payment' || v.voucherType === 'Bank Deposit'
    );

    return mockDelay(
      {
        kpis: {
          totalCashBalance: fromPaise(cashPaise),
          totalBankBalance: fromPaise(bankPaise),
          clientReceivables: fromPaise(receivablesPaise),
          publisherPayables: fromPaise(payablesPaise),
          totalReceipts: fromPaise(totalReceiptsPaise),
          totalPayments: fromPaise(totalPaymentsPaise),
          draftVouchersCount: draftVouchers.length,
          postedVouchersCount: postedVouchers.length,
        },
        monthlySeries,
        receivablesVsPayables: [
          { name: 'Client Receivables', amount: fromPaise(receivablesPaise) },
          { name: 'Supplier Payables', amount: fromPaise(payablesPaise) },
        ],
        branchSummary: Array.from(branchAgg.values()),
        expenseDistribution: expenseDist,
        recentVouchers: allVouchers.slice(0, 8),
        pendingDraftVouchers: draftVouchers.slice(0, 6),
        recentBankTransactions: recentBankTx.slice(0, 6),
        outstandingClientInvoices: outstandingClientInvoices.slice(0, 8),
        outstandingSupplierBills: outstandingSupplierBills.slice(0, 8),
        warnings,
      },
      60
    );
  },
};
