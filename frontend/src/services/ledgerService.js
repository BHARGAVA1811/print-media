import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { accountBalanceService } from './accountBalanceService';
import { accountingJournalService } from './accountingJournalService';
import { triggerCsvDownload } from './clientBillReportService';
import { loadPdfEngine } from '../utils/documents/pdfLoader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { fromPaise, toPaise } from '../utils/clientBillCalculationUtils';
import { formatSignedDrCr, normalizeSpreadsheetCell } from '../utils/accountingCalculationUtils';
import { getAccountingTodayISO, getFYDateBounds } from '../utils/accountingDateUtils';

function collectDescendantGroupIds(allGroups, rootGroupId) {
  const result = new Set([rootGroupId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const g of allGroups) {
      if (g.parentId && result.has(g.parentId) && !result.has(g.id)) {
        result.add(g.id);
        changed = true;
      }
    }
  }
  return result;
}

export const ledgerService = {
  async getAccountsLedger({
    companyId,
    branchId = 'ALL',
    financialYearId = '2026-2027',
    accountIds = [],
    accountGroupId = '',
    voucherType = '',
    sourceModule = '',
    fromDate = '',
    toDate = getAccountingTodayISO(),
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/ledgers/accounts', {
        params: { companyId, branchId, financialYearId, accountIds, fromDate, toDate },
      });
    }

    const bounds = getFYDateBounds(financialYearId);
    const effFrom = fromDate || bounds.startDate;
    const effTo = toDate || bounds.endDate;

    const db = mockDataService.getDatabase();
    const balIndex = await accountBalanceService.getAllBalances({
      companyId,
      branchId,
      financialYearId,
      fromDate: effFrom,
      toDate: effTo,
    });

    const targetIds = Array.isArray(accountIds) && accountIds.length > 0 && !accountIds.includes('ALL')
      ? new Set(accountIds)
      : null;

    const selectedAccounts = balIndex.rows.filter((r) => {
      if (accountGroupId && r.accountGroupId !== accountGroupId) return false;
      if (targetIds && !targetIds.has(r.accountId)) return false;
      return true;
    });

    const allEntries = await accountingJournalService.getJournalEntries({
      companyId,
      branchId,
      financialYearId,
      voucherType,
      sourceModule,
      fromDate: effFrom,
      toDate: effTo,
      postingStatus: 'Posted',
    });

    // Separate independent ledger section per account so running balances never mix across unrelated accounts
    const sections = [];
    for (const acc of selectedAccounts) {
      const accEntries = allEntries.filter((e) => e.accountId === acc.accountId);
      let runningSignedPaise = acc.openingSignedPaise;
      let totalDrPaise = 0;
      let totalCrPaise = 0;

      const rows = accEntries.map((e) => {
        const drP = e.debitPaise ?? toPaise(e.debitAmount || 0);
        const crP = e.creditPaise ?? toPaise(e.creditAmount || 0);
        totalDrPaise += drP;
        totalCrPaise += crP;
        runningSignedPaise += drP - crP;
        const fmt = formatSignedDrCr(runningSignedPaise);
        return {
          id: e.id,
          voucherId: e.voucherId,
          sourceDocumentId: e.sourceDocumentId,
          sourceModule: e.sourceModule,
          postingDate: e.postingDate,
          voucherNumber: e.voucherNumber || e.reference,
          voucherType: e.sourceDocumentType,
          particulars: e.narration,
          reference: e.reference || '—',
          debitAmount: fromPaise(drP),
          creditAmount: fromPaise(crP),
          runningBalance: fmt.amount,
          runningDrCr: fmt.drCr,
        };
      });

      const closeFmt = formatSignedDrCr(runningSignedPaise);
      const openFmt = formatSignedDrCr(acc.openingSignedPaise);
      sections.push({
        accountId: acc.accountId,
        accountCode: acc.accountCode,
        accountName: acc.accountName,
        accountGroupName: acc.accountGroupName,
        openingBalance: openFmt.amount,
        openingDrCr: openFmt.drCr,
        totalDebit: fromPaise(totalDrPaise),
        totalCredit: fromPaise(totalCrPaise),
        closingBalance: closeFmt.amount,
        closingDrCr: closeFmt.drCr,
        rows,
      });
    }

    return mockDelay(
      {
        fromDate: effFrom,
        toDate: effTo,
        sections,
        groups: (db.accountGroups || []).filter((g) => !companyId || g.companyId === companyId),
      },
      45
    );
  },

  async getGroupAccountsLedger({
    companyId,
    branchId = 'ALL',
    financialYearId = '2026-2027',
    accountGroupId = '',
    includeSubgroups = true,
    includeZeroBalances = false,
    fromDate = '',
    toDate = getAccountingTodayISO(),
  }) {
    const db = mockDataService.getDatabase();
    const scopedGroups = (db.accountGroups || []).filter((g) => !companyId || g.companyId === companyId);

    const groupIdsSet = accountGroupId
      ? includeSubgroups
        ? collectDescendantGroupIds(scopedGroups, accountGroupId)
        : new Set([accountGroupId])
      : new Set(scopedGroups.map((g) => g.id));

    const matchingAccountIds = new Set(
      (db.accounts || [])
        .filter((a) => (!companyId || a.companyId === companyId) && groupIdsSet.has(a.accountGroupId))
        .map((a) => a.id)
    );

    const accLedger = await this.getAccountsLedger({
      companyId,
      branchId,
      financialYearId,
      accountIds: Array.from(matchingAccountIds),
      fromDate,
      toDate,
    });

    const rows = accLedger.sections.filter((sec) => {
      if (includeZeroBalances) return true;
      return (
        sec.openingBalance > 0 ||
        sec.totalDebit > 0 ||
        sec.totalCredit > 0 ||
        sec.closingBalance > 0
      );
    });

    let sumOpenSignedP = 0;
    let sumDrP = 0;
    let sumCrP = 0;

    for (const sec of rows) {
      const opP = toPaise(sec.openingBalance);
      sumOpenSignedP += sec.openingDrCr === 'Cr' ? -opP : opP;
      sumDrP += toPaise(sec.totalDebit);
      sumCrP += toPaise(sec.totalCredit);
    }

    const closeSignedP = sumOpenSignedP + sumDrP - sumCrP;
    const openFmt = formatSignedDrCr(sumOpenSignedP);
    const closeFmt = formatSignedDrCr(closeSignedP);

    return mockDelay(
      {
        fromDate: accLedger.fromDate,
        toDate: accLedger.toDate,
        rows,
        totals: {
          accountCount: rows.length,
          openingBalance: openFmt.amount,
          openingDrCr: openFmt.drCr,
          totalDebit: fromPaise(sumDrP),
          totalCredit: fromPaise(sumCrP),
          closingBalance: closeFmt.amount,
          closingDrCr: closeFmt.drCr,
        },
      },
      45
    );
  },

  exportLedgerCsv(ledgerData, label = 'accounts-ledger') {
    const flat = (ledgerData?.sections || ledgerData?.rows || []).flatMap((sec) =>
      (sec.rows || []).map((r) => [
        sec.accountCode,
        normalizeSpreadsheetCell(sec.accountName),
        formatDateDDMMYYYY(r.postingDate),
        normalizeSpreadsheetCell(r.voucherNumber),
        r.voucherType,
        normalizeSpreadsheetCell(r.particulars),
        normalizeSpreadsheetCell(r.reference),
        r.debitAmount.toFixed(2),
        r.creditAmount.toFixed(2),
        `${r.runningBalance.toFixed(2)} ${r.runningDrCr}`,
      ])
    );
    triggerCsvDownload(
      `${label}-${ledgerData?.fromDate || 'report'}.csv`,
      ['Code', 'Account', 'Date', 'Voucher #', 'Type', 'Particulars', 'Reference', 'Debit', 'Credit', 'Balance'],
      flat
    );
  },

  async downloadLedgerPdf(company, ledgerData, title = 'Accounts Ledger') {
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${company?.name || 'Agency'} — ${title}`, 28, 28);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `Period: ${formatDateDDMMYYYY(ledgerData.fromDate)} to ${formatDateDDMMYYYY(ledgerData.toDate)}`,
      28,
      44
    );
    const body = (ledgerData.sections || ledgerData.rows || []).flatMap((sec) =>
      (sec.rows || []).map((r) => [
        sec.accountName,
        formatDateDDMMYYYY(r.postingDate),
        r.voucherNumber,
        r.voucherType,
        r.particulars,
        r.debitAmount.toFixed(2),
        r.creditAmount.toFixed(2),
        `${r.runningBalance.toFixed(2)} ${r.runningDrCr}`,
      ])
    );
    autoTable(doc, {
      startY: 58,
      head: [['Account', 'Date', 'Voucher #', 'Type', 'Particulars', 'Debit', 'Credit', 'Balance']],
      body,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      margin: { left: 28, right: 28 },
    });
    doc.save(`${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
  },
};
