import { clientBillService } from './clientBillService';
import { clientBillNumberService } from './clientBillNumberService';
import { DEFAULT_ELECTRONIC_TAX_RATE } from '../utils/clientBillCalculationUtils';

export function validateElectronicClientBill(payload) {
  if (!payload.branchId) throw new Error('Branch is required.');
  if (!payload.clientId) throw new Error('Client is required.');
  if (!payload.billDate) throw new Error('Bill Date is required.');
  if (!payload.dueDate) throw new Error('Due Date is required.');
}

export const electronicClientBillService = {
  mediaType: 'Electronic',
  defaultTaxRate: DEFAULT_ELECTRONIC_TAX_RATE,

  async list(filters = {}) {
    return clientBillService.getClientBills({ ...filters, mediaType: 'Electronic' });
  },

  async getById(id, companyId = '') {
    const bill = await clientBillService.getClientBillById(id, companyId);
    return bill && bill.mediaType === 'Electronic' ? bill : null;
  },

  async previewNextNumber({ companyId, branchId, financialYearId, isDraft = false }) {
    return clientBillNumberService.previewNextBillNumber({
      companyId,
      branchId,
      financialYearId,
      mediaType: 'Electronic',
      isDraft,
    });
  },

  async getEligibleEntries(params) {
    return clientBillService.getEligibleROEntries({ ...params, mediaType: 'Electronic' });
  },

  async saveDraft(payload, existingId = null) {
    return clientBillService.saveDraft({ ...payload, mediaType: 'Electronic' }, existingId);
  },

  async issue(payload, existingId = null) {
    return clientBillService.issueClientBill(
      { ...payload, mediaType: 'Electronic' },
      existingId,
      validateElectronicClientBill
    );
  },

  async cancel(id, reason) {
    return clientBillService.cancelClientBill(id, reason);
  },

  async deleteDraft(id) {
    return clientBillService.deleteDraft(id);
  },
};
