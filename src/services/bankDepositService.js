import { voucherService } from './voucherService';

export const bankDepositService = {
  getList(filters = {}) {
    return voucherService.getVouchers({ ...filters, voucherType: 'Bank Deposit' });
  },
  saveDraft(payload, existingId = null) {
    const clean = {
      ...payload,
      voucherType: 'Bank Deposit',
      paymentMode: payload.depositType === 'Cheque Deposit' ? 'Cheque' : payload.paymentMode || 'Cash',
    };
    return existingId
      ? voucherService.updateVoucherDraft(existingId, clean, { postImmediately: false })
      : voucherService.createVoucherDraft(clean, { postImmediately: false });
  },
  post(payload, existingId = null) {
    const clean = {
      ...payload,
      voucherType: 'Bank Deposit',
      paymentMode: payload.depositType === 'Cheque Deposit' ? 'Cheque' : payload.paymentMode || 'Cash',
    };
    return existingId
      ? voucherService.updateVoucherDraft(existingId, clean, { postImmediately: true })
      : voucherService.createVoucherDraft(clean, { postImmediately: true });
  },
};
