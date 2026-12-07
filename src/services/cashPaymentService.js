import { voucherService } from './voucherService';

export const cashPaymentService = {
  getList(filters = {}) {
    return voucherService.getVouchers({ ...filters, voucherType: 'Cash Payment' });
  },
  saveDraft(payload, existingId = null) {
    const clean = { ...payload, voucherType: 'Cash Payment', paymentMode: 'Cash' };
    return existingId
      ? voucherService.updateVoucherDraft(existingId, clean, { postImmediately: false })
      : voucherService.createVoucherDraft(clean, { postImmediately: false });
  },
  post(payload, existingId = null) {
    const clean = { ...payload, voucherType: 'Cash Payment', paymentMode: 'Cash' };
    return existingId
      ? voucherService.updateVoucherDraft(existingId, clean, { postImmediately: true })
      : voucherService.createVoucherDraft(clean, { postImmediately: true });
  },
};
