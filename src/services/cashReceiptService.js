import { voucherService } from './voucherService';

export const cashReceiptService = {
  getList(filters = {}) {
    return voucherService.getVouchers({ ...filters, voucherType: 'Cash Receipt' });
  },
  saveDraft(payload, existingId = null) {
    const clean = { ...payload, voucherType: 'Cash Receipt', paymentMode: payload.paymentMode || 'Cash' };
    return existingId
      ? voucherService.updateVoucherDraft(existingId, clean, { postImmediately: false })
      : voucherService.createVoucherDraft(clean, { postImmediately: false });
  },
  post(payload, existingId = null) {
    const clean = { ...payload, voucherType: 'Cash Receipt', paymentMode: payload.paymentMode || 'Cash' };
    return existingId
      ? voucherService.updateVoucherDraft(existingId, clean, { postImmediately: true })
      : voucherService.createVoucherDraft(clean, { postImmediately: true });
  },
};
