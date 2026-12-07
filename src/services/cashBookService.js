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

export const cashBookService = {
  async getCashBook({
    companyId,
    branchId = 'ALL',
    financialYearId = '2026-2027',
    cashAccountId = '',
    fromDate = '',
    toDate = getAccountingTodayISO(),
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/reports/cash-book', {
        params: { companyId, branchId, financialYearId, cashAccountId, fromDate, toDate },
      });
    }

    const bounds = getFYDateBounds(financialYearId);
    const effFrom = fromDate || bounds.startDate;
    const effTo = toDate || bounds.endDate;

    const db = mockDataService.getDatabase();
    const cashAccounts = (db.accounts || []).filter(
      (a) =>
        (!companyId || a.companyId === companyId) &&
        a.accountCategory === 'Cash' &&
        (!cashAccountId || a.id === cashAccountId)
    );
    const voucherMap = Object.fromEntries((db.vouchers || []).map((v) => [v.id, v]));

    const sections = [];
    let grandOpenPaise = 0;
    let grandRecPaise = 0;
    let grandPayPaise = 0;
    let grandClosePaise = 0;

    for (const cashAcc of cashAccounts) {
      const bal = await accountBalanceService.getAllBalances({
        companyId,
        branchId,
        financialYearId,
        fromDate: effFrom,
        toDate: effTo,
      });
      const accRow = bal.byAccountId[cashAcc.id];
      const openingPaise = accRow ? accRow.openingSignedPaise : 0;

      const entries = await accountingJournalService.getJournalEntries({
        companyId,
        branchId,
        financialYearId,
        accountId: cashAcc.id,
        fromDate: effFrom,
        toDate: effTo,
        postingStatus: 'Posted',
      });

      let runningPaise = openingPaise;
      let recPaise = 0;
      let payPaise = 0;

      const rows = entries.map((e) => {
        const v = voucherMap[e.voucherId];
        const drP = e.debitPaise ?? toPaise(e.debitAmount || 0);
        const crP = e.creditPaise ?? toPaise(e.creditAmount || 0);
        recPaise += drP;
        payPaise += crP;
        runningPaise += drP - crP;

        return {
          id: e.id,
          voucherId: e.voucherId,
          transactionDate: e.postingDate,
          voucherNumber: e.voucherNumber || e.reference,
          transactionType: e.sourceDocumentType,
          particulars: e.narration,
          counterparty: v?.partyName || '—',
          receiptAmount: fromPaise(drP),
          paymentAmount: fromPaise(crP),
          runningBalance: fromPaise(Math.abs(runningPaise)),
          runningDrCr: runningPaise >= 0 ? 'Dr' : 'Cr',
          cashAccountId: cashAcc.id,
          cashAccountName: cashAcc.name,
        };
      });

      const closingPaise = openingPaise + recPaise - payPaise;
      grandOpenPaise += openingPaise;
      grandRecPaise += recPaise;
      grandPayPaise += payPaise;
      grandClosePaise += closingPaise;

      sections.push({
        account: cashAcc,
        openingBalance: fromPaise(Math.abs(openingPaise)),
        openingDrCr: openingPaise >= 0 ? 'Dr' : 'Cr',
        totalReceipts: fromPaise(recPaise),
        totalPayments: fromPaise(payPaise),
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
          totalReceipts: fromPaise(grandRecPaise),
          totalPayments: fromPaise(grandPayPaise),
          closingBalance: fromPaise(Math.abs(grandClosePaise)),
          closingDrCr: grandClosePaise >= 0 ? 'Dr' : 'Cr',
        },
      },
      50
    );
  },

  exportCsv(data, branchId = 'ALL') {
    const flat = (data?.sections || []).flatMap((sec) =>
      sec.rows.map((r) => [
        sec.account.name,
        formatDateDDMMYYYY(r.transactionDate),
        normalizeSpreadsheetCell(r.voucherNumber),
        r.transactionType,
        normalizeSpreadsheetCell(r.particulars),
        r.receiptAmount.toFixed(2),
        r.paymentAmount.toFixed(2),
        `${r.runningBalance.toFixed(2)} ${r.runningDrCr}`,
      ])
    );
    triggerCsvDownload(
      `cash-book-${branchId}-${data?.fromDate || 'report'}.csv`,
      ['Cash Account', 'Date', 'Voucher #', 'Type', 'Particulars', 'Receipt (Dr)', 'Payment (Cr)', 'Running Balance'],
      flat
    );
  },

  async downloadPdf(company, data, branchId = 'ALL') {
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${company?.name || 'Agency'} — Cash Book (${branchId})`, 32, 28);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `Period: ${formatDateDDMMYYYY(data.fromDate)} to ${formatDateDDMMYYYY(data.toDate)}  |  Opening: Rs. ${data.summary.openingBalance.toFixed(2)}  |  Closing: Rs. ${data.summary.closingBalance.toFixed(2)}`,
      32,
      44
    );
    const body = (data.sections || []).flatMap((sec) =>
      sec.rows.map((r) => [
        formatDateDDMMYYYY(r.transactionDate),
        r.voucherNumber,
        r.transactionType,
        r.particulars,
        r.receiptAmount.toFixed(2),
        r.paymentAmount.toFixed(2),
        `${r.runningBalance.toFixed(2)} ${r.runningDrCr}`,
      ])
    );
    autoTable(doc, {
      startY: 58,
      head: [['Date', 'Voucher #', 'Type', 'Particulars', 'Receipt', 'Payment', 'Balance']],
      body,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      margin: { left: 32, right: 32 },
    });
    doc.save(`cash-book-${data.fromDate}.pdf`);
  },
};
