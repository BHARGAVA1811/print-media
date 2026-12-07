import { mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { accountingJournalService } from './accountingJournalService';
import { accountBalanceService } from './accountBalanceService';
import { accountingMappingService } from './accountingMappingService';
import { triggerCsvDownload } from './clientBillReportService';
import { loadPdfEngine } from '../utils/documents/pdfLoader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { fromPaise, toPaise } from '../utils/clientBillCalculationUtils';
import { normalizeSpreadsheetCell } from '../utils/accountingCalculationUtils';
import { getAccountingTodayISO, getFYDateBounds } from '../utils/accountingDateUtils';

export const financialReportService = {
  async getDayBook({
    companyId,
    branchId = 'ALL',
    financialYearId = '2026-2027',
    voucherType = '',
    accountId = '',
    sourceModule = '',
    fromDate = '',
    toDate = getAccountingTodayISO(),
  }) {
    const bounds = getFYDateBounds(financialYearId);
    const effFrom = fromDate || bounds.startDate;
    const effTo = toDate || bounds.endDate;

    const entries = await accountingJournalService.getJournalEntries({
      companyId,
      branchId,
      financialYearId,
      accountId,
      voucherType,
      sourceModule,
      fromDate: effFrom,
      toDate: effTo,
      postingStatus: 'Posted',
    });

    // Group journal lines by voucher/source document to show balanced transactions without double-counting volume
    const txMap = new Map();
    for (const je of entries) {
      const txKey = je.voucherId || `${je.sourceModule}::${je.sourceDocumentId}`;
      const existing = txMap.get(txKey) || {
        txKey,
        voucherId: je.voucherId || '',
        sourceDocumentId: je.sourceDocumentId || '',
        sourceModule: je.sourceModule || 'Accounts',
        postingDate: je.postingDate,
        voucherNumber: je.voucherNumber || je.reference,
        transactionType: je.sourceDocumentType,
        debitPaise: 0,
        creditPaise: 0,
        lines: [],
      };
      existing.debitPaise += je.debitPaise ?? toPaise(je.debitAmount || 0);
      existing.creditPaise += je.creditPaise ?? toPaise(je.creditAmount || 0);
      existing.lines.push(je);
      txMap.set(txKey, existing);
    }

    const totalDebitPaise = entries.reduce((s, e) => s + (e.debitPaise ?? toPaise(e.debitAmount)), 0);
    const totalCreditPaise = entries.reduce((s, e) => s + (e.creditPaise ?? toPaise(e.creditAmount)), 0);

    return mockDelay(
      {
        fromDate: effFrom,
        toDate: effTo,
        transactions: Array.from(txMap.values()).map((t) => ({
          ...t,
          debitAmount: fromPaise(t.debitPaise),
          creditAmount: fromPaise(t.creditPaise),
        })),
        rows: entries,
        summary: {
          transactionCount: txMap.size,
          lineCount: entries.length,
          totalDebit: fromPaise(totalDebitPaise),
          totalCredit: fromPaise(totalCreditPaise),
          isBalanced: totalDebitPaise === totalCreditPaise,
        },
      },
      45
    );
  },

  async getTrialBalance({
    companyId,
    branchId = 'ALL',
    financialYearId = '2026-2027',
    accountGroupId = '',
    includeZeroBalances = false,
    fromDate = '',
    toDate = getAccountingTodayISO(),
  }) {
    const bounds = getFYDateBounds(financialYearId);
    const effFrom = fromDate || bounds.startDate;
    const effTo = toDate || bounds.endDate;

    const [balIndex, warnings] = await Promise.all([
      accountBalanceService.getAllBalances({
        companyId,
        branchId,
        financialYearId,
        fromDate: effFrom,
        toDate: effTo,
      }),
      accountingMappingService.evaluateConfigurationWarnings(companyId, branchId, financialYearId),
    ]);

    const filteredRows = balIndex.rows.filter((r) => {
      if (accountGroupId && r.accountGroupId !== accountGroupId) return false;
      if (!includeZeroBalances) {
        const hasActivity =
          r.openingDebit > 0 ||
          r.openingCredit > 0 ||
          r.periodDebit > 0 ||
          r.periodCredit > 0 ||
          r.closingDebit > 0 ||
          r.closingCredit > 0;
        if (!hasActivity) return false;
      }
      return true;
    });

    let opDrP = 0;
    let opCrP = 0;
    let perDrP = 0;
    let perCrP = 0;
    let clDrP = 0;
    let clCrP = 0;

    for (const r of filteredRows) {
      opDrP += toPaise(r.openingDebit);
      opCrP += toPaise(r.openingCredit);
      perDrP += toPaise(r.periodDebit);
      perCrP += toPaise(r.periodCredit);
      clDrP += toPaise(r.closingDebit);
      clCrP += toPaise(r.closingCredit);
    }

    return mockDelay(
      {
        fromDate: effFrom,
        toDate: effTo,
        rows: filteredRows,
        totals: {
          openingDebit: fromPaise(opDrP),
          openingCredit: fromPaise(opCrP),
          periodDebit: fromPaise(perDrP),
          periodCredit: fromPaise(perCrP),
          closingDebit: fromPaise(clDrP),
          closingCredit: fromPaise(clCrP),
          difference: fromPaise(Math.abs(clDrP - clCrP)),
          isBalanced: clDrP === clCrP,
        },
        warnings,
        branchScopeIncomplete: branchId !== 'ALL' && clDrP !== clCrP,
      },
      50
    );
  },

  async getProfitAndLoss({
    companyId,
    branchId = 'ALL',
    financialYearId = '2026-2027',
    fromDate = '',
    toDate = getAccountingTodayISO(),
  }) {
    const bounds = getFYDateBounds(financialYearId);
    const effFrom = fromDate || bounds.startDate;
    const effTo = toDate || bounds.endDate;

    const [balIndex, warnings] = await Promise.all([
      accountBalanceService.getAllBalances({
        companyId,
        branchId,
        financialYearId,
        fromDate: effFrom,
        toDate: effTo,
      }),
      accountingMappingService.evaluateConfigurationWarnings(companyId, branchId, financialYearId),
    ]);

    const incomeRows = [];
    const directCostRows = [];
    const operatingExpenseRows = [];

    let totalIncomeP = 0;
    let totalDirectCostP = 0;
    let totalOpExpP = 0;

    for (const r of balIndex.rows) {
      if (r.classification === 'Income' || r.accountCategory === 'Income') {
        const amtP = r.periodCreditPaise - r.periodDebitPaise;
        if (amtP !== 0) {
          incomeRows.push({ ...r, netAmount: fromPaise(amtP) });
          totalIncomeP += amtP;
        }
      } else if (r.classification === 'Expenses' || r.accountCategory === 'Expense') {
        const amtP = r.periodDebitPaise - r.periodCreditPaise;
        if (amtP !== 0) {
          if (r.accountGroupName.includes('Publisher') || r.accountGroupName.includes('Channel')) {
            directCostRows.push({ ...r, netAmount: fromPaise(amtP) });
            totalDirectCostP += amtP;
          } else {
            operatingExpenseRows.push({ ...r, netAmount: fromPaise(amtP) });
            totalOpExpP += amtP;
          }
        }
      }
    }

    const grossProfitP = totalIncomeP - totalDirectCostP;
    const netProfitP = grossProfitP - totalOpExpP;

    return mockDelay(
      {
        fromDate: effFrom,
        toDate: effTo,
        incomeRows,
        directCostRows,
        operatingExpenseRows,
        summary: {
          totalRevenue: fromPaise(totalIncomeP),
          directMediaCosts: fromPaise(totalDirectCostP),
          grossProfit: fromPaise(grossProfitP),
          operatingExpenses: fromPaise(totalOpExpP),
          netProfit: fromPaise(netProfitP),
        },
        warnings,
        isIncomplete: totalIncomeP === 0 || warnings.some((w) => w.id === 'warn-unposted-bills'),
      },
      45
    );
  },

  async getBalanceSheet({
    companyId,
    branchId = 'ALL',
    financialYearId = '2026-2027',
    asOnDate = getAccountingTodayISO(),
  }) {
    const bounds = getFYDateBounds(financialYearId);
    const [balIndex, pnl, warnings] = await Promise.all([
      accountBalanceService.getAllBalances({
        companyId,
        branchId,
        financialYearId,
        fromDate: bounds.startDate,
        toDate: asOnDate,
      }),
      this.getProfitAndLoss({ companyId, branchId, financialYearId, fromDate: bounds.startDate, toDate: asOnDate }),
      accountingMappingService.evaluateConfigurationWarnings(companyId, branchId, financialYearId),
    ]);

    const assets = [];
    const liabilities = [];
    const equity = [];
    let assetP = 0;
    let liabP = 0;
    let eqP = 0;

    for (const r of balIndex.rows) {
      if (r.closingSignedPaise === 0) continue;
      if (r.classification === 'Assets') {
        assets.push({ ...r, amount: fromPaise(r.closingSignedPaise) });
        assetP += r.closingSignedPaise;
      } else if (r.classification === 'Liabilities') {
        const valP = -r.closingSignedPaise;
        liabilities.push({ ...r, amount: fromPaise(valP) });
        liabP += valP;
      } else if (r.classification === 'Capital') {
        const valP = -r.closingSignedPaise;
        equity.push({ ...r, amount: fromPaise(valP) });
        eqP += valP;
      }
    }

    const currentNetProfitP = toPaise(pnl.summary.netProfit);
    const totalAssetsP = assetP;
    const totalLiabilitiesAndEquityP = liabP + eqP + currentNetProfitP;

    return mockDelay(
      {
        asOnDate,
        assets,
        liabilities,
        equity,
        currentPeriodNetProfit: fromPaise(currentNetProfitP),
        totals: {
          totalAssets: fromPaise(totalAssetsP),
          totalLiabilities: fromPaise(liabP),
          totalEquity: fromPaise(eqP + currentNetProfitP),
          totalLiabilitiesAndEquity: fromPaise(totalLiabilitiesAndEquityP),
          difference: fromPaise(Math.abs(totalAssetsP - totalLiabilitiesAndEquityP)),
          isBalanced: totalAssetsP === totalLiabilitiesAndEquityP,
        },
        warnings,
      },
      45
    );
  },

  async getBankReconciliation({ companyId, bankAccountId = '', branchId = 'ALL', financialYearId = '2026-2027' }) {
    const db = mockDataService.getDatabase();
    const bankAccounts = (db.accounts || []).filter(
      (a) => (!companyId || a.companyId === companyId) && a.accountCategory === 'Bank'
    );
    const targetBankId = bankAccountId || bankAccounts[0]?.id || '';
    const bookBal = targetBankId
      ? await accountBalanceService.getAccountBalance(targetBankId, {
          companyId,
          branchId,
          financialYearId,
        })
      : null;

    const statementRows = (db.bankReconciliationRecords || []).filter(
      (r) =>
        (!companyId || r.companyId === companyId) &&
        (!targetBankId || r.bankAccountId === targetBankId)
    );
    const bookVouchers = (db.vouchers || []).filter(
      (v) =>
        (!companyId || v.companyId === companyId) &&
        v.status === 'Posted' &&
        v.primaryAccountId === targetBankId
    );

    return mockDelay(
      {
        bankAccounts,
        bankAccountId: targetBankId,
        bookBalance: bookBal?.closingBalance || 0,
        bookDrCr: bookBal?.closingDrCr || 'Dr',
        statementRows,
        bookVouchers,
      },
      40
    );
  },

  async addStatementRow(payload = {}) {
    const record = {
      id: `BRS-${Date.now()}`,
      companyId: payload.companyId,
      bankAccountId: payload.bankAccountId,
      statementDate: payload.statementDate,
      statementRef: String(payload.statementRef || '').trim(),
      description: String(payload.description || '').trim(),
      debitAmount: Number(payload.debitAmount || 0),
      creditAmount: Number(payload.creditAmount || 0),
      matchedVoucherId: '',
      status: 'Unmatched',
    };
    mockDataService.updateDatabase((cur) => ({
      ...cur,
      bankReconciliationRecords: [record, ...(cur.bankReconciliationRecords || [])],
    }));
    return mockDelay(record, 35);
  },

  async confirmStatementMatch(statementId, voucherId) {
    mockDataService.updateDatabase((cur) => ({
      ...cur,
      bankReconciliationRecords: (cur.bankReconciliationRecords || []).map((r) =>
        r.id === statementId
          ? {
              ...r,
              matchedVoucherId: voucherId || '',
              status: voucherId ? 'Matched' : 'Unmatched',
            }
          : r
      ),
    }));
    return mockDelay(true, 30);
  },

  exportTrialBalanceCsv(data) {
    triggerCsvDownload(
      `trial-balance-${data.fromDate}-to-${data.toDate}.csv`,
      ['Code', 'Account Name', 'Group', 'Open Dr', 'Open Cr', 'Period Dr', 'Period Cr', 'Close Dr', 'Close Cr'],
      (data.rows || []).map((r) => [
        normalizeSpreadsheetCell(r.accountCode),
        normalizeSpreadsheetCell(r.accountName),
        normalizeSpreadsheetCell(r.accountGroupName),
        r.openingDebit.toFixed(2),
        r.openingCredit.toFixed(2),
        r.periodDebit.toFixed(2),
        r.periodCredit.toFixed(2),
        r.closingDebit.toFixed(2),
        r.closingCredit.toFixed(2),
      ])
    );
  },

  async downloadTrialBalancePdf(company, data) {
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${company?.name || 'Agency'} — Trial Balance`, 28, 28);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `Period: ${formatDateDDMMYYYY(data.fromDate)} to ${formatDateDDMMYYYY(data.toDate)}  |  Difference: Rs. ${data.totals.difference.toFixed(2)}`,
      28,
      44
    );
    autoTable(doc, {
      startY: 58,
      head: [['Code', 'Account', 'Group', 'Open Dr', 'Open Cr', 'Period Dr', 'Period Cr', 'Close Dr', 'Close Cr']],
      body: (data.rows || []).map((r) => [
        r.accountCode,
        r.accountName,
        r.accountGroupName,
        r.openingDebit.toFixed(2),
        r.openingCredit.toFixed(2),
        r.periodDebit.toFixed(2),
        r.periodCredit.toFixed(2),
        r.closingDebit.toFixed(2),
        r.closingCredit.toFixed(2),
      ]),
      foot: [[
        '',
        'TOTALS',
        '',
        data.totals.openingDebit.toFixed(2),
        data.totals.openingCredit.toFixed(2),
        data.totals.periodDebit.toFixed(2),
        data.totals.periodCredit.toFixed(2),
        data.totals.closingDebit.toFixed(2),
        data.totals.closingCredit.toFixed(2),
      ]],
      styles: { fontSize: 7.5, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      margin: { left: 28, right: 28 },
    });
    doc.save(`trial-balance-${data.fromDate}.pdf`);
  },
};
