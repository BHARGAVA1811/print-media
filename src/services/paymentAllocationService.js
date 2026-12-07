import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { buildEffectiveAllocationIndex } from '../utils/recoveryCalculationUtils';
import { fromPaise, toPaise, roundCurrency } from '../utils/clientBillCalculationUtils';

export const paymentAllocationService = {
  async getOutstandingClientInvoices({ companyId, clientId = '', branchId = 'ALL' }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/allocations/client-invoices', {
        params: { companyId, clientId, branchId },
      });
    }
    const db = mockDataService.getDatabase();
    const validIndex = buildEffectiveAllocationIndex({
      receipts: db.cashReceipts || [],
      allocations: db.receiptAllocations || [],
      creditAdjustments: db.creditAdjustments || [],
      asOnDate: '9999-12-31',
    });
    const clientMap = mockDataService.getClientMap();

    const rows = (db.clientBills || [])
      .filter((b) => (!companyId || b.companyId === companyId))
      .filter((b) => (!clientId || b.clientId === clientId))
      .filter((b) => (!branchId || branchId === 'ALL' || b.branchId === branchId))
      .filter((b) => (b.lifecycleStatus || 'Issued') === 'Issued' && b.status !== 'Cancelled')
      .map((bill) => {
        const billTotalPaise = toPaise(bill.totalAmount ?? bill.grandTotal ?? 0);
        const recPaise = validIndex.allocatedByBill.get(bill.id) || 0;
        const crPaise = validIndex.creditsByBill.get(bill.id) || 0;
        const outPaise = Math.max(0, billTotalPaise - recPaise - crPaise);
        return {
          clientBillId: bill.id,
          billNumber: bill.billNumber,
          billDate: bill.billDate || bill.transactionDate,
          dueDate: bill.dueDate || '',
          clientId: bill.clientId,
          clientName: bill.clientName || clientMap[bill.clientId]?.name || bill.clientId,
          branchId: bill.branchId,
          mediaType: bill.mediaType,
          invoiceAmount: fromPaise(billTotalPaise),
          previouslyReceivedAmount: fromPaise(recPaise + crPaise),
          outstandingAmount: fromPaise(outPaise),
        };
      })
      .filter((r) => r.outstandingAmount > 0.005)
      .sort((a, b) => String(a.billDate || '').localeCompare(String(b.billDate || '')));

    return mockDelay(rows, 35);
  },

  async getOutstandingPublisherBills({ companyId, supplierId = '', branchId = 'ALL' }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/accounts/allocations/supplier-bills', {
        params: { companyId, supplierId, branchId },
      });
    }
    const db = mockDataService.getDatabase();
    const supMap = mockDataService.getSupplierMap();
    const postedPayments = new Set(
      (db.bankPayments || [])
        .filter((p) => p.status !== 'Cancelled' && p.status !== 'Reversed')
        .map((p) => p.id)
    );
    (db.vouchers || [])
      .filter((v) => v.status === 'Posted')
      .forEach((v) => postedPayments.add(v.id));

    const allocByBill = new Map();
    const seenAlloc = new Set();
    for (const a of db.paymentAllocations || []) {
      if (!a || seenAlloc.has(a.id)) continue;
      if (a.status === 'Reversed' || a.status === 'Cancelled') continue;
      if (a.paymentId && !postedPayments.has(a.paymentId) && a.voucherId && !postedPayments.has(a.voucherId)) {
        continue;
      }
      seenAlloc.add(a.id);
      allocByBill.set(
        a.supplierBillId,
        (allocByBill.get(a.supplierBillId) || 0) + toPaise(a.amount || 0)
      );
    }

    const combined = [
      ...(db.publisherBills || []).map((b) => ({ ...b, billType: 'Print' })),
      ...(db.channelBills || []).map((b) => ({ ...b, billType: 'Electronic' })),
    ];

    const rows = combined
      .filter((b) => (!companyId || b.companyId === companyId))
      .filter((b) => (!supplierId || b.supplierId === supplierId))
      .filter((b) => (!branchId || branchId === 'ALL' || b.branchId === branchId))
      .filter((b) => (b.lifecycleStatus || 'Recorded') === 'Recorded' && b.status !== 'Cancelled')
      .map((bill) => {
        const netPaise = toPaise(bill.netPayable ?? bill.netAmount ?? 0);
        const paidPaise = allocByBill.get(bill.id) || 0;
        const outPaise = Math.max(0, netPaise - paidPaise);
        return {
          supplierBillId: bill.id,
          billType: bill.billType,
          billNumber: bill.supplierBillNumber || bill.billNumber,
          internalRef: bill.internalReferenceNumber || bill.billNumber,
          billDate: bill.billDate || bill.transactionDate,
          dueDate: bill.dueDate || '',
          supplierId: bill.supplierId,
          supplierName: bill.supplierName || supMap[bill.supplierId]?.name || bill.supplierId,
          branchId: bill.branchId,
          billAmount: fromPaise(netPaise),
          previouslyPaidAmount: fromPaise(paidPaise),
          outstandingAmount: fromPaise(outPaise),
        };
      })
      .filter((r) => r.outstandingAmount > 0.005)
      .sort((a, b) => String(a.billDate || '').localeCompare(String(b.billDate || '')));

    return mockDelay(rows, 35);
  },

  validateAllocationAgainstVoucher({ allocations = [], grandTotal = 0 }) {
    const maxPaise = toPaise(grandTotal);
    const totalPaise = allocations.reduce((s, a) => s + Math.max(0, toPaise(a.amount || 0)), 0);
    if (totalPaise > maxPaise) {
      throw new Error('Allocated amount cannot exceed the total voucher amount.');
    }
    return {
      totalAllocated: fromPaise(totalPaise),
      unallocatedAdvance: roundCurrency(fromPaise(Math.max(0, maxPaise - totalPaise))),
    };
  },
};
