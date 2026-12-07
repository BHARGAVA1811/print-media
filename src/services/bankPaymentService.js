import { voucherService } from './voucherService';

export const bankPaymentService = {
  getList(filters = {}) {
    return voucherService.getVouchers({ ...filters, voucherType: 'Bank Payment' });
  },
  saveDraft(payload, existingId = null) {
    const clean = { ...payload, voucherType: 'Bank Payment', paymentMode: payload.paymentMode || 'NEFT' };
    return existingId
      ? voucherService.updateVoucherDraft(existingId, clean, { postImmediately: false })
      : voucherService.createVoucherDraft(clean, { postImmediately: false });
  },
  post(payload, existingId = null) {
    const clean = { ...payload, voucherType: 'Bank Payment', paymentMode: payload.paymentMode || 'NEFT' };
    return existingId
      ? voucherService.updateVoucherDraft(existingId, clean, { postImmediately: true })
      : voucherService.createVoucherDraft(clean, { postImmediately: true });
  },
};
