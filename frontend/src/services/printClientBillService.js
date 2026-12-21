import { clientBillService } from './clientBillService';
import { clientBillNumberService } from './clientBillNumberService';
import { DEFAULT_PRINT_TAX_RATE } from '../utils/clientBillCalculationUtils';

export function validatePrintClientBill(payload) {
  if (!payload.branchId) throw new Error('Branch is required.');
  if (!payload.clientId) throw new Error('Client is required.');
  if (!String(payload.billToClient || '').trim()) {
    throw new Error('Bill To Client name is required.');
  }
  if (!payload.billDate) throw new Error('Bill Date is required.');
  if (!payload.dueDate) throw new Error('Due Date is required.');
}

export const printClientBillService = {
  mediaType: 'Print',
  defaultTaxRate: DEFAULT_PRINT_TAX_RATE,

  async list(filters = {}) {
    return clientBillService.getClientBills({ ...filters, mediaType: 'Print' });
  },

  async getById(id, companyId = '') {
    const bill = await clientBillService.getClientBillById(id, companyId);
    return bill && bill.mediaType === 'Print' ? bill : null;
  },

  async previewNextNumber({ companyId, branchId, financialYearId, isDraft = false }) {
    return clientBillNumberService.previewNextBillNumber({
      companyId,
      branchId,
      financialYearId,
      mediaType: 'Print',
      isDraft,
    });
  },

  async getEligibleEntries(params) {
    return clientBillService.getEligibleROEntries({ ...params, mediaType: 'Print' });
  },

  async saveDraft(payload, existingId = null) {
    return clientBillService.saveDraft({ ...payload, mediaType: 'Print' }, existingId);
  },

  async issue(payload, existingId = null) {
    return clientBillService.issueClientBill(
      { ...payload, mediaType: 'Print' },
      existingId,
      validatePrintClientBill
    );
  },

  async cancel(id, reason) {
    return clientBillService.cancelClientBill(id, reason);
  },

  async deleteDraft(id) {
    return clientBillService.deleteDraft(id);
  },
};
