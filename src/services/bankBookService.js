import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { accountBalanceService } from './accountBalanceService';
import { accountingJournalService } from './accountingJournalService';
import { triggerCsvDownload } from './clientBillReportService';
import { loadPdfEngine } from '../utils/documents/pdfLoader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { fromPaise, toPaise } from '../utils/clientBillCalculationUtils';
import { normalizeSpreadsheetCell } from '../utils/accountingCalculationUtils';
import { getAccountingTodayISO, getFYDateBounds } from '../utils/accountingDateUtils';

export const bankBookService = {
  async getBankBook({
    companyId,
    branchId = 'ALL',
    financialYearId = '2026-2027',
    bankAccountId = '',
    transactionType = 'all',
    paymentMode = 'all',
    referenceSearch = '',
    fromDate = '',
    toDate = getAccountingTodayISO(),
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/reports/bank-book', {
        params: { companyId, branchId, financialYearId, bankAccountId, fromDate, toDate },
      });
    }

    const bounds = getFYDateBounds(financialYearId);
    const effFrom = fromDate || bounds.startDate;
    const effTo = toDate || bounds.endDate;

    const db = mockDataService.getDatabase();
    const bankAccounts = (db.accounts || []).filter(
      (a) =>
        (!companyId || a.companyId === companyId) &&
        a.accountCategory === 'Bank' &&
        (!bankAccountId || a.id === bankAccountId)
    );

    const voucherMap = Object.fromEntries((db.vouchers || []).map((v) => [v.id, v]));
    const refQ = String(referenceSearch || '').trim().toLowerCase();

    const sections = [];
    let grandOpenPaise = 0;
    let grandDepPaise = 0;
    let grandWdPaise = 0;
    let grandClosePaise = 0;

    for (const bankAcc of bankAccounts) {
      const bal = await accountBalanceService.getAllBalances({
        companyId,
        branchId,
        financialYearId,
        fromDate: effFrom,
        toDate: effTo,
      });
      const accRow = bal.byAccountId[bankAcc.id];
      const openingPaise = accRow ? accRow.openingSignedPaise : 0;

      const entries = await accountingJournalService.getJournalEntries({
        companyId,
        branchId,
        financialYearId,
        accountId: bankAcc.id,
        fromDate: effFrom,
        toDate: effTo,
        postingStatus: 'Posted',
      });

      let runningPaise = openingPaise;
      let depPaise = 0;
      let wdPaise = 0;

      const rows = entries
        .filter((e) => {
          const v = voucherMap[e.voucherId];
          if (transactionType !== 'all' && e.sourceDocumentType !== transactionType) return false;
          if (paymentMode !== 'all' && v?.paymentMode !== paymentMode) return false;
          if (refQ) {
            const hay = `${e.voucherNumber} ${e.reference} ${e.narration} ${v?.partyName || ''}`.toLowerCase();
            if (!hay.includes(refQ)) return false;
          }
          return true;
        })
        .map((e) => {
          const v = voucherMap[e.voucherId];
          const drP = e.debitPaise ?? toPaise(e.debitAmount || 0);
          const crP = e.creditPaise ?? toPaise(e.creditAmount || 0);
          depPaise += drP;
          wdPaise += crP;
          runningPaise += drP - crP;

          return {
            id: e.id,
            voucherId: e.voucherId,
            transactionDate: e.postingDate,
            voucherNumber: e.voucherNumber || e.reference,
            transactionType: e.sourceDocumentType,
            particulars: e.narration,
            counterparty: v?.partyName || '—',
            paymentMode: v?.paymentMode || '—',
            referenceNumber: e.reference || '—',
            debitAmount: fromPaise(drP),
            creditAmount: fromPaise(crP),
            runningBalance: fromPaise(Math.abs(runningPaise)),
            runningDrCr: runningPaise >= 0 ? 'Dr' : 'Cr',
            bankAccountId: bankAcc.id,
            bankAccountName: bankAcc.name,
          };
        });

      const closingPaise = openingPaise + depPaise - wdPaise;
      grandOpenPaise += openingPaise;
      grandDepPaise += depPaise;
      grandWdPaise += wdPaise;
      grandClosePaise += closingPaise;

      sections.push({
        account: bankAcc,
        openingBalance: fromPaise(Math.abs(openingPaise)),
        openingDrCr: openingPaise >= 0 ? 'Dr' : 'Cr',
        totalDeposits: fromPaise(depPaise),
        totalWithdrawals: fromPaise(wdPaise),
        closingBalance: fromPaise(Math.abs(closingPaise)),
        closingDrCr: closingPaise >= 0 ? 'Dr' : 'Cr',
        rows,
      });
    }

    return mockDelay(
      {
        fromDate: effFrom,
        toDate: effTo,
        sections,
        summary: {
          openingBalance: fromPaise(Math.abs(grandOpenPaise)),
          openingDrCr: grandOpenPaise >= 0 ? 'Dr' : 'Cr',
          totalDeposits: fromPaise(grandDepPaise),
          totalWithdrawals: fromPaise(grandWdPaise),
          closingBalance: fromPaise(Math.abs(grandClosePaise)),
          closingDrCr: grandClosePaise >= 0 ? 'Dr' : 'Cr',
        },
      },
      55
    );
  },

  exportCsv(data, branchId = 'ALL') {
    const flat = (data?.sections || []).flatMap((sec) =>
      sec.rows.map((r) => [
        sec.account.name,
        formatDateDDMMYYYY(r.transactionDate),
        normalizeSpreadsheetCell(r.voucherNumber),
        r.transactionType,
        normalizeSpreadsheetCell(r.counterparty),
        normalizeSpreadsheetCell(r.particulars),
        normalizeSpreadsheetCell(r.referenceNumber),
        r.debitAmount.toFixed(2),
        r.creditAmount.toFixed(2),
        `${r.runningBalance.toFixed(2)} ${r.runningDrCr}`,
      ])
    );
    triggerCsvDownload(
      `bank-book-${branchId}-${data?.fromDate || 'report'}.csv`,
      ['Bank Account', 'Date', 'Voucher #', 'Type', 'Counterparty', 'Particulars', 'Ref #', 'Deposit (Dr)', 'Withdrawal (Cr)', 'Running Balance'],
      flat
    );
  },

  async downloadPdf(company, data, branchId = 'ALL') {
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${company?.name || 'Agency'} — Bank Book (${branchId})`, 28, 28);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `Period: ${formatDateDDMMYYYY(data.fromDate)} to ${formatDateDDMMYYYY(data.toDate)}  |  Opening: Rs. ${data.summary.openingBalance.toFixed(2)}  |  Deposits: Rs. ${data.summary.totalDeposits.toFixed(2)}  |  Withdrawals: Rs. ${data.summary.totalWithdrawals.toFixed(2)}  |  Closing: Rs. ${data.summary.closingBalance.toFixed(2)}`,
      28,
      44
    );
    const body = (data.sections || []).flatMap((sec) =>
      sec.rows.map((r) => [
        sec.account.name,
        formatDateDDMMYYYY(r.transactionDate),
        r.voucherNumber,
        r.transactionType,
        r.counterparty,
        r.referenceNumber,
        r.debitAmount.toFixed(2),
        r.creditAmount.toFixed(2),
        `${r.runningBalance.toFixed(2)} ${r.runningDrCr}`,
      ])
    );
    autoTable(doc, {
      startY: 58,
      head: [['Bank Account', 'Date', 'Voucher #', 'Type', 'Counterparty', 'Ref #', 'Debit (Dr)', 'Credit (Cr)', 'Balance']],
      body,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      margin: { left: 28, right: 28 },
    });
    doc.save(`bank-book-${data.fromDate}.pdf`);
  },
};
