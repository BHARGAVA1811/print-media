import { supplierBillService } from './supplierBillService';
import { supplierBillNumberService } from './supplierBillNumberService';
import { DEFAULT_CHANNEL_SUPPLIER_TAX_RATE } from '../utils/supplierBillCalculationUtils';

export function validateChannelBill(payload) {
  if (!payload.branchId) throw new Error('Branch is required.');
  if (!payload.supplierId) throw new Error('Media Company is required.');
  if (!String(payload.supplierBillNumber || '').trim()) {
    throw new Error('Media Company Bill Number is required.');
  }
  if (!payload.billDate) throw new Error('Bill Date is required.');
}

export const channelBillService = {
  mediaType: 'Electronic',
  defaultTaxRate: DEFAULT_CHANNEL_SUPPLIER_TAX_RATE,

  async list(filters = {}) {
    return supplierBillService.getSupplierBills({ ...filters, mediaType: 'Electronic' });
  },

  async getById(id, companyId = '') {
    return supplierBillService.getSupplierBillById(id, companyId, 'Electronic');
  },

  async previewNextRef({ companyId, financialYearId, isDraft = false }) {
    return supplierBillNumberService.previewNextInternalReference({
      companyId,
      financialYearId,
      mediaType: 'Electronic',
      isDraft,
    });
  },

  async getEligibleEntries(params) {
    return supplierBillService.getEligibleROEntries({ ...params, mediaType: 'Electronic' });
  },

  async saveDraft(payload, existingId = null) {
    return supplierBillService.saveDraft({ ...payload, mediaType: 'Electronic' }, existingId);
  },

  async record(payload, existingId = null) {
    return supplierBillService.recordSupplierBill(
      { ...payload, mediaType: 'Electronic' },
      existingId,
      validateChannelBill
    );
  },

  async cancel(id, reason) {
    return supplierBillService.cancelSupplierBill(id, 'Electronic', reason);
  },

  async deleteDraft(id) {
    return supplierBillService.deleteDraft(id, 'Electronic');
  },
};
