import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { supplierBillService, enrichSupplierBill } from './supplierBillService';
import { supplierBillNumberService } from './supplierBillNumberService';
import { DEFAULT_PRINT_SUPPLIER_TAX_RATE } from '../utils/supplierBillCalculationUtils';

export function validatePrintPublisherBill(payload) {
  if (!payload.branchId) throw new Error('Branch is required.');
  if (!payload.supplierId) throw new Error('Publisher is required.');
  if (!String(payload.supplierBillNumber || '').trim()) {
    throw new Error('Publisher Invoice Bill Number is required.');
  }
  if (!payload.billDate) throw new Error('Bill Date is required.');
}

export const publisherBillService = {
  mediaType: 'Print',
  defaultTaxRate: DEFAULT_PRINT_SUPPLIER_TAX_RATE,

  // Legacy Dashboard / Voucher aggregation method preserved cleanly
  async getPublisherAndChannelBills(scope = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/publisher-bills', { params: scope });
    }
    const db = mockDataService.getDatabase();
    const printBills = mockDataService.filterByScope(db.publisherBills || [], scope);
    const channelBills = mockDataService.filterByScope(db.channelBills || [], scope);
    const combined = [...printBills, ...channelBills].map((bill) => enrichSupplierBill(bill, db));
    return mockDelay(combined, 60);
  },

  async getPaymentAllocations() {
    if (!USE_MOCK_API) {
      return apiClient.get('/billing/payment-allocations');
    }
    const db = mockDataService.getDatabase();
    return mockDelay(db.paymentAllocations || [], 50);
  },

  async list(filters = {}) {
    return supplierBillService.getSupplierBills({ ...filters, mediaType: 'Print' });
  },

  async getById(id, companyId = '') {
    return supplierBillService.getSupplierBillById(id, companyId, 'Print');
  },

  async previewNextRef({ companyId, financialYearId, isDraft = false }) {
    return supplierBillNumberService.previewNextInternalReference({
      companyId,
      financialYearId,
      mediaType: 'Print',
      isDraft,
    });
  },

  async getEligibleEntries(params) {
    return supplierBillService.getEligibleROEntries({ ...params, mediaType: 'Print' });
  },

  async saveDraft(payload, existingId = null) {
    return supplierBillService.saveDraft({ ...payload, mediaType: 'Print' }, existingId);
  },

  async record(payload, existingId = null) {
    return supplierBillService.recordSupplierBill(
      { ...payload, mediaType: 'Print' },
      existingId,
      validatePrintPublisherBill
    );
  },

  async cancel(id, reason) {
    return supplierBillService.cancelSupplierBill(id, 'Print', reason);
  },

  async deleteDraft(id) {
    return supplierBillService.deleteDraft(id, 'Print');
  },
};
