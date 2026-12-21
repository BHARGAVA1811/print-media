import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { triggerCsvDownload } from './clientBillReportService';
import { fromPaise, roundCurrency, toPaise } from '../utils/clientBillCalculationUtils';
import { isReceiptValidOnDate } from '../utils/recoveryCalculationUtils';
import { formatDateDDMMYYYY } from '../utils/dateUtils';

export const collectionHistoryService = {
  async getCollectionHistory({
    companyId,
    branchId = 'ALL',
    clientId = '',
    dateFrom = '',
    dateTo = '',
    receiptNumber = '',
    invoiceNumber = '',
    paymentMethod = 'all',
    status = 'all',
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/recovery/collection-history', {
        params: { companyId, branchId, clientId, dateFrom, dateTo },
      });
    }

    const db = mockDataService.getDatabase();
    const clientMap = mockDataService.getClientMap();
    const billsMap = new Map((db.clientBills || []).map((b) => [b.id, b]));
    const allocations = db.receiptAllocations || [];

    const enriched = (db.cashReceipts || [])
      .filter((r) => !companyId || r.companyId === companyId)
      .filter((r) => !branchId || branchId === 'ALL' || r.branchId === branchId)
      .filter((r) => !clientId || r.clientId === clientId)
      .map((r) => {
        const receiptDate = r.transactionDate || r.receiptDate || '';
        const receiptNumberVal = r.voucherNo || r.receiptNumber || r.id;
        const method = r.paymentMethod || (String(receiptNumberVal).includes('/CR/') ? 'Cash / Cheque' : 'Bank / Cash');
        const rowStatus = r.status || 'Posted';
        const receiptAllocs = allocations
          .filter((a) => a.receiptId === r.id)
          .map((a) => {
            const bill = billsMap.get(a.clientBillId);
            return {
              ...a,
              billNumber: bill?.billNumber || a.clientBillId,
              billDate: bill?.billDate || bill?.transactionDate || '',
              billTotal: roundCurrency(bill?.grandTotal ?? bill?.totalAmount ?? 0),
            };
          });

        const activeAllocPaise = receiptAllocs
          .filter((a) => !a.isReversed)
          .reduce((s, a) => s + Math.max(0, toPaise(a.amount)), 0);
        const receiptPaise = Math.max(0, toPaise(r.amount));
        const isReversed = rowStatus === 'Reversed' || rowStatus === 'Cancelled';

        return {
          ...r,
          receiptNumber: receiptNumberVal,
          receiptDate,
          clientName: clientMap[r.clientId]?.name || r.clientName || r.clientId || '—',
          clientCode: clientMap[r.clientId]?.code || r.clientId || '—',
          paymentMethod: method,
          transactionReference: r.transactionReference || r.chequeNo || '—',
          receiptAmount: fromPaise(receiptPaise),
          allocatedAmount: isReversed ? 0 : Math.min(fromPaise(receiptPaise), fromPaise(activeAllocPaise)),
          unallocatedAmount: isReversed
            ? 0
            : Math.max(0, roundCurrency(fromPaise(receiptPaise - activeAllocPaise))),
          status: rowStatus,
          allocations: receiptAllocs,
          invoiceNumbersLabel: receiptAllocs.map((a) => a.billNumber).join(', ') || 'Unallocated',
        };
      })
      .filter((r) => !dateFrom || !r.receiptDate || r.receiptDate >= dateFrom)
      .filter((r) => !dateTo || !r.receiptDate || r.receiptDate <= dateTo)
      .filter((r) => {
        if (!receiptNumber) return true;
        return String(r.receiptNumber || '').toLowerCase().includes(receiptNumber.trim().toLowerCase());
      })
      .filter((r) => {
        if (!invoiceNumber) return true;
        return String(r.invoiceNumbersLabel || '').toLowerCase().includes(invoiceNumber.trim().toLowerCase());
      })
      .filter((r) => paymentMethod === 'all' || r.paymentMethod === paymentMethod)
      .filter((r) => status === 'all' || r.status === status)
      .sort((a, b) => (b.receiptDate || '').localeCompare(a.receiptDate || ''));

    let totalCollectedPaise = 0;
    let allocatedPaise = 0;
    let unallocatedPaise = 0;
    let reversedPaise = 0;

    for (const r of enriched) {
      if (isReceiptValidOnDate(r, '9999-12-31')) {
        totalCollectedPaise += toPaise(r.receiptAmount);
        allocatedPaise += toPaise(r.allocatedAmount);
        unallocatedPaise += toPaise(r.unallocatedAmount);
      } else if (r.status === 'Reversed') {
        reversedPaise += toPaise(r.receiptAmount);
      }
    }

    return mockDelay(
      {
        rows: enriched,
        summary: {
          totalCollections: fromPaise(totalCollectedPaise),
          receiptCount: enriched.length,
          allocatedAmount: fromPaise(allocatedPaise),
          unallocatedAmount: fromPaise(unallocatedPaise),
          reversedAmount: fromPaise(reversedPaise),
        },
      },
      60
    );
  },

  async getClientPaymentHistory(clientId, scope = {}) {
    return this.getCollectionHistory({ ...scope, clientId });
  },

  async getReceiptAllocations(receiptId) {
    const db = mockDataService.getDatabase();
    const billsMap = new Map((db.clientBills || []).map((b) => [b.id, b]));
    const rows = (db.receiptAllocations || [])
      .filter((a) => a.receiptId === receiptId)
      .map((a) => {
        const bill = billsMap.get(a.clientBillId);
        return {
          ...a,
          billNumber: bill?.billNumber || a.clientBillId,
          billDate: bill?.billDate || bill?.transactionDate || '',
          billTotal: roundCurrency(bill?.grandTotal ?? bill?.totalAmount ?? 0),
        };
      });
    return mockDelay(rows, 30);
  },

  exportCollectionHistory(rows = []) {
    const headers = [
      'Receipt Number',
      'Receipt Date',
      'Client Code',
      'Client Name',
      'Branch',
      'Payment Method',
      'Transaction Ref',
      'Receipt Amount',
      'Allocated Amount',
      'Unallocated Amount',
      'Linked Invoices',
      'Status',
    ];
    const csvRows = rows.map((r) => [
      r.receiptNumber,
      formatDateDDMMYYYY(r.receiptDate),
      r.clientCode,
      r.clientName,
      r.branchId,
      r.paymentMethod,
      r.transactionReference,
      r.receiptAmount.toFixed(2),
      r.allocatedAmount.toFixed(2),
      r.unallocatedAmount.toFixed(2),
      r.invoiceNumbersLabel,
      r.status,
    ]);
    triggerCsvDownload(`collection-history-${new Date().toISOString().slice(0, 10)}.csv`, headers, csvRows);
  },
};
